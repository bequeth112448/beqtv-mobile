import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  FlatList,
  Image,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { VideoView, type VideoPlayer } from "expo-video";
import Svg, { Circle, Defs, Line, LinearGradient, Rect, Stop } from "react-native-svg";
import { getCategoryIcon } from "../categoryIcons";
import type { EpisodeItem } from "../cloudstream/types";
import type { Channel } from "../playlist";
import type { SavedPlaylist } from "../playlistStorage";
import { matchesSearchQuery, tokenizeSearchQuery } from "../searchUtils";
import type { StreamContentType } from "../streamHelper";
import { COLORS, RADII, useTheme } from "../theme";
import { ChannelLogo } from "./ChannelLogo";
import { FocusablePressable } from "./FocusablePressable";
import { HomeIcon } from "./HomeIcon";

export type PlaybackSource = {
  id: string;
  title: string;
  subtitle: string;
  url: string;
  isLive: boolean;
  isM3u8?: boolean;
  quality?: string;
  serverName?: string;
  contentType?: StreamContentType;
  headers?: Record<string, string>;
  posterUrl?: string;
  resumeAtSeconds?: number;
  showTitle?: string;
  season?: number;
  episode?: number;
  episodeName?: string;
  episodeData?: string;
  pluginId?: string;
};

