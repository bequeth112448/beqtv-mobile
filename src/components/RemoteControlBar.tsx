import React, { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import type { RemoteCommand, RemotePeer, RemotePlaybackStatus } from "../remote/remoteBridge";
import { COLORS, RADII, useTheme } from "../theme";
import { AnimatedModalCard } from "./AnimatedModalCard";
import { FocusablePressable } from "./FocusablePressable";
import { HomeIcon } from "./HomeIcon";
import {
  CastIcon,
  CloseIcon,
  Forward15Icon,
  PauseIcon,
  PhoneDeviceIcon,
  PlayIcon,
  RemoteIcon,
  Replay15Icon,
  SkipBackIcon,
  SkipForwardIcon,
  StopIcon,
  TvIcon,
  UnlinkIcon
} from "./PlayerIcons";

type RemoteControlBarProps = {
  peer: RemotePeer;
  status: RemotePlaybackStatus | null;
  castMode: boolean;
  onToggleCastMode: () => void;
  onSendCommand: (cmd: RemoteCommand) => void;
  onDisconnect: () => void;
};

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "00:00";
  const t = Math.floor(sec);
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${p(m)}:${p(s)}` : `${p(m)}:${p(s)}`;
}

export function RemoteControlBar({
  peer,
  status,
  castMode,
  onToggleCastMode,
  onSendCommand,
  onDisconnect
}: RemoteControlBarProps) {
  const theme = useTheme();
  const [expanded, setExpanded] = useState(false);

  const hasMedia = Boolean(status?.title && status?.url);
  const isLive = Boolean(status?.isLive);
  const isPaused = Boolean(status?.isPaused);
  const cur = status?.currentTime || 0;
  const dur = status?.duration || 0;
  const pct = dur > 0 ? Math.min(100, Math.max(0, Math.round((cur / dur) * 100))) : 0;

  return (
    <>
      <View
        style={[
          styles.bar,
          {
            backgroundColor: theme.surfaceElevated,
            borderTopColor: theme.accentBorder
          }
        ]}
      >
        <FocusablePressable
          containerStyle={styles.flexItem}
          disableFocusScale
          onPress={() => setExpanded(true)}
          style={styles.barInfo}
        >
          <View style={[styles.barIconBox, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}>
            {peer.deviceType === "tv" ? (
              <TvIcon size={16} color={theme.accent} />
            ) : (
              <PhoneDeviceIcon size={16} color={theme.accent} />
            )}
          </View>
          <View style={styles.barCopy}>
            <View style={styles.barTitleRow}>
              <Text numberOfLines={1} style={styles.barPeerName}>
                {peer.name}
              </Text>
              <View style={[styles.modePill, { backgroundColor: castMode ? theme.accentSoft : theme.card }]}>
                <Text style={[styles.modePillText, { color: castMode ? theme.accent : COLORS.muted }]}>
                  {castMode ? "TV'de Aç" : "Burada Aç"}
                </Text>
              </View>
            </View>
            <Text numberOfLines={1} style={styles.barStatus}>
              {hasMedia
                ? `${isLive ? "CANLI · " : ""}${status?.title}`
                : "Bağlı — uzaktan kumanda için dokun"}
            </Text>
          </View>
        </FocusablePressable>

        <View style={styles.barActions}>
          {hasMedia && (
            <FocusablePressable
              accessibilityLabel={isPaused ? "Oynat" : "Duraklat"}
              disableFocusScale
              onPress={() => onSendCommand({ action: "toggle_play" })}
              style={[styles.barCircleBtn, { backgroundColor: theme.accent }]}
            >
              {isPaused ? (
                <View style={{ marginLeft: 1.5 }}>
                  <PlayIcon size={14} color={COLORS.background} />
                </View>
              ) : (
                <PauseIcon size={14} color={COLORS.background} />
              )}
            </FocusablePressable>
          )}
          <FocusablePressable
            accessibilityLabel="Kumandayı aç"
            disableFocusScale
            onPress={() => setExpanded(true)}
            style={[styles.barSquareBtn, { backgroundColor: theme.card }]}
          >
            <RemoteIcon size={16} color={theme.accent} />
          </FocusablePressable>
        </View>
      </View>

      <Modal
        transparent
        animationType="fade"
        visible={expanded}
        onRequestClose={() => setExpanded(false)}
      >
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setExpanded(false)} />
          <AnimatedModalCard
            visible={expanded}
            style={[
              styles.modalCard,
              {
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.accentBorder
              }
            ]}
          >
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleGroup}>
                <View style={[styles.barIconBox, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}>
                  <CastIcon size={18} color={theme.accent} />
                </View>
                <View style={styles.modalCopy}>
                  <Text numberOfLines={1} style={styles.modalTitle}>
                    {peer.name}
                  </Text>
                  <Text numberOfLines={1} style={styles.modalSub}>
                    Aynı ağda bağlı
                  </Text>
                </View>
              </View>
              <FocusablePressable
                accessibilityLabel="Kapat"
                disableFocusScale
                onPress={() => setExpanded(false)}
                style={[styles.closeBtn, { backgroundColor: theme.card }]}
              >
                <CloseIcon size={16} color={COLORS.text} />
              </FocusablePressable>
            </View>

            {/* Cast target toggle */}
            <FocusablePressable
              disableFocusScale
              onPress={onToggleCastMode}
              style={[
                styles.castToggleRow,
                {
                  backgroundColor: castMode ? theme.active : theme.card,
                  borderColor: castMode ? theme.accentBorder : COLORS.borderStrong
                }
              ]}
            >
              <CastIcon size={16} color={castMode ? theme.accent : COLORS.muted} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.castToggleTitle, castMode && { color: theme.accent }]}>
                  {castMode ? "Seçtiğin içerikler TV'de açılır" : "Seçtiğin içerikler bu cihazda açılır"}
                </Text>
                <Text style={styles.castToggleSub}>
                  Değiştirmek için dokun
                </Text>
              </View>
            </FocusablePressable>

            {/* Now playing */}
            <View style={[styles.nowPlayingBox, { backgroundColor: theme.surface }]}>
              <Text style={styles.nowPlayingLabel}>
                {hasMedia ? (isLive ? "CANLI YAYIN" : "ŞU AN OYNATILIYOR") : "DURUM"}
              </Text>
              <Text numberOfLines={2} style={styles.nowPlayingTitle}>
                {hasMedia ? status?.title : "Diğer cihazda aktif yayın yok"}
              </Text>
              {hasMedia && !isLive && dur > 0 && (
                <View style={styles.progressWrap}>
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        { width: `${pct}%`, backgroundColor: theme.accent }
                      ]}
                    />
                  </View>
                  <View style={styles.timeRow}>
                    <Text style={styles.timeText}>{formatClock(cur)}</Text>
                    <Text style={styles.timeText}>{formatClock(dur)}</Text>
                  </View>
                </View>
              )}
            </View>

            {/* Transport Controls */}
            <View style={styles.transportRow}>
              <FocusablePressable
                accessibilityLabel="Önceki kanal"
                disableFocusScale
                onPress={() => onSendCommand({ action: "step_channel", direction: -1 })}
                style={[styles.ctrlBtn, { backgroundColor: theme.card }]}
              >
                <SkipBackIcon size={20} color={COLORS.text} />
              </FocusablePressable>

              <FocusablePressable
                accessibilityLabel="15 saniye geri"
                disableFocusScale
                onPress={() => onSendCommand({ action: "seek_by", seconds: -15 })}
                style={[styles.ctrlBtn, { backgroundColor: theme.card }]}
              >
                <Replay15Icon size={22} color={COLORS.text} />
              </FocusablePressable>

              <FocusablePressable
                accessibilityLabel={isPaused ? "Oynat" : "Duraklat"}
                disableFocusScale
                onPress={() => onSendCommand({ action: "toggle_play" })}
                style={[styles.playBtn, { backgroundColor: theme.accent }]}
              >
                {isPaused ? (
                  <View style={{ marginLeft: 2 }}>
                    <PlayIcon size={24} color={COLORS.background} />
                  </View>
                ) : (
                  <PauseIcon size={24} color={COLORS.background} />
                )}
              </FocusablePressable>

              <FocusablePressable
                accessibilityLabel="15 saniye ileri"
                disableFocusScale
                onPress={() => onSendCommand({ action: "seek_by", seconds: 15 })}
                style={[styles.ctrlBtn, { backgroundColor: theme.card }]}
              >
                <Forward15Icon size={22} color={COLORS.text} />
              </FocusablePressable>

              <FocusablePressable
                accessibilityLabel="Sonraki kanal"
                disableFocusScale
                onPress={() => onSendCommand({ action: "step_channel", direction: 1 })}
                style={[styles.ctrlBtn, { backgroundColor: theme.card }]}
              >
                <SkipForwardIcon size={20} color={COLORS.text} />
              </FocusablePressable>
            </View>

            {/* Quick actions */}
            <View style={styles.quickRow}>
              <FocusablePressable
                containerStyle={styles.flexItem}
                disableFocusScale
                onPress={() => onSendCommand({ action: "home" })}
                style={[styles.quickBtn, { backgroundColor: theme.card }]}
              >
                <HomeIcon size={15} color={COLORS.text} />
                <Text style={styles.quickBtnText}>Ana Sayfa</Text>
              </FocusablePressable>

              <FocusablePressable
                containerStyle={styles.flexItem}
                disableFocusScale
                onPress={() => onSendCommand({ action: "close_player" })}
                style={[styles.quickBtn, { backgroundColor: theme.card }]}
              >
                <StopIcon size={14} color={COLORS.text} />
                <Text style={styles.quickBtnText}>Durdur</Text>
              </FocusablePressable>

              <FocusablePressable
                containerStyle={styles.flexItem}
                disableFocusScale
                onPress={() => {
                  setExpanded(false);
                  onDisconnect();
                }}
                style={[styles.quickBtn, { backgroundColor: COLORS.errorSoft, borderColor: "transparent" }]}
              >
                <UnlinkIcon size={14} color={COLORS.error} />
                <Text style={[styles.quickBtnText, { color: COLORS.error }]}>Ayır</Text>
              </FocusablePressable>
            </View>
          </AnimatedModalCard>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderTopWidth: 1,
    gap: 10
  },
  flexItem: {
    flex: 1,
    minWidth: 0
  },
  barInfo: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minWidth: 0,
    borderRadius: RADII.md,
    paddingVertical: 2
  },
  barIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  barCopy: {
    flex: 1,
    minWidth: 0
  },
  barTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  barPeerName: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "800",
    flexShrink: 1
  },
  modePill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADII.pill
  },
  modePillText: {
    fontSize: 9,
    fontWeight: "800"
  },
  barStatus: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 1
  },
  barActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  barCircleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center"
  },
  barSquareBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(3, 4, 8, 0.82)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20
  },
  modalCard: {
    width: "100%",
    maxWidth: 420,
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 18,
    gap: 14
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10
  },
  modalTitleGroup: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minWidth: 0
  },
  modalCopy: {
    flex: 1,
    minWidth: 0
  },
  modalTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800"
  },
  modalSub: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 1
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.border
  },
  castToggleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1
  },
  castToggleTitle: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "800"
  },
  castToggleSub: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 1
  },
  nowPlayingBox: {
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6
  },
  nowPlayingLabel: {
    color: COLORS.muted,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.8
  },
  nowPlayingTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700"
  },
  progressWrap: {
    gap: 4,
    marginTop: 2
  },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.14)",
    overflow: "hidden"
  },
  progressFill: {
    height: "100%",
    borderRadius: 2
  },
  timeRow: {
    flexDirection: "row",
    justifyContent: "space-between"
  },
  timeText: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: "700",
    fontVariant: ["tabular-nums"]
  },
  transportRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingHorizontal: 4
  },
  ctrlBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  playBtn: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: "center",
    justifyContent: "center"
  },
  quickRow: {
    flexDirection: "row",
    gap: 8
  },
  quickBtn: {
    width: "100%",
    height: 40,
    borderRadius: RADII.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  quickBtnText: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: "800"
  }
});
