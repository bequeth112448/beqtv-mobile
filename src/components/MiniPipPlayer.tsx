import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { VideoView, type VideoPlayer } from "expo-video";
import { COLORS, RADII, useTheme } from "../theme";
import { FocusablePressable } from "./FocusablePressable";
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

  return (
    <View
      style={[
        styles.container,
        isTvLayout && styles.containerTv,
        {
          borderColor: theme.accentBorder,
          backgroundColor: "#000000"
        }
      ]}
    >
      <FocusablePressable
        accessibilityLabel={`${source.title} oynatıcısını büyüt`}
        onPress={onExpand}
        focusedStyle={{ borderColor: theme.accent }}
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
          <View style={styles.emptyVideo}>
            <Text style={styles.emptyText}>Kaynak aranıyor…</Text>
          </View>
        )}

        <View style={styles.bottomBar}>
          <View
            style={[
              styles.liveDot,
              { backgroundColor: source.isLive ? "#ef4444" : theme.accent }
            ]}
          />
          <Text numberOfLines={1} style={styles.title}>
            {source.title}
          </Text>
        </View>
      </FocusablePressable>

      <View style={styles.topActions}>
        <FocusablePressable
          accessibilityLabel="Oynatıcıyı yeniden aç"
          onPress={onExpand}
          style={[styles.actionBtn, { backgroundColor: "rgba(7,9,14,0.82)" }]}
        >
          <Text style={[styles.actionText, { color: theme.accent }]}>↗</Text>
        </FocusablePressable>

        <FocusablePressable
          accessibilityLabel="Oynatıcıyı kapat"
          onPress={onClose}
          style={[styles.actionBtn, { backgroundColor: "rgba(7,9,14,0.82)" }]}
        >
          <Text style={styles.actionText}>×</Text>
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
    width: 196,
    height: 112,
    borderRadius: RADII.md,
    borderWidth: 1.5,
    overflow: "hidden",
    elevation: 16,
    shadowColor: "#000000",
    shadowOpacity: 0.55,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    zIndex: 999
  },
  containerTv: {
    right: 28,
    bottom: 24,
    width: 248,
    height: 140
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
    justifyContent: "center",
    backgroundColor: "#0c0f16"
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: "700"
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
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)"
  },
  actionText: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
    lineHeight: 17
  },
  bottomBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 8,
    paddingVertical: 5,
    backgroundColor: "rgba(5, 7, 11, 0.78)",
    flexDirection: "row",
    alignItems: "center",
    gap: 5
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
  }
});