type VideoPlayerBarProps = {
  player: VideoPlayer;
  source: PlaybackSource | null;
  availableSources?: PlaybackSource[];
  episodes?: EpisodeItem[];
  playlists: SavedPlaylist[];
  channels: Channel[];
  isFullscreen: boolean;
  drawerOpen: boolean;
  isBuffering: boolean;
  statusHint?: string;
  currentTime: number;
  duration: number;
  hudTimeoutSeconds: number;
  error: string;
  onTogglePlaylist: (playlistId: string) => void;
  onSetDrawerOpen: (open: boolean) => void;
  onSelectChannel: (channel: Channel) => void;
  onSelectSource?: (source: PlaybackSource) => void;
  onSelectEpisode?: (episode: EpisodeItem) => void;
  onEnterPip?: () => void;
  onToggleFullscreen: () => void;
  onGoHome: () => void;
  onRetry: () => void;
  onClose: () => void;
};

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function VideoPlayerBar({
  player,
  source,
  availableSources = [],
  episodes = [],
  playlists,
  channels,
  isFullscreen,
  drawerOpen,
  isBuffering,
  statusHint = "",
  currentTime,
  duration,
  hudTimeoutSeconds,
  error,
  onTogglePlaylist,
  onSetDrawerOpen,
  onSelectChannel,
  onSelectSource,
  onSelectEpisode,
  onEnterPip,
  onToggleFullscreen,
  onGoHome,
  onRetry,
  onClose
}: VideoPlayerBarProps) {
  const theme = useTheme();
  const drawerListRef = useRef<FlatList<Channel>>(null);
  const videoViewRef = useRef<VideoView>(null);
  const [hudVisible, setHudVisible] = useState(false);

  const handleTriggerPip = async () => {
    try {
      if (videoViewRef.current && source?.url) {
        await videoViewRef.current.startPictureInPicture();
        return;
      }
    } catch {
      // System PiP unavailable on this build/device
    }
    setZapPillText("Sistem PiP bu cihazda veya sürümde desteklenmiyor");
    if (zapTimerRef.current) clearTimeout(zapTimerRef.current);
    zapTimerRef.current = setTimeout(() => setZapPillText(""), 2400);
  };
  const [zapPillText, setZapPillText] = useState("");
  const [seekBadge, setSeekBadge] = useState<{ direction: "back" | "forward"; text: string } | null>(null);
  const [drawerCategory, setDrawerCategory] = useState("Tümü");
  const [drawerSearchVisible, setDrawerSearchVisible] = useState(false);
  const [drawerSearchQuery, setDrawerSearchQuery] = useState("");
  const [pickerMode, setPickerMode] = useState<"none" | "playlist" | "category">("none");
  const [sourcePickerVisible, setSourcePickerVisible] = useState(false);
  const [episodePickerVisible, setEpisodePickerVisible] = useState(false);
  const [episodeSeasonFilter, setEpisodeSeasonFilter] = useState<number | "all">("all");
  const [steppingEdge, setSteppingEdge] = useState(false);

  const episodeSeasons = useMemo(() => {
    const s = new Set<number>();
    for (const ep of episodes) {
      if (typeof ep.season === "number") s.add(ep.season);
    }
    return Array.from(s).sort((a, b) => a - b);
  }, [episodes]);

  const filteredModalEpisodes = useMemo(() => {
    if (episodeSeasonFilter === "all" || episodeSeasons.length <= 1) return episodes;
    return episodes.filter(ep => ep.season === episodeSeasonFilter);
  }, [episodeSeasonFilter, episodeSeasons.length, episodes]);

  const nextEpisode = useMemo(() => {
    if (!source?.episodeData || episodes.length < 2) return null;
    const idx = episodes.findIndex(ep => ep.data === source.episodeData);
    if (idx >= 0 && idx + 1 < episodes.length) return episodes[idx + 1];
    return null;
  }, [episodes, source?.episodeData]);
  const [isPaused, setIsPaused] = useState(false);
  const [trackWidth, setTrackWidth] = useState(0);
  const [centerWidth, setCenterWidth] = useState(0);
  const [isSeeking, setIsSeeking] = useState(false);
  const [seekPreviewTime, setSeekPreviewTime] = useState(0);
  const livePulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!source?.isLive) {
      livePulse.setValue(1);
      return;
    }
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(livePulse, {
          toValue: 0.35,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true
        }),
        Animated.timing(livePulse, {
          toValue: 1,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true
        })
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [livePulse, source?.isLive]);

  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const zapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seekBadgeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const singleTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTapRef = useRef<{ time: number; side: "left" | "right" }>({
    time: 0,
    side: "right"
  });
  const drawerOpenRef = useRef(drawerOpen);
  drawerOpenRef.current = drawerOpen;
  const prevDrawerOpenRef = useRef(false);
  const hudVisibleRef = useRef(hudVisible);
  hudVisibleRef.current = hudVisible;
  const isSeekingRef = useRef(isSeeking);
  isSeekingRef.current = isSeeking;
  const trackWidthRef = useRef(trackWidth);
  trackWidthRef.current = trackWidth;
  const durationRef = useRef(duration);
  durationRef.current = duration;
  const seekStartXRef = useRef(0);
  const seekPreviewRef = useRef(0);

  const drawerCategories = useMemo(
    () => ["Tümü", ...Array.from(new Set(channels.map(c => c.category)))],
    [channels]
  );

  const drawerChannels = useMemo(() => {
    const tokens = tokenizeSearchQuery(drawerSearchQuery);
    return channels.filter(
      c =>
        (drawerCategory === "Tümü" || c.category === drawerCategory) &&
        (tokens.length === 0 || matchesSearchQuery(c.name, drawerSearchQuery, tokens))
    );
  }, [channels, drawerCategory, drawerSearchQuery]);

  useEffect(() => {
    const justOpened = drawerOpen && !prevDrawerOpenRef.current;
    prevDrawerOpenRef.current = drawerOpen;

    if (!justOpened || !source) return;

    const inCurrentCategory = drawerChannels.some(c => c.id === source.id);
    if (!inCurrentCategory && drawerCategory !== "Tümü") {
      setDrawerCategory("Tümü");
      const allIndex = channels.findIndex(c => c.id === source.id);
      if (allIndex >= 0) {
        const timer = setTimeout(() => {
          try {
            drawerListRef.current?.scrollToIndex({
              index: allIndex,
              animated: false,
              viewPosition: 0.35
            });
          } catch {
            // Ignore if list not yet measured
          }
        }, 60);
        return () => clearTimeout(timer);
      }
      return;
    }

    const activeIndex = drawerChannels.findIndex(c => c.id === source.id);
    if (activeIndex >= 0) {
      const timer = setTimeout(() => {
        try {
          drawerListRef.current?.scrollToIndex({
            index: activeIndex,
            animated: false,
            viewPosition: 0.35
          });
        } catch {
          // Ignore if list not yet measured
        }
      }, 40);
      return () => clearTimeout(timer);
    }
  }, [drawerOpen, source?.id, drawerCategory, drawerChannels, channels]);

  function clearHideTimer() {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }

  function clearZapTimer() {
    if (zapTimerRef.current) {
      clearTimeout(zapTimerRef.current);
      zapTimerRef.current = null;
    }
  }

  function clearSeekBadgeTimer() {
    if (seekBadgeTimerRef.current) {
      clearTimeout(seekBadgeTimerRef.current);
      seekBadgeTimerRef.current = null;
    }
  }

  function showSeekBadgeBriefly(direction: "back" | "forward", text: string) {
    clearSeekBadgeTimer();
    setSeekBadge({ direction, text });
    seekBadgeTimerRef.current = setTimeout(() => {
      setSeekBadge(null);
    }, 1400);
  }

  function showHudTemporarily() {
    clearHideTimer();
    clearZapTimer();
    setZapPillText("");
    setHudVisible(true);
    hideTimerRef.current = setTimeout(() => {
      setHudVisible(false);
    }, hudTimeoutSeconds * 1000);
  }

  function showZapPillBriefly(label: string) {
    clearZapTimer();
    setZapPillText(label);
    zapTimerRef.current = setTimeout(() => {
      setZapPillText("");
    }, 2000);
  }

  function toggleHud() {
    if (hudVisible) {
      clearHideTimer();
      setHudVisible(false);
    } else {
      showHudTemporarily();
    }
  }

  function openDrawer() {
    clearHideTimer();
    clearZapTimer();
    setHudVisible(false);
    setZapPillText("");
    onSetDrawerOpen(true);
  }

  function closeDrawer() {
    onSetDrawerOpen(false);
  }

  useEffect(() => {
    if (!isFullscreen) {
      clearHideTimer();
      clearZapTimer();
      clearSeekBadgeTimer();
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      setHudVisible(false);
      setZapPillText("");
      setSeekBadge(null);
      setPickerMode("none");
      setDrawerSearchVisible(false);
      setDrawerSearchQuery("");
      onSetDrawerOpen(false);
    }
    return () => {
      clearHideTimer();
      clearZapTimer();
      clearSeekBadgeTimer();
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
    };
  }, [isFullscreen]);

  useEffect(() => {
    setIsPaused(false);
  }, [source?.id]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) =>
          !isSeekingRef.current &&
          Math.abs(gesture.dx) > 18 &&
          Math.abs(gesture.dx) > Math.abs(gesture.dy),
        onPanResponderRelease: (_, gesture) => {
          if (gesture.dx > 48 && channels.length > 0) {
            openDrawer();
          } else if (gesture.dx < -48 && drawerOpenRef.current) {
            closeDrawer();
          }
        }
      }),
    [channels.length]
  );

  function handleTogglePlay() {
    try {
      if (isPaused) {
        player.play();
        setIsPaused(false);
      } else {
        player.pause();
        setIsPaused(true);
      }
    } catch {
      // Ignore if player is not ready
    }
    if (isFullscreen) {
      showHudTemporarily();
    }
  }

  function handleStepChannel(direction: -1 | 1, viaZap = false) {
    if (channels.length === 0 || !source) return;
    const currentIndex = channels.findIndex(c => c.id === source.id);
    const nextIndex =
      currentIndex === -1
        ? 0
        : (currentIndex + direction + channels.length) % channels.length;
    const nextChannel = channels[nextIndex];
    onSelectChannel(nextChannel);

    if (viaZap) {
      setSteppingEdge(true);
      requestAnimationFrame(() => setSteppingEdge(false));
      showZapPillBriefly(nextChannel.name);
    } else if (isFullscreen) {
      showHudTemporarily();
    }
  }

  function handleSeek(seconds: number, viaEdge = false) {
    try {
      player.seekBy(seconds);
      if (viaEdge) {
        setSteppingEdge(true);
        requestAnimationFrame(() => setSteppingEdge(false));
        showSeekBadgeBriefly(
          seconds < 0 ? "back" : "forward",
          seconds < 0 ? `${Math.abs(seconds)} sn geri` : `${seconds} sn ileri`
        );
      } else if (isFullscreen) {
        showHudTemporarily();
      }
    } catch {
      // Ignore if stream does not support seeking
    }
  }

  function handleCenterPress(locationX?: number) {
    const now = Date.now();
    const isTouchTap = typeof locationX === "number" && centerWidth > 0;
    const side: "left" | "right" =
      isTouchTap && locationX < centerWidth / 2 ? "left" : "right";

    if (
      isTouchTap &&
      now - lastTapRef.current.time < 280 &&
      lastTapRef.current.side === side
    ) {
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      lastTapRef.current.time = 0;
      handleSeek(side === "left" ? -15 : 15, true);
      return;
    }

    lastTapRef.current = { time: now, side };
    if (singleTapTimerRef.current) {
      clearTimeout(singleTapTimerRef.current);
    }
    singleTapTimerRef.current = setTimeout(() => {
      singleTapTimerRef.current = null;
      toggleHud();
    }, 240);
  }

  const hasDuration = Number.isFinite(duration) && duration > 0;
  const displayedTime = isSeeking ? seekPreviewTime : currentTime;
  const progressRatio = hasDuration
    ? Math.max(0, Math.min(1, displayedTime / duration))
    : 1;

  const seekPanResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () =>
          Number.isFinite(durationRef.current) && durationRef.current > 0,
        onStartShouldSetPanResponderCapture: () =>
          Number.isFinite(durationRef.current) && durationRef.current > 0,
        onMoveShouldSetPanResponder: () =>
          Number.isFinite(durationRef.current) && durationRef.current > 0,
        onMoveShouldSetPanResponderCapture: () =>
          Number.isFinite(durationRef.current) && durationRef.current > 0,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: e => {
          const w = trackWidthRef.current;
          const dur = durationRef.current;
          if (w <= 0 || dur <= 0) return;
          clearHideTimer();
          const x = Math.max(0, Math.min(w, e.nativeEvent.locationX));
          seekStartXRef.current = x;
          const targetTime = (x / w) * dur;
          seekPreviewRef.current = targetTime;
          setSeekPreviewTime(targetTime);
          setIsSeeking(true);
        },
        onPanResponderMove: (_, gesture) => {
          const w = trackWidthRef.current;
          const dur = durationRef.current;
          if (w <= 0 || dur <= 0) return;
          const x = Math.max(0, Math.min(w, seekStartXRef.current + gesture.dx));
          const targetTime = (x / w) * dur;
          seekPreviewRef.current = targetTime;
          setSeekPreviewTime(targetTime);
        },
        onPanResponderRelease: () => {
          const target = seekPreviewRef.current;
          setIsSeeking(false);
          try {
            player.currentTime = target;
          } catch {
            // Ignore if seek fails
          }
          showHudTemporarily();
        },
        onPanResponderTerminate: () => {
          setIsSeeking(false);
          showHudTemporarily();
        }
      }),
    [player]
  );

  if (!source) {
    return null;
  }

  if (isFullscreen) {
    return (
      <View style={styles.fullscreenRoot} {...panResponder.panHandlers}>
        <StatusBar barStyle="light-content" hidden />

        {source.url ? (
          <VideoView
            key={source.url}
            ref={videoViewRef}
            player={player}
            style={styles.fullscreenVideo}
            contentFit="contain"
            nativeControls={false}
            allowsPictureInPicture
            startsPictureInPictureAutomatically
            fullscreenOptions={{ enable: false }}
          />
        ) : null}

        {/* Blurred Atmospheric Backdrop while resolving / buffering (prevents ghost frame) */}
        {(!source.url || isBuffering) && !error && (
          <View pointerEvents="none" style={styles.blurredBackdropWrap}>
            {source.posterUrl ? (
              <Image
                source={{ uri: source.posterUrl }}
                style={styles.blurredBackdropImage}
                resizeMode="cover"
                blurRadius={28}
              />
            ) : (
              <Svg
                width="100%"
                height="100%"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                style={styles.blurredBackdropImage}
              >
                <Defs>
                  <LinearGradient id="beqBg" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0%" stopColor={theme.surfaceElevated} stopOpacity="1" />
                    <Stop offset="55%" stopColor="#070a12" stopOpacity="1" />
                    <Stop offset="100%" stopColor={theme.active} stopOpacity="0.95" />
                  </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="100" height="100" fill="url(#beqBg)" />
                <Circle cx="78" cy="24" r="32" fill={theme.accent} opacity="0.16" />
                <Circle cx="20" cy="82" r="28" fill={theme.accent} opacity="0.1" />
              </Svg>
            )}
            <View style={styles.blurredBackdropScrim} />
          </View>
        )}

        {/* D-Pad Up/Down (channel zap) & Left/Right (seek -10s/+10s) when controls & drawer are closed */}
        {!drawerOpen && !hudVisible && !steppingEdge && (
          <>
            {channels.length > 0 && (
              <>
                <Pressable
                  focusable
                  accessibilityLabel="Önceki kanal"
                  onFocus={() => handleStepChannel(-1, true)}
                  style={styles.topEdgeTrigger}
                />
                <Pressable
                  focusable
                  accessibilityLabel="Sonraki kanal"
                  onFocus={() => handleStepChannel(1, true)}
                  style={styles.bottomEdgeTrigger}
                />
              </>
            )}
            <Pressable
              focusable
              accessibilityLabel="15 saniye geri sar"
              onFocus={() => handleSeek(-15, true)}
              style={styles.leftEdgeTrigger}
            />
            <Pressable
              focusable
              accessibilityLabel="15 saniye ileri sar"
              onFocus={() => handleSeek(15, true)}
              style={styles.rightEdgeTrigger}
            />
          </>
        )}

        {/* Center tap (double-tap left/right = -15s/+15s) / TV OK button (single press = toggle controls) */}
        {!drawerOpen && (
          <Pressable
            focusable
            hasTVPreferredFocus={!hudVisible && !drawerOpen}
            accessibilityLabel="Oynatıcı kontrollerini göster veya gizle"
            onLayout={e => setCenterWidth(e.nativeEvent.layout.width)}
            onPress={e => handleCenterPress(e.nativeEvent?.locationX)}
            style={styles.centerTapLayer}
          />
        )}

        {/* Brief pill when zapping channels or seeking with Left/Right */}
        {!!zapPillText && !hudVisible && !drawerOpen && (
          <View pointerEvents="none" style={styles.zapPillContainer}>
            <View style={styles.fullscreenTitlePill}>
              <View style={[styles.statusDot, !source.isLive && styles.vodDot]} />
              <Text numberOfLines={1} style={styles.fullscreenTitle}>
                {zapPillText}
              </Text>
            </View>
          </View>
        )}

        {/* Big Centered Seek Time Overlay while dragging the progress dot or seeking 15s */}
        {isSeeking && hasDuration && (
          <View pointerEvents="none" style={styles.bigSeekOverlay}>
            <View style={styles.bigSeekBox}>
              <Text style={styles.bigSeekTime}>{formatTime(seekPreviewTime)}</Text>
              <Text style={styles.bigSeekTotal}>/ {formatTime(duration)}</Text>
            </View>
          </View>
        )}

        {seekBadge && !isSeeking && (
          <View pointerEvents="none" style={styles.bigSeekOverlay}>
            <View style={styles.bigSeekActionBox}>
              <View style={styles.bigSeekCircle}>
                <Text style={styles.bigSeekSymbol}>
                  {seekBadge.direction === "back" ? "↺" : "↻"}
                </Text>
              </View>
              <Text style={styles.bigSeekActionText}>{seekBadge.text}</Text>
            </View>
          </View>
        )}

        {/* Auto-hiding Player Controls (shown on tap or TV OK press) */}
        {hudVisible && !drawerOpen && (
          <View pointerEvents="box-none" style={styles.fullscreenOverlay}>
            <View style={styles.fullscreenTopBar}>
              <View style={styles.fullscreenTopLeft}>
                <FocusablePressable
                  accessibilityLabel="Ana sayfaya dön"
                  onPress={onGoHome}
                  style={[
                    styles.homeIconBtn,
                    {
                      backgroundColor: "rgba(7, 9, 14, 0.78)",
                      borderColor: "rgba(255, 255, 255, 0.16)"
                    }
                  ]}
                >
                  <HomeIcon size={18} color={COLORS.text} />
                </FocusablePressable>

                <View style={styles.fullscreenTitlePill}>
                  <Animated.View
                    style={[
                      styles.statusDot,
                      {
                        backgroundColor: theme.accent,
                        opacity: source.isLive ? livePulse : 1
                      }
                    ]}
                  />
                  <Text numberOfLines={1} style={styles.fullscreenTitle}>
                    {source.title}
                  </Text>
                </View>
              </View>

              <View style={styles.fullscreenTopActions}>
                {nextEpisode && onSelectEpisode && (
                  <FocusablePressable
                    accessibilityLabel="Sonraki bölüm"
                    onPress={() => {
                      clearHideTimer();
                      onSelectEpisode(nextEpisode);
                    }}
                    style={[
                      styles.hudPillBtn,
                      {
                        borderColor: theme.accent,
                        backgroundColor: theme.accent
                      }
                    ]}
                  >
                    <Text style={[styles.hudPillText, { color: COLORS.background }]}>
                      Sonraki ⏭
                    </Text>
                  </FocusablePressable>
                )}
                {source.url ? (
                  <FocusablePressable
                    accessibilityLabel="Sistem PiP moduna geç"
                    onPress={() => {
                      clearHideTimer();
                      void handleTriggerPip();
                    }}
                    style={styles.hudPillBtn}
                  >
                    <Text style={styles.hudPillText}>⧉ PiP</Text>
                  </FocusablePressable>
                ) : null}
                {episodes.length > 0 && onSelectEpisode && (
                  <FocusablePressable
                    accessibilityLabel="Bölüm seç"
                    onPress={() => {
                      clearHideTimer();
                      setEpisodeSeasonFilter(
                        typeof source.season === "number" ? source.season : "all"
                      );
                      setEpisodePickerVisible(true);
                    }}
                    style={[
                      styles.hudPillBtn,
                      { borderColor: theme.accentBorder, backgroundColor: "rgba(10, 14, 22, 0.85)" }
                    ]}
                  >
                    <Text style={[styles.hudPillText, { color: theme.accent }]}>
                      ≡ Bölümler ({episodes.length})
                    </Text>
                  </FocusablePressable>
                )}
                {availableSources.length > 1 && onSelectSource && (
                  <FocusablePressable
                    accessibilityLabel="Kaynak değiştir"
                    onPress={() => {
                      clearHideTimer();
                      setSourcePickerVisible(true);
                    }}
                    style={[
                      styles.hudPillBtn,
                      { borderColor: theme.accentBorder, backgroundColor: "rgba(10, 14, 22, 0.85)" }
                    ]}
                  >
                    <Text style={[styles.hudPillText, { color: theme.accent }]}>
                      ⚙ Kaynak ({availableSources.length})
                    </Text>
                  </FocusablePressable>
                )}
                {channels.length > 0 && (
                  <FocusablePressable
                    accessibilityLabel="Kanal listesi"
                    onPress={openDrawer}
                    style={styles.hudPillBtn}
                  >
                    <Text style={styles.hudPillText}>☰ Kanallar</Text>
                  </FocusablePressable>
                )}
              </View>
            </View>

            <View style={styles.fullscreenBottomRow}>
              {/* Left-pinned Playback Buttons */}
              <View style={styles.fullscreenBottomBar}>
                {channels.length > 1 && (
                  <FocusablePressable
                    accessibilityLabel="Önceki kanal"
                    onPress={() => handleStepChannel(-1)}
                    style={styles.ctrlBtn}
                  >
                    <Text style={styles.ctrlBtnText}>⏮</Text>
                  </FocusablePressable>
                )}

                {!source.isLive && (
                  <FocusablePressable
                    accessibilityLabel="15 saniye geri"
                    onPress={() => handleSeek(-15)}
                    style={styles.ctrlBtn}
                  >
                    <Text style={styles.ctrlBtnSmall}>-15s</Text>
                  </FocusablePressable>
                )}

                <FocusablePressable
                  hasTVPreferredFocus={hudVisible}
                  accessibilityLabel={isPaused ? "Oynat" : "Duraklat"}
                  onPress={handleTogglePlay}
                  style={[styles.ctrlBtn, styles.ctrlPlayBtn, { backgroundColor: theme.accent }]}
                >
                  <Text style={styles.ctrlPlayText}>{isPaused ? "▶" : "Ⅱ"}</Text>
                </FocusablePressable>

                {!source.isLive && (
                  <FocusablePressable
                    accessibilityLabel="15 saniye ileri"
                    onPress={() => handleSeek(15)}
                    style={styles.ctrlBtn}
                  >
                    <Text style={styles.ctrlBtnSmall}>+15s</Text>
                  </FocusablePressable>
                )}

                {channels.length > 1 && (
                  <FocusablePressable
                    accessibilityLabel="Sonraki kanal"
                    onPress={() => handleStepChannel(1)}
                    style={styles.ctrlBtn}
                  >
                    <Text style={styles.ctrlBtnText}>⏭</Text>
                  </FocusablePressable>
                )}
              </View>

              {/* Progress & Draggable Seek Bar right next to the buttons */}
              <View style={styles.progressRow}>
                <Text style={styles.timeLabel}>
                  {hasDuration ? formatTime(displayedTime) : "● CANLI"}
                </Text>

                <View
                  onLayout={e => setTrackWidth(e.nativeEvent.layout.width)}
                  {...seekPanResponder.panHandlers}
                  style={styles.progressTrackHit}
                >
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          backgroundColor: theme.accent,
                          width: `${Math.round(progressRatio * 100)}%`
                        }
                      ]}
                    />
                  </View>
                  <View
                    style={[
                      styles.progressThumb,
                      { backgroundColor: theme.accent },
                      isSeeking && styles.progressThumbActive,
                      { left: `${Math.round(progressRatio * 100)}%` }
                    ]}
                  />
                </View>

                <Text style={styles.timeLabel}>
                  {hasDuration ? formatTime(duration) : formatTime(currentTime)}
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* Left Side Compact Channel Drawer with Category Selector */}
        {drawerOpen && (
          <View style={styles.drawerBackdrop}>
            <View style={styles.drawerPanel}>
              <View style={styles.drawerHeader}>
                <Text style={styles.drawerTitle}>Kanallar ({drawerChannels.length})</Text>
                <View style={styles.drawerHeaderActions}>
                  <FocusablePressable
                    accessibilityLabel="Kanal ara"
                    onPress={() => {
                      if (drawerSearchVisible) {
                        setDrawerSearchVisible(false);
                        setDrawerSearchQuery("");
                      } else {
                        setDrawerSearchVisible(true);
                      }
                    }}
                    style={[
                      styles.drawerCloseBtn,
                      drawerSearchVisible && {
                        backgroundColor: theme.active,
                        borderColor: theme.accentBorder,
                        borderWidth: 1
                      }
                    ]}
                  >
                    <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
                      <Circle
                        cx="11"
                        cy="11"
                        r="7"
                        stroke={drawerSearchVisible ? theme.accent : COLORS.text}
                        strokeWidth="2.2"
                      />
                      <Line
                        x1="16.5"
                        y1="16.5"
                        x2="21"
                        y2="21"
                        stroke={drawerSearchVisible ? theme.accent : COLORS.text}
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                    </Svg>
                  </FocusablePressable>
                  <FocusablePressable
                    accessibilityLabel="Kanal listesini kapat"
                    onPress={closeDrawer}
                    style={styles.drawerCloseBtn}
                  >
                    <Text style={styles.drawerCloseText}>×</Text>
                  </FocusablePressable>
                </View>
              </View>

              {drawerSearchVisible && (
                <View style={[styles.drawerSearchBox, { backgroundColor: theme.card }]}>
                  <TextInput
                    autoFocus
                    value={drawerSearchQuery}
                    onChangeText={setDrawerSearchQuery}
                    placeholder="Kanal ara…"
                    placeholderTextColor={COLORS.muted}
                    returnKeyType="search"
                    style={styles.drawerSearchInput}
                  />
                  {!!drawerSearchQuery && (
                    <Pressable onPress={() => setDrawerSearchQuery("")}>
                      <Text style={styles.drawerSearchClear}>×</Text>
                    </Pressable>
                  )}
                </View>
              )}

              {/* Minimal 2-Button Filter Bar (opens clean TV-friendly Popups) */}
              <View style={styles.drawerFilterBar}>
                {playlists.length > 0 && (
                  <FocusablePressable
                    onPress={() => setPickerMode("playlist")}
                    style={[
                      styles.drawerFilterBtn,
                      { backgroundColor: theme.card, borderColor: COLORS.borderStrong }
                    ]}
                  >
                    <Text numberOfLines={1} style={styles.drawerFilterText}>
                      📁{" "}
                      {playlists.filter(p => p.enabled).length === 1
                        ? playlists.find(p => p.enabled)?.name
                        : `${playlists.filter(p => p.enabled).length} Liste`}
                    </Text>
                    <Text style={[styles.drawerFilterArrow, { color: theme.accent }]}>▾</Text>
                  </FocusablePressable>
                )}

                {drawerCategories.length > 1 && (
                  <FocusablePressable
                    onPress={() => setPickerMode("category")}
                    style={[
                      styles.drawerFilterBtn,
                      { backgroundColor: theme.card, borderColor: COLORS.borderStrong }
                    ]}
                  >
                    <Text numberOfLines={1} style={styles.drawerFilterText}>
                      {getCategoryIcon(drawerCategory)} {drawerCategory}
                    </Text>
                    <Text style={[styles.drawerFilterArrow, { color: theme.accent }]}>▾</Text>
                  </FocusablePressable>
                )}
              </View>

              <FlatList
                ref={drawerListRef}
                data={drawerChannels}
                keyExtractor={item => item.id}
                showsVerticalScrollIndicator={false}
                initialNumToRender={12}
                maxToRenderPerBatch={8}
                windowSize={5}
                removeClippedSubviews
                getItemLayout={(_, index) => ({
                  length: 58,
                  offset: 58 * index,
                  index
                })}
                onScrollToIndexFailed={() => {}}
                contentContainerStyle={styles.drawerList}
                renderItem={({ item }) => {
                  const active = item.id === source.id;
                  return (
                    <FocusablePressable
                      hasTVPreferredFocus={active}
                      onPress={() => {
                        onSelectChannel(item);
                        closeDrawer();
                      }}
                      style={[
                        styles.drawerRow,
                        active && {
                          backgroundColor: theme.active,
                          borderColor: theme.activeBorder
                        }
                      ]}
                    >
                      <ChannelLogo uri={item.logo} name={item.name} selected={active} size={32} />
                      <View style={styles.drawerRowText}>
                        <Text
                          numberOfLines={1}
                          style={[styles.drawerChannelName, active && { color: theme.accent }]}
                        >
                          {item.name}
                        </Text>
                        <Text numberOfLines={1} style={styles.drawerChannelCat}>
                          {item.category}
                        </Text>
                      </View>
                    </FocusablePressable>
                  );
                }}
              />
            </View>

            <Pressable
              focusable
              accessibilityLabel="Kanal listesini kapat"
              onFocus={closeDrawer}
              onPress={closeDrawer}
              style={styles.drawerDismissArea}
            />

            {/* TV & Mobile Friendly Popup Picker for M3U Lists or Categories */}
            <Modal
              visible={pickerMode !== "none"}
              transparent
              animationType="fade"
              onRequestClose={() => setPickerMode("none")}
            >
              <View style={styles.pickerBackdrop}>
                <View
                  style={[
                    styles.pickerCard,
                    { backgroundColor: theme.surfaceElevated, borderColor: COLORS.borderStrong }
                  ]}
                >
                  <View style={styles.pickerHeader}>
                    <Text style={styles.pickerTitle}>
                      {pickerMode === "playlist" ? "M3U Listeleri" : "Kategoriler"}
                    </Text>
                    <FocusablePressable
                      onPress={() => setPickerMode("none")}
                      style={styles.drawerCloseBtn}
                    >
                      <Text style={styles.drawerCloseText}>×</Text>
                    </FocusablePressable>
                  </View>

                  <ScrollView contentContainerStyle={styles.pickerList}>
                    {pickerMode === "playlist"
                      ? playlists.map(pl => (
                          <FocusablePressable
                            key={pl.id}
                            hasTVPreferredFocus={pl.enabled}
                            onPress={() => onTogglePlaylist(pl.id)}
                            style={[
                              styles.pickerRow,
                              { backgroundColor: theme.card },
                              pl.enabled && {
                                backgroundColor: theme.active,
                                borderColor: theme.accentBorder
                              }
                            ]}
                          >
                            <View
                              style={[
                                styles.pickerCheck,
                                pl.enabled && {
                                  backgroundColor: theme.accent,
                                  borderColor: theme.accent
                                }
                              ]}
                            >
                              {pl.enabled && <Text style={styles.pickerCheckMark}>✓</Text>}
                            </View>
                            <Text style={styles.pickerRowText}>
                              {pl.name} ({pl.channels.length} kanal)
                            </Text>
                          </FocusablePressable>
                        ))
                      : drawerCategories.map(cat => {
                          const activeCat = drawerCategory === cat;
                          return (
                            <FocusablePressable
                              key={cat}
                              hasTVPreferredFocus={activeCat}
                              onPress={() => {
                                setDrawerCategory(cat);
                                setPickerMode("none");
                              }}
                              style={[
                                styles.pickerRow,
                                { backgroundColor: theme.card },
                                activeCat && {
                                  backgroundColor: theme.active,
                                  borderColor: theme.accentBorder
                                }
                              ]}
                            >
                              <Text
                                style={[
                                  styles.pickerRowText,
                                  activeCat && { color: theme.accent, fontWeight: "800" }
                                ]}
                              >
                                {getCategoryIcon(cat)}  {cat}
                              </Text>
                            </FocusablePressable>
                          );
                        })}
                  </ScrollView>
                </View>
              </View>
            </Modal>
          </View>
        )}

        {isBuffering && !error && (
          <View pointerEvents="none" style={styles.bufferingOverlay}>
            <ActivityIndicator color={theme.accent} size="large" />
            {!!statusHint && (
              <Text style={styles.statusHintText}>{statusHint}</Text>
            )}
          </View>
        )}

        {!!error && (
          <View pointerEvents="box-none" style={styles.errorOverlay}>
            <View style={styles.errorCard}>
              <Text style={styles.errorTitle}>Yayın açılamadı</Text>
              <Text numberOfLines={3} style={styles.errorMsg}>
                {error}
              </Text>
              <View style={styles.errorActionRow}>
                <FocusablePressable
                  onPress={onRetry}
                  style={[styles.retryBtn, { backgroundColor: theme.accent }]}
                >
                  <Text style={styles.retryBtnText}>Tekrar Dene</Text>
                </FocusablePressable>
                {availableSources.length > 1 && onSelectSource && (
                  <FocusablePressable
                    onPress={() => setSourcePickerVisible(true)}
                    style={[
                      styles.retryBtn,
                      {
                        backgroundColor: theme.card,
                        borderWidth: 1,
                        borderColor: theme.accentBorder
                      }
                    ]}
                  >
                    <Text style={[styles.retryBtnText, { color: theme.accent }]}>
                      Kaynak Değiştir
                    </Text>
                  </FocusablePressable>
                )}
              </View>
            </View>
          </View>
        )}

        {/* Fullscreen Source Picker Modal */}
        <Modal
          transparent
          animationType="fade"
          visible={sourcePickerVisible}
          onRequestClose={() => setSourcePickerVisible(false)}
        >
          <View style={styles.pickerBackdrop}>
            <View
              style={[
                styles.pickerCard,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.accentBorder
                }
              ]}
            >
              <View style={styles.pickerHeader}>
                <Text style={styles.pickerTitle}>
                  Kaynak Seç ({availableSources.length})
                </Text>
                <FocusablePressable
                  onPress={() => setSourcePickerVisible(false)}
                  style={styles.drawerCloseBtn}
                >
                  <Text style={styles.drawerCloseText}>×</Text>
                </FocusablePressable>
              </View>
              <ScrollView contentContainerStyle={styles.pickerList}>
                {availableSources.map((item, idx) => {
                  const active = item.url === source.url;
                  return (
                    <FocusablePressable
                      key={`${item.id}-${idx}`}
                      hasTVPreferredFocus={active}
                      onPress={() => {
                        setSourcePickerVisible(false);
                        onSelectSource?.(item);
                      }}
                      style={[
                        styles.pickerRow,
                        { backgroundColor: theme.card },
                        active && {
                          backgroundColor: theme.active,
                          borderColor: theme.accentBorder
                        }
                      ]}
                    >
                      <View
                        style={[
                          styles.pickerCheck,
                          active && {
                            backgroundColor: theme.accent,
                            borderColor: theme.accent
                          }
                        ]}
                      >
                        {active && <Text style={styles.pickerCheckMark}>✓</Text>}
                      </View>
                      <View style={styles.sourceOptionCopy}>
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.pickerRowText,
                            active && { color: theme.accent, fontWeight: "800" }
                          ]}
                        >
                          {item.serverName || item.subtitle || `Kaynak ${idx + 1}`}
                        </Text>
                        <Text numberOfLines={1} style={styles.sourceOptionMeta}>
                          {item.quality ? `${item.quality} • ` : ""}
                          {item.isM3u8 ? "HLS" : item.contentType ? item.contentType.toUpperCase() : "Otomatik"}
                        </Text>
                      </View>
                    </FocusablePressable>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* Fullscreen Episode Picker Modal */}
        <Modal
          transparent
          animationType="fade"
          visible={episodePickerVisible}
          onRequestClose={() => setEpisodePickerVisible(false)}
        >
          <View style={styles.pickerBackdrop}>
            <View
              style={[
                styles.pickerCard,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.accentBorder
                }
              ]}
            >
              <View style={styles.pickerHeader}>
                <Text style={styles.pickerTitle}>
                  Bölümler ({filteredModalEpisodes.length})
                </Text>
                <FocusablePressable
                  onPress={() => setEpisodePickerVisible(false)}
                  style={styles.drawerCloseBtn}
                >
                  <Text style={styles.drawerCloseText}>×</Text>
                </FocusablePressable>
              </View>
              {episodeSeasons.length > 1 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 6, paddingBottom: 6 }}
                >
                  {episodeSeasons.map(s => {
                    const active = episodeSeasonFilter === s;
                    return (
                      <FocusablePressable
                        key={`ep-season-${s}`}
                        onPress={() => setEpisodeSeasonFilter(s)}
                        style={[
                          styles.hudPillBtn,
                          {
                            backgroundColor: active ? theme.active : theme.card,
                            borderColor: active ? theme.accent : COLORS.border
                          }
                        ]}
                      >
                        <Text
                          style={[
                            styles.hudPillText,
                            active && { color: theme.accent }
                          ]}
                        >
                          Sezon {s}
                        </Text>
                      </FocusablePressable>
                    );
                  })}
                </ScrollView>
              )}
              <ScrollView contentContainerStyle={styles.pickerList}>
                {filteredModalEpisodes.map((ep, idx) => {
                  const active = source.episodeData === ep.data;
                  return (
                    <FocusablePressable
                      key={`${ep.data}-${idx}`}
                      hasTVPreferredFocus={active}
                      onPress={() => {
                        setEpisodePickerVisible(false);
                        onSelectEpisode?.(ep);
                      }}
                      style={[
                        styles.pickerRow,
                        { backgroundColor: theme.card },
                        active && {
                          backgroundColor: theme.active,
                          borderColor: theme.accentBorder
                        }
                      ]}
                    >
                      <View style={styles.sourceOptionCopy}>
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.pickerRowText,
                            active && { color: theme.accent, fontWeight: "800" }
                          ]}
                        >
                          {typeof ep.season === "number" ? `S${ep.season} ` : ""}
                          {typeof ep.episode === "number" ? `B${ep.episode} • ` : ""}
                          {ep.name}
                        </Text>
                      </View>
                      {active && (
                        <Text style={[styles.pickerCheckMark, { color: theme.accent }]}>
                          ▶
                        </Text>
                      )}
                    </FocusablePressable>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        </Modal>
      </View>
    );
  }

  return (
    <View style={styles.inlineContainer}>
      <Pressable onPress={onToggleFullscreen} style={styles.inlineVideoBox}>
        {source.url ? (
          <VideoView
            key={source.url}
            ref={videoViewRef}
            player={player}
            style={styles.inlineVideo}
            contentFit="contain"
            nativeControls={false}
            allowsPictureInPicture
            startsPictureInPictureAutomatically
            fullscreenOptions={{ enable: false }}
          />
        ) : null}

        {(!source.url || isBuffering) && !error && (
          <View pointerEvents="none" style={styles.blurredBackdropWrap}>
            {source.posterUrl ? (
              <Image
                source={{ uri: source.posterUrl }}
                style={styles.blurredBackdropImage}
                resizeMode="cover"
                blurRadius={24}
              />
            ) : (
              <Svg
                width="100%"
                height="100%"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                style={styles.blurredBackdropImage}
              >
                <Defs>
                  <LinearGradient id="beqBgInl" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0%" stopColor={theme.surfaceElevated} stopOpacity="1" />
                    <Stop offset="55%" stopColor="#070a12" stopOpacity="1" />
                    <Stop offset="100%" stopColor={theme.active} stopOpacity="0.95" />
                  </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="100" height="100" fill="url(#beqBgInl)" />
                <Circle cx="78" cy="24" r="32" fill={theme.accent} opacity="0.16" />
              </Svg>
            )}
            <View style={styles.blurredBackdropScrim} />
          </View>
        )}

        {isBuffering && !error && (
          <View pointerEvents="none" style={styles.bufferingOverlay}>
            <ActivityIndicator color={theme.accent} size="small" />
            {!!statusHint && (
              <Text style={styles.statusHintText}>{statusHint}</Text>
            )}
          </View>
        )}

        {!!error && (
          <View style={styles.errorOverlay}>
            <Text numberOfLines={2} style={styles.errorMsg}>
              {error}
            </Text>
            <View style={styles.errorActionRow}>
              <FocusablePressable
                onPress={onRetry}
                style={[styles.retryBtn, { backgroundColor: theme.accent }]}
              >
                <Text style={styles.retryBtnText}>Tekrar Dene</Text>
              </FocusablePressable>
              {availableSources.length > 1 && onSelectSource && (
                <FocusablePressable
                  onPress={() => setSourcePickerVisible(true)}
                  style={[
                    styles.retryBtn,
                    {
                      backgroundColor: theme.card,
                      borderWidth: 1,
                      borderColor: theme.accentBorder
                    }
                  ]}
                >
                  <Text style={[styles.retryBtnText, { color: theme.accent }]}>
                    Kaynak Değiştir
                  </Text>
                </FocusablePressable>
              )}
            </View>
          </View>
        )}
      </Pressable>

      {/* Thin progress indicator */}
      <View style={styles.inlineProgressTrack}>
        <View
          style={[
            styles.inlineProgressFill,
            {
              backgroundColor: theme.accent,
              width: `${Math.round(progressRatio * 100)}%`
            }
          ]}
        />
      </View>

      <View style={[styles.controlStrip, { backgroundColor: theme.surfaceElevated }]}>
        <View style={styles.stripInfo}>
          <View style={[styles.statusDot, !source.isLive && styles.vodDot]} />
          <Text numberOfLines={1} style={styles.stripTitle}>
            {source.title}
          </Text>
        </View>

        <View style={styles.stripControls}>
          {nextEpisode && onSelectEpisode && (
            <FocusablePressable
              accessibilityLabel="Sonraki bölüm"
              onPress={() => onSelectEpisode(nextEpisode)}
              style={[
                styles.stripBtn,
                styles.stripSourceBtn,
                { backgroundColor: theme.accent, borderColor: theme.accent }
              ]}
            >
              <Text style={[styles.stripSourceText, { color: COLORS.background }]}>
                ⏭ Sonraki
              </Text>
            </FocusablePressable>
          )}
          {episodes.length > 0 && onSelectEpisode && (
            <FocusablePressable
              accessibilityLabel="Bölüm seç"
              onPress={() => {
                setEpisodeSeasonFilter(
                  typeof source.season === "number" ? source.season : "all"
                );
                setEpisodePickerVisible(true);
              }}
              style={[
                styles.stripBtn,
                styles.stripSourceBtn,
                { borderColor: theme.accentBorder }
              ]}
            >
              <Text style={[styles.stripSourceText, { color: theme.accent }]}>
                ≡ {episodes.length}
              </Text>
            </FocusablePressable>
          )}
          {availableSources.length > 1 && onSelectSource && (
            <FocusablePressable
              accessibilityLabel="Kaynak değiştir"
              onPress={() => setSourcePickerVisible(true)}
              style={[
                styles.stripBtn,
                styles.stripSourceBtn,
                { borderColor: theme.accentBorder }
              ]}
            >
              <Text style={[styles.stripSourceText, { color: theme.accent }]}>
                ⚙ {availableSources.length}
              </Text>
            </FocusablePressable>
          )}

          <FocusablePressable
            accessibilityLabel={isPaused ? "Oynat" : "Duraklat"}
            onPress={handleTogglePlay}
            style={styles.stripBtn}
          >
            <Text style={styles.stripBtnText}>{isPaused ? "▶" : "Ⅱ"}</Text>
          </FocusablePressable>

          {source.url ? (
            <FocusablePressable
              accessibilityLabel="Sistem PiP moduna geç"
              onPress={() => void handleTriggerPip()}
              style={styles.stripBtn}
            >
              <Text style={styles.stripBtnText}>⧉</Text>
            </FocusablePressable>
          ) : null}

          <FocusablePressable
            accessibilityLabel="Tam ekran"
            onPress={onToggleFullscreen}
            style={styles.stripBtn}
          >
            <Text style={styles.stripBtnText}>⛶</Text>
          </FocusablePressable>

          <FocusablePressable
            accessibilityLabel="Yayını kapat"
            onPress={onClose}
            style={[styles.stripBtn, styles.stripCloseBtn]}
          >
            <Text style={styles.stripCloseText}>×</Text>
          </FocusablePressable>
        </View>
      </View>

      {/* Inline Source Picker Modal */}
      <Modal
        transparent
        animationType="fade"
        visible={sourcePickerVisible}
        onRequestClose={() => setSourcePickerVisible(false)}
      >
        <View style={styles.pickerBackdrop}>
          <View
            style={[
              styles.pickerCard,
              {
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.accentBorder
              }
            ]}
          >
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>
                Kaynak Seç ({availableSources.length})
              </Text>
              <FocusablePressable
                onPress={() => setSourcePickerVisible(false)}
                style={styles.drawerCloseBtn}
              >
                <Text style={styles.drawerCloseText}>×</Text>
              </FocusablePressable>
            </View>
            <ScrollView contentContainerStyle={styles.pickerList}>
              {availableSources.map((item, idx) => {
                const active = item.url === source.url;
                return (
                  <FocusablePressable
                    key={`${item.id}-${idx}`}
                    onPress={() => {
                      setSourcePickerVisible(false);
                      onSelectSource?.(item);
                    }}
                    style={[
                      styles.pickerRow,
                      { backgroundColor: theme.card },
                      active && {
                        backgroundColor: theme.active,
                        borderColor: theme.accentBorder
                      }
                    ]}
                  >
                    <View
                      style={[
                        styles.pickerCheck,
                        active && {
                          backgroundColor: theme.accent,
                          borderColor: theme.accent
                        }
                      ]}
                    >
                      {active && <Text style={styles.pickerCheckMark}>✓</Text>}
                    </View>
                    <View style={styles.sourceOptionCopy}>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.pickerRowText,
                          active && { color: theme.accent, fontWeight: "800" }
                        ]}
                      >
                        {item.serverName || item.subtitle || `Kaynak ${idx + 1}`}
                      </Text>
                      <Text numberOfLines={1} style={styles.sourceOptionMeta}>
                        {item.quality ? `${item.quality} • ` : ""}
                        {item.isM3u8 ? "HLS" : item.contentType ? item.contentType.toUpperCase() : "Otomatik"}
                      </Text>
                    </View>
                  </FocusablePressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
      {/* Inline Episode Picker Modal */}
      <Modal
        transparent
        animationType="fade"
        visible={episodePickerVisible}
        onRequestClose={() => setEpisodePickerVisible(false)}
      >
        <View style={styles.pickerBackdrop}>
          <View
            style={[
              styles.pickerCard,
              {
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.accentBorder
              }
            ]}
          >
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>
                Bölümler ({filteredModalEpisodes.length})
              </Text>
              <FocusablePressable
                onPress={() => setEpisodePickerVisible(false)}
                style={styles.drawerCloseBtn}
              >
                <Text style={styles.drawerCloseText}>×</Text>
              </FocusablePressable>
            </View>
            {episodeSeasons.length > 1 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 6, paddingBottom: 6 }}
              >
                {episodeSeasons.map(s => {
                  const active = episodeSeasonFilter === s;
                  return (
                    <FocusablePressable
                      key={`inl-ep-season-${s}`}
                      onPress={() => setEpisodeSeasonFilter(s)}
                      style={[
                        styles.hudPillBtn,
                        {
                          backgroundColor: active ? theme.active : theme.card,
                          borderColor: active ? theme.accent : COLORS.border
                        }
                      ]}
                    >
                      <Text
                        style={[
                          styles.hudPillText,
                          active && { color: theme.accent }
                        ]}
                      >
                        Sezon {s}
                      </Text>
                    </FocusablePressable>
                  );
                })}
              </ScrollView>
            )}
            <ScrollView contentContainerStyle={styles.pickerList}>
              {filteredModalEpisodes.map((ep, idx) => {
                const active = source.episodeData === ep.data;
                return (
                  <FocusablePressable
                    key={`inl-${ep.data}-${idx}`}
                    hasTVPreferredFocus={active}
                    onPress={() => {
                      setEpisodePickerVisible(false);
                      onSelectEpisode?.(ep);
                    }}
                    style={[
                      styles.pickerRow,
                      { backgroundColor: theme.card },
                      active && {
                        backgroundColor: theme.active,
                        borderColor: theme.accentBorder
                      }
                    ]}
                  >
                    <View style={styles.sourceOptionCopy}>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.pickerRowText,
                          active && { color: theme.accent, fontWeight: "800" }
                        ]}
                      >
                        {typeof ep.season === "number" ? `S${ep.season} ` : ""}
                        {typeof ep.episode === "number" ? `B${ep.episode} • ` : ""}
                        {ep.name}
                      </Text>
                    </View>
                    {active && (
                      <Text style={[styles.pickerCheckMark, { color: theme.accent }]}>
                        ▶
                      </Text>
                    )}
                  </FocusablePressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  fullscreenRoot: {
    flex: 1,
    backgroundColor: "#000000"
  },
  fullscreenVideo: {
    width: "100%",
    height: "100%"
  },
  blurredBackdropWrap: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#05070b"
  },
  blurredBackdropImage: {
    width: "100%",
    height: "100%"
  },
  blurredBackdropScrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(4, 6, 10, 0.56)"
  },
  topEdgeTrigger: {
    position: "absolute",
    top: 0,
    left: 24,
    right: 24,
    height: 24,
    zIndex: 5
  },
  bottomEdgeTrigger: {
    position: "absolute",
    bottom: 0,
    left: 24,
    right: 24,
    height: 24,
    zIndex: 5
  },
  leftEdgeTrigger: {
    position: "absolute",
    top: 24,
    bottom: 24,
    left: 0,
    width: 24,
    zIndex: 5
  },
  rightEdgeTrigger: {
    position: "absolute",
    top: 24,
    bottom: 24,
    right: 0,
    width: 24,
    zIndex: 5
  },
  centerTapLayer: {
    position: "absolute",
    top: 24,
    left: 24,
    right: 24,
    bottom: 24,
    zIndex: 4
  },
  zapPillContainer: {
    position: "absolute",
    top: 16,
    left: 18,
    zIndex: 9
  },
  fullscreenOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10,
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 16
  },
  fullscreenTopBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12
  },
  fullscreenTopLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minWidth: 0
  },
  homeIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1
  },
  homeIconText: {
    fontSize: 16
  },
  fullscreenTitlePill: {
    maxWidth: "78%",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(7, 9, 14, 0.78)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.14)"
  },
  fullscreenTitle: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700"
  },
  fullscreenTopActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  hudPillBtn: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(7, 9, 14, 0.78)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.16)"
  },
  hudPillText: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: "700"
  },
  hudIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(7, 9, 14, 0.78)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.16)"
  },
  hudIconText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700"
  },
  hudCloseText: {
    color: COLORS.text,
    fontSize: 20,
    lineHeight: 22
  },
  fullscreenBottomRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  progressRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RADII.pill,
    backgroundColor: "rgba(7, 9, 14, 0.78)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.14)"
  },
  timeLabel: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: "700",
    minWidth: 40,
    textAlign: "center"
  },
  progressTrackHit: {
    flex: 1,
    height: 28,
    justifyContent: "center"
  },
  progressTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: "rgba(255, 255, 255, 0.22)",
    overflow: "hidden"
  },
  progressFill: {
    height: "100%",
    borderRadius: 3,
    backgroundColor: COLORS.accent
  },
  progressFillLive: {
    backgroundColor: COLORS.green
  },
  progressThumb: {
    position: "absolute",
    width: 16,
    height: 16,
    marginLeft: -8,
    borderRadius: 8,
    backgroundColor: COLORS.accent,
    borderWidth: 2,
    borderColor: "#ffffff"
  },
  progressThumbLive: {
    backgroundColor: COLORS.green
  },
  progressThumbActive: {
    width: 22,
    height: 22,
    marginLeft: -11,
    borderRadius: 11
  },
  bigSeekOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 25,
    alignItems: "center",
    justifyContent: "center"
  },
  bigSeekBox: {
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 18,
    backgroundColor: "rgba(180, 190, 205, 0.16)",
    alignItems: "center"
  },
  bigSeekTime: {
    color: COLORS.text,
    fontSize: 42,
    fontWeight: "900",
    letterSpacing: 1
  },
  bigSeekTotal: {
    color: "rgba(255, 255, 255, 0.72)",
    fontSize: 15,
    fontWeight: "700",
    marginTop: 2
  },
  bigSeekActionBox: {
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderRadius: 20,
    backgroundColor: "rgba(180, 190, 205, 0.14)",
    alignItems: "center",
    gap: 8
  },
  bigSeekCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "rgba(255, 255, 255, 0.14)",
    alignItems: "center",
    justifyContent: "center"
  },
  bigSeekSymbol: {
    color: "rgba(255, 255, 255, 0.92)",
    fontSize: 28,
    fontWeight: "800"
  },
  bigSeekActionText: {
    color: "rgba(255, 255, 255, 0.92)",
    fontSize: 20,
    fontWeight: "800"
  },
  inlineProgressTrack: {
    height: 3,
    width: "100%",
    backgroundColor: "rgba(255, 255, 255, 0.14)"
  },
  inlineProgressFill: {
    height: "100%",
    backgroundColor: COLORS.accent
  },
  fullscreenBottomBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    backgroundColor: "rgba(7, 9, 14, 0.78)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.14)"
  },
  ctrlBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderWidth: 1,
    borderColor: "transparent"
  },
  ctrlBtnText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700"
  },
  ctrlBtnSmall: {
    color: COLORS.text,
    fontSize: 10,
    fontWeight: "800"
  },
  ctrlPlayBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.accent
  },
  ctrlPlayText: {
    color: COLORS.background,
    fontSize: 15,
    fontWeight: "900"
  },
  drawerBackdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 20,
    flexDirection: "row",
    backgroundColor: "rgba(0, 0, 0, 0.38)"
  },
  drawerPanel: {
    width: 280,
    maxWidth: "43%",
    height: "100%",
    backgroundColor: "rgba(10, 14, 21, 0.96)",
    borderRightWidth: 1,
    borderRightColor: COLORS.borderStrong,
    paddingTop: 12,
    paddingHorizontal: 12
  },
  drawerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  drawerHeaderActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  drawerSearchBox: {
    height: 36,
    marginTop: 8,
    paddingHorizontal: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    flexDirection: "row",
    alignItems: "center"
  },
  drawerSearchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 12,
    paddingVertical: 0
  },
  drawerSearchClear: {
    color: COLORS.muted,
    fontSize: 18,
    paddingHorizontal: 4
  },
  drawerTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800"
  },
  drawerFilterBar: {
    flexDirection: "row",
    gap: 8,
    marginTop: 10,
    marginBottom: 10
  },
  drawerFilterBtn: {
    flex: 1,
    height: 40,
    paddingHorizontal: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6
  },
  drawerFilterText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700"
  },
  drawerFilterArrow: {
    fontSize: 14,
    fontWeight: "800"
  },
  pickerBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.72)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24
  },
  pickerCard: {
    width: "100%",
    maxWidth: 420,
    maxHeight: "80%",
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 18
  },
  pickerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14
  },
  pickerTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: "800"
  },
  pickerList: {
    gap: 8,
    paddingBottom: 8
  },
  pickerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  pickerCheck: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: COLORS.muted,
    alignItems: "center",
    justifyContent: "center"
  },
  pickerCheckMark: {
    color: "#050506",
    fontSize: 12,
    fontWeight: "900"
  },
  pickerRowText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700"
  },
  drawerCloseBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.card
  },
  drawerCloseText: {
    color: COLORS.text,
    fontSize: 18,
    lineHeight: 20
  },
  drawerPlaylistScroll: {
    flexGrow: 0,
    marginTop: 8
  },
  drawerPlaylistRow: {
    gap: 6,
    paddingRight: 8
  },
  drawerPlaylistChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  drawerCheck: {
    width: 15,
    height: 15,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: COLORS.muted,
    alignItems: "center",
    justifyContent: "center"
  },
  drawerCheckMark: {
    color: "#050506",
    fontSize: 9,
    fontWeight: "900"
  },
  drawerPlaylistText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "600"
  },
  drawerCategoryScroll: {
    flexGrow: 0,
    maxHeight: 112,
    marginTop: 8,
    marginBottom: 10
  },
  drawerCategoryList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7
  },
  drawerCatChip: {
    flexShrink: 0,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  drawerCatChipActive: {
    backgroundColor: COLORS.active,
    borderColor: COLORS.accentBorder
  },
  drawerCatText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "600"
  },
  drawerCatTextActive: {
    color: COLORS.accent,
    fontWeight: "800"
  },
  drawerList: {
    paddingBottom: 20
  },
  drawerRow: {
    height: 52,
    marginBottom: 6,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    borderRadius: RADII.md,
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderWidth: 1,
    borderColor: "transparent"
  },
  drawerRowActive: {
    backgroundColor: COLORS.active,
    borderColor: COLORS.activeBorder
  },
  drawerRowText: {
    flex: 1,
    minWidth: 0
  },
  drawerChannelName: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700"
  },
  drawerChannelNameActive: {
    color: COLORS.accent
  },
  drawerChannelCat: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 2
  },
  drawerDismissArea: {
    flex: 1
  },
  inlineContainer: {
    marginHorizontal: 16,
    marginTop: 2,
    marginBottom: 4,
    borderRadius: RADII.lg,
    overflow: "hidden",
    backgroundColor: "#04060a",
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  inlineVideoBox: {
    height: 172,
    width: "100%",
    backgroundColor: "#000000"
  },
  inlineVideo: {
    width: "100%",
    height: "100%"
  },
  controlStrip: {
    height: 40,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.surfaceElevated,
    borderTopWidth: 1,
    borderTopColor: COLORS.border
  },
  stripInfo: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingRight: 10
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.green
  },
  vodDot: {
    backgroundColor: COLORS.accent
  },
  stripTitle: {
    flex: 1,
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700"
  },
  stripControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  stripBtn: {
    width: 30,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  stripBtnText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700"
  },
  stripCloseBtn: {
    backgroundColor: COLORS.errorSoft,
    borderColor: "transparent"
  },
  stripCloseText: {
    color: COLORS.error,
    fontSize: 17,
    lineHeight: 19,
    fontWeight: "700"
  },
  bufferingOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(3, 5, 8, 0.45)"
  },
  errorOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 2,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    backgroundColor: "rgba(5, 7, 11, 0.72)"
  },
  errorCard: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: RADII.lg,
    backgroundColor: "rgba(18, 22, 30, 0.85)",
    borderWidth: 1,
    borderColor: "rgba(255, 107, 132, 0.35)",
    alignItems: "center",
    maxWidth: 340
  },
  errorTitle: {
    color: COLORS.error,
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 4
  },
  errorMsg: {
    color: COLORS.textSecondary,
    fontSize: 11,
    textAlign: "center"
  },
  errorActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 10
  },
  retryBtn: {
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.accent
  },
  retryBtnText: {
    color: COLORS.background,
    fontSize: 11,
    fontWeight: "800"
  },
  errorActionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginTop: 10,
    flexWrap: "wrap"
  },
  statusHintText: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: "700",
    marginTop: 8,
    backgroundColor: "rgba(5, 8, 13, 0.72)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999
  },
  sourceOptionCopy: {
    flex: 1,
    minWidth: 0
  },
  sourceOptionMeta: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 2
  },
  stripSourceBtn: {
    width: "auto",
    paddingHorizontal: 9,
    borderWidth: 1
  },
  stripSourceText: {
    fontSize: 11,
    fontWeight: "800"
  },
  closeErrorBtn: {
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.card
  },
  closeErrorBtnText: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: "700"
  }
});
