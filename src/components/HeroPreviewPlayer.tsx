import React, { useEffect, useMemo, useRef, useState } from "react";
import { Animated, AppState, Easing, Image, Platform, StyleSheet, View } from "react-native";
import { useEventListener } from "expo";
import { useVideoPlayer, VideoView } from "expo-video";
import Svg, { Path } from "react-native-svg";
import type { ExtractorLink } from "../cloudstream/types";
import {
  buildStreamHeaders,
  inferInitialContentType,
  isUnsupportedProtocolUrl
} from "../streamHelper";

const HIGHLIGHT_RATIOS = [0.14, 0.36, 0.58, 0.78] as const;
const CLIP_PLAY_MS = 8500;
const CLIP_FADE_OUT_MS = 320;
const CLIP_FADE_IN_MS = 520;
const CLIP_SETTLE_MS = 480;
const LOAD_TIMEOUT_MS = 9500;
const MAX_CANDIDATES = 3;

export function VolumeOffIcon({
  size = 18,
  color = "#FFFFFF"
}: {
  size?: number;
  color?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M11 5L6 9H2V15H6L11 19V5Z"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M22 9L16 15M16 9L22 15"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function VolumeOnIcon({
  size = 18,
  color = "#FFFFFF"
}: {
  size?: number;
  color?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M11 5L6 9H2V15H6L11 19V5Z"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M15.54 8.46C16.48 9.4 17 10.67 17 12C17 13.33 16.48 14.6 15.54 15.54M19.07 4.93C20.94 6.81 22 9.35 22 12C22 14.65 20.94 17.19 19.07 19.07"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function HeroVideoSurface({
  link,
  isLive,
  muted,
  targetOpacity,
  onReadyChange,
  onFail
}: {
  link: ExtractorLink;
  isLive: boolean;
  muted: boolean;
  targetOpacity: number;
  onReadyChange: (ready: boolean) => void;
  onFail: () => void;
}) {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const readyFiredRef = useRef(false);
  const failedRef = useRef(false);
  const clipIdxRef = useRef(0);
  const clipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unmountedRef = useRef(false);
  const targetOpacityRef = useRef(targetOpacity);
  targetOpacityRef.current = targetOpacity;
  const onReadyChangeRef = useRef(onReadyChange);
  onReadyChangeRef.current = onReadyChange;
  const onFailRef = useRef(onFail);
  onFailRef.current = onFail;

  const source = useMemo(() => {
    const contentType = inferInitialContentType(link.url, link.isM3u8);
    return {
      uri: link.url,
      contentType,
      headers: buildStreamHeaders(link.url, isLive, link.headers)
    };
  }, [isLive, link.headers, link.isM3u8, link.url]);

  const player = useVideoPlayer(source, p => {
    try {
      p.muted = muted;
      p.volume = muted ? 0 : 1;
      p.loop = !isLive;
      p.maxResolution = Platform.isTV ? { width: 640, height: 360 } : { width: 854, height: 480 };
      p.bufferOptions = {
        preferredForwardBufferDuration: Platform.isTV ? 4 : 6,
        minBufferForPlayback: 0.5,
        maxBufferBytes: (Platform.isTV ? 4 : 8) * 1024 * 1024
      };
      p.play();
    } catch {
      // Ignore optional property errors on older decoders
    }
  });

  useEffect(() => {
    try {
      player.muted = muted;
      player.volume = muted ? 0 : 1;
    } catch {
      // Ignore if released
    }
  }, [muted, player]);

  const clearTimers = () => {
    if (clipTimerRef.current) {
      clearTimeout(clipTimerRef.current);
      clipTimerRef.current = null;
    }
    if (settleTimerRef.current) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    if (loadTimerRef.current) {
      clearTimeout(loadTimerRef.current);
      loadTimerRef.current = null;
    }
  };

  useEffect(() => {
    unmountedRef.current = false;
    loadTimerRef.current = setTimeout(() => {
      if (!unmountedRef.current && !readyFiredRef.current && !failedRef.current) {
        failedRef.current = true;
        onFailRef.current();
      }
    }, LOAD_TIMEOUT_MS);

    return () => {
      unmountedRef.current = true;
      clearTimers();
      onReadyChangeRef.current(false);
      try {
        player.pause();
      } catch {
        // Ignore if native player already released
      }
    };
  }, [player]);

  const scheduleNextClip = (duration: number) => {
    if (unmountedRef.current || isLive || duration <= 180) return;
    if (clipTimerRef.current) clearTimeout(clipTimerRef.current);
    clipTimerRef.current = setTimeout(() => {
      if (unmountedRef.current || failedRef.current) return;
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: CLIP_FADE_OUT_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true
      }).start(() => {
        if (unmountedRef.current || failedRef.current) return;
        clipIdxRef.current = (clipIdxRef.current + 1) % HIGHLIGHT_RATIOS.length;
        const nextPos = Math.max(
          0,
          Math.floor(duration * HIGHLIGHT_RATIOS[clipIdxRef.current])
        );
        try {
          player.currentTime = nextPos;
          player.play();
        } catch {
          return;
        }
        if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
        settleTimerRef.current = setTimeout(() => {
          if (unmountedRef.current || failedRef.current) return;
          Animated.timing(fadeAnim, {
            toValue: targetOpacityRef.current,
            duration: CLIP_FADE_IN_MS,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true
          }).start();
          scheduleNextClip(duration);
        }, CLIP_SETTLE_MS);
      });
    }, CLIP_PLAY_MS);
  };

  useEventListener(player, "statusChange", ({ status }) => {
    if (unmountedRef.current || failedRef.current) return;
    if (status === "error") {
      clearTimers();
      failedRef.current = true;
      onReadyChangeRef.current(false);
      onFailRef.current();
      return;
    }
    if (status === "readyToPlay" && !readyFiredRef.current) {
      readyFiredRef.current = true;
      if (loadTimerRef.current) {
        clearTimeout(loadTimerRef.current);
        loadTimerRef.current = null;
      }

      let dur = 0;
      try {
        dur = Number(player.duration || 0);
      } catch {
        dur = 0;
      }

      const startHighlight = !isLive && Number.isFinite(dur) && dur > 180;
      if (startHighlight) {
        const firstPos = Math.max(0, Math.floor(dur * HIGHLIGHT_RATIOS[0]));
        try {
          player.currentTime = firstPos;
          player.play();
        } catch {
          // Continue fade-in even if initial seek fails
        }
        settleTimerRef.current = setTimeout(() => {
          if (unmountedRef.current || failedRef.current) return;
          onReadyChangeRef.current(true);
          Animated.timing(fadeAnim, {
            toValue: targetOpacityRef.current,
            duration: CLIP_FADE_IN_MS,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true
          }).start();
          scheduleNextClip(dur);
        }, CLIP_SETTLE_MS);
      } else {
        try {
          player.play();
        } catch {
          // ignore
        }
        onReadyChangeRef.current(true);
        Animated.timing(fadeAnim, {
          toValue: targetOpacityRef.current,
          duration: CLIP_FADE_IN_MS,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true
        }).start();
      }
    }
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { opacity: fadeAnim }]}
    >
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        nativeControls={false}
        surfaceType="textureView"
      />
    </Animated.View>
  );
}

type HeroPreviewPlayerProps = {
  backdropUri?: string;
  backdropHeaders?: Record<string, string>;
  hasWideBackdrop: boolean;
  links: ExtractorLink[];
  isLive: boolean;
  active: boolean;
  muted: boolean;
  onVideoActiveChange?: (playing: boolean) => void;
};

/**
 * Netflix-style ambient hero backdrop:
 * - Immediate silky Ken Burns motion on the poster/backdrop image
 * - Automatically cross-fades into muted highlight clips ("kesitler") from the top working stream
 * - Uses textureView so gradients, back button, poster card, and title render cleanly above video
 * - Immediately releases hardware decoders when hidden, paused, or backgrounded
 */
export function HeroPreviewPlayer({
  backdropUri,
  backdropHeaders,
  hasWideBackdrop,
  links,
  isLive,
  active,
  muted,
  onVideoActiveChange
}: HeroPreviewPlayerProps) {
  const [appForeground, setAppForeground] = useState(
    () => AppState.currentState === "active"
  );
  const [candidateIdx, setCandidateIdx] = useState(0);
  const [videoReady, setVideoReady] = useState(false);

  const kbScale = useRef(new Animated.Value(1)).current;
  const kbShift = useRef(new Animated.Value(0)).current;

  const candidates = useMemo(
    () =>
      links
        .filter(l => l?.url && !isUnsupportedProtocolUrl(l.url))
        .slice(0, MAX_CANDIDATES),
    [links]
  );

  const activeCandidate = active && appForeground ? candidates[candidateIdx] : undefined;

  useEffect(() => {
    setCandidateIdx(0);
    setVideoReady(false);
  }, [candidates[0]?.url]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", nextState => {
      setAppForeground(nextState === "active");
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    onVideoActiveChange?.(videoReady && Boolean(activeCandidate));
  }, [activeCandidate, onVideoActiveChange, videoReady]);

  useEffect(() => {
    if (Platform.isTV || !backdropUri || !active || videoReady) {
      kbScale.setValue(1);
      kbShift.setValue(0);
      return;
    }
    const anim = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(kbScale, {
            toValue: 1.09,
            duration: 14000,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true
          }),
          Animated.timing(kbShift, {
            toValue: -10,
            duration: 14000,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true
          })
        ]),
        Animated.parallel([
          Animated.timing(kbScale, {
            toValue: 1,
            duration: 14000,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true
          }),
          Animated.timing(kbShift, {
            toValue: 0,
            duration: 14000,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true
          })
        ])
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [active, backdropUri, kbScale, kbShift, videoReady]);

  const handleCandidateFail = () => {
    setVideoReady(false);
    setCandidateIdx(prev => prev + 1);
  };

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip]}>
      {backdropUri ? (
        <Animated.Image
          source={{
            uri: backdropUri,
            headers: backdropHeaders
          }}
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: hasWideBackdrop ? 0.85 : 0.48,
              transform: [{ scale: kbScale }, { translateX: kbShift }]
            }
          ]}
          resizeMode="cover"
        />
      ) : null}

      {activeCandidate ? (
        <HeroVideoSurface
          key={activeCandidate.url}
          link={activeCandidate}
          isLive={isLive}
          muted={muted}
          targetOpacity={hasWideBackdrop ? 0.9 : 0.78}
          onReadyChange={setVideoReady}
          onFail={handleCandidateFail}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: {
    overflow: "hidden"
  }
});
