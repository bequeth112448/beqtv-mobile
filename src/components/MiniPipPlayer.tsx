import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { VideoView, type VideoPlayer } from "expo-video";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { COLORS, RADII, useTheme } from "../theme";
import { FocusablePressable } from "./FocusablePressable";
import { ArrowUpRightIcon, CloseIcon, PauseIcon, PlayIcon } from "./PlayerIcons";
import type { PlaybackSource } from "./VideoPlayerBar";

type MiniPipPlayerProps = {
  player: VideoPlayer;
  source: PlaybackSource;
  isTvLayout: boolean;
  onExpand: () => void;
  onClose: () => void;
};

export function MiniPipPlayer({
  player,
  source,
  isTvLayout,
  onExpand,
  onClose
}: MiniPipPlayerProps) {
  const theme = useTheme();
  const [isPaused, setIsPaused] = useState(false);

  const handleTogglePlay = () => {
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
  };

  return (
    <View
      style={[
        styles.container,
        isTvLayout && styles.containerTv,
        isTvLayout && { elevation: 0, shadowOpacity: 0 },
        {
          borderColor: theme.accentBorder,
          backgroundColor: "#000000"
        }
      ]}
    >
      <FocusablePressable
        containerStyle={styles.videoTouch}
        disableFocusScale
        accessibilityLabel={`${source.title} oynatıcısını büyüt`}
        onPress={onExpand}
        focusRadius={RADII.lg - 1}
        style={styles.videoTouch}
      >
        {source.url ? (
          <VideoView
            player={player}
            style={styles.video}
            contentFit="cover"
            nativeControls={false}
          />
        ) : (
          <View style={[styles.emptyVideo, { backgroundColor: theme.surface }]}>
            <Text style={styles.emptyText}>Kaynak aranıyor…</Text>
          </View>
        )}

        {/* Bottom gradient scrim (zero-SVG on TV) */}
        <View pointerEvents="none" style={styles.bottomScrim}>
          {isTvLayout ? (
            <>
              <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "58%", backgroundColor: "#03050a", opacity: 0.78 }} />
              <View style={{ position: "absolute", left: 0, right: 0, bottom: "58%", height: "28%", backgroundColor: "#03050a", opacity: 0.34 }} />
            </>
          ) : (
            <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
              <Defs>
                <LinearGradient id="pipBotGrad" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor="#03050a" stopOpacity="0" />
                  <Stop offset="100%" stopColor="#03050a" stopOpacity="0.92" />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="100" height="100" fill="url(#pipBotGrad)" />
            </Svg>
          )}
        </View>

        <View style={styles.bottomBar}>
          <View
            style={[
              styles.liveDot,
              { backgroundColor: source.isLive ? "#ff3b5c" : theme.accent }
            ]}
          />
          <Text numberOfLines={1} style={styles.title}>
            {source.title}
          </Text>
          {!!source.quality && (
            <View style={[styles.qualityBadge, { backgroundColor: theme.accentSoft }]}>
              <Text style={[styles.qualityText, { color: theme.accent }]}>
                {source.quality}
              </Text>
            </View>
          )}
        </View>
      </FocusablePressable>

      {/* Top subtle controls */}
      <View style={styles.topActions}>
        {source.url ? (
          <FocusablePressable
            disableFocusScale
            accessibilityLabel={isPaused ? "Oynat" : "Duraklat"}
            onPress={handleTogglePlay}
            style={styles.actionBtn}
          >
            {isPaused ? (
              <View style={{ marginLeft: 1 }}>
                <PlayIcon size={11} color={COLORS.text} />
              </View>
            ) : (
              <PauseIcon size={11} color={COLORS.text} />
            )}
          </FocusablePressable>
        ) : null}

        <FocusablePressable
          disableFocusScale
          accessibilityLabel="Oynatıcıyı yeniden aç"
          onPress={onExpand}
          style={styles.actionBtn}
        >
          <ArrowUpRightIcon size={13} color={theme.accent} />
        </FocusablePressable>

        <FocusablePressable
          disableFocusScale
          accessibilityLabel="Oynatıcıyı kapat"
          onPress={onClose}
          style={styles.actionBtn}
        >
          <CloseIcon size={13} color={COLORS.text} />
        </FocusablePressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    right: 14,
    bottom: 18,
    width: 212,
    height: 120,
    borderRadius: RADII.lg,
    borderWidth: 1.5,
    overflow: "hidden",
    elevation: 18,
    shadowColor: "#000000",
    shadowOpacity: 0.62,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    zIndex: 999
  },
  containerTv: {
    right: 28,
    bottom: 24,
    width: 268,
    height: 152
  },
  videoTouch: {
    flex: 1
  },
  video: {
    width: "100%",
    height: "100%"
  },
  emptyVideo: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: "700"
  },
  bottomScrim: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 46
  },
  topActions: {
    position: "absolute",
    top: 6,
    right: 6,
    flexDirection: "row",
    gap: 5
  },
  actionBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(8, 12, 20, 0.78)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.18)"
  },
  bottomBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 9,
    paddingVertical: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3
  },
  title: {
    flex: 1,
    color: COLORS.text,
    fontSize: 10,
    fontWeight: "700"
  },
  qualityBadge: {
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4
  },
  qualityText: {
    fontSize: 8,
    fontWeight: "800"
  }
});
