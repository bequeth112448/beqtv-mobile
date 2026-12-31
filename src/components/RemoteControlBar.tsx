import { useRemoteStatus } from "../remote/remoteStatusStore";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Dimensions,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
  useWindowDimensions
} from "react-native";
import type { RemoteCommand, RemotePeer, RemotePlaybackStatus } from "../remote/remoteBridge";
import { COLORS, RADII, useTheme } from "../theme";
import { AnimatedModalCard } from "./AnimatedModalCard";
import { FocusablePressable } from "./FocusablePressable";
import { HomeIcon } from "./HomeIcon";
import {
  CastIcon,
  CheckIcon,
  CloseIcon,
  Forward15Icon,
  PauseIcon,
  PhoneDeviceIcon,
  PlayIcon,
  RemoteIcon,
  Replay15Icon,
  SkipBackIcon,
  SkipForwardIcon,
  SlidersIcon,
  StopIcon,
  TvIcon,
  UnlinkIcon
} from "./PlayerIcons";

type RemoteControlBarProps = {
  isTvLayout?: boolean;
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

export const RemoteControlBar = React.memo(function RemoteControlBar({
  isTvLayout = false,
  peer,
  status,
  castMode,
  onToggleCastMode,
  onSendCommand,
  onDisconnect
}: RemoteControlBarProps) {
  const theme = useTheme();
  const tvUi = Boolean(Platform.isTV || isTvLayout);
  const { width, height } = useWindowDimensions();
  const isPortrait = height > width;
  const screenHeight = Dimensions.get("screen").height;
  const statusBarHeight = Platform.OS === "android" ? (StatusBar.currentHeight ?? 0) : 0;
  const rawBottomInset =
    Platform.OS === "android" && isPortrait
      ? Math.max(0, screenHeight - height - statusBarHeight)
      : 0;
  // app.json enables edgeToEdgeEnabled on all Android versions, so window.height
  // can equal screen.height (0 reported inset) even when a 3-button nav bar (~48dp)
  // overlaps the bottom in portrait mode. Always clear it in portrait mode on Android.
  const bottomInset =
    Platform.OS === "android" && isPortrait
      ? rawBottomInset >= 16
        ? Math.min(rawBottomInset, 72)
        : 48
      : 0;
  const [expanded, setExpanded] = useState(false);
  const [showSources, setShowSources] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dragTime, setDragTime] = useState(0);
  const isMountedRef = useRef(true);
  const isGrantActiveRef = useRef(false);
  const dragRafRef = useRef<number | null>(null);
  const trackRef = useRef<any>(null);
  const trackWidthRef = useRef(0);
  const trackPageXRef = useRef(0);
  const durationRef = useRef(0);
  const dragTimeRef = useRef(0);
  const onSendCommandRef = useRef(onSendCommand);
  onSendCommandRef.current = onSendCommand;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      isGrantActiveRef.current = false;
      if (dragRafRef.current !== null) {
        cancelAnimationFrame(dragRafRef.current);
        dragRafRef.current = null;
      }
    };
  }, []);

  const hasMedia = Boolean(status?.title && status?.url);
  const isLive = Boolean(status?.isLive);
  const isPaused = Boolean(status?.isPaused);
  const cur = status?.currentTime || 0;
  const dur = status?.duration || 0;
  const sources = status?.sources || [];
  durationRef.current = dur;

  const displayedTime = isDragging ? dragTime : cur;
  const pct =
    dur > 0 ? Math.min(100, Math.max(0, (displayedTime / dur) * 100)) : 0;

  const computeSeekTime = (pageX: number): number | null => {
    const w = trackWidthRef.current;
    const d = durationRef.current;
    if (w <= 0 || d <= 0) return null;
    const ratio = Math.max(0, Math.min(1, (pageX - trackPageXRef.current) / w));
    return ratio * d;
  };

  const seekPanResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => durationRef.current > 0,
        onMoveShouldSetPanResponder: () => durationRef.current > 0,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: evt => {
          isGrantActiveRef.current = true;
          const pageX = evt.nativeEvent.pageX;
          const update = () => {
            if (!isMountedRef.current || !isGrantActiveRef.current) return;
            const target = computeSeekTime(pageX);
            if (target === null) return;
            dragTimeRef.current = target;
            setDragTime(target);
            setIsDragging(true);
          };
          if (trackRef.current?.measureInWindow) {
            trackRef.current.measureInWindow((originX: number, _y: number, measuredW: number) => {
              if (!isMountedRef.current) return;
              trackPageXRef.current = originX;
              if (measuredW > 0) trackWidthRef.current = measuredW;
              update();
            });
          } else {
            update();
          }
        },
        onPanResponderMove: evt => {
          const target = computeSeekTime(evt.nativeEvent.pageX);
          if (target === null) return;
          dragTimeRef.current = target;
          if (dragRafRef.current === null) {
            dragRafRef.current = requestAnimationFrame(() => {
              dragRafRef.current = null;
              if (isMountedRef.current && isGrantActiveRef.current) {
                setDragTime(dragTimeRef.current);
              }
            });
          }
        },
        onPanResponderRelease: evt => {
          isGrantActiveRef.current = false;
          if (dragRafRef.current !== null) {
            cancelAnimationFrame(dragRafRef.current);
            dragRafRef.current = null;
          }
          const target = computeSeekTime(evt.nativeEvent.pageX);
          setIsDragging(false);
          if (target === null) return;
          dragTimeRef.current = target;
          onSendCommandRef.current({ action: "seek_to", seconds: target });
        },
        onPanResponderTerminate: () => {
          isGrantActiveRef.current = false;
          if (dragRafRef.current !== null) {
            cancelAnimationFrame(dragRafRef.current);
            dragRafRef.current = null;
          }
          setIsDragging(false);
        }
      }),
    []
  );

  return (
    <>
      <View
        style={[
          styles.bar,
          {
            backgroundColor: theme.surfaceElevated,
            borderTopColor: theme.borderTint,
            paddingBottom: 9 + bottomInset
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
                ? `${isPaused ? "Duraklatıldı · " : isLive ? "CANLI · " : ""}${status?.title}`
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
                  <PlayIcon size={14} color={theme.onAccent} />
                </View>
              ) : (
                <PauseIcon size={14} color={theme.onAccent} />
              )}
            </FocusablePressable>
          )}
          <FocusablePressable
            accessibilityLabel="Kumandayı aç"
            disableFocusScale
            onPress={() => setExpanded(true)}
            style={[styles.barSquareBtn, { backgroundColor: theme.card, borderColor: theme.borderTint }]}
          >
            <RemoteIcon size={16} color={theme.accent} />
          </FocusablePressable>
        </View>
      </View>

      {expanded && (
        <Modal
          transparent
          animationType="fade"
          visible={expanded}
          onRequestClose={() => {
            if (showSources) {
              setShowSources(false);
              return;
            }
            setExpanded(false);
          }}
        >
          <View style={styles.backdrop}>
            <Pressable
              accessible={false}
              focusable={false}
              style={StyleSheet.absoluteFill}
              onPress={() => {
                setShowSources(false);
                setExpanded(false);
              }}
            />
          <AnimatedModalCard
            visible={expanded}
            style={[
              styles.modalCard,
              {
                maxHeight: "90%",
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.borderTint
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
                onPress={() => {
                  setShowSources(false);
                  setExpanded(false);
                }}
                style={[styles.closeBtn, { backgroundColor: theme.card, borderColor: theme.borderTint }]}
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
                  borderColor: castMode ? theme.accentBorder : theme.borderTint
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

            {/* Now playing + interactive seek bar + source switcher button */}
            <View
              style={[
                styles.nowPlayingBox,
                { backgroundColor: theme.surface, borderColor: theme.borderTint }
              ]}
            >
              <View style={styles.nowPlayingHeaderRow}>
                <Text style={styles.nowPlayingLabel}>
                  {hasMedia
                    ? isPaused
                      ? "DURAKLATILDI"
                      : isLive
                        ? "CANLI YAYIN"
                        : "ŞU AN OYNATILIYOR"
                    : "DURUM"}
                </Text>
                {hasMedia && sources.length > 1 && (
                  <FocusablePressable
                    disableFocusScale
                    onPress={() => setShowSources(prev => !prev)}
                    style={[
                      styles.sourceChipBtn,
                      {
                        backgroundColor: showSources ? theme.accent : theme.card,
                        borderColor: theme.accentBorder
                      }
                    ]}
                  >
                    <SlidersIcon
                      size={11}
                      color={showSources ? COLORS.background : theme.accent}
                    />
                    <Text
                      style={[
                        styles.sourceChipText,
                        { color: showSources ? COLORS.background : theme.accent }
                      ]}
                    >
                      Kaynak ({sources.length})
                    </Text>
                  </FocusablePressable>
                )}
              </View>

              <Text numberOfLines={2} style={styles.nowPlayingTitle}>
                {hasMedia ? status?.title : "Diğer cihazda aktif yayın yok"}
              </Text>

              {hasMedia && !isLive && dur > 0 && (
                <View style={styles.progressWrap}>
                  <View
                    ref={trackRef}
                    onLayout={e => {
                      trackWidthRef.current = e.nativeEvent.layout.width;
                      trackRef.current?.measureInWindow?.((originX: number, _y: number, measuredW: number) => {
                        trackPageXRef.current = originX;
                        if (measuredW > 0) trackWidthRef.current = measuredW;
                      });
                    }}
                    {...seekPanResponder.panHandlers}
                    style={styles.progressHitArea}
                  >
                    <View pointerEvents="none" style={styles.progressTrack}>
                      <View
                        style={[
                          styles.progressFill,
                          { width: `${pct}%`, backgroundColor: theme.accent }
                        ]}
                      />
                    </View>
                    <View
                      pointerEvents="none"
                      style={[
                        styles.progressThumb,
                        {
                          left: `${pct}%`,
                          backgroundColor: theme.accent
                        },
                        isDragging && styles.progressThumbActive
                      ]}
                    />
                  </View>
                  <View style={styles.timeRow}>
                    <Text style={[styles.timeText, isDragging && { color: theme.accent }]}>
                      {formatClock(displayedTime)}
                    </Text>
                    {isDragging && (
                      <Text style={[styles.seekHintText, { color: theme.accent }]}>
                        Bırakınca atlar
                      </Text>
                    )}
                    <Text style={styles.timeText}>{formatClock(dur)}</Text>
                  </View>
                </View>
              )}

              {showSources && sources.length > 1 && (
                <ScrollView
                  nestedScrollEnabled
                  style={styles.sourcesScroll}
                  contentContainerStyle={styles.sourcesList}
                >
                  {sources.map((src, idx) => {
                    const active = src.url === status?.url;
                    return (
                      <FocusablePressable
                        key={`remote-src-${idx}-${src.url}`}
                        disableFocusScale
                        onPress={() => {
                          onSendCommand({ action: "select_source", url: src.url });
                          setShowSources(false);
                        }}
                        style={[
                          styles.sourceRow,
                          {
                            backgroundColor: active ? theme.active : theme.card,
                            borderColor: active ? theme.accentBorder : theme.borderTint
                          }
                        ]}
                      >
                        <View style={styles.sourceRowCopy}>
                          <Text
                            numberOfLines={1}
                            style={[styles.sourceRowLabel, active && { color: theme.accent }]}
                          >
                            {src.label}
                          </Text>
                          {!!src.quality && (
                            <Text style={styles.sourceRowQuality}>{src.quality}</Text>
                          )}
                        </View>
                        {active && <CheckIcon size={14} color={theme.accent} />}
                      </FocusablePressable>
                    );
                  })}
                </ScrollView>
              )}
            </View>

            {/* Transport Controls */}
            <View style={styles.transportRow}>
              {(() => {
                const isSeries = Boolean(status?.isSeries);
                const canStepPrev = !hasMedia || isLive ? true : isSeries && Boolean(status?.hasPrevEpisode);
                const canStepNext = !hasMedia || isLive ? true : isSeries && Boolean(status?.hasNextEpisode);
                const prevLabel = !hasMedia || isLive ? "Önceki kanal" : "Önceki bölüm";
                const nextLabel = !hasMedia || isLive ? "Sonraki kanal" : "Sonraki bölüm";

                return (
                  <>
                    <FocusablePressable
                      accessibilityLabel={prevLabel}
                      disableFocusScale
                      disabled={!canStepPrev}
                      onPress={() => onSendCommand({ action: "step_channel", direction: -1 })}
                      style={[
                        styles.ctrlBtn,
                        { backgroundColor: theme.card },
                        !canStepPrev && { opacity: 0.3 }
                      ]}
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
                      hasTVPreferredFocus={tvUi}
                      onPress={() => onSendCommand({ action: "toggle_play" })}
                      style={[styles.playBtn, { backgroundColor: theme.accent }]}
                    >
                      {isPaused ? (
                        <View style={{ marginLeft: 2 }}>
                          <PlayIcon size={24} color={theme.onAccent} />
                        </View>
                      ) : (
                        <PauseIcon size={24} color={theme.onAccent} />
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
                      accessibilityLabel={nextLabel}
                      disableFocusScale
                      disabled={!canStepNext}
                      onPress={() => onSendCommand({ action: "step_channel", direction: 1 })}
                      style={[
                        styles.ctrlBtn,
                        { backgroundColor: theme.card },
                        !canStepNext && { opacity: 0.3 }
                      ]}
                    >
                      <SkipForwardIcon size={20} color={COLORS.text} />
                    </FocusablePressable>
                  </>
                );
              })()}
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
                  setShowSources(false);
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
      )}
    </>
  );
});

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderTopWidth: 1,
    gap: 10,
    flexShrink: 0,
    zIndex: 30,
    elevation: 18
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
    gap: 8
  },
  nowPlayingHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8
  },
  nowPlayingLabel: {
    color: COLORS.muted,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.8
  },
  sourceChipBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    borderWidth: 1
  },
  sourceChipText: {
    fontSize: 10,
    fontWeight: "800"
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
  progressHitArea: {
    height: 28,
    justifyContent: "center",
    position: "relative"
  },
  progressTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: "rgba(255,255,255,0.16)",
    overflow: "hidden"
  },
  progressFill: {
    height: "100%",
    borderRadius: 3
  },
  progressThumb: {
    position: "absolute",
    width: 14,
    height: 14,
    borderRadius: 7,
    marginLeft: -7,
    top: 7,
    borderWidth: 2,
    borderColor: "#07090e"
  },
  progressThumbActive: {
    width: 18,
    height: 18,
    borderRadius: 9,
    marginLeft: -9,
    top: 5
  },
  timeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  timeText: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: "700",
    fontVariant: ["tabular-nums"]
  },
  seekHintText: {
    fontSize: 10,
    fontWeight: "700"
  },
  sourcesScroll: {
    maxHeight: 150,
    marginTop: 4
  },
  sourcesList: {
    gap: 6
  },
  sourceRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADII.sm,
    borderWidth: 1
  },
  sourceRowCopy: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  sourceRowLabel: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700",
    flexShrink: 1
  },
  sourceRowQuality: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "700"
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

export function ConnectedRemoteControlBar(
  props: Omit<React.ComponentProps<typeof RemoteControlBar>, "status">
) {
  return <RemoteControlBar {...props} status={useRemoteStatus()} />;
}
