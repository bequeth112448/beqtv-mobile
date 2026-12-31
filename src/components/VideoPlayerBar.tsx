import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  AppState,
  DeviceEventEmitter,
  Easing,
  FlatList,
  findNodeHandle,
  Image,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions
} from "react-native";
import { useEventListener } from "expo";
import {
  useVideoPlayer,
  VideoView,
  type AudioTrack,
  type SubtitleTrack,
  type VideoPlayer,
  type VideoTrack
} from "expo-video";
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { getCategoryIcon } from "../categoryIcons";
import { isDesktopOrWsaWindow, isWsaOrEmulatorDevice } from "../deviceEnv";
import type { EpisodeItem } from "../cloudstream/types";
import type { Channel } from "../playlist";
import type { SavedPlaylist } from "../playlistStorage";
import {
  findEpisodeIndex,
  findEpisodeProgress,
  getNextEpisodeInList,
  type EpisodeProgressEntry
} from "../libraryLogic";
import { matchesSearchQuery, tokenizeSearchQuery } from "../searchUtils";
import {
  buildStreamHeaders,
  matchesAudioTrackVideoLang,
  type StreamContentType
} from "../streamHelper";
import { COLORS, RADII, useTheme } from "../theme";
import { useAppSafeInsets } from "../safeArea";
import { useTvScale } from "../tvScale";
import {
  fetchTurkishEpg,
  formatNowNextBadge,
  getChannelNowNext,
  getEpgProgressPct,
  type EpgProgramme
} from "../epgService";
import { ChannelLogo } from "./ChannelLogo";
import { ChannelEpgModal } from "./ChannelEpgModal";
import { FocusablePressable } from "./FocusablePressable";
import { SmartPosterImage } from "./SmartPosterImage";
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  ChannelsIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CloseIcon,
  EpgIcon,
  EpisodesIcon,
  ExpandIcon,
  FolderIcon,
  Forward15Icon,
  PauseIcon,
  PipIcon,
  PlayIcon,
  RefreshIcon,
  Replay15Icon,
  SearchIcon,
  SettingsGearIcon,
  SkipBackIcon,
  SkipForwardIcon,
  StarFilledIcon,
  StarIcon,
  SlidersIcon,
  SubtitleIcon
} from "./PlayerIcons";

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
  pluginName?: string;
  pluginLanguage?: string;
  pluginUrl?: string;
  repoId?: string;
  repoName?: string;
  repoUrl?: string;
  seriesUrl?: string;
};

type VideoPlayerBarProps = {
  player: VideoPlayer;
  source: PlaybackSource | null;
  availableSources?: PlaybackSource[];
  episodes?: EpisodeItem[];
  episodeProgress?: Record<string, EpisodeProgressEntry>;
  playlists: SavedPlaylist[];
  channels: Channel[];
  isFullscreen: boolean;
  isTvLayout?: boolean;
  drawerOpen: boolean;
  isBuffering: boolean;
  statusHint?: string;
  currentTime?: number;
  duration?: number;
  hudTimeoutSeconds: number;
  preferredVideoLang?: "all" | "tr" | "en";
  preferredSubtitleLang?: string;
  onChangePreferredSubtitleLang?: (lang: string) => void;
  error: string;
  onTogglePlaylist: (playlistId: string) => void;
  onSetDrawerOpen: (open: boolean) => void;
  onSelectChannel: (channel: Channel) => void;
  favoriteChannelUrls?: string[];
  onToggleFavoriteChannel?: (channel: Channel) => void;
  onMoveChannel?: (channel: Channel, direction: -1 | 1) => void;
  onMoveChannelTo?: (fromUrl: string, toUrl: string) => void;
  onSelectSource?: (source: PlaybackSource) => void;
  onSelectEpisode?: (episode: EpisodeItem) => void;
  onAutoNextEpisode?: (fromEpisodeData: string, nextEpisode: EpisodeItem) => void;
  onToggleEpisodeWatched?: (showTitle: string, episode: EpisodeItem) => void;
  onCancelAutoNextEpisode?: (episodeData: string) => void;
  onFirstFrameRender?: () => void;
  onEnterPip?: () => void;
  onToggleFullscreen: () => void;
  onGoHome: () => void;
  onRetry: () => void;
  onClose: () => void;
  onRegisterBackHandler?: (fn: (() => boolean) | null) => void;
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

function getSourceFormatLabel(source: PlaybackSource): string | null {
  if (source.isLive) return null;
  if (source.isM3u8) return "HLS";
  if (source.contentType) return source.contentType.toUpperCase();
  return null;
}

function buildSourceSubtitle(source: PlaybackSource): string {
  const parts: string[] = [];
  if (typeof source.season === "number" && typeof source.episode === "number") {
    parts.push(`S${source.season} • B${source.episode}`);
  } else if (typeof source.episode === "number") {
    parts.push(`Bölüm ${source.episode}`);
  }
  if (source.episodeName) {
    parts.push(source.episodeName);
  } else if (source.showTitle && source.showTitle !== source.title) {
    parts.push(source.showTitle);
  } else if (source.serverName) {
    parts.push(source.serverName);
  } else if (source.subtitle && source.subtitle !== source.title) {
    parts.push(source.subtitle);
  }
  return parts.join(" · ");
}

function formatTrackLabel(track: VideoTrack | null | undefined): string | null {
  const h = track?.size?.height ?? 0;
  const w = track?.size?.width ?? 0;
  if (h >= 2000 || w >= 3600) return "4K";
  if (h >= 1350 || w >= 2400) return "1440p";
  if (h >= 980 || w >= 1800) return "1080p";
  if (h >= 660 || w >= 1180) return "720p";
  if (h >= 440 || w >= 800) return "480p";
  if (h >= 320) return "360p";
  if (h > 0) return `${h}p`;
  return null;
}

const SeekFramePreview = React.memo(function SeekFramePreview({
  url,
  contentType,
  isM3u8,
  headers,
  targetTime,
  posterUrl,
  isTvUi = false,
  active = true
}: {
  url: string;
  contentType?: StreamContentType;
  isM3u8?: boolean;
  headers?: Record<string, string>;
  targetTime: number;
  posterUrl?: string;
  isTvUi?: boolean;
  active?: boolean;
}) {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const initialTimeRef = useRef(targetTime);
  const lastSeekAtRef = useRef(0);
  const lastSeekTargetRef = useRef(-1);
  const seekTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const previewSource = useMemo(
    () => ({
      uri: url,
      contentType: contentType ?? (isM3u8 ? "hls" : "auto"),
      headers: buildStreamHeaders(url, false, headers)
    }),
    [contentType, headers, isM3u8, url]
  );

  const previewPlayer = useVideoPlayer(previewSource, p => {
    try {
      p.muted = true;
      p.volume = 0;
      p.loop = false;
      p.maxResolution = isTvUi ? { width: 320, height: 180 } : { width: 426, height: 240 };
      p.bufferOptions = {
        preferredForwardBufferDuration: isTvUi ? 1 : 1.5,
        minBufferForPlayback: 0.1,
        maxBufferBytes: (isTvUi ? 2 : 3) * 1024 * 1024
      };
      p.pause();
      if (initialTimeRef.current > 0) {
        p.currentTime = initialTimeRef.current;
      }
    } catch {
      // Ignore if platform rejects optional preview player properties
    }
  });

  useEventListener(previewPlayer, "statusChange", ({ status: nextStatus }) => {
    if (nextStatus === "readyToPlay") {
      setStatus("ready");
      try {
        previewPlayer.pause();
      } catch {
        // ignore
      }
    } else if (nextStatus === "error") {
      setStatus("error");
    } else if (nextStatus === "loading") {
      setStatus(prev => (prev === "ready" ? "ready" : "loading"));
    }
  });

  useEffect(() => {
    if (!active) return;
    if (seekTimerRef.current) {
      clearTimeout(seekTimerRef.current);
      seekTimerRef.current = null;
    }
    const clamped = Math.max(0, Math.round(targetTime));
    if (clamped === lastSeekTargetRef.current) return;

    const applySeek = () => {
      lastSeekAtRef.current = Date.now();
      lastSeekTargetRef.current = clamped;
      try {
        previewPlayer.pause();
        previewPlayer.currentTime = clamped;
      } catch {
        // Ignore if preview decoder is not ready or failed
      }
    };

    const elapsed = Date.now() - lastSeekAtRef.current;
    // Leading-edge immediate seek for instant frame response, throttled to 45ms while dragging
    if (elapsed >= 45) {
      applySeek();
    } else {
      seekTimerRef.current = setTimeout(applySeek, 45 - elapsed);
    }

    return () => {
      if (seekTimerRef.current) {
        clearTimeout(seekTimerRef.current);
        seekTimerRef.current = null;
      }
    };
  }, [active, previewPlayer, targetTime]);

  if (status === "error") {
    return posterUrl ? (
      <Image source={{ uri: posterUrl }} resizeMode="cover" style={styles.seekPreviewImage} />
    ) : null;
  }

  return (
    <View style={styles.seekPreviewMedia}>
      {status !== "ready" && posterUrl && (
        <Image
          source={{ uri: posterUrl }}
          resizeMode="cover"
          style={[styles.seekPreviewImage, { opacity: 0.35 }]}
        />
      )}
      <VideoView
        player={previewPlayer}
        style={[styles.seekPreviewImage, status !== "ready" && { opacity: 0 }]}
        contentFit="cover"
        nativeControls={false}
        surfaceType="textureView"
        allowsPictureInPicture={false}
        startsPictureInPictureAutomatically={false}
      />
      {status !== "ready" && active && (
        <View style={styles.seekPreviewSpinner}>
          <ActivityIndicator size="small" color="#ffffff" />
        </View>
      )}
    </View>
  );
});

function formatSubtitleTrackLabel(track: SubtitleTrack | null | undefined): string {
  if (!track) return "Kapalı";
  const lang = (track.language || "").toLowerCase().trim();
  const langMap: Record<string, string> = {
    tr: "Türkçe",
    tur: "Türkçe",
    en: "İngilizce",
    eng: "İngilizce",
    de: "Almanca",
    ger: "Almanca",
    deu: "Almanca",
    fr: "Fransızca",
    fre: "Fransızca",
    fra: "Fransızca",
    es: "İspanyolca",
    spa: "İspanyolca",
    it: "İtalyanca",
    ita: "İtalyanca",
    ru: "Rusça",
    rus: "Rusça",
    ar: "Arapça",
    ara: "Arapça",
    ja: "Japonca",
    jpn: "Japonca",
    ko: "Korece",
    kor: "Korece"
  };
  const label = (track.label || track.name || "").trim();
  if (label) return label;
  const shortLang = lang.split("-")[0];
  return langMap[lang] || langMap[shortLang] || (lang ? lang.toUpperCase() : "Altyazı");
}

function isSameSubtitleTrack(
  a: SubtitleTrack | null | undefined,
  b: SubtitleTrack | null | undefined
): boolean {
  if (!a || !b) return false;
  if (a.id && b.id) return a.id === b.id;
  return (
    a.language === b.language &&
    a.label === b.label &&
    (a.name || "") === (b.name || "")
  );
}

const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 2] as const;

const PlayerSettingsModal = React.memo(function PlayerSettingsModal({
  visible,
  page,
  isTvUi,
  isLive,
  activeSubtitle,
  subtitleTracks,
  sourceCount,
  activeSourceLabel,
  activeQualityLabel,
  contentFit,
  playbackRate,
  onChangePage,
  onSelectSubtitle,
  onOpenSources,
  onOpenQuality,
  onToggleContentFit,
  onSelectPlaybackRate,
  onClose
}: {
  visible: boolean;
  page: "main" | "subtitles";
  isTvUi: boolean;
  isLive: boolean;
  activeSubtitle: SubtitleTrack | null;
  subtitleTracks: SubtitleTrack[];
  sourceCount: number;
  activeSourceLabel: string;
  activeQualityLabel: string;
  contentFit: "contain" | "cover";
  playbackRate: number;
  onChangePage: (page: "main" | "subtitles") => void;
  onSelectSubtitle: (track: SubtitleTrack | null) => void;
  onOpenSources?: () => void;
  onOpenQuality: () => void;
  onToggleContentFit: () => void;
  onSelectPlaybackRate: (rate: number) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  if (!visible) return null;

  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onClose}>
      <View style={styles.pickerBackdrop}>
        <Pressable
          focusable={false}
          accessible={false}
          style={StyleSheet.absoluteFill}
          onPress={onClose}
        />
        <View
          style={[
            styles.pickerCard,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
          ]}
        >
          <View style={styles.pickerHeader}>
            <View style={styles.pickerTitleWrap}>
              {page === "subtitles" ? (
                <FocusablePressable
                  accessibilityLabel="Geri"
                  onPress={() => onChangePage("main")}
                  style={[styles.modalIconBtn, { backgroundColor: theme.card }]}
                >
                  <ArrowLeftIcon size={16} color={COLORS.text} />
                </FocusablePressable>
              ) : (
                <View style={[styles.pickerTitleIcon, { backgroundColor: theme.accentSoft }]}>
                  <SettingsGearIcon size={16} color={theme.accent} />
                </View>
              )}
              <View>
                <Text style={styles.pickerTitle}>
                  {page === "subtitles" ? "Altyazılar" : "Oynatıcı Ayarları"}
                </Text>
                <Text style={styles.pickerSubtitle}>
                  {page === "subtitles"
                    ? subtitleTracks.length > 0
                      ? `${subtitleTracks.length} altyazı seçeneği`
                      : "Gömülü altyazı bulunamadı"
                    : "Altyazı, kaynak, çözünürlük ve oynatma"}
                </Text>
              </View>
            </View>
            <FocusablePressable
              accessibilityLabel="Kapat"
              onPress={onClose}
              style={[styles.modalIconBtn, { backgroundColor: theme.card }]}
            >
              <CloseIcon size={16} color={COLORS.text} />
            </FocusablePressable>
          </View>

          {page === "main" ? (
            <ScrollView contentContainerStyle={styles.pickerList} showsVerticalScrollIndicator={false}>
              {/* Subtitles */}
              <FocusablePressable
                hasTVPreferredFocus={isTvUi}
                onPress={() => onChangePage("subtitles")}
                style={[styles.pickerRow, { backgroundColor: theme.card }]}
              >
                {({ focused }) => (
                  <>
                    <SubtitleIcon
                      size={18}
                      color={focused || activeSubtitle ? theme.accent : COLORS.textSecondary}
                    />
                    <View style={styles.sourceOptionCopy}>
                      <Text
                        style={[
                          styles.pickerRowText,
                          focused && { color: theme.accent }
                        ]}
                      >
                        Altyazılar
                      </Text>
                      <Text style={styles.sourceOptionMeta}>
                        {activeSubtitle
                          ? formatSubtitleTrackLabel(activeSubtitle)
                          : subtitleTracks.length > 0
                            ? `Kapalı • ${subtitleTracks.length} dil mevcut`
                            : "Bu kaynakta altyazı yok"}
                      </Text>
                    </View>
                    <ChevronRightIcon size={16} color={COLORS.textSecondary} />
                  </>
                )}
              </FocusablePressable>

              {/* Sources */}
              {sourceCount > 0 && onOpenSources && (
                <FocusablePressable
                  onPress={() => {
                    onClose();
                    onOpenSources();
                  }}
                  style={[styles.pickerRow, { backgroundColor: theme.card }]}
                >
                  {({ focused }) => (
                    <>
                      <SlidersIcon
                        size={18}
                        color={focused ? theme.accent : COLORS.textSecondary}
                      />
                      <View style={styles.sourceOptionCopy}>
                        <Text
                          style={[
                            styles.pickerRowText,
                            focused && { color: theme.accent }
                          ]}
                        >
                          Kaynaklar ({sourceCount})
                        </Text>
                        <Text numberOfLines={1} style={styles.sourceOptionMeta}>
                          {activeSourceLabel || "Kaynak değiştir"}
                        </Text>
                      </View>
                      <ChevronRightIcon size={16} color={COLORS.textSecondary} />
                    </>
                  )}
                </FocusablePressable>
              )}

              {/* Quality / Resolution */}
              <FocusablePressable
                onPress={() => {
                  onClose();
                  onOpenQuality();
                }}
                style={[styles.pickerRow, { backgroundColor: theme.card }]}
              >
                {({ focused }) => (
                  <>
                    <SlidersIcon
                      size={18}
                      color={focused ? theme.accent : COLORS.textSecondary}
                    />
                    <View style={styles.sourceOptionCopy}>
                      <Text
                        style={[
                          styles.pickerRowText,
                          focused && { color: theme.accent }
                        ]}
                      >
                        Çözünürlük
                      </Text>
                      <Text style={styles.sourceOptionMeta}>
                        {activeQualityLabel || "Otomatik (En Yüksek)"}
                      </Text>
                    </View>
                    <ChevronRightIcon size={16} color={COLORS.textSecondary} />
                  </>
                )}
              </FocusablePressable>

              {/* Video Fit */}
              <FocusablePressable
                onPress={onToggleContentFit}
                style={[styles.pickerRow, { backgroundColor: theme.card }]}
              >
                {({ focused }) => (
                  <>
                    <ExpandIcon
                      size={17}
                      color={focused ? theme.accent : COLORS.textSecondary}
                    />
                    <View style={styles.sourceOptionCopy}>
                      <Text
                        style={[
                          styles.pickerRowText,
                          focused && { color: theme.accent }
                        ]}
                      >
                        Görüntü Boyutu
                      </Text>
                      <Text style={styles.sourceOptionMeta}>
                        {contentFit === "cover"
                          ? "Ekranı Doldur (Yakınlaştır)"
                          : "Orijinal Oran (Sığdır)"}
                      </Text>
                    </View>
                  </>
                )}
              </FocusablePressable>

              {/* Playback Speed (VOD only) */}
              {!isLive && (
                <View style={[styles.pickerRow, { backgroundColor: theme.card, flexDirection: "column", alignItems: "flex-start", gap: 8 }]}>
                  <Text style={styles.pickerRowText}>Oynatma Hızı</Text>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {PLAYBACK_RATES.map(rate => {
                      const active = Math.abs(playbackRate - rate) < 0.01;
                      return (
                        <FocusablePressable
                          key={`rate-${rate}`}
                          onPress={() => onSelectPlaybackRate(rate)}
                          style={[
                            styles.seasonChip,
                            {
                              backgroundColor: active ? theme.accentSoft : theme.surface,
                              borderColor: active ? theme.accentBorder : COLORS.border
                            }
                          ]}
                        >
                          <Text
                            style={[
                              styles.seasonChipText,
                              active && { color: theme.accent }
                            ]}
                          >
                            {rate}x
                          </Text>
                        </FocusablePressable>
                      );
                    })}
                  </View>
                </View>
              )}
            </ScrollView>
          ) : (
            <ScrollView contentContainerStyle={styles.pickerList} showsVerticalScrollIndicator={false}>
              <FocusablePressable
                hasTVPreferredFocus={isTvUi && !activeSubtitle}
                onPress={() => {
                  onSelectSubtitle(null);
                  onClose();
                }}
                style={[
                  styles.pickerRow,
                  { backgroundColor: theme.card },
                  !activeSubtitle && {
                    backgroundColor: theme.active,
                    borderColor: theme.accentBorder
                  }
                ]}
              >
                {({ focused }) => (
                  <>
                    <View
                      style={[
                        styles.pickerCheck,
                        !activeSubtitle && {
                          backgroundColor: theme.accent,
                          borderColor: theme.accent
                        }
                      ]}
                    >
                      {!activeSubtitle && <CheckIcon size={12} color="#050506" />}
                    </View>
                    <View style={styles.sourceOptionCopy}>
                      <Text
                        style={[
                          styles.pickerRowText,
                          (!activeSubtitle || focused) && {
                            color: theme.accent,
                            fontWeight: !activeSubtitle ? "800" : "700"
                          }
                        ]}
                      >
                        Kapalı
                      </Text>
                      <Text style={styles.sourceOptionMeta}>Altyazıyı devre dışı bırak</Text>
                    </View>
                  </>
                )}
              </FocusablePressable>

              {subtitleTracks.map((track, idx) => {
                const active = isSameSubtitleTrack(activeSubtitle, track);
                return (
                  <FocusablePressable
                    key={`sub-${track.id || track.language || idx}`}
                    hasTVPreferredFocus={isTvUi && active}
                    onPress={() => {
                      onSelectSubtitle(track);
                      onClose();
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
                    {({ focused }) => (
                      <>
                        <View
                          style={[
                            styles.pickerCheck,
                            active && {
                              backgroundColor: theme.accent,
                              borderColor: theme.accent
                            }
                          ]}
                        >
                          {active && <CheckIcon size={12} color="#050506" />}
                        </View>
                        <View style={styles.sourceOptionCopy}>
                          <Text
                            style={[
                              styles.pickerRowText,
                              (active || focused) && {
                                color: theme.accent,
                                fontWeight: active ? "800" : "700"
                              }
                            ]}
                          >
                            {formatSubtitleTrackLabel(track)}
                          </Text>
                          {!!track.language && (
                            <Text style={styles.sourceOptionMeta}>
                              Dil kodu: {track.language.toUpperCase()}
                            </Text>
                          )}
                        </View>
                      </>
                    )}
                  </FocusablePressable>
                );
              })}

              {subtitleTracks.length === 0 && (
                <Text style={[styles.sourceOptionMeta, { paddingHorizontal: 6, paddingTop: 6 }]}>
                  Bu kaynakta gömülü altyazı parçası bulunmuyor. Başka bir kaynak seçerek altyazılı sürüm deneyebilirsin.
                </Text>
              )}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
});

const QualityPickerModal = React.memo(function QualityPickerModal({
  visible,
  isTvUi,
  activeTrack,
  tracks,
  selectedMaxHeight,
  onSelectMaxResolution,
  onClose
}: {
  visible: boolean;
  isTvUi: boolean;
  activeTrack: VideoTrack | null;
  tracks: VideoTrack[];
  selectedMaxHeight: number | null;
  onSelectMaxResolution: (size: { width: number; height: number } | null) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const uniqueResolutions = useMemo(() => {
    if (!visible) return [];
    const map = new Map<number, { width: number; height: number; label: string; bitrate?: number }>();
    for (const t of tracks) {
      const h = t.size?.height ?? 0;
      const w = t.size?.width ?? 0;
      if (h <= 0 || w <= 0) continue;
      const label = formatTrackLabel(t) || `${h}p`;
      const br = t.peakBitrate || t.averageBitrate || t.bitrate || undefined;
      const existing = map.get(h);
      if (!existing || (br && (!existing.bitrate || br > existing.bitrate))) {
        map.set(h, { width: w, height: h, label, bitrate: br });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.height - a.height);
  }, [tracks, visible]);

  if (!visible) return null;

  const hasSelectedRes =
    selectedMaxHeight !== null && uniqueResolutions.some(r => r.height === selectedMaxHeight);
  const actualLabel = formatTrackLabel(activeTrack);
  const actualDims =
    activeTrack?.size?.width && activeTrack?.size?.height
      ? `${activeTrack.size.width}×${activeTrack.size.height}`
      : "";

  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onClose}>
      <View style={styles.pickerBackdrop}>
        <Pressable
          focusable={false}
          accessible={false}
          style={StyleSheet.absoluteFill}
          onPress={onClose}
        />
        <View
          style={[
            styles.pickerCard,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
          ]}
        >
          <View style={styles.pickerHeader}>
            <View style={styles.pickerTitleWrap}>
              <View style={[styles.pickerTitleIcon, { backgroundColor: theme.accentSoft }]}>
                <SlidersIcon size={16} color={theme.accent} />
              </View>
              <View>
                <Text style={styles.pickerTitle}>Görüntü Kalitesi</Text>
                <Text style={styles.pickerSubtitle}>
                  {actualLabel
                    ? `Aktif: ${actualLabel}${actualDims ? ` (${actualDims})` : ""}`
                    : "Otomatik kalite seçimi"}
                </Text>
              </View>
            </View>
            <FocusablePressable
              accessibilityLabel="Kapat"
              onPress={onClose}
              style={[styles.modalIconBtn, { backgroundColor: theme.card }]}
            >
              <CloseIcon size={16} color={COLORS.text} />
            </FocusablePressable>
          </View>

          <ScrollView contentContainerStyle={styles.pickerList} showsVerticalScrollIndicator={false}>
            <FocusablePressable
              hasTVPreferredFocus={isTvUi && !hasSelectedRes}
              onPress={() => {
                onClose();
                onSelectMaxResolution(null);
              }}
              style={[
                styles.pickerRow,
                { backgroundColor: theme.card },
                selectedMaxHeight === null && {
                  backgroundColor: theme.active,
                  borderColor: theme.accentBorder
                }
              ]}
            >
              {({ focused }) => (
                <>
                  <View
                    style={[
                      styles.pickerCheck,
                      selectedMaxHeight === null && {
                        backgroundColor: theme.accent,
                        borderColor: theme.accent
                      }
                    ]}
                  >
                    {selectedMaxHeight === null && <CheckIcon size={12} color="#050506" />}
                  </View>
                  <View style={styles.sourceOptionCopy}>
                    <Text
                      style={[
                        styles.pickerRowText,
                        (selectedMaxHeight === null || focused) && {
                          color: theme.accent,
                          fontWeight: selectedMaxHeight === null ? "800" : "700"
                        }
                      ]}
                    >
                      Otomatik (En Yüksek)
                    </Text>
                    <Text style={styles.sourceOptionMeta}>
                      Bağlantı hızına göre en yüksek mevcut çözünürlüğü seçer
                    </Text>
                  </View>
                </>
              )}
            </FocusablePressable>

            {uniqueResolutions.map(res => {
              const active = selectedMaxHeight === res.height;
              const mbps = res.bitrate ? `${(res.bitrate / 1_000_000).toFixed(1)} Mbps` : "";
              return (
                <FocusablePressable
                  key={`res-${res.height}`}
                  hasTVPreferredFocus={isTvUi && active}
                  onPress={() => {
                    onClose();
                    onSelectMaxResolution({ width: res.width, height: res.height });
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
                  {({ focused }) => (
                    <>
                      <View
                        style={[
                          styles.pickerCheck,
                          active && {
                            backgroundColor: theme.accent,
                            borderColor: theme.accent
                          }
                        ]}
                      >
                        {active && <CheckIcon size={12} color="#050506" />}
                      </View>
                      <View style={styles.sourceOptionCopy}>
                        <Text
                          style={[
                            styles.pickerRowText,
                            (active || focused) && {
                              color: theme.accent,
                              fontWeight: active ? "800" : "700"
                            }
                          ]}
                        >
                          {res.label} ({res.width}×{res.height})
                        </Text>
                        {!!mbps && <Text style={styles.sourceOptionMeta}>{mbps}</Text>}
                      </View>
                    </>
                  )}
                </FocusablePressable>
              );
            })}

            {uniqueResolutions.length === 0 && (
              <Text style={styles.sourceOptionMeta}>
                Bu yayın tek çözünürlüklüdür. Farklı kalite için üstten Kaynak değiştirebilirsin.
              </Text>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
});

const SourcePickerModal = React.memo(function SourcePickerModal({
  visible,
  isTvUi,
  sources,
  activeUrl,
  onSelect,
  onClose
}: {
  visible: boolean;
  isTvUi: boolean;
  sources: PlaybackSource[];
  activeUrl: string;
  onSelect: (source: PlaybackSource) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  if (!visible) return null;
  const hasActive = sources.some(s => s.url === activeUrl);

  return (
    <Modal
      transparent
      animationType="fade"
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={styles.pickerBackdrop}>
        <Pressable
          focusable={false}
          accessible={false}
          style={StyleSheet.absoluteFill}
          onPress={onClose}
        />
        <View
          style={[
            styles.pickerCard,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.borderTint
            }
          ]}
        >
          <View style={styles.pickerHeader}>
            <View style={styles.pickerTitleWrap}>
              <View style={[styles.pickerTitleIcon, { backgroundColor: theme.accentSoft }]}>
                <SlidersIcon size={16} color={theme.accent} />
              </View>
              <View>
                <Text style={styles.pickerTitle}>Kaynak Seç</Text>
                <Text style={styles.pickerSubtitle}>{sources.length} kullanılabilir akış</Text>
              </View>
            </View>
            <FocusablePressable
              accessibilityLabel="Kapat"
              onPress={onClose}
              style={[styles.modalIconBtn, { backgroundColor: theme.card }]}
            >
              <CloseIcon size={16} color={COLORS.text} />
            </FocusablePressable>
          </View>
          <ScrollView contentContainerStyle={styles.pickerList} showsVerticalScrollIndicator={false}>
            {sources.map((item, idx) => {
              const active = item.url === activeUrl;
              const fmt = item.isM3u8
                ? "HLS"
                : item.contentType
                  ? item.contentType.toUpperCase()
                  : "OTOMATİK";
              return (
                <FocusablePressable
                  key={`${item.id}-${idx}`}
                  hasTVPreferredFocus={isTvUi && (active || (!hasActive && idx === 0))}
                  onPress={() => {
                    onClose();
                    onSelect(item);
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
                  {({ focused }) => (
                    <>
                      <View
                        style={[
                          styles.pickerCheck,
                          active && {
                            backgroundColor: theme.accent,
                            borderColor: theme.accent
                          }
                        ]}
                      >
                        {active && <CheckIcon size={12} color="#050506" />}
                      </View>
                      <View style={styles.sourceOptionCopy}>
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.pickerRowText,
                            (active || focused) && {
                              color: theme.accent,
                              fontWeight: active ? "800" : "700"
                            }
                          ]}
                        >
                          {item.serverName || item.subtitle || `Kaynak ${idx + 1}`}
                        </Text>
                        <View style={styles.optionBadgeRow}>
                          {!!item.quality && (
                            <View
                              style={[
                                styles.miniBadge,
                                { backgroundColor: active ? theme.accentSoft : "rgba(255,255,255,0.08)" }
                              ]}
                            >
                              <Text
                                style={[
                                  styles.miniBadgeText,
                                  { color: active || focused ? theme.accent : COLORS.textSecondary }
                                ]}
                              >
                                {item.quality}
                              </Text>
                            </View>
                          )}
                          <View style={[styles.miniBadge, { backgroundColor: "rgba(255,255,255,0.06)" }]}>
                            <Text style={styles.miniBadgeText}>{fmt}</Text>
                          </View>
                        </View>
                      </View>
                    </>
                  )}
                </FocusablePressable>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
});

const EpisodeModalRow = React.memo(function EpisodeModalRow({
  ep,
  epNum,
  rowHeight,
  active,
  preferFocus,
  isWatched,
  progressRatio,
  titleText,
  metaText,
  thumbUri,
  showTitle,
  isTvUi,
  theme,
  onSelect,
  onToggleWatched,
  onClose
}: {
  ep: EpisodeItem;
  epNum: number;
  rowHeight: number;
  active: boolean;
  preferFocus: boolean;
  isWatched: boolean;
  progressRatio: number;
  titleText: string;
  metaText: string;
  thumbUri?: string;
  showTitle?: string;
  isTvUi: boolean;
  theme: ReturnType<typeof useTheme>;
  onSelect: (episode: EpisodeItem) => void;
  onToggleWatched?: (showTitle: string, episode: EpisodeItem) => void;
  onClose: () => void;
}) {
  const [mainFocused, setMainFocused] = useState(false);
  const [watchedFocused, setWatchedFocused] = useState(false);
  const rowFocused = mainFocused || watchedFocused;

  return (
    <View
      style={[
        styles.nfEpRow,
        {
          height: rowHeight,
          backgroundColor: rowFocused
            ? "rgba(255, 255, 255, 0.14)"
            : active
              ? "rgba(255, 255, 255, 0.09)"
              : "rgba(255, 255, 255, 0.04)",
          borderColor: rowFocused
            ? "rgba(255, 255, 255, 0.85)"
            : active
              ? "rgba(255, 255, 255, 0.16)"
              : "rgba(255, 255, 255, 0.06)",
          borderWidth: 1.5
        }
      ]}
    >
      {active && (
        <View
          pointerEvents="none"
          style={[
            styles.nfEpActiveBar,
            { backgroundColor: theme.accent }
          ]}
        />
      )}
      <Pressable
        focusable
        hasTVPreferredFocus={isTvUi && preferFocus}
        onFocus={() => setMainFocused(true)}
        onBlur={() => setMainFocused(false)}
        onPress={() => {
          onClose();
          onSelect(ep);
        }}
        style={({ pressed }) => [
          styles.nfEpMainTouch,
          pressed && { opacity: 0.85 }
        ]}
      >
        <View
          style={[
            styles.nfEpThumbWrap,
            isTvUi && { width: 86, height: 48 }
          ]}
        >
          <SmartPosterImage
            uri={thumbUri}
            contentType="TvSeries"
            resizeMode="cover"
            style={styles.nfEpThumbImg}
            fallbackStyle={styles.nfEpThumbFallback}
          >
            <Text style={styles.nfEpThumbFallbackNum}>{epNum}</Text>
          </SmartPosterImage>
          {active ? (
            <View style={styles.nfEpThumbActiveScrim}>
              <PlayIcon size={13} color="#FFFFFF" />
            </View>
          ) : (
            <View style={styles.nfEpThumbNumBadge}>
              <Text style={styles.nfEpThumbNumBadgeText}>{epNum}</Text>
            </View>
          )}
          {progressRatio > 0 && (
            <View style={styles.nfEpThumbProgressTrack}>
              <View
                style={[
                  styles.nfEpProgressFill,
                  {
                    width: `${Math.round(progressRatio * 100)}%`,
                    backgroundColor: theme.accent
                  }
                ]}
              />
            </View>
          )}
        </View>

        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            numberOfLines={2}
            style={[
              styles.nfEpTitle,
              isTvUi && { fontSize: 13.5, lineHeight: 17.5 },
              active && { color: "#FFFFFF", fontWeight: "700" },
              !active && isWatched && { color: COLORS.textSecondary }
            ]}
          >
            {titleText}
          </Text>
          {!!metaText && (
            <Text
              numberOfLines={1}
              style={[
                styles.nfEpMetaText,
                isTvUi && { fontSize: 10.5 },
                active && { color: theme.accent, fontWeight: "700" },
                !active && isWatched && { color: COLORS.textSecondary }
              ]}
            >
              {metaText}
            </Text>
          )}
        </View>
      </Pressable>

      {onToggleWatched && showTitle && (
        <FocusablePressable
          disableFocusScale
          focusRadius={8}
          focusBorderColor="#FFFFFF"
          onFocus={() => setWatchedFocused(true)}
          onBlur={() => setWatchedFocused(false)}
          accessibilityLabel={
            isWatched ? "İzlenmedi olarak işaretle" : "İzlendi olarak işaretle"
          }
          onPress={() => onToggleWatched(showTitle, ep)}
          style={[
            styles.nfEpWatchedBtn,
            isTvUi && { width: 36, height: 36 },
            {
              backgroundColor: isWatched
                ? "rgba(255, 255, 255, 0.14)"
                : "transparent",
              borderColor: watchedFocused ? "#FFFFFF" : "rgba(255, 255, 255, 0.28)"
            }
          ]}
        >
          {isWatched && (
            <CheckIcon size={isTvUi ? 15 : 13} color={theme.accent} />
          )}
        </FocusablePressable>
      )}
    </View>
  );
});

const EpisodePickerModal = React.memo(function EpisodePickerModal({
  visible,
  isTvUi,
  showTitle,
  fallbackPosterUrl,
  episodes,
  episodeProgress = {},
  activeEpisodeData,
  activeSeason,
  activeEpisodeNumber,
  activeEpisodeName,
  seasons,
  seasonFilter,
  onChangeSeason,
  onSelect,
  onToggleWatched,
  onClose
}: {
  visible: boolean;
  isTvUi: boolean;
  showTitle?: string;
  fallbackPosterUrl?: string;
  episodes: EpisodeItem[];
  episodeProgress?: Record<string, EpisodeProgressEntry>;
  activeEpisodeData?: string;
  activeSeason?: number;
  activeEpisodeNumber?: number;
  activeEpisodeName?: string;
  seasons: number[];
  seasonFilter: number | "all";
  onChangeSeason: (season: number | "all") => void;
  onSelect: (episode: EpisodeItem) => void;
  onToggleWatched?: (showTitle: string, episode: EpisodeItem) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { width, height } = useWindowDimensions();
  const listRef = useRef<FlatList<EpisodeItem>>(null);
  const scrollRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seasonInteractedRef = useRef(false);
  const isLandscape = width > height;
  const drawerWidth = isTvUi
    ? Math.min(480, Math.round(width * 0.46))
    : isLandscape
      ? Math.min(390, Math.round(width * 0.56))
      : Math.min(400, Math.round(width * 0.9));
  const vPad = isLandscape ? 8 : 16;
  const rowHeight = isTvUi ? 68 : 60;
  const rowGap = 6;
  const slotHeight = rowHeight + rowGap;

  const activeIdx = useMemo(
    () =>
      visible
        ? findEpisodeIndex(episodes, {
            episodeData: activeEpisodeData,
            season: activeSeason,
            episode: activeEpisodeNumber,
            episodeName: activeEpisodeName
          })
        : -1,
    [activeEpisodeData, activeEpisodeName, activeEpisodeNumber, activeSeason, episodes, visible]
  );

  useEffect(() => {
    if (!visible) {
      seasonInteractedRef.current = false;
      if (scrollRetryTimerRef.current) {
        clearTimeout(scrollRetryTimerRef.current);
        scrollRetryTimerRef.current = null;
      }
      return;
    }
    if (activeIdx >= 0 && listRef.current) {
      const timer = setTimeout(() => {
        try {
          listRef.current?.scrollToIndex({
            index: activeIdx,
            animated: false,
            viewPosition: 0.35
          });
        } catch {
          // ignore if list not yet laid out
        }
      }, 60);
      return () => {
        clearTimeout(timer);
        if (scrollRetryTimerRef.current) {
          clearTimeout(scrollRetryTimerRef.current);
          scrollRetryTimerRef.current = null;
        }
      };
    }
  }, [activeIdx, visible]);

  const getItemLayout = useCallback(
    (_: ArrayLike<EpisodeItem> | null | undefined, index: number) => ({
      length: slotHeight,
      offset: slotHeight * index,
      index
    }),
    [slotHeight]
  );

  if (!visible) return null;

  const initialFocusIdx = seasonInteractedRef.current
    ? -1
    : activeIdx >= 0
      ? activeIdx
      : 0;

  return (
    <Modal
      transparent
      animationType="fade"
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={styles.nfEpBackdrop}>
        <Pressable
          focusable={false}
          accessible={false}
          style={StyleSheet.absoluteFill}
          onPress={onClose}
        />
        <View
          style={[
            styles.nfEpDrawer,
            {
              width: drawerWidth,
              top: vPad,
              bottom: vPad,
              right: isLandscape ? 10 : 12,
              backgroundColor: "rgba(15, 19, 28, 0.97)",
              borderColor: "rgba(255, 255, 255, 0.1)"
            }
          ]}
        >
          {/* Compact header */}
          <View style={styles.nfEpHeader}>
            <View style={{ flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 8 }}>
              <EpisodesIcon size={16} color={theme.accent} />
              <Text numberOfLines={1} style={styles.nfEpHeaderTitle}>
                Bölümler ({episodes.length})
              </Text>
            </View>
            <FocusablePressable
              accessibilityLabel="Kapat"
              focusBorderColor="#FFFFFF"
              onPress={onClose}
              style={[
                styles.nfEpCloseBtn,
                isTvUi && { width: 34, height: 34 },
                { backgroundColor: "rgba(255, 255, 255, 0.08)" }
              ]}
            >
              <CloseIcon size={isTvUi ? 17 : 15} color={COLORS.text} />
            </FocusablePressable>
          </View>

          {/* Compact season pills */}
          {seasons.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ flexGrow: 0, flexShrink: 0, marginBottom: 8 }}
              contentContainerStyle={styles.nfEpSeasonRow}
            >
              <FocusablePressable
                disableFocusScale
                focusBorderColor="#FFFFFF"
                onPress={() => {
                  seasonInteractedRef.current = true;
                  listRef.current?.scrollToOffset({ offset: 0, animated: false });
                  onChangeSeason("all");
                }}
                style={[
                  styles.nfEpSeasonChip,
                  isTvUi && { paddingHorizontal: 14, paddingVertical: 6 },
                  {
                    backgroundColor:
                      seasonFilter === "all" ? theme.accent : "rgba(255, 255, 255, 0.06)",
                    borderColor:
                      seasonFilter === "all" ? theme.accent : "rgba(255, 255, 255, 0.1)"
                  }
                ]}
              >
                <Text
                  style={[
                    styles.nfEpSeasonText,
                    isTvUi && { fontSize: 12 },
                    seasonFilter === "all" && { color: theme.onAccent, fontWeight: "800" }
                  ]}
                >
                  Tümü
                </Text>
              </FocusablePressable>
              {seasons.map(s => {
                const active = seasonFilter === s;
                return (
                  <FocusablePressable
                    key={`ep-season-${s}`}
                    disableFocusScale
                    focusBorderColor="#FFFFFF"
                    onPress={() => {
                      seasonInteractedRef.current = true;
                      listRef.current?.scrollToOffset({ offset: 0, animated: false });
                      onChangeSeason(s);
                    }}
                    style={[
                      styles.nfEpSeasonChip,
                      isTvUi && { paddingHorizontal: 14, paddingVertical: 6 },
                      {
                        backgroundColor: active ? theme.accent : "rgba(255, 255, 255, 0.06)",
                        borderColor: active ? theme.accent : "rgba(255, 255, 255, 0.1)"
                      }
                    ]}
                  >
                    <Text
                      style={[
                        styles.nfEpSeasonText,
                        isTvUi && { fontSize: 12 },
                        active && { color: theme.onAccent, fontWeight: "800" }
                      ]}
                    >
                      Sezon {s}
                    </Text>
                  </FocusablePressable>
                );
              })}
            </ScrollView>
          )}

          {/* Scrollable bounded episode list with deterministic TV focus & auto-scroll */}
          <FlatList
            ref={listRef}
            data={episodes}
            keyExtractor={(ep, idx) => `${ep.data}-${idx}`}
            getItemLayout={getItemLayout}
            removeClippedSubviews={false}
            initialNumToRender={isTvUi ? 10 : 12}
            maxToRenderPerBatch={10}
            windowSize={5}
            onScrollToIndexFailed={({ index }) => {
              if (scrollRetryTimerRef.current) clearTimeout(scrollRetryTimerRef.current);
              scrollRetryTimerRef.current = setTimeout(() => {
                scrollRetryTimerRef.current = null;
                try {
                  listRef.current?.scrollToOffset({
                    offset: Math.max(0, index * slotHeight - slotHeight * 2),
                    animated: false
                  });
                } catch {
                  // ignore
                }
              }, 80);
            }}
            style={{ flex: 1 }}
            contentContainerStyle={styles.nfEpList}
            showsVerticalScrollIndicator={false}
            renderItem={({ item: ep, index: idx }) => {
              const active = idx === activeIdx || (Boolean(activeEpisodeData) && activeEpisodeData === ep.data);
              const prog = showTitle ? findEpisodeProgress(episodeProgress, showTitle, ep) : null;
              const isWatched = Boolean(prog?.completed);
              const progressRatio =
                !isWatched && prog && prog.durationSeconds > 0
                  ? Math.min(1, Math.max(0.04, prog.positionSeconds / prog.durationSeconds))
                  : 0;
              const epNum = typeof ep.episode === "number" ? ep.episode : idx + 1;
              const cleanedName = (ep.name || "").trim();
              const lowerClean = cleanedName.toLocaleLowerCase("tr-TR");
              const alreadyHasNum =
                lowerClean.includes(`${epNum}. bölüm`) ||
                lowerClean.includes(`${epNum}. bolum`) ||
                lowerClean.includes(`${epNum} bölüm`) ||
                lowerClean.includes(`${epNum} bolum`) ||
                lowerClean.includes(`bölüm ${epNum}`) ||
                lowerClean.includes(`bolum ${epNum}`);
              const titleText = cleanedName
                ? alreadyHasNum
                  ? cleanedName
                  : `${epNum}. ${cleanedName}`
                : `${epNum}. Bölüm`;
              const metaParts: string[] = [];
              if (seasons.length > 1 && seasonFilter === "all" && typeof ep.season === "number") {
                metaParts.push(`Sezon ${ep.season}`);
              }
              if (active) metaParts.push("Oynatılıyor");
              else if (isWatched) metaParts.push("İzlendi");
              const thumbUri = ep.posterUrl || fallbackPosterUrl;

              return (
                <EpisodeModalRow
                  ep={ep}
                  epNum={epNum}
                  rowHeight={rowHeight}
                  active={active}
                  preferFocus={idx === initialFocusIdx}
                  isWatched={isWatched}
                  progressRatio={progressRatio}
                  titleText={titleText}
                  metaText={metaParts.join(" • ")}
                  thumbUri={thumbUri}
                  showTitle={showTitle}
                  isTvUi={isTvUi}
                  theme={theme}
                  onSelect={onSelect}
                  onToggleWatched={onToggleWatched}
                  onClose={onClose}
                />
              );
            }}
          />
        </View>
      </View>
    </Modal>
  );
});

export const VideoPlayerBar = React.memo(function VideoPlayerBar({
  player,
  source,
  availableSources = [],
  episodes = [],
  episodeProgress = {},
  playlists,
  channels,
  isFullscreen,
  isTvLayout = false,
  drawerOpen,
  isBuffering,
  statusHint = "",
  currentTime: currentTimeProp,
  duration: durationProp,
  hudTimeoutSeconds,
  preferredVideoLang = "all",
  preferredSubtitleLang = "",
  onChangePreferredSubtitleLang,
  error,
  onTogglePlaylist,
  onSetDrawerOpen,
  onSelectChannel,
  favoriteChannelUrls = [],
  onToggleFavoriteChannel,
  onMoveChannel,
  onMoveChannelTo,
  onSelectSource,
  onSelectEpisode,
  onAutoNextEpisode,
  onToggleEpisodeWatched,
  onCancelAutoNextEpisode,
  onFirstFrameRender,
  onToggleFullscreen,
  onGoHome,
  onRetry,
  onClose,
  onRegisterBackHandler
}: VideoPlayerBarProps) {
  const theme = useTheme();
  const { width: vpWidth, height: vpHeight } = useWindowDimensions();
  const isDesktopOrWsa = isDesktopOrWsaWindow(vpWidth, vpHeight);
  const isTvUi = Boolean(Platform.isTV || isTvLayout);
  const tv = useTvScale(isTvUi);
  const playerSafeInsets = useAppSafeInsets(isTvUi, true);
  const drawerRowHeight = isTvUi ? tv.dim(48, 56) : 52;
  const drawerListRef = useRef<FlatList<Channel>>(null);
  const videoViewRef = useRef<VideoView>(null);
  const [hudVisible, setHudVisible] = useState(false);
  const [hudMounted, setHudMounted] = useState(false);
  const hudOpacity = useRef(new Animated.Value(0)).current;
  const hudAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const edgeRafRef = useRef<number | null>(null);
  const pendingDrawerScrollRef = useRef(false);
  const [appForeground, setAppForeground] = useState(() => AppState.currentState === "active");
  const [localCurrentTime, setLocalCurrentTime] = useState(() => currentTimeProp ?? 0);
  const [localDuration, setLocalDuration] = useState(() => durationProp ?? 0);

  useEffect(() => {
    const sub = AppState.addEventListener("change", next => {
      setAppForeground(next === "active");
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    setLocalCurrentTime(0);
    setLocalDuration(0);
  }, [source?.url]);

  const currentTime = currentTimeProp !== undefined ? currentTimeProp : localCurrentTime;
  const duration = durationProp !== undefined ? durationProp : localDuration;

  const handleTriggerPip = async () => {
    if (!isTvUi && !isDesktopOrWsa) {
      try {
        if (videoViewRef.current && source?.url) {
          await videoViewRef.current.startPictureInPicture();
          return;
        }
      } catch {
        // System PiP unavailable on this build/device
      }
    }
    setZapPillText("Sistem PiP bu cihazda desteklenmiyor");
    if (zapTimerRef.current) clearTimeout(zapTimerRef.current);
    zapTimerRef.current = setTimeout(() => setZapPillText(""), 2400);
  };

  const [zapPillText, setZapPillText] = useState("");
  const [seekBadge, setSeekBadge] = useState<{ direction: "back" | "forward"; text: string } | null>(null);
  const [drawerCategory, setDrawerCategory] = useState("Tümü");
  const [drawerSearchVisible, setDrawerSearchVisible] = useState(false);
  const [drawerSearchQuery, setDrawerSearchQuery] = useState("");
  const [pickerMode, setPickerMode] = useState<"none" | "playlist" | "category">("none");
  const [drawerEditMode, setDrawerEditMode] = useState(false);
  const [movingChannelUrl, setMovingChannelUrl] = useState<string | null>(null);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [draggingTargetIndex, setDraggingTargetIndex] = useState<number | null>(null);
  const draggingIndexRef = useRef<number | null>(null);
  const draggingTargetRef = useRef<number | null>(null);
  const dragOffsetY = useRef(new Animated.Value(0)).current;
  const drawerChannelsRef = useRef<Channel[]>([]);
  const drawerSlotRef = useRef(drawerRowHeight + 6);
  drawerSlotRef.current = drawerRowHeight + 6;
  const onMoveChannelToRef = useRef(onMoveChannelTo);
  onMoveChannelToRef.current = onMoveChannelTo;

  const finishDragReorder = useCallback(() => {
    const fromIdx = draggingIndexRef.current;
    const toIdx = draggingTargetRef.current;
    const list = drawerChannelsRef.current;
    draggingIndexRef.current = null;
    draggingTargetRef.current = null;
    setDraggingIndex(null);
    setDraggingTargetIndex(null);
    dragOffsetY.setValue(0);
    if (
      fromIdx !== null &&
      toIdx !== null &&
      fromIdx !== toIdx &&
      fromIdx >= 0 &&
      toIdx >= 0 &&
      fromIdx < list.length &&
      toIdx < list.length
    ) {
      const fromCh = list[fromIdx];
      const toCh = list[toIdx];
      if (fromCh && toCh && onMoveChannelToRef.current) {
        onMoveChannelToRef.current(fromCh.url, toCh.url);
      }
    }
  }, [dragOffsetY]);

  const drawerDragPan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: () => draggingIndexRef.current !== null,
        onMoveShouldSetPanResponder: () => draggingIndexRef.current !== null,
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_, gesture) => {
          const startIdx = draggingIndexRef.current;
          if (startIdx === null) return;
          const listLen = drawerChannelsRef.current.length;
          if (listLen <= 1) return;
          const slot = drawerSlotRef.current || 58;
          dragOffsetY.setValue(gesture.dy);
          const raw = Math.round(startIdx + gesture.dy / slot);
          const clamped = Math.max(0, Math.min(listLen - 1, raw));
          if (clamped !== draggingTargetRef.current) {
            draggingTargetRef.current = clamped;
            setDraggingTargetIndex(clamped);
          }
        },
        onPanResponderRelease: () => {
          finishDragReorder();
        },
        onPanResponderTerminate: () => {
          finishDragReorder();
        }
      }),
    [dragOffsetY, finishDragReorder]
  );
  const [drawerHeaderNode, setDrawerHeaderNode] = useState<number | null>(null);
  const registerDrawerHeaderRef = useCallback(
    (node: React.ComponentRef<typeof Pressable> | null) => {
      let handle: number | null = null;
      if (node) {
        try {
          handle = findNodeHandle(node) ?? null;
        } catch {
          handle = null;
        }
      }
      setDrawerHeaderNode(prev => (prev === handle ? prev : handle));
    },
    []
  );
  const [numericBuffer, setNumericBuffer] = useState("");
  const numericTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastZapAtRef = useRef(0);
  const centerTapRef = useRef<React.ComponentRef<typeof Pressable> | null>(null);
  const [centerFocusEpoch, setCenterFocusEpoch] = useState(0);
  const zapResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const favoriteSet = useMemo(() => new Set(favoriteChannelUrls), [favoriteChannelUrls]);

  const commitNumericJump = useCallback(
    (digits: string) => {
      if (numericTimerRef.current) {
        clearTimeout(numericTimerRef.current);
        numericTimerRef.current = null;
      }
      const clean = digits.replace(/[^0-9]/g, "");
      setNumericBuffer("");
      if (!clean || channels.length === 0) return;
      const num = parseInt(clean, 10);
      if (!Number.isFinite(num) || num < 1 || num > channels.length) {
        showZapPillBriefly(`Kanal bulunamadı: ${clean}`, 2000);
        return;
      }
      const target = channels[num - 1];
      if (target) {
        onSelectChannel(target);
        showZapPillBriefly(`${String(num).padStart(2, "0")} • ${target.name}`, 3200);
      }
    },
    [channels, onSelectChannel]
  );

  const pushNumericDigit = useCallback(
    (digit: string) => {
      setNumericBuffer(prev => {
        const cleanPrev = prev.replace(/[^0-9]/g, "");
        if (cleanPrev.length >= 4) return cleanPrev;
        const next = (cleanPrev + digit).replace(/[^0-9]/g, "").slice(0, 4);
        if (numericTimerRef.current) {
          clearTimeout(numericTimerRef.current);
          numericTimerRef.current = null;
        }
        if (next.length >= 4) {
          // 4 digits completed: jump immediately on next tick.
          numericTimerRef.current = setTimeout(() => {
            commitNumericJump(next);
          }, 0);
        } else {
          // Wait 3 seconds for another digit before jumping.
          numericTimerRef.current = setTimeout(() => {
            commitNumericJump(next);
          }, 3000);
        }
        return next;
      });
    },
    [commitNumericJump]
  );

  useEffect(() => {
    return () => {
      if (numericTimerRef.current) clearTimeout(numericTimerRef.current);
      if (zapResetTimerRef.current) clearTimeout(zapResetTimerRef.current);
    };
  }, []);

  const isLiveRef = useRef(Boolean(source?.isLive));
  isLiveRef.current = Boolean(source?.isLive);
  const stepChannelRef = useRef<(direction: -1 | 1, viaZap?: boolean) => void>(() => {});
  useEffect(() => {
    if (!isTvUi || !source?.isLive) return;
    const numSub = DeviceEventEmitter.addListener("onTvNumericKey", (digit: string) => {
      if (drawerOpenRef.current) return;
      if (typeof digit === "string" && /^[0-9]$/.test(digit)) {
        pushNumericDigit(digit);
      }
    });
    const chSub = DeviceEventEmitter.addListener("onTvChannelStep", (dir: number) => {
      if (drawerOpenRef.current) return;
      if (dir === -1 || dir === 1) {
        stepChannelRef.current(dir, true);
      }
    });
    return () => {
      numSub.remove();
      chSub.remove();
    };
  }, [isTvUi, pushNumericDigit, source?.isLive]);
  const [sourcePickerVisible, setSourcePickerVisible] = useState(false);
  const [qualityPickerVisible, setQualityPickerVisible] = useState(false);
  const [playerSettingsVisible, setPlayerSettingsVisible] = useState(false);
  const [playerSettingsPage, setPlayerSettingsPage] = useState<"main" | "subtitles">("main");
  const [epgMap, setEpgMap] = useState<Record<string, EpgProgramme[]>>({});
  const [epgVersion, setEpgVersion] = useState(0);
  const [epgLoading, setEpgLoading] = useState(false);
  const [channelEpgVisible, setChannelEpgVisible] = useState(false);

  const loadEpg = useCallback(async (force = false) => {
    setEpgLoading(true);
    try {
      const map = await fetchTurkishEpg(force);
      setEpgMap(map);
      setEpgVersion(v => v + 1);
    } finally {
      setEpgLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!source?.isLive) {
      setChannelEpgVisible(false);
      return;
    }
    void loadEpg(false);
  }, [loadEpg, source?.isLive]);

  useEffect(() => {
    if (!source?.isLive || (!drawerOpen && !channelEpgVisible)) return;
    if (Object.keys(epgMap).length === 0) {
      void loadEpg(false);
    }
    const id = setInterval(() => {
      setEpgVersion(v => v + 1);
    }, 60_000);
    return () => clearInterval(id);
  }, [channelEpgVisible, drawerOpen, epgMap, loadEpg, source?.isLive]);
  const [videoContentFit, setVideoContentFit] = useState<"contain" | "cover">("contain");
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [activeSubtitleTrack, setActiveSubtitleTrack] = useState<SubtitleTrack | null>(() => {
    try {
      return player.subtitleTrack ?? null;
    } catch {
      return null;
    }
  });
  const [availableSubtitleTracks, setAvailableSubtitleTracks] = useState<SubtitleTrack[]>(() => {
    try {
      return player.availableSubtitleTracks ?? [];
    } catch {
      return [];
    }
  });
  const preferredVideoLangRef = useRef(preferredVideoLang);
  preferredVideoLangRef.current = preferredVideoLang;
  const preferredSubtitleLangRef = useRef(preferredSubtitleLang);
  preferredSubtitleLangRef.current = preferredSubtitleLang;
  const [activeVideoTrack, setActiveVideoTrack] = useState<VideoTrack | null>(() => {
    try {
      return player.videoTrack ?? null;
    } catch {
      return null;
    }
  });
  const [availableTracks, setAvailableTracks] = useState<VideoTrack[]>(() => {
    try {
      return player.availableVideoTracks ?? [];
    } catch {
      return [];
    }
  });
  const [selectedMaxHeight, setSelectedMaxHeight] = useState<number | null>(null);
  const [episodePickerVisible, setEpisodePickerVisible] = useState(false);
  const [episodeSeasonFilter, setEpisodeSeasonFilter] = useState<number | "all">("all");
  const [steppingEdge, setSteppingEdge] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [trackWidth, setTrackWidth] = useState(0);
  const progressTrackRef = useRef<any>(null);
  const trackPageXRef = useRef(0);
  const [centerWidth, setCenterWidth] = useState(0);
  const [isSeeking, setIsSeeking] = useState(false);
  const [seekPreviewTime, setSeekPreviewTime] = useState(0);
  const [scrubFocused, setScrubFocused] = useState(false);
  const [scrubLocked, setScrubLocked] = useState(false);
  const [scrubCenterPreferFocus, setScrubCenterPreferFocus] = useState(false);
  const [dpadScrubActive, setDpadScrubActive] = useState(false);
  const dpadScrubTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dpadScrubCommitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rapidScrubCountRef = useRef(0);
  const lastScrubTapRef = useRef(0);
  const lastScrubStepAtRef = useRef(0);
  const wasPlayingBeforeScrubRef = useRef(false);
  const lockedScrubBarRef = useRef<any>(null);
  const scrubLockedRef = useRef(false);
  scrubLockedRef.current = scrubLocked;
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;
  const scrubFocusedRef = useRef(scrubFocused);
  scrubFocusedRef.current = scrubFocused;
  const currentTimeRef = useRef(currentTime);
  currentTimeRef.current = currentTime;
  const hudMountedRef = useRef(hudMounted);
  hudMountedRef.current = hudMounted;
  const livePulse = useRef(new Animated.Value(1)).current;

  const nextEpisode = useMemo(() => {
    if (!source || source.isLive || episodes.length < 2) return null;
    return getNextEpisodeInList(episodes, {
      episodeData: source.episodeData,
      season: source.season,
      episode: source.episode,
      episodeName: source.episodeName
    });
  }, [episodes, source?.episode, source?.episodeData, source?.episodeName, source?.isLive, source?.season]);

  // Subscribe locally and only re-render when the clock/progress UI or next-episode countdown is actually visible
  useEventListener(player, "timeUpdate", event => {
    if (currentTimeProp !== undefined) return;
    const dur = player.duration || 0;
    currentTimeRef.current = event.currentTime;
    durationRef.current = dur;
    const inNextEpWindow =
      Boolean(nextEpisode && onSelectEpisode && !source?.isLive) &&
      Number.isFinite(dur) &&
      dur >= 60 &&
      dur - event.currentTime <= 18;
    const uiNeedsTick = !isFullscreen || (hudMountedRef.current && !drawerOpenRef.current) || inNextEpWindow;
    if (!uiNeedsTick) return;
    // Saat saniye gösterir: aynı saniye içindeki güncellemelerde çubuğu yeniden çizme.
    setLocalCurrentTime(Math.floor(event.currentTime));
    setLocalDuration(prev => (prev === dur ? prev : dur));
  });

  useEffect(() => {
    if (!hudVisible || currentTimeProp !== undefined) return;
    try {
      const cur = player.currentTime || currentTimeRef.current;
      const dur = player.duration || durationRef.current;
      setLocalCurrentTime(cur);
      setLocalDuration(dur);
    } catch {
      // ignore
    }
  }, [currentTimeProp, hudVisible, player]);

  const applyPreferredSubtitle = useCallback(
    (tracks: SubtitleTrack[]) => {
      const pref = (preferredSubtitleLangRef.current || "").toLowerCase().trim();
      if (!pref) return;
      try {
        if (pref === "off") {
          player.subtitleTrack = null;
          setActiveSubtitleTrack(null);
          return;
        }
        const match = tracks.find(t => {
          const lang = (t.language || "").toLowerCase().trim();
          return lang === pref || lang.startsWith(`${pref}-`) || (pref.length >= 2 && lang.startsWith(pref));
        });
        if (match) {
          player.subtitleTrack = match;
          setActiveSubtitleTrack(match);
        }
      } catch {
        // Ignore if subtitle selection isn't supported
      }
    },
    [player]
  );

  const applyPreferredAudio = useCallback(
    (tracks: AudioTrack[]) => {
      const pref = preferredVideoLangRef.current || "all";
      if (pref === "all" || tracks.length === 0) return;
      try {
        const match = tracks.find(t => matchesAudioTrackVideoLang(t, pref));
        if (match) {
          const cur = player.audioTrack;
          if (!cur || cur.id !== match.id || cur.language !== match.language) {
            player.audioTrack = match;
          }
        }
      } catch {
        // Ignore if audio track selection isn't supported on this stream/platform
      }
    },
    [player]
  );

  useEventListener(player, "subtitleTrackChange", event => {
    setActiveSubtitleTrack(event.subtitleTrack ?? null);
  });

  useEventListener(player, "availableSubtitleTracksChange", event => {
    const nextSubs = event.availableSubtitleTracks ?? [];
    setAvailableSubtitleTracks(nextSubs);
    applyPreferredSubtitle(nextSubs);
  });

  useEventListener(player, "availableAudioTracksChange", event => {
    applyPreferredAudio(event.availableAudioTracks ?? []);
  });

  useEventListener(player, "sourceLoad", event => {
    const nextSubs = event.availableSubtitleTracks ?? [];
    setAvailableSubtitleTracks(nextSubs);
    applyPreferredSubtitle(nextSubs);
    applyPreferredAudio(event.availableAudioTracks ?? []);
  });

  useEventListener(player, "videoTrackChange", event => {
    setActiveVideoTrack(event.videoTrack ?? null);
    try {
      const nextTracks = player.availableVideoTracks ?? [];
      setAvailableTracks(prev => {
        if (prev.length === nextTracks.length) {
          let same = true;
          for (let i = 0; i < prev.length; i++) {
            if (
              prev[i].size?.width !== nextTracks[i].size?.width ||
              prev[i].size?.height !== nextTracks[i].size?.height ||
              prev[i].id !== nextTracks[i].id
            ) {
              same = false;
              break;
            }
          }
          if (same) return prev;
        }
        return nextTracks;
      });
    } catch {
      // Ignore
    }
  });

  useEffect(() => {
    setSelectedMaxHeight(null);
    setPlaybackRate(1);
    try {
      player.maxResolution = null;
      player.playbackRate = 1;
      setActiveVideoTrack(player.videoTrack ?? null);
      setAvailableTracks(player.availableVideoTracks ?? []);
      const subs = player.availableSubtitleTracks ?? [];
      setAvailableSubtitleTracks(subs);
      setActiveSubtitleTrack(player.subtitleTrack ?? null);
      applyPreferredSubtitle(subs);
      applyPreferredAudio(player.availableAudioTracks ?? []);
    } catch {
      // Ignore
    }
  }, [applyPreferredAudio, applyPreferredSubtitle, player, preferredVideoLang, source?.url]);

  useEffect(() => {
    if (hudAnimRef.current) {
      hudAnimRef.current.stop();
      hudAnimRef.current = null;
    }
    if (hudVisible && !drawerOpen) {
      setHudMounted(true);
      const anim = Animated.timing(hudOpacity, {
        toValue: 1,
        duration: isTvUi ? 210 : 190,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true
      });
      hudAnimRef.current = anim;
      anim.start(({ finished }) => {
        if (finished && hudAnimRef.current === anim) hudAnimRef.current = null;
      });
    } else {
      const anim = Animated.timing(hudOpacity, {
        toValue: 0,
        duration: isTvUi ? 170 : 160,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true
      });
      hudAnimRef.current = anim;
      anim.start(({ finished }) => {
        if (hudAnimRef.current === anim) hudAnimRef.current = null;
        if (finished) setHudMounted(false);
      });
    }
    return () => {
      if (hudAnimRef.current) {
        hudAnimRef.current.stop();
        hudAnimRef.current = null;
      }
    };
  }, [drawerOpen, hudOpacity, hudVisible, isTvUi]);

  useEffect(() => {
    return () => {
      if (edgeRafRef.current !== null) {
        cancelAnimationFrame(edgeRafRef.current);
        edgeRafRef.current = null;
      }
    };
  }, []);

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

  const NEXT_EP_COUNTDOWN_SEC = 15;
  const [nextEpCancelled, setNextEpCancelled] = useState(false);
  const nextEpAutoTriggeredRef = useRef<string | null>(null);

  useEffect(() => {
    setNextEpCancelled(false);
    nextEpAutoTriggeredRef.current = null;
  }, [source?.episodeData, source?.id]);

  const nextEpRemainingSec = useMemo(() => {
    if (
      !nextEpisode ||
      !onSelectEpisode ||
      !source ||
      !source.url ||
      source.isLive ||
      !Number.isFinite(duration) ||
      duration < 60 ||
      currentTime <= 0
    ) {
      return null;
    }
    const rem = duration - currentTime;
    if (rem <= 0 || rem > NEXT_EP_COUNTDOWN_SEC) return null;
    return rem;
  }, [currentTime, duration, nextEpisode, onSelectEpisode, source]);

  const showNextEpisodeCard =
    nextEpRemainingSec !== null &&
    !nextEpCancelled &&
    !drawerOpen &&
    !isSeeking &&
    !scrubLocked &&
    !isBuffering;

  useEffect(() => {
    if (
      !nextEpisode ||
      !source?.url ||
      !source?.episodeData ||
      nextEpCancelled ||
      nextEpRemainingSec === null ||
      isPaused ||
      isBuffering ||
      isSeeking ||
      scrubLocked
    ) {
      return;
    }
    const threshold = isTvUi ? 1.1 : 0.8;
    if (nextEpRemainingSec <= threshold && nextEpAutoTriggeredRef.current !== source.episodeData) {
      nextEpAutoTriggeredRef.current = source.episodeData;
      if (onAutoNextEpisode) {
        onAutoNextEpisode(source.episodeData, nextEpisode);
      } else {
        onSelectEpisode?.(nextEpisode);
      }
    }
  }, [
    isBuffering,
    isPaused,
    isSeeking,
    isTvUi,
    nextEpCancelled,
    nextEpRemainingSec,
    nextEpisode,
    onAutoNextEpisode,
    onSelectEpisode,
    scrubLocked,
    source?.episodeData,
    source?.url
  ]);

  const liveBadgeVisible = Boolean(source?.isLive && appForeground && (!isFullscreen || hudMounted || zapPillText));
  useEffect(() => {
    if (!liveBadgeVisible || isTvUi) {
      livePulse.setValue(1);
      return;
    }
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(livePulse, {
          toValue: 0.3,
          duration: 720,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true
        }),
        Animated.timing(livePulse, {
          toValue: 1,
          duration: 720,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true
        })
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [isTvUi, liveBadgeVisible, livePulse]);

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
  const isSeekingRef = useRef(isSeeking);
  isSeekingRef.current = isSeeking;
  const trackWidthRef = useRef(trackWidth);
  trackWidthRef.current = trackWidth;
  const durationRef = useRef(duration);
  durationRef.current = duration;
  const seekStartXRef = useRef(0);
  const seekPreviewRef = useRef(0);

  const drawerCategories = useMemo(() => {
    const base = Array.from(new Set(channels.map(c => c.category)));
    return favoriteSet.size > 0 ? ["Tümü", "Favoriler", ...base] : ["Tümü", ...base];
  }, [channels, favoriteSet.size]);

  const drawerChannels = useMemo(() => {
    const tokens = tokenizeSearchQuery(drawerSearchQuery);
    return channels.filter(
      c =>
        (drawerCategory === "Tümü" ||
          (drawerCategory === "Favoriler"
            ? favoriteSet.has(c.url)
            : c.category === drawerCategory)) &&
        (tokens.length === 0 || matchesSearchQuery(c.name, drawerSearchQuery, tokens))
    );
  }, [channels, drawerCategory, drawerSearchQuery, favoriteSet]);
  drawerChannelsRef.current = drawerChannels;

  useEffect(() => {
    if (drawerCategory === "Favoriler" && favoriteSet.size === 0) {
      setDrawerCategory("Tümü");
    }
  }, [drawerCategory, favoriteSet.size]);

  const activeDrawerIndex = useMemo(
    () => (source ? drawerChannels.findIndex(c => c.id === source.id) : -1),
    [drawerChannels, source?.id]
  );
  const initialDrawerIndex = activeDrawerIndex > 0 ? Math.max(0, activeDrawerIndex - 2) : 0;

  const enabledPlaylistsCount = useMemo(
    () => playlists.reduce((acc, p) => (p.enabled ? acc + 1 : acc), 0),
    [playlists]
  );

  useEffect(() => {
    const justOpened = drawerOpen && !prevDrawerOpenRef.current;
    prevDrawerOpenRef.current = drawerOpen;
    if (!drawerOpen || !source) {
      pendingDrawerScrollRef.current = false;
      return;
    }

    if (justOpened) {
      const inCurrentCategory = drawerChannels.some(c => c.id === source.id);
      if (!inCurrentCategory && drawerCategory !== "Tümü") {
        pendingDrawerScrollRef.current = true;
        setDrawerCategory("Tümü");
        return;
      }
      // initialScrollIndex already mounts FlatList directly at the active channel on frame 0
      pendingDrawerScrollRef.current = false;
      return;
    }

    if (!pendingDrawerScrollRef.current) return;
    if (drawerCategory !== "Tümü" && !drawerChannels.some(c => c.id === source.id)) return;
    pendingDrawerScrollRef.current = false;

    if (activeDrawerIndex >= 0) {
      try {
        drawerListRef.current?.scrollToIndex({
          index: Math.max(0, activeDrawerIndex - 2),
          animated: false
        });
      } catch {
        // Ignore if list not yet measured
      }
    }
  }, [activeDrawerIndex, drawerOpen, source?.id, drawerCategory, drawerChannels, channels]);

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
    }, 1100);
  }

  function scheduleHudHide() {
    clearHideTimer();
    if (
      isPausedRef.current ||
      scrubFocusedRef.current ||
      scrubLockedRef.current ||
      isSeekingRef.current ||
      drawerOpenRef.current
    ) {
      return;
    }
    const timeoutSec = isTvUi
      ? Math.max(hudTimeoutSeconds, 8)
      : hudTimeoutSeconds;
    hideTimerRef.current = setTimeout(() => {
      if (
        isPausedRef.current ||
        scrubFocusedRef.current ||
        scrubLockedRef.current ||
        isSeekingRef.current ||
        drawerOpenRef.current
      ) {
        return;
      }
      setHudVisible(false);
    }, timeoutSec * 1000);
  }

  function showHudTemporarily() {
    clearHideTimer();
    clearZapTimer();
    setZapPillText("");
    setHudVisible(true);
    scheduleHudHide();
  }

  function showZapPillBriefly(label: string, durationMs = 2000) {
    clearZapTimer();
    setZapPillText(label);
    zapTimerRef.current = setTimeout(() => {
      setZapPillText("");
    }, durationMs);
  }

  const liveTvHintShownRef = useRef(false);
  useEffect(() => {
    if (!isTvUi || !source?.isLive) {
      liveTvHintShownRef.current = false;
      return;
    }
    if (liveTvHintShownRef.current || drawerOpen || hudVisible) return;
    liveTvHintShownRef.current = true;
    showZapPillBriefly("OK: Kanal Listesi  •  ▲▼: Kanal Değiştir  •  Geri: Çık", 4500);
  }, [drawerOpen, hudVisible, isTvUi, source?.isLive]);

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
      setHudMounted(false);
      hudOpacity.setValue(0);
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
  }, [hudOpacity, isFullscreen]);

  useEventListener(player, "playingChange", event => {
    setIsPaused(!event.isPlaying);
  });

  useEffect(() => {
    try {
      setIsPaused(Boolean(source?.url && !player.playing));
    } catch {
      setIsPaused(false);
    }
  }, [player, source?.id, source?.url]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) => {
          if (isSeekingRef.current) return false;
          const absDx = Math.abs(gesture.dx);
          const absDy = Math.abs(gesture.dy);
          if (absDx > 18 && absDx > absDy) return true;
          // Vertical swipe on Live TV (only when drawer is closed) changes channels.
          if (
            !drawerOpenRef.current &&
            isLiveRef.current &&
            channels.length > 1 &&
            absDy > 24 &&
            absDy > absDx * 1.3
          ) {
            return true;
          }
          return false;
        },
        onPanResponderRelease: (_, gesture) => {
          const absDx = Math.abs(gesture.dx);
          const absDy = Math.abs(gesture.dy);
          if (absDx >= absDy) {
            if (gesture.dx > 48 && channels.length > 0) {
              openDrawer();
            } else if (gesture.dx < -48 && drawerOpenRef.current) {
              closeDrawer();
            }
          } else if (!drawerOpenRef.current && isLiveRef.current && channels.length > 1) {
            if (gesture.dy < -48) {
              stepChannelRef.current(1, true);
            } else if (gesture.dy > 48) {
              stepChannelRef.current(-1, true);
            }
          }
        }
      }),
    [channels.length]
  );

  function handleTogglePlay() {
    try {
      if (player.playing) {
        player.pause();
        setIsPaused(true);
      } else {
        player.play();
        setIsPaused(false);
      }
    } catch {
      // Fallback to local state if player property throws
      setIsPaused(prev => !prev);
    }
    if (isFullscreen) {
      showHudTemporarily();
    }
  }

  stepChannelRef.current = handleStepChannel;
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
      lastZapAtRef.current = Date.now();
      setSteppingEdge(true);
      if (zapResetTimerRef.current) clearTimeout(zapResetTimerRef.current);
      // Give Android TV focus manager a clean frame to release the edge trigger and re-seat focus on center.
      setCenterFocusEpoch(e => e + 1);
      zapResetTimerRef.current = setTimeout(() => {
        zapResetTimerRef.current = null;
        setSteppingEdge(false);
      }, 80);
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
        if (edgeRafRef.current !== null) cancelAnimationFrame(edgeRafRef.current);
        edgeRafRef.current = requestAnimationFrame(() => {
          edgeRafRef.current = null;
          setSteppingEdge(false);
        });
        showSeekBadgeBriefly(
          seconds < 0 ? "back" : "forward",
          seconds < 0 ? `-${Math.abs(seconds)} sn` : `+${seconds} sn`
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
    const isTouchTap = typeof locationX === "number" && locationX > 0 && centerWidth > 0;
    const side: "left" | "right" =
      isTouchTap && locationX < centerWidth / 2 ? "left" : "right";

    // Android TV OK while HUD is hidden: Live TV opens channel drawer; VOD pauses and reveals controls
    if (isTvUi && !hudVisible && !isTouchTap) {
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      if (source?.isLive && channels.length > 0) {
        openDrawer();
        return;
      }
      if (!source?.isLive) {
        try {
          if (player.playing) {
            player.pause();
            setIsPaused(true);
          }
        } catch {
          // Ignore if player not ready
        }
      }
      showHudTemporarily();
      return;
    }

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

  // Whenever scrubCenterPreferFocus flips false while scrub-locked, flip back to true
  // on the next frame so ReactViewManager.setTVPreferredFocus runs native view.requestFocus().
  useEffect(() => {
    if (!scrubLocked || scrubCenterPreferFocus) return;
    const raf = requestAnimationFrame(() => {
      if (scrubLockedRef.current) {
        setScrubCenterPreferFocus(true);
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [scrubLocked, scrubCenterPreferFocus]);

  function enterScrubLock() {
    const dur = durationRef.current;
    if (!Number.isFinite(dur) || dur <= 0) return;
    if (dpadScrubCommitTimerRef.current) {
      clearTimeout(dpadScrubCommitTimerRef.current);
      dpadScrubCommitTimerRef.current = null;
    }
    if (dpadScrubTimerRef.current) {
      clearTimeout(dpadScrubTimerRef.current);
      dpadScrubTimerRef.current = null;
    }
    try {
      wasPlayingBeforeScrubRef.current = Boolean(player.playing);
      if (player.playing) {
        player.pause();
        setIsPaused(true);
      }
    } catch {
      wasPlayingBeforeScrubRef.current = !isPausedRef.current;
    }
    const base = dpadScrubActive ? seekPreviewRef.current : currentTimeRef.current;
    seekPreviewRef.current = base;
    lastScrubStepAtRef.current = Date.now();
    setSeekPreviewTime(base);
    setDpadScrubActive(true);
    setScrubLocked(true);
    setScrubCenterPreferFocus(false);
    clearHideTimer();
    setHudVisible(true);
  }

  function stepScrubLock(direction: -1 | 1) {
    const dur = durationRef.current;
    if (!Number.isFinite(dur) || dur <= 0) return;
    const now = Date.now();
    if (now - lastScrubStepAtRef.current < 180) {
      // Always pull focus back to center bar even when throttled so OK never gets stuck on -1/+1 button
      setScrubCenterPreferFocus(false);
      return;
    }
    lastScrubStepAtRef.current = now;
    const target = Math.max(0, Math.min(dur, seekPreviewRef.current + direction * 60));
    seekPreviewRef.current = target;
    setSeekPreviewTime(target);
    setDpadScrubActive(true);
    clearHideTimer();
    // Toggle false -> true so Android native ReactViewManager.setTVPreferredFocus calls requestFocus()
    setScrubCenterPreferFocus(false);
  }

  function commitScrubLock() {
    const target = seekPreviewRef.current;
    setScrubLocked(false);
    setScrubCenterPreferFocus(false);
    setDpadScrubActive(false);
    rapidScrubCountRef.current = 0;
    try {
      player.currentTime = target;
      if (wasPlayingBeforeScrubRef.current) {
        player.play();
        setIsPaused(false);
      }
    } catch {
      // Ignore if seek/play unsupported
    }
    showHudTemporarily();
  }

  function cancelScrubLock() {
    setScrubLocked(false);
    setScrubCenterPreferFocus(false);
    setDpadScrubActive(false);
    rapidScrubCountRef.current = 0;
    try {
      if (wasPlayingBeforeScrubRef.current) {
        player.play();
        setIsPaused(false);
      }
    } catch {
      // Ignore if play unsupported
    }
    showHudTemporarily();
  }

  function hideHud() {
    clearHideTimer();
    setHudVisible(false);
  }

  function commitPendingDpadSeek() {
    if (dpadScrubCommitTimerRef.current) {
      clearTimeout(dpadScrubCommitTimerRef.current);
      dpadScrubCommitTimerRef.current = null;
    }
    if (dpadScrubActive) {
      try {
        player.currentTime = seekPreviewRef.current;
      } catch {
        // Ignore if seek unsupported
      }
      setDpadScrubActive(false);
    }
    rapidScrubCountRef.current = 0;
  }

  function handleDpadScrub(direction: -1 | 1) {
    const dur = durationRef.current;
    if (!Number.isFinite(dur) || dur <= 0) return;

    const now = Date.now();
    if (now - lastScrubTapRef.current < 1200) {
      rapidScrubCountRef.current += 1;
    } else {
      rapidScrubCountRef.current = 1;
    }
    lastScrubTapRef.current = now;
    const step =
      rapidScrubCountRef.current >= 8
        ? 60
        : rapidScrubCountRef.current >= 4
          ? 30
          : 15;

    const base = dpadScrubActive ? seekPreviewRef.current : currentTimeRef.current;
    const target = Math.max(0, Math.min(dur, base + direction * step));
    seekPreviewRef.current = target;
    setSeekPreviewTime(target);
    setDpadScrubActive(true);
    clearHideTimer();
    setHudVisible(true);

    // Debounce ExoPlayer seek so rapid remote taps scrub smoothly without stalling
    if (dpadScrubCommitTimerRef.current) {
      clearTimeout(dpadScrubCommitTimerRef.current);
    }
    dpadScrubCommitTimerRef.current = setTimeout(() => {
      dpadScrubCommitTimerRef.current = null;
      try {
        player.currentTime = seekPreviewRef.current;
      } catch {
        // Ignore if seek unsupported
      }
    }, 420);

    if (dpadScrubTimerRef.current) clearTimeout(dpadScrubTimerRef.current);
    dpadScrubTimerRef.current = setTimeout(() => {
      setDpadScrubActive(false);
      rapidScrubCountRef.current = 0;
      scheduleHudHide();
    }, 1600);
  }

  useEffect(() => {
    if (!hudVisible) {
      setScrubFocused(false);
      setScrubLocked(false);
      setScrubCenterPreferFocus(false);
      setDpadScrubActive(false);
      rapidScrubCountRef.current = 0;
      if (dpadScrubTimerRef.current) {
        clearTimeout(dpadScrubTimerRef.current);
        dpadScrubTimerRef.current = null;
      }
    }
  }, [hudVisible]);

  useEffect(() => {
    if (!isFullscreen || !hudVisible) return;
    if (isPaused || scrubFocused || scrubLocked) {
      clearHideTimer();
    } else {
      scheduleHudHide();
    }
  }, [isFullscreen, hudVisible, isPaused, scrubFocused, scrubLocked]);

  useEffect(() => {
    return () => {
      if (dpadScrubTimerRef.current) {
        clearTimeout(dpadScrubTimerRef.current);
        dpadScrubTimerRef.current = null;
      }
      if (dpadScrubCommitTimerRef.current) {
        clearTimeout(dpadScrubCommitTimerRef.current);
        dpadScrubCommitTimerRef.current = null;
      }
    };
  }, []);

  const hasDuration = Number.isFinite(duration) && duration > 0;
  const showScrubPreview = (isSeeking || scrubLocked) && hasDuration;
  const displayedTime = isSeeking || dpadScrubActive || scrubLocked ? seekPreviewTime : currentTime;
  const progressRatio = hasDuration
    ? Math.max(0, Math.min(1, displayedTime / duration))
    : 1;
  const progressPct = Math.round(progressRatio * 100);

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
          const dur = durationRef.current;
          const w = trackWidthRef.current;
          if (w <= 0 || dur <= 0) return;
          clearHideTimer();

          const applyPageX = (pageX: number, originX: number, widthVal: number) => {
            const x = Math.max(0, Math.min(widthVal, pageX - originX));
            seekStartXRef.current = x;
            const targetTime = (x / widthVal) * dur;
            seekPreviewRef.current = targetTime;
            setSeekPreviewTime(targetTime);
            setIsSeeking(true);
          };

          const rawPageX = e.nativeEvent.pageX;
          if (progressTrackRef.current && typeof progressTrackRef.current.measureInWindow === "function") {
            progressTrackRef.current.measureInWindow((originX: number, _y: number, measuredW: number) => {
              const effW = measuredW > 0 ? measuredW : w;
              trackPageXRef.current = originX;
              trackWidthRef.current = effW;
              applyPageX(rawPageX, originX, effW);
            });
          } else {
            applyPageX(rawPageX, trackPageXRef.current, w);
          }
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

  const backStateRef = useRef({
    scrubLocked,
    drawerOpen,
    hudVisible,
    playerSettingsVisible,
    playerSettingsPage,
    channelEpgVisible,
    cancelScrubLock,
    closeDrawer,
    hideHud,
    scheduleHudHide
  });
  backStateRef.current = {
    scrubLocked,
    drawerOpen,
    hudVisible,
    playerSettingsVisible,
    playerSettingsPage,
    channelEpgVisible,
    cancelScrubLock,
    closeDrawer,
    hideHud,
    scheduleHudHide
  };

  useEffect(() => {
    if (!onRegisterBackHandler) return;
    onRegisterBackHandler(() => {
      const s = backStateRef.current;
      if (s.channelEpgVisible) {
        setChannelEpgVisible(false);
        s.scheduleHudHide();
        return true;
      }
      if (s.playerSettingsVisible) {
        if (s.playerSettingsPage === "subtitles") {
          setPlayerSettingsPage("main");
        } else {
          setPlayerSettingsVisible(false);
          s.scheduleHudHide();
        }
        return true;
      }
      if (s.scrubLocked) {
        s.cancelScrubLock();
        return true;
      }
      if (s.drawerOpen) {
        s.closeDrawer();
        return true;
      }
      if (s.hudVisible) {
        s.hideHud();
        return true;
      }
      return false;
    });
    return () => {
      onRegisterBackHandler(null);
    };
  }, [onRegisterBackHandler]);

  if (!source) {
    return null;
  }

  const formatLabel = getSourceFormatLabel(source);
  const subtitleText = buildSourceSubtitle(source);
  const actualTrackLabel = formatTrackLabel(activeVideoTrack);
  const activeSourceLabel = source.serverName || source.subtitle || "";
  const activeChannelObj = source.isLive
    ? channels.find(c => c.id === source.id) || null
    : null;
  const activeChannelNowNext =
    source.isLive && epgVersion > 0
      ? getChannelNowNext(activeChannelObj?.name || source.title, epgMap)
      : { current: null, next: null };
  const activeChannelEpgLine = source.isLive ? formatNowNextBadge(activeChannelNowNext) : "";
  const activeChannelEpgProgress =
    source.isLive && activeChannelNowNext.current
      ? getEpgProgressPct(activeChannelNowNext.current)
      : 0;
  const activeChannelRemainingMin =
    source.isLive && activeChannelNowNext.current
      ? Math.max(0, Math.ceil((activeChannelNowNext.current.e - Date.now()) / 60000))
      : 0;

  const sharedModals = (
    <>
      <ChannelEpgModal
        visible={Boolean(source.isLive && channelEpgVisible)}
        isTvLayout={isTvUi}
        channelName={activeChannelObj?.name || source.title}
        channelLogo={activeChannelObj?.logo || source.posterUrl}
        epgMap={epgMap}
        loading={epgLoading}
        onRefresh={() => {
          void loadEpg(true);
        }}
        onClose={() => {
          setChannelEpgVisible(false);
          scheduleHudHide();
        }}
      />
      <PlayerSettingsModal
        visible={playerSettingsVisible}
        page={playerSettingsPage}
        isTvUi={isTvUi}
        isLive={Boolean(source.isLive)}
        activeSubtitle={activeSubtitleTrack}
        subtitleTracks={availableSubtitleTracks}
        sourceCount={onSelectSource ? availableSources.length : 0}
        activeSourceLabel={activeSourceLabel}
        activeQualityLabel={actualTrackLabel || ""}
        contentFit={videoContentFit}
        playbackRate={playbackRate}
        onChangePage={setPlayerSettingsPage}
        onSelectSubtitle={track => {
          setActiveSubtitleTrack(track);
          try {
            player.subtitleTrack = track;
          } catch {
            // Ignore on unsupported platforms
          }
          onChangePreferredSubtitleLang?.(track ? (track.language || "").toLowerCase() : "off");
        }}
        onOpenSources={
          availableSources.length > 0 && onSelectSource
            ? () => {
                setSourcePickerVisible(true);
              }
            : undefined
        }
        onOpenQuality={() => setQualityPickerVisible(true)}
        onToggleContentFit={() =>
          setVideoContentFit(prev => (prev === "contain" ? "cover" : "contain"))
        }
        onSelectPlaybackRate={rate => {
          setPlaybackRate(rate);
          try {
            player.playbackRate = rate;
          } catch {
            // Ignore on unsupported platforms
          }
        }}
        onClose={() => {
          setPlayerSettingsVisible(false);
          setPlayerSettingsPage("main");
          scheduleHudHide();
        }}
      />
      <QualityPickerModal
        visible={qualityPickerVisible}
        isTvUi={isTvUi}
        activeTrack={activeVideoTrack}
        tracks={availableTracks}
        selectedMaxHeight={selectedMaxHeight}
        onSelectMaxResolution={size => {
          setSelectedMaxHeight(size ? size.height : null);
          try {
            player.maxResolution = size;
          } catch {
            // Ignore on unsupported platforms
          }
        }}
        onClose={() => {
          setQualityPickerVisible(false);
          scheduleHudHide();
        }}
      />
      <SourcePickerModal
        visible={sourcePickerVisible}
        isTvUi={isTvUi}
        sources={availableSources}
        activeUrl={source.url}
        onSelect={item => onSelectSource?.(item)}
        onClose={() => {
          setSourcePickerVisible(false);
          scheduleHudHide();
        }}
      />
      <EpisodePickerModal
        visible={episodePickerVisible}
        isTvUi={isTvUi}
        showTitle={source.showTitle || source.title.split(" • ")[0]}
        fallbackPosterUrl={source.posterUrl}
        episodes={filteredModalEpisodes}
        episodeProgress={episodeProgress}
        activeEpisodeData={source.episodeData}
        activeSeason={source.season}
        activeEpisodeNumber={source.episode}
        activeEpisodeName={source.episodeName}
        seasons={episodeSeasons}
        seasonFilter={episodeSeasonFilter}
        onChangeSeason={setEpisodeSeasonFilter}
        onSelect={ep => onSelectEpisode?.(ep)}
        onToggleWatched={onToggleEpisodeWatched}
        onClose={() => {
          setEpisodePickerVisible(false);
          scheduleHudHide();
        }}
      />
    </>
  );

  const fullscreenOverlays = isFullscreen ? (
    <>
        {/* Blurred Atmospheric Backdrop only while resolving initial source URL */}
        {!source.url && !error && (
          <View pointerEvents="none" style={styles.blurredBackdropWrap}>
            {source.posterUrl ? (
              <Image
                source={{ uri: source.posterUrl }}
                style={styles.blurredBackdropImage}
                resizeMode="cover"
                fadeDuration={isTvUi ? 0 : 120}
                blurRadius={isTvUi ? 0 : 28}
              />
            ) : isTvUi ? (
              <View style={[styles.blurredBackdropImage, { backgroundColor: "#060910" }]} />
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
                    <Stop offset="55%" stopColor="#05070c" stopOpacity="1" />
                    <Stop offset="100%" stopColor={theme.active} stopOpacity="0.95" />
                  </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="100" height="100" fill="url(#beqBg)" />
                <Circle cx="78" cy="24" r="32" fill={theme.accent} opacity="0.14" />
                <Circle cx="20" cy="82" r="28" fill={theme.accent} opacity="0.09" />
              </Svg>
            )}
            <View style={styles.blurredBackdropScrim} />
          </View>
        )}

        {/* D-Pad edge triggers when controls & drawer are closed (still active during subtle retry warnings) */}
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
                <Pressable
                  focusable
                  accessibilityLabel="Oynatıcı kontrollerini göster"
                  onFocus={() => {
                    if (Date.now() - lastZapAtRef.current < 1200) return;
                    showHudTemporarily();
                  }}
                  style={styles.leftEdgeTrigger}
                />
                <Pressable
                  focusable
                  accessibilityLabel="Oynatıcı kontrollerini göster"
                  onFocus={() => {
                    if (Date.now() - lastZapAtRef.current < 1200) return;
                    showHudTemporarily();
                  }}
                  style={styles.rightEdgeTrigger}
                />
              </>
            )}
            {hasDuration && !source.isLive && (
              <>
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
          </>
        )}

        {/* Center tap / TV OK layer (remains interactive even while subtle retry warning is shown) */}
        {!drawerOpen && (
          <Pressable
            key={`center-${centerFocusEpoch}`}
            ref={centerTapRef}
            focusable={!hudMounted && !drawerOpen}
            hasTVPreferredFocus={isTvUi && !hudMounted && !drawerOpen}
            accessibilityLabel="Oynatıcı kontrollerini göster veya gizle"
            onLayout={e => setCenterWidth(e.nativeEvent.layout.width)}
            onPress={e => handleCenterPress(e.nativeEvent?.locationX)}
            style={styles.centerTapLayer}
          />
        )}

        {/* Unified subtle notice pill / TV top-left broadcast banner with EPG now playing */}
        {!!zapPillText && !drawerOpen && !error && (
          source?.isLive ? (() => {
            const chIdx = channels.findIndex(c => c.id === source.id);
            const chNum = chIdx >= 0 ? String(chIdx + 1).padStart(2, "0") : "";
            const zapNowNext =
              epgVersion > 0
                ? getChannelNowNext(activeChannelObj?.name || source.title, epgMap)
                : { current: null, next: null };
            const zapEpgText = zapNowNext.current
              ? `${zapNowNext.current.t} (${formatNowNextBadge(zapNowNext)})`
              : formatNowNextBadge(zapNowNext);
            const zapEpgProgress = zapNowNext.current ? getEpgProgressPct(zapNowNext.current) : 0;
            return (
              <View
                pointerEvents="none"
                importantForAccessibility="no-hide-descendants"
                style={{
                  position: "absolute",
                  top: 22,
                  left: 26,
                  maxWidth: 440,
                  zIndex: 40
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 11,
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                    borderRadius: 14,
                    backgroundColor: "rgba(8, 11, 17, 0.88)",
                    borderWidth: 1,
                    borderColor: "rgba(255, 255, 255, 0.14)"
                  }}
                >
                  <ChannelLogo
                    uri={activeChannelObj?.logo || source.posterUrl}
                    name={source.title}
                    selected
                    size={38}
                  />
                  <View style={{ flexShrink: 1, minWidth: 140 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      {!!chNum && (
                        <Text
                          style={{
                            color: theme.accent,
                            fontSize: 13,
                            fontWeight: "900",
                            fontVariant: ["tabular-nums"]
                          }}
                        >
                          {chNum}
                        </Text>
                      )}
                      <Text
                        numberOfLines={1}
                        style={{
                          color: "#FFFFFF",
                          fontSize: 16,
                          fontWeight: "800",
                          flexShrink: 1
                        }}
                      >
                        {source.title}
                      </Text>
                      <View
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: 3,
                          backgroundColor: "#EF4444"
                        }}
                      />
                    </View>
                    {!!zapEpgText && (
                      <>
                        <Text
                          numberOfLines={1}
                          style={{
                            color: "#93C5FD",
                            fontSize: 12,
                            fontWeight: "700",
                            marginTop: 2
                          }}
                        >
                          ● {zapEpgText}
                        </Text>
                        {zapEpgProgress > 0 && (
                          <View
                            style={{
                              height: 2,
                              borderRadius: 2,
                              backgroundColor: "rgba(255,255,255,0.16)",
                              marginTop: 3,
                              overflow: "hidden"
                            }}
                          >
                            <View
                              style={{
                                height: "100%",
                                width: `${zapEpgProgress}%`,
                                backgroundColor: theme.accent
                              }}
                            />
                          </View>
                        )}
                      </>
                    )}
                    <Text
                      numberOfLines={1}
                      style={{
                        color: "rgba(255, 255, 255, 0.56)",
                        fontSize: 10.5,
                        fontWeight: "600",
                        marginTop: 3
                      }}
                    >
                      {isTvUi
                        ? "OK: Kanallar • ▲▼: Kanal • 0-9: Ara • Geri: Çık"
                        : "▲▼ Sürükle: Kanal • Sağa Sürükle: Kanallar • Dokun: Kontrol"}
                    </Text>
                  </View>
                </View>
              </View>
            );
          })() : (
            <View
              pointerEvents="none"
              importantForAccessibility="no-hide-descendants"
              style={[styles.subtleErrorWrap, hudVisible && { bottom: 92 }]}
            >
              <View style={styles.subtleErrorPill}>
                <Text numberOfLines={2} style={styles.subtleErrorText}>
                  {zapPillText}
                </Text>
              </View>
            </View>
          )
        )}

        {/* Top-Right Numeric Channel Jump OSD + Hardware 0-9 Listener (Android TV Live TV) */}
        {isTvUi && source?.isLive && !drawerOpen && (
          <TextInput
            value=""
            onChangeText={text => {
              const digits = text.replace(/[^0-9]/g, "");
              if (digits) pushNumericDigit(digits[digits.length - 1]);
            }}
            onSubmitEditing={() => {
              if (numericBuffer) commitNumericJump(numericBuffer);
            }}
            keyboardType="number-pad"
            showSoftInputOnFocus={false}
            caretHidden
            blurOnSubmit={false}
            accessible={false}
            style={{
              position: "absolute",
              width: 1,
              height: 1,
              opacity: 0,
              top: 0,
              right: 0
            }}
          />
        )}
        {isTvUi && source?.isLive && !!numericBuffer && (() => {
          const idx = parseInt(numericBuffer, 10);
          const previewCh =
            Number.isFinite(idx) && idx >= 1 && idx <= channels.length ? channels[idx - 1] : null;
          return (
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                top: 22,
                left: 26,
                zIndex: 55,
                paddingHorizontal: 16,
                paddingVertical: 10,
                borderRadius: 14,
                backgroundColor: "rgba(8, 11, 17, 0.94)",
                borderWidth: 1.5,
                borderColor: theme.accent,
                alignItems: "flex-start",
                minWidth: 150
              }}
            >
              <Text
                style={{
                  color: "#FFFFFF",
                  fontSize: 28,
                  fontWeight: "900",
                  fontVariant: ["tabular-nums"]
                }}
              >
                {numericBuffer}
              </Text>
              <Text
                numberOfLines={1}
                style={{
                  color: previewCh ? theme.accent : "#FCA5A5",
                  fontSize: 11.5,
                  fontWeight: "700",
                  maxWidth: 200
                }}
              >
                {previewCh ? previewCh.name : "Kanal yok"}
              </Text>
              <Text
                style={{
                  color: "rgba(255,255,255,0.58)",
                  fontSize: 10.5,
                  fontWeight: "600",
                  marginTop: 2
                }}
              >
                {numericBuffer.length >= 4 ? "Açılıyor…" : "3 sn içinde açılır"}
              </Text>
            </View>
          );
        })()}

        {/* Double-tap / D-Pad Seek Feedback Badge */}
        {seekBadge && !isSeeking && (
          <View
            pointerEvents="none"
            style={[
              styles.seekRippleWrap,
              seekBadge.direction === "back" ? styles.seekRippleLeft : styles.seekRippleRight
            ]}
          >
            <View
              style={[
                styles.seekRippleBox,
                {
                  borderColor: theme.accentBorder,
                  backgroundColor: "rgba(12, 14, 20, 0.86)"
                }
              ]}
            >
              <View
                style={[
                  styles.seekRippleIconCircle,
                  {
                    backgroundColor: theme.accentSoft,
                    borderColor: theme.accentBorder
                  }
                ]}
              >
                {seekBadge.direction === "back" ? (
                  <Replay15Icon size={isTvUi ? 30 : 24} color={theme.accent} strokeWidth={2.2} />
                ) : (
                  <Forward15Icon size={isTvUi ? 30 : 24} color={theme.accent} strokeWidth={2.2} />
                )}
              </View>
              <Text style={[styles.seekRippleText, isTvUi && { fontSize: 16 }]}>
                {seekBadge.direction === "back" ? "« " : ""}
                {seekBadge.text}
                {seekBadge.direction === "forward" ? " »" : ""}
              </Text>
            </View>
          </View>
        )}

        {/* Next Episode Auto-Play Countdown Card */}
        {showNextEpisodeCard && nextEpisode && nextEpRemainingSec !== null && (
          <View
            style={[
              styles.nextEpCard,
              isTvUi && {
                right: 36,
                bottom: hudVisible ? 116 : 36,
                width: tv.dim(280, 340)
              },
              !isTvUi && { bottom: hudVisible ? 96 : 24 },
              {
                backgroundColor: "rgba(12, 14, 20, 0.94)",
                borderColor: theme.borderTint
              }
            ]}
          >
            <View style={styles.nextEpHeaderRow}>
              <Text style={[styles.nextEpKicker, isTvUi && { fontSize: tv.font(10, 12) }, { color: theme.accent }]}>
                SONRAKİ BÖLÜM
              </Text>
              <Text style={[styles.nextEpCountdown, isTvUi && { fontSize: tv.font(11, 13) }]}>
                {Math.max(1, Math.ceil(nextEpRemainingSec))} sn
              </Text>
            </View>
            <Text
              numberOfLines={1}
              style={[styles.nextEpTitle, isTvUi && { fontSize: tv.font(13, 17) }]}
            >
              {typeof nextEpisode.season === "number" && typeof nextEpisode.episode === "number"
                ? `S${nextEpisode.season} • B${nextEpisode.episode} — ${nextEpisode.name}`
                : nextEpisode.name}
            </Text>
            <View style={styles.nextEpBarTrack}>
              <View
                style={[
                  styles.nextEpBarFill,
                  {
                    backgroundColor: theme.accent,
                    width: `${Math.max(0, Math.min(100, (nextEpRemainingSec / NEXT_EP_COUNTDOWN_SEC) * 100))}%`
                  }
                ]}
              />
            </View>
            <View style={styles.nextEpActions}>
              <FocusablePressable
                hasTVPreferredFocus={isTvUi && !hudVisible}
                focusBorderColor="#ffffff"
                onPress={() => {
                  nextEpAutoTriggeredRef.current = source.episodeData || null;
                  onSelectEpisode?.(nextEpisode);
                }}
                style={[
                  styles.nextEpPrimaryBtn,
                  isTvUi && { height: tv.dim(34, 42), paddingHorizontal: 16 },
                  { backgroundColor: theme.accent }
                ]}
              >
                <SkipForwardIcon size={isTvUi ? 15 : 13} color={theme.onAccent} />
                <Text
                  style={[
                    styles.nextEpPrimaryText,
                    isTvUi && { fontSize: tv.font(12, 15) },
                    { color: theme.onAccent }
                  ]}
                >
                  Şimdi Geç
                </Text>
              </FocusablePressable>

              <FocusablePressable
                onPress={() => {
                  setNextEpCancelled(true);
                  if (source.episodeData) {
                    onCancelAutoNextEpisode?.(source.episodeData);
                  }
                }}
                style={[
                  styles.nextEpCancelBtn,
                  isTvUi && { height: tv.dim(34, 42), paddingHorizontal: 14 },
                  { backgroundColor: theme.card, borderColor: theme.borderTint }
                ]}
              >
                {({ focused }) => (
                  <Text
                    style={[
                      styles.nextEpCancelText,
                      isTvUi && { fontSize: tv.font(12, 15) },
                      focused && { color: theme.accent }
                    ]}
                  >
                    İptal
                  </Text>
                )}
              </FocusablePressable>
            </View>
          </View>
        )}

        {/* Cinematic Auto-Hiding HUD Overlay */}
        {hudMounted && !drawerOpen && (
          <Animated.View
            pointerEvents="box-none"
            style={[
              styles.fullscreenOverlay,
              isTvUi
                ? {
                    paddingHorizontal: tv.pad(28, 42),
                    paddingVertical: tv.pad(22, 30)
                  }
                : {
                    paddingTop: Math.max(14, playerSafeInsets.top),
                    paddingBottom: Math.max(14, playerSafeInsets.bottom),
                    paddingLeft: Math.max(16, playerSafeInsets.left),
                    paddingRight: Math.max(16, playerSafeInsets.right)
                  },
              { opacity: hudOpacity }
            ]}
          >
            {/* Top Gradient Scrim (zero-SVG layered fade on TV for silky HUD transitions) */}
            <View pointerEvents="none" style={styles.topGradientScrim}>
              {isTvUi ? (
                <>
                  <View style={{ position: "absolute", top: 0, left: 0, right: 0, height: "42%", backgroundColor: "#03050a", opacity: 0.72 }} />
                  <View style={{ position: "absolute", top: "42%", left: 0, right: 0, height: "34%", backgroundColor: "#03050a", opacity: 0.36 }} />
                </>
              ) : (
                <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
                  <Defs>
                    <LinearGradient id="hudTopGrad" x1="0" y1="0" x2="0" y2="1">
                      <Stop offset="0%" stopColor="#03050a" stopOpacity="0.92" />
                      <Stop offset="55%" stopColor="#03050a" stopOpacity="0.48" />
                      <Stop offset="100%" stopColor="#03050a" stopOpacity="0" />
                    </LinearGradient>
                  </Defs>
                  <Rect x="0" y="0" width="100" height="100" fill="url(#hudTopGrad)" />
                </Svg>
              )}
            </View>

            {/* Bottom Gradient Scrim (zero-SVG layered fade on TV) */}
            <View pointerEvents="none" style={styles.bottomGradientScrim}>
              {isTvUi ? (
                <>
                  <View style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: "48%", backgroundColor: "#03050a", opacity: 0.84 }} />
                  <View style={{ position: "absolute", bottom: "48%", left: 0, right: 0, height: "32%", backgroundColor: "#03050a", opacity: 0.42 }} />
                </>
              ) : (
                <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
                  <Defs>
                    <LinearGradient id="hudBotGrad" x1="0" y1="0" x2="0" y2="1">
                      <Stop offset="0%" stopColor="#03050a" stopOpacity="0" />
                      <Stop offset="45%" stopColor="#03050a" stopOpacity="0.56" />
                      <Stop offset="100%" stopColor="#03050a" stopOpacity="0.95" />
                    </LinearGradient>
                  </Defs>
                  <Rect x="0" y="0" width="100" height="100" fill="url(#hudBotGrad)" />
                </Svg>
              )}
            </View>

            {/* TOP BAR */}
            <Animated.View
              pointerEvents={scrubLocked ? "none" : "box-none"}
              importantForAccessibility={scrubLocked ? "no-hide-descendants" : "auto"}
              style={[
                styles.fullscreenTopBar,
                scrubLocked && { opacity: 0.4 },
                {
                  transform: [
                    {
                      translateY: hudOpacity.interpolate({
                        inputRange: [0, 1],
                        outputRange: [-14, 0]
                      })
                    }
                  ]
                }
              ]}
            >
              <View style={[styles.fullscreenTopLeft, isTvUi && { gap: tv.pad(10, 14) }]}>
                <FocusablePressable
                  focusable={!scrubLocked}
                  disabled={scrubLocked}
                  focusScale={isTvUi ? 1.15 : 1.05}
                  accessibilityLabel="Geri dön"
                  onFocus={showHudTemporarily}
                  onPress={scrubLocked ? undefined : onClose}
                  style={[
                    styles.hudCircleBtn,
                    isTvUi && {
                      width: tv.dim(38, 46),
                      height: tv.dim(38, 46),
                      borderRadius: tv.dim(19, 23)
                    }
                  ]}
                >
                  {({ focused }) => (
                    <ArrowLeftIcon
                      size={isTvUi ? tv.dim(19, 23) : 19}
                      color={focused ? theme.accent : COLORS.text}
                    />
                  )}
                </FocusablePressable>

                <View style={styles.hudTitleBlock}>
                  <View style={styles.hudTitleRow}>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.hudTitle,
                        isTvUi && { fontSize: tv.font(16, 24) }
                      ]}
                    >
                      {source.title}
                    </Text>
                    {source.isLive && (
                      <View
                        style={[
                          styles.liveBadge,
                          isTvUi && { paddingHorizontal: 10, paddingVertical: 3 }
                        ]}
                      >
                        <Animated.View
                          style={[
                            styles.liveBadgeDot,
                            isTvUi && { width: 7, height: 7, borderRadius: 4 },
                            { opacity: livePulse }
                          ]}
                        />
                        <Text
                          style={[
                            styles.liveBadgeText,
                            isTvUi && { fontSize: tv.font(9, 11) }
                          ]}
                        >
                          CANLI
                        </Text>
                      </View>
                    )}
                    {(actualTrackLabel || source.quality) && (
                      <View
                        style={[
                          styles.metaBadgeNeutral,
                          isTvUi && { paddingHorizontal: 8, paddingVertical: 2 }
                        ]}
                      >
                        <Text
                          style={[
                            styles.metaBadgeNeutralText,
                            isTvUi && { fontSize: tv.font(10, 12) }
                          ]}
                        >
                          {actualTrackLabel || source.quality}
                        </Text>
                      </View>
                    )}
                    {!!formatLabel && (
                      <View
                        style={[
                          styles.metaBadgeNeutral,
                          isTvUi && { paddingHorizontal: 8, paddingVertical: 2 }
                        ]}
                      >
                        <Text
                          style={[
                            styles.metaBadgeNeutralText,
                            isTvUi && { fontSize: tv.font(10, 12) }
                          ]}
                        >
                          {formatLabel}
                        </Text>
                      </View>
                    )}
                  </View>
                  {activeChannelEpgLine ? (
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.hudSubtitle,
                        { color: "#93C5FD", fontWeight: "600" },
                        isTvUi && { fontSize: tv.font(12, 15), marginTop: 2 }
                      ]}
                    >
                      {activeChannelNowNext.current ? "● " : ""}
                      {activeChannelEpgLine}
                    </Text>
                  ) : !!subtitleText ? (
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.hudSubtitle,
                        isTvUi && { fontSize: tv.font(12, 15), marginTop: 2 }
                      ]}
                    >
                      {subtitleText}
                    </Text>
                  ) : null}
                </View>
              </View>

              <View style={[styles.fullscreenTopActions, isTvUi && { gap: tv.pad(6, 7) }]}>
                {source.url ? (
                  <FocusablePressable
                    focusable={!scrubLocked}
                    disabled={scrubLocked}
                    accessibilityLabel="Oynatıcı ayarları"
                    onFocus={showHudTemporarily}
                    onPress={
                      scrubLocked
                        ? undefined
                        : () => {
                            clearHideTimer();
                            setPlayerSettingsPage("main");
                            setPlayerSettingsVisible(true);
                          }
                    }
                    style={[
                      styles.hudActionBtn,
                      isTvUi && { height: tv.dim(32, 36), paddingHorizontal: tv.pad(10, 12) }
                    ]}
                  >
                    {({ focused }) => (
                      <>
                        <SettingsGearIcon
                          size={isTvUi ? tv.dim(14, 15) : 14}
                          color={focused ? theme.accent : COLORS.text}
                        />
                        <Text
                          style={[
                            styles.hudActionText,
                            isTvUi && { fontSize: tv.font(11, 13) },
                            { color: focused ? theme.accent : COLORS.text }
                          ]}
                        >
                          Ayarlar
                        </Text>
                      </>
                    )}
                  </FocusablePressable>
                ) : null}
                {source.url ? (
                  <FocusablePressable
                    focusable={!scrubLocked}
                    disabled={scrubLocked}
                    accessibilityLabel="Sistem PiP moduna geç"
                    onFocus={showHudTemporarily}
                    onPress={
                      scrubLocked
                        ? undefined
                        : () => {
                            clearHideTimer();
                            void handleTriggerPip();
                          }
                    }
                    style={[
                      styles.hudActionBtn,
                      isTvUi && { height: tv.dim(32, 36), paddingHorizontal: tv.pad(10, 12) }
                    ]}
                  >
                    {({ focused }) => (
                      <>
                        <PipIcon
                          size={isTvUi ? tv.dim(13, 14) : 13}
                          color={focused ? theme.accent : COLORS.text}
                        />
                        <Text
                          style={[
                            styles.hudActionText,
                            isTvUi && { fontSize: tv.font(11, 13) },
                            { color: focused ? theme.accent : COLORS.text }
                          ]}
                        >
                          PiP
                        </Text>
                      </>
                    )}
                  </FocusablePressable>
                ) : null}
                {source.isLive && (
                  <FocusablePressable
                    focusable={!scrubLocked}
                    disabled={scrubLocked}
                    accessibilityLabel="Yayın akışı (EPG)"
                    onFocus={showHudTemporarily}
                    onPress={
                      scrubLocked
                        ? undefined
                        : () => {
                            clearHideTimer();
                            setChannelEpgVisible(true);
                            if (Object.keys(epgMap).length === 0) {
                              void loadEpg(false);
                            }
                          }
                    }
                    style={[
                      styles.hudActionBtn,
                      isTvUi && { height: tv.dim(32, 36), paddingHorizontal: tv.pad(10, 12) }
                    ]}
                  >
                    {({ focused }) => (
                      <>
                        <EpgIcon
                          size={isTvUi ? tv.dim(13, 14) : 13}
                          color={focused ? theme.accent : COLORS.text}
                        />
                        <Text
                          style={[
                            styles.hudActionText,
                            isTvUi && { fontSize: tv.font(11, 13) },
                            { color: focused ? theme.accent : COLORS.text }
                          ]}
                        >
                          EPG
                        </Text>
                      </>
                    )}
                  </FocusablePressable>
                )}
                {channels.length > 0 && (
                  <FocusablePressable
                    focusable={!scrubLocked}
                    disabled={scrubLocked}
                    accessibilityLabel="Kanal listesi"
                    onFocus={showHudTemporarily}
                    onPress={scrubLocked ? undefined : openDrawer}
                    style={[
                      styles.hudActionBtn,
                      isTvUi && { height: tv.dim(32, 36), paddingHorizontal: tv.pad(10, 12) }
                    ]}
                  >
                    {({ focused }) => (
                      <>
                        <ChannelsIcon
                          size={isTvUi ? tv.dim(13, 14) : 13}
                          color={focused ? theme.accent : COLORS.text}
                        />
                        <Text
                          style={[
                            styles.hudActionText,
                            isTvUi && { fontSize: tv.font(11, 13) },
                            { color: focused ? theme.accent : COLORS.text }
                          ]}
                        >
                          Kanallar
                        </Text>
                      </>
                    )}
                  </FocusablePressable>
                )}
              </View>
            </Animated.View>

            {/* CENTER TRANSPORT CONTROLS */}
            <View
              pointerEvents={scrubLocked ? "none" : "box-none"}
              importantForAccessibility={scrubLocked ? "no-hide-descendants" : "auto"}
              style={[
                styles.centerTransportRow,
                isTvUi && { gap: tv.pad(26, 34) },
                scrubLocked && { opacity: 0.35 }
              ]}
            >
              {channels.length > 1 && (
                <FocusablePressable
                  focusable={!scrubLocked}
                  disabled={scrubLocked}
                  focusScale={isTvUi ? 1.15 : 1.05}
                  accessibilityLabel="Önceki kanal"
                  onFocus={showHudTemporarily}
                  onPress={scrubLocked ? undefined : () => handleStepChannel(-1)}
                  style={[
                    styles.centerSecondaryBtn,
                    isTvUi && {
                      width: tv.dim(50, 64),
                      height: tv.dim(50, 64),
                      borderRadius: tv.dim(25, 32)
                    }
                  ]}
                >
                  {({ focused }) => (
                    <SkipBackIcon
                      size={isTvUi ? tv.dim(21, 26) : 21}
                      color={focused ? theme.accent : COLORS.text}
                    />
                  )}
                </FocusablePressable>
              )}

              {!source.isLive && (
                <FocusablePressable
                  focusable={!scrubLocked}
                  disabled={scrubLocked}
                  focusScale={isTvUi ? 1.15 : 1.05}
                  accessibilityLabel="15 saniye geri"
                  onFocus={showHudTemporarily}
                  onPress={scrubLocked ? undefined : () => handleDpadScrub(-1)}
                  style={[
                    styles.centerSecondaryBtn,
                    isTvUi && {
                      width: tv.dim(50, 64),
                      height: tv.dim(50, 64),
                      borderRadius: tv.dim(25, 32)
                    }
                  ]}
                >
                  {({ focused }) => (
                    <Replay15Icon
                      size={isTvUi ? tv.dim(25, 32) : 25}
                      color={focused ? theme.accent : COLORS.text}
                    />
                  )}
                </FocusablePressable>
              )}

              {source.isLive ? (
                channels.length > 0 ? (
                  <FocusablePressable
                    focusable={!scrubLocked}
                    disabled={scrubLocked}
                    focusScale={isTvUi ? 1.14 : 1.05}
                    hasTVPreferredFocus={isTvUi && hudVisible && !scrubLocked}
                    focusBorderColor="#ffffff"
                    focusRadius={isTvUi ? tv.dim(32, 40) : 32}
                    accessibilityLabel="Kanal listesi"
                    onFocus={showHudTemporarily}
                    onPress={openDrawer}
                    style={[
                      styles.centerPlayBtn,
                      isTvUi && {
                        width: tv.dim(64, 78),
                        height: tv.dim(64, 78),
                        borderRadius: tv.dim(32, 39)
                      },
                      {
                        backgroundColor: theme.accent,
                        shadowColor: theme.accent
                      }
                    ]}
                  >
                    <ChannelsIcon size={isTvUi ? tv.dim(26, 32) : 26} color={theme.onAccent} />
                  </FocusablePressable>
                ) : null
              ) : (
                <FocusablePressable
                  focusable={!scrubLocked}
                  disabled={scrubLocked}
                  focusScale={isTvUi ? 1.14 : 1.05}
                  hasTVPreferredFocus={isTvUi && hudVisible && !scrubLocked}
                  focusBorderColor="#ffffff"
                  focusRadius={isTvUi ? tv.dim(35, 44) : 35}
                  accessibilityLabel={isPaused ? "Oynat" : "Duraklat"}
                  onFocus={showHudTemporarily}
                  onPress={
                    scrubLocked
                      ? undefined
                      : () => {
                          commitPendingDpadSeek();
                          handleTogglePlay();
                        }
                  }
                  style={[
                    styles.centerPlayBtn,
                    isTvUi && {
                      width: tv.dim(70, 88),
                      height: tv.dim(70, 88),
                      borderRadius: tv.dim(35, 44)
                    },
                    {
                      backgroundColor: theme.accent,
                      shadowColor: theme.accent
                    }
                  ]}
                >
                  {isPaused ? (
                    <View style={{ marginLeft: 3 }}>
                      <PlayIcon size={isTvUi ? tv.dim(28, 36) : 28} color={theme.onAccent} />
                    </View>
                  ) : (
                    <PauseIcon size={isTvUi ? tv.dim(28, 36) : 28} color={theme.onAccent} />
                  )}
                </FocusablePressable>
              )}

              {!source.isLive && (
                <FocusablePressable
                  focusable={!scrubLocked}
                  disabled={scrubLocked}
                  focusScale={isTvUi ? 1.15 : 1.05}
                  accessibilityLabel="15 saniye ileri"
                  onFocus={showHudTemporarily}
                  onPress={scrubLocked ? undefined : () => handleDpadScrub(1)}
                  style={[
                    styles.centerSecondaryBtn,
                    isTvUi && {
                      width: tv.dim(50, 64),
                      height: tv.dim(50, 64),
                      borderRadius: tv.dim(25, 32)
                    }
                  ]}
                >
                  {({ focused }) => (
                    <Forward15Icon
                      size={isTvUi ? tv.dim(25, 32) : 25}
                      color={focused ? theme.accent : COLORS.text}
                    />
                  )}
                </FocusablePressable>
              )}

              {channels.length > 1 && (
                <FocusablePressable
                  focusable={!scrubLocked}
                  disabled={scrubLocked}
                  focusScale={isTvUi ? 1.15 : 1.05}
                  accessibilityLabel="Sonraki kanal"
                  onFocus={showHudTemporarily}
                  onPress={scrubLocked ? undefined : () => handleStepChannel(1)}
                  style={[
                    styles.centerSecondaryBtn,
                    isTvUi && {
                      width: tv.dim(50, 64),
                      height: tv.dim(50, 64),
                      borderRadius: tv.dim(25, 32)
                    }
                  ]}
                >
                  {({ focused }) => (
                    <SkipForwardIcon
                      size={isTvUi ? tv.dim(21, 26) : 21}
                      color={focused ? theme.accent : COLORS.text}
                    />
                  )}
                </FocusablePressable>
              )}
            </View>

            {isTvUi && source.isLive && (
              <View style={{ alignItems: "center", gap: 8, marginTop: 14 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
                  {channels.length > 0 && (
                    <FocusablePressable
                      disableFocusScale
                      focusRadius={12}
                      accessibilityLabel="Kanal listesini aç"
                      onFocus={showHudTemporarily}
                      onPress={openDrawer}
                      style={{
                        height: 44,
                        paddingHorizontal: 18,
                        borderRadius: 12,
                        borderWidth: 1,
                        borderColor: theme.accentBorder,
                        backgroundColor: theme.active,
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 8
                      }}
                    >
                      <ChannelsIcon size={17} color={theme.accent} />
                      <Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "800" }}>
                        Kanallar
                      </Text>
                    </FocusablePressable>
                  )}
                  {channels.length > 1 && (
                    <>
                      <FocusablePressable
                        disableFocusScale
                        focusRadius={12}
                        accessibilityLabel="Önceki kanal"
                        onFocus={showHudTemporarily}
                        onPress={() => handleStepChannel(-1)}
                        style={{
                          height: 44,
                          paddingHorizontal: 16,
                          borderRadius: 12,
                          borderWidth: 1,
                          borderColor: "rgba(255,255,255,0.16)",
                          backgroundColor: "rgba(15, 20, 30, 0.85)",
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 6
                        }}
                      >
                        <Text style={{ color: "#FFFFFF", fontSize: 14, fontWeight: "700" }}>
                          ▲ Önceki
                        </Text>
                      </FocusablePressable>
                      <FocusablePressable
                        disableFocusScale
                        focusRadius={12}
                        accessibilityLabel="Sonraki kanal"
                        onFocus={showHudTemporarily}
                        onPress={() => handleStepChannel(1)}
                        style={{
                          height: 44,
                          paddingHorizontal: 16,
                          borderRadius: 12,
                          borderWidth: 1,
                          borderColor: "rgba(255,255,255,0.16)",
                          backgroundColor: "rgba(15, 20, 30, 0.85)",
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 6
                        }}
                      >
                        <Text style={{ color: "#FFFFFF", fontSize: 14, fontWeight: "700" }}>
                          ▼ Sonraki
                        </Text>
                      </FocusablePressable>
                    </>
                  )}
                  <FocusablePressable
                    disableFocusScale
                    focusRadius={12}
                    accessibilityLabel="Oynatıcıdan çık"
                    onFocus={showHudTemporarily}
                    onPress={onClose}
                    style={{
                      height: 44,
                      paddingHorizontal: 16,
                      borderRadius: 12,
                      borderWidth: 1,
                      borderColor: "rgba(239, 68, 68, 0.45)",
                      backgroundColor: "rgba(239, 68, 68, 0.16)",
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6
                    }}
                  >
                    <CloseIcon size={15} color="#FCA5A5" />
                    <Text style={{ color: "#FCA5A5", fontSize: 14, fontWeight: "800" }}>
                      Çık
                    </Text>
                  </FocusablePressable>
                </View>
                <Text
                  pointerEvents="none"
                  style={{
                    color: "rgba(255, 255, 255, 0.68)",
                    fontSize: tv.font(10.5, 12.5),
                    fontWeight: "700",
                    letterSpacing: 0.3
                  }}
                >
                  OK: Kanal Listesi  •  ▲▼: Kanal Değiştir  •  Geri: Kapat
                </Text>
              </View>
            )}

            {/* BOTTOM SCRUB BAR (Touch drag + clean TV OK-to-grab 1-minute scrub lock + bottom-right Kaynak button) */}
            <Animated.View
              style={[
                styles.fullscreenBottomWrap,
                {
                  transform: [
                    {
                      translateY: hudOpacity.interpolate({
                        inputRange: [0, 1],
                        outputRange: [16, 0]
                      })
                    }
                  ]
                }
              ]}
            >
              {(scrubLocked || scrubFocused) && hasDuration && (
                <View pointerEvents="none" style={styles.dpadScrubHintRow}>
                  <Text
                    style={[
                      styles.dpadScrubHintText,
                      isTvUi && { fontSize: tv.font(11, 14) },
                      { color: scrubLocked ? theme.accent : COLORS.textSecondary }
                    ]}
                  >
                    {scrubLocked
                      ? "◀ -1 dk  •  OK: Buradan Başlat  •  +1 dk ▶"
                      : "OK tuşuna basıp 1 dk sarma modunu aç"}
                  </Text>
                </View>
              )}
              <View style={styles.bottomBarLine}>
                <View
                  style={[
                    styles.progressRow,
                    { flex: 1 },
                    (scrubFocused || scrubLocked) && [
                      styles.progressRowFocused,
                      {
                        borderColor: scrubLocked ? theme.accent : theme.borderTint,
                        backgroundColor: scrubLocked
                          ? "rgba(12, 13, 17, 0.92)"
                          : "rgba(12, 13, 17, 0.78)"
                      }
                    ]
                  ]}
                >
                {hasDuration ? (
                  <Text
                    style={[
                      styles.timeLabel,
                      isTvUi && { fontSize: tv.font(12, 17), minWidth: tv.dim(48, 70) }
                    ]}
                  >
                    {formatTime(displayedTime)}
                  </Text>
                ) : (
                  <View style={styles.liveInlineTag}>
                    <Animated.View
                      style={[
                        styles.liveBadgeDot,
                        { backgroundColor: "#ff3b5c", opacity: livePulse }
                      ]}
                    />
                    <Text
                      style={[
                        styles.liveInlineText,
                        isTvUi && { fontSize: tv.font(10, 12) }
                      ]}
                    >
                      CANLI
                    </Text>
                  </View>
                )}

                {hasDuration && scrubLocked && (
                  <Pressable
                    focusable
                    accessibilityLabel="1 dakika geri"
                    onFocus={() => stepScrubLock(-1)}
                    onPress={() => stepScrubLock(-1)}
                    style={[
                      styles.tvScrubArrowBtn,
                      {
                        minWidth: tv.dim(52, 64),
                        height: tv.dim(32, 38),
                        paddingHorizontal: 8,
                        borderColor: theme.accentBorder,
                        backgroundColor: theme.card
                      }
                    ]}
                  >
                    <Text
                      style={[
                        styles.tvScrubArrowText,
                        isTvUi && { fontSize: tv.font(11, 13) },
                        { color: theme.accent }
                      ]}
                    >
                      -1 dk
                    </Text>
                  </Pressable>
                )}

                <Pressable
                  ref={lockedScrubBarRef}
                  focusable={isTvUi && hasDuration}
                  hasTVPreferredFocus={isTvUi && scrubLocked && scrubCenterPreferFocus}
                  accessibilityLabel={
                    scrubLocked
                      ? "Sarma modu aktif. Sağ veya sol ile 1 dakika kaydır, OK ile başlat."
                      : "İlerleme çubuğu. OK ile 1 dakika sarma modunu aç."
                  }
                  onFocus={() => {
                    if (hasDuration) {
                      setScrubFocused(true);
                      clearHideTimer();
                    }
                  }}
                  onBlur={() => {
                    if (!scrubLockedRef.current) setScrubFocused(false);
                  }}
                  onPress={() => {
                    if (!hasDuration) {
                      handleTogglePlay();
                      return;
                    }
                    if (isTvUi) {
                      if (scrubLocked) {
                        commitScrubLock();
                      } else {
                        enterScrubLock();
                      }
                    } else {
                      commitPendingDpadSeek();
                      handleTogglePlay();
                    }
                  }}
                  style={styles.progressFocusableWrap}
                >
                  <View
                    ref={progressTrackRef}
                    onLayout={e => {
                      const w = e.nativeEvent.layout.width;
                      setTrackWidth(w);
                      trackWidthRef.current = w;
                      progressTrackRef.current?.measureInWindow?.((originX: number, _y: number, measuredW: number) => {
                        trackPageXRef.current = originX;
                        if (measuredW > 0) trackWidthRef.current = measuredW;
                      });
                    }}
                    {...seekPanResponder.panHandlers}
                    style={[styles.progressTrackHit, isTvUi && { height: tv.dim(30, 40) }]}
                  >
                    {(showScrubPreview || (hudMounted && !source.isLive && Boolean(source.url) && hasDuration && !isDesktopOrWsa)) && (() => {
                      const cardW = isTvUi ? tv.dim(210, 256) : 176;
                      const frameH = Math.round((cardW * 9) / 16);
                      const rawLeft = trackWidth > 0 ? (progressPct / 100) * trackWidth - cardW / 2 : 0;
                      const clampedLeft =
                        trackWidth > 0
                          ? Math.max(0, Math.min(Math.max(0, trackWidth - cardW), rawLeft))
                          : 0;
                      const deltaSec = Math.round(seekPreviewTime - currentTime);
                      const deltaLabel =
                        deltaSec === 0
                          ? "Şimdi"
                          : `${deltaSec > 0 ? "+" : "-"}${formatTime(Math.abs(deltaSec))}`;
                      const currentPct = Math.max(
                        0,
                        Math.min(100, Math.round((currentTime / duration) * 100))
                      );
                      const useLiveFramePreview =
                        !source.isLive && Boolean(source.url) && !isDesktopOrWsa;
                      return (
                        <View
                          pointerEvents="none"
                          style={[
                            styles.seekPreviewCard,
                            {
                              left: clampedLeft,
                              width: cardW,
                              bottom: isTvUi ? tv.dim(34, 46) : 34,
                              borderColor: theme.accentBorder,
                              backgroundColor: "rgba(12, 13, 17, 0.96)",
                              opacity: showScrubPreview ? 1 : 0
                            }
                          ]}
                        >
                          {useLiveFramePreview && (
                            <View style={[styles.seekPreviewMedia, { height: frameH }]}>
                              <SeekFramePreview
                                url={source.url}
                                contentType={source.contentType}
                                isM3u8={source.isM3u8}
                                headers={source.headers}
                                targetTime={showScrubPreview ? seekPreviewTime : currentTime}
                                posterUrl={source.posterUrl}
                                isTvUi={isTvUi}
                                active={showScrubPreview}
                              />
                            </View>
                          )}
                          {!useLiveFramePreview && !source.isLive && !!source.posterUrl && (
                            <View style={[styles.seekPreviewMedia, { height: Math.round(frameH * 0.72) }]}>
                              <Image
                                source={{ uri: source.posterUrl }}
                                fadeDuration={0}
                                resizeMode="cover"
                                style={styles.seekPreviewImage}
                              />
                            </View>
                          )}
                          <View style={styles.seekPreviewBody}>
                            <Text
                              style={[
                                styles.seekPreviewTime,
                                isTvUi && { fontSize: tv.font(14, 20) }
                              ]}
                            >
                              {formatTime(seekPreviewTime)}
                            </Text>
                            <View style={styles.seekPreviewMetaRow}>
                              <View
                                style={[
                                  styles.seekDeltaPill,
                                  { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.seekDeltaText,
                                    isTvUi && { fontSize: tv.font(9, 11) },
                                    { color: theme.accent }
                                  ]}
                                >
                                  {deltaLabel}
                                </Text>
                              </View>
                              <Text
                                style={[
                                  styles.seekPctText,
                                  isTvUi && { fontSize: tv.font(10, 12) }
                                ]}
                              >
                                %{progressPct}
                              </Text>
                            </View>
                          </View>
                          <View style={styles.seekPreviewBarTrack}>
                            <View
                              style={[
                                styles.seekPreviewBarFill,
                                { backgroundColor: theme.accent, width: `${progressPct}%` }
                              ]}
                            />
                            <View
                              style={[
                                styles.seekCurrentMarker,
                                { left: `${currentPct}%` }
                              ]}
                            />
                          </View>
                        </View>
                      );
                    })()}

                    <View
                      pointerEvents="none"
                      style={[
                        styles.progressTrack,
                        isTvUi && { height: 7, borderRadius: 4 },
                        (scrubFocused || scrubLocked) && {
                          height: scrubLocked ? (isTvUi ? 11 : 9) : isTvUi ? 9 : 7,
                          borderRadius: 6
                        }
                      ]}
                    >
                      <View
                        style={[
                          styles.progressFill,
                          {
                            backgroundColor: source.isLive && !hasDuration ? "#ff3b5c" : theme.accent,
                            width: `${
                              source.isLive && !hasDuration && activeChannelEpgProgress > 0
                                ? activeChannelEpgProgress
                                : progressPct
                            }%`
                          }
                        ]}
                      />
                    </View>
                    {hasDuration && (
                      <View
                        pointerEvents="none"
                        style={[
                          styles.progressThumb,
                          isTvUi && {
                            width: 18,
                            height: 18,
                            marginLeft: -9,
                            borderRadius: 9
                          },
                          {
                            backgroundColor: theme.accent,
                            shadowColor: theme.accent,
                            left: `${progressPct}%`
                          },
                          (isSeeking || scrubFocused || scrubLocked) && styles.progressThumbActive
                        ]}
                      />
                    )}
                  </View>
                </Pressable>

                {hasDuration && scrubLocked && (
                  <Pressable
                    focusable
                    accessibilityLabel="1 dakika ileri"
                    onFocus={() => stepScrubLock(1)}
                    onPress={() => stepScrubLock(1)}
                    style={[
                      styles.tvScrubArrowBtn,
                      {
                        minWidth: tv.dim(52, 64),
                        height: tv.dim(32, 38),
                        paddingHorizontal: 8,
                        borderColor: theme.accentBorder,
                        backgroundColor: theme.card
                      }
                    ]}
                  >
                    <Text
                      style={[
                        styles.tvScrubArrowText,
                        isTvUi && { fontSize: tv.font(11, 13) },
                        { color: theme.accent }
                      ]}
                    >
                      +1 dk
                    </Text>
                  </Pressable>
                )}

                <Text
                  style={[
                    styles.timeLabel,
                    isTvUi && { fontSize: tv.font(12, 17), minWidth: tv.dim(48, 70) }
                  ]}
                >
                  {hasDuration
                    ? formatTime(duration)
                    : source.isLive && activeChannelNowNext.current
                      ? `${activeChannelRemainingMin} dk kaldı`
                      : formatTime(currentTime)}
                </Text>
              </View>

                {episodes.length > 0 && Boolean(onSelectEpisode) && (
                  <View
                    pointerEvents={scrubLocked ? "none" : "box-none"}
                    importantForAccessibility={scrubLocked ? "no-hide-descendants" : "auto"}
                    style={[
                      styles.inlineSourceWrap,
                      { flexDirection: "row", alignItems: "center", gap: isTvUi ? 7 : 6 },
                      scrubLocked && { opacity: 0.4 }
                    ]}
                  >
                    {episodes.length > 0 && onSelectEpisode && (
                      <FocusablePressable
                        focusable={!scrubLocked}
                        disabled={scrubLocked}
                        accessibilityLabel="Bölüm seç"
                        onFocus={showHudTemporarily}
                        onPress={
                          scrubLocked
                            ? undefined
                            : () => {
                                clearHideTimer();
                                setEpisodeSeasonFilter(
                                  typeof source.season === "number" ? source.season : "all"
                                );
                                setEpisodePickerVisible(true);
                              }
                        }
                        style={[
                          styles.hudActionBtn,
                          isTvUi && { height: tv.dim(30, 36), paddingHorizontal: tv.pad(10, 12) }
                        ]}
                      >
                        {({ focused }) => (
                          <>
                            <EpisodesIcon
                              size={isTvUi ? tv.dim(12, 14) : 12}
                              color={focused ? theme.accent : COLORS.text}
                            />
                            <Text
                              style={[
                                styles.hudActionText,
                                isTvUi && { fontSize: tv.font(11, 13) },
                                { color: focused ? theme.accent : COLORS.text }
                              ]}
                            >
                              Bölümler
                            </Text>
                          </>
                        )}
                      </FocusablePressable>
                    )}

                    {nextEpisode && onSelectEpisode && (
                      <FocusablePressable
                        focusable={!scrubLocked}
                        disabled={scrubLocked}
                        focusBorderColor="#ffffff"
                        accessibilityLabel="Sonraki bölüm"
                        onFocus={showHudTemporarily}
                        onPress={
                          scrubLocked
                            ? undefined
                            : () => {
                                clearHideTimer();
                                onSelectEpisode(nextEpisode);
                              }
                        }
                        style={[
                          styles.hudActionBtn,
                          isTvUi && { height: tv.dim(30, 36), paddingHorizontal: tv.pad(10, 12) },
                          { backgroundColor: theme.accent, borderColor: theme.accent }
                        ]}
                      >
                        <SkipForwardIcon
                          size={isTvUi ? tv.dim(12, 14) : 12}
                          color={theme.onAccent}
                        />
                        <Text
                          style={[
                            styles.hudActionText,
                            isTvUi && { fontSize: tv.font(11, 13) },
                            { color: theme.onAccent }
                          ]}
                        >
                          {isTvUi ? "Sonraki Bölüm" : "Sonraki"}
                        </Text>
                      </FocusablePressable>
                    )}
                  </View>
                )}
              </View>
            </Animated.View>
          </Animated.View>
        )}

        {/* Left Side Channel Drawer */}
        {drawerOpen && (
          <View style={styles.drawerBackdrop}>
            <View
              style={[
                styles.drawerPanel,
                isTvUi
                  ? {
                      width: tv.dim(310, 385),
                      maxWidth: "43%",
                      paddingTop: tv.pad(10, 14),
                      paddingHorizontal: tv.pad(8, 10)
                    }
                  : {
                      width: 295,
                      maxWidth: "72%",
                      paddingTop: 12,
                      paddingHorizontal: 10
                    },
                {
                  backgroundColor: "rgba(8, 10, 15, 0.88)",
                  borderRightWidth: 1,
                  borderRightColor: "rgba(255,255,255,0.08)"
                }
              ]}
            >
              <View style={styles.drawerHeader}>
                <View style={styles.drawerTitleGroup}>
                  <Text
                    style={[
                      styles.drawerTitle,
                      isTvUi && { fontSize: tv.font(16, 23) }
                    ]}
                  >
                    Kanallar
                  </Text>
                  <View style={[styles.drawerCountPill, { backgroundColor: theme.accentSoft }]}>
                    <Text
                      style={[
                        styles.drawerCountText,
                        isTvUi && { fontSize: tv.font(11, 14) },
                        { color: theme.accent }
                      ]}
                    >
                      {drawerChannels.length}
                    </Text>
                  </View>
                </View>
                <View style={[styles.drawerHeaderActions, { gap: 4 }]}>
                  {playlists.length > 0 && (
                    <FocusablePressable
                      pressableRef={registerDrawerHeaderRef}
                      disableFocusScale
                      focusRadius={10}
                      accessibilityLabel="Kanal listesi seç"
                      onPress={() => setPickerMode("playlist")}
                      style={[
                        styles.drawerIconBtn,
                        isTvUi && { width: tv.dim(28, 34), height: tv.dim(28, 34) }
                      ]}
                    >
                      <FolderIcon size={isTvUi ? tv.dim(14, 16) : 14} color={theme.accent} />
                    </FocusablePressable>
                  )}
                  <FocusablePressable
                    disableFocusScale
                    focusRadius={10}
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
                      styles.drawerIconBtn,
                      isTvUi && { width: tv.dim(28, 34), height: tv.dim(28, 34) },
                      drawerSearchVisible && {
                        backgroundColor: theme.active,
                        borderColor: theme.accentBorder,
                        borderWidth: 1
                      }
                    ]}
                  >
                    <SearchIcon
                      size={isTvUi ? tv.dim(14, 16) : 14}
                      color={drawerSearchVisible ? theme.accent : COLORS.text}
                    />
                  </FocusablePressable>
                  {(onMoveChannel || onToggleFavoriteChannel) && (
                    <FocusablePressable
                      disableFocusScale
                      focusRadius={10}
                      accessibilityLabel="Favori ve sıralama düzenle"
                      onPress={() => { setMovingChannelUrl(null); setDrawerEditMode(v => !v); }}
                      style={[
                        styles.drawerIconBtn,
                        isTvUi && { width: tv.dim(28, 34), height: tv.dim(28, 34) },
                        drawerEditMode && {
                          backgroundColor: theme.active,
                          borderColor: theme.accentBorder,
                          borderWidth: 1
                        }
                      ]}
                    >
                      <SlidersIcon
                        size={isTvUi ? tv.dim(13, 15) : 13}
                        color={drawerEditMode ? theme.accent : COLORS.text}
                      />
                    </FocusablePressable>
                  )}
                  <FocusablePressable
                    disableFocusScale
                    focusRadius={10}
                    accessibilityLabel="Kanal listesini kapat"
                    onPress={closeDrawer}
                    style={[
                      styles.drawerIconBtn,
                      isTvUi && { width: tv.dim(28, 34), height: tv.dim(28, 34) }
                    ]}
                  >
                    <CloseIcon size={isTvUi ? tv.dim(14, 17) : 15} color={COLORS.text} />
                  </FocusablePressable>
                </View>
              </View>

              {drawerSearchVisible && (
                <View
                  style={[
                    styles.drawerSearchBox,
                    isTvUi && { height: tv.dim(38, 48) },
                    { backgroundColor: theme.card }
                  ]}
                >
                  <SearchIcon size={isTvUi ? tv.dim(14, 18) : 14} color={COLORS.muted} />
                  <TextInput
                    autoFocus
                    value={drawerSearchQuery}
                    onChangeText={setDrawerSearchQuery}
                    onSubmitEditing={() => {
                      if (!drawerSearchQuery.trim()) setDrawerSearchVisible(false);
                    }}
                    placeholder="Kanal ara…"
                    placeholderTextColor={COLORS.muted}
                    returnKeyType="search"
                    style={[
                      styles.drawerSearchInput,
                      isTvUi && { fontSize: tv.font(12, 16) }
                    ]}
                  />
                  {!!drawerSearchQuery && (
                    <FocusablePressable
                      disableFocusScale
                      focusRadius={8}
                      accessibilityLabel="Aramayı temizle"
                      onPress={() => setDrawerSearchQuery("")}
                      style={{ padding: 6 }}
                    >
                      <CloseIcon size={isTvUi ? 18 : 14} color={COLORS.muted} />
                    </FocusablePressable>
                  )}
                </View>
              )}

              {(drawerCategories.length > 1 || favoriteSet.size > 0) && (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 6 }}>
                  {drawerCategories.length > 1 && (
                    <FocusablePressable
                      disableFocusScale
                      focusRadius={9}
                      containerStyle={{ flex: 1 }}
                      onPress={() => setPickerMode("category")}
                      style={{
                        height: isTvUi ? tv.dim(28, 32) : 30,
                        paddingHorizontal: 10,
                        borderRadius: 9,
                        borderWidth: 1,
                        borderColor:
                          drawerCategory !== "Tümü" && drawerCategory !== "Favoriler"
                            ? theme.accentBorder
                            : theme.borderTint,
                        backgroundColor: "rgba(255,255,255,0.05)",
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 6
                      }}
                    >
                      <Text
                        numberOfLines={1}
                        style={{
                          color: COLORS.textSecondary,
                          fontSize: isTvUi ? tv.font(10.5, 12.5) : 11,
                          fontWeight: "700",
                          flex: 1
                        }}
                      >
                        {getCategoryIcon(drawerCategory)} {drawerCategory}
                      </Text>
                      <ChevronDownIcon size={13} color={theme.accent} />
                    </FocusablePressable>
                  )}
                  <FocusablePressable
                    disableFocusScale
                    focusRadius={9}
                    accessibilityLabel="Favori kanallar"
                    onPress={() =>
                      setDrawerCategory(prev => (prev === "Favoriler" ? "Tümü" : "Favoriler"))
                    }
                    style={{
                      height: isTvUi ? tv.dim(28, 32) : 30,
                      paddingHorizontal: 10,
                      borderRadius: 9,
                      borderWidth: 1,
                      borderColor:
                        drawerCategory === "Favoriler"
                          ? COLORS.amber
                          : favoriteSet.size > 0
                            ? "rgba(251, 191, 36, 0.35)"
                            : theme.borderTint,
                      backgroundColor:
                        drawerCategory === "Favoriler"
                          ? "rgba(251, 191, 36, 0.18)"
                          : "rgba(255,255,255,0.05)",
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 4
                    }}
                  >
                    <StarFilledIcon
                      size={12}
                      color={drawerCategory === "Favoriler" || favoriteSet.size > 0 ? COLORS.amber : COLORS.muted}
                    />
                    <Text
                      style={{
                        color: drawerCategory === "Favoriler" ? COLORS.amber : COLORS.textSecondary,
                        fontSize: isTvUi ? tv.font(10.5, 12) : 11,
                        fontWeight: "800",
                        fontVariant: ["tabular-nums"]
                      }}
                    >
                      {favoriteSet.size}
                    </Text>
                  </FocusablePressable>
                </View>
              )}

              <Text
                numberOfLines={1}
                style={{
                  color: drawerEditMode ? theme.accent : COLORS.muted,
                  fontSize: isTvUi ? tv.font(10, 12) : 10.5,
                  fontWeight: "700",
                  textAlign: "center",
                  marginBottom: 6
                }}
              >
                {drawerEditMode
                  ? movingChannelUrl
                    ? `Taşınıyor: ${channels.find(c => c.url === movingChannelUrl)?.name || ""} • Hedefe dokun`
                    : isTvUi
                      ? "OK: Taşımak için seç  •  ◀: Üst Menü"
                      : "Taşımak için kanala dokun • Hedefte bırak"
                  : isTvUi
                    ? "OK: Kanalı Aç  •  ◀: Üst Menü  •  Geri: Kapat"
                    : "Basılı tutup sürükle: Sırala • Sola: Kapat"}
              </Text>

              <View style={{ flex: 1 }} {...(!isTvUi ? drawerDragPan.panHandlers : {})}>
              <FlatList
                ref={drawerListRef}
                key={`drawer-${drawerCategory}`}
                data={drawerChannels}
                scrollEnabled={draggingIndex === null}
                extraData={`${epgVersion}-${draggingIndex ?? -1}-${draggingTargetIndex ?? -1}-${drawerEditMode ? 1 : 0}-${movingChannelUrl || ""}-${favoriteSet.size}`}
                keyExtractor={item => item.id}
                showsVerticalScrollIndicator={false}
                initialNumToRender={isTvUi ? 8 : 12}
                maxToRenderPerBatch={isTvUi ? 5 : 8}
                windowSize={isTvUi ? 3 : 5}
                removeClippedSubviews={false}
                initialScrollIndex={
                  drawerChannels.length > 0 && initialDrawerIndex < drawerChannels.length
                    ? initialDrawerIndex
                    : 0
                }
                getItemLayout={(_, index) => {
                  const slot = drawerRowHeight + 6;
                  return {
                    length: slot,
                    offset: slot * index,
                    index
                  };
                }}
                onScrollToIndexFailed={info => {
                  const slot = drawerRowHeight + 6;
                  try {
                    drawerListRef.current?.scrollToOffset({
                      offset: Math.max(0, info.index * slot),
                      animated: false
                    });
                  } catch {
                    // ignore
                  }
                }}
                contentContainerStyle={[styles.drawerList, isTvUi && { paddingHorizontal: 4 }]}
                renderItem={({ item, index }) => {
                  const active = item.id === source.id;
                  const nowNext =
                    epgVersion > 0 ? getChannelNowNext(item.name, epgMap) : { current: null, next: null };
                  const epgLine = formatNowNextBadge(nowNext);
                  const epgProgress = nowNext.current ? getEpgProgressPct(nowNext.current) : 0;
                  const isDraggingThis = draggingIndex === index;
                  const isDropTarget =
                    draggingIndex !== null &&
                    draggingTargetIndex === index &&
                    draggingIndex !== index;
                  return (
                    <Animated.View
                      style={[
                        isDraggingThis && {
                          zIndex: 40,
                          elevation: 8,
                          transform: [{ translateY: dragOffsetY }]
                        },
                        isDropTarget && {
                          borderTopWidth: draggingTargetIndex! < draggingIndex! ? 2.5 : 0,
                          borderBottomWidth: draggingTargetIndex! > draggingIndex! ? 2.5 : 0,
                          borderColor: theme.accent
                        }
                      ]}
                    >
                    <FocusablePressable
                      disableFocusScale
                      focusRadius={12}
                      nextFocusLeft={isTvUi ? (drawerHeaderNode ?? undefined) : undefined}
                      hasTVPreferredFocus={isTvUi && active && !drawerEditMode}
                      onLongPress={
                        onMoveChannelTo
                          ? () => {
                              if (!isTvUi) {
                                draggingIndexRef.current = index;
                                draggingTargetRef.current = index;
                                dragOffsetY.setValue(0);
                                setDraggingIndex(index);
                                setDraggingTargetIndex(index);
                              } else {
                                setDrawerEditMode(true);
                                setMovingChannelUrl(item.url);
                              }
                            }
                          : undefined
                      }
                      delayLongPress={260}
                      onPress={() => {
                        if (drawerEditMode && onMoveChannelTo) {
                          if (!movingChannelUrl) {
                            setMovingChannelUrl(item.url);
                          } else if (movingChannelUrl === item.url) {
                            setMovingChannelUrl(null);
                          } else {
                            onMoveChannelTo(movingChannelUrl, item.url);
                            setMovingChannelUrl(null);
                          }
                          return;
                        }
                        onSelectChannel(item);
                        closeDrawer();
                      }}
                      focusedStyle={{
                        backgroundColor: "rgba(255,255,255,0.09)",
                        borderColor: theme.accent
                      }}
                      style={[
                        styles.drawerRow,
                        { height: drawerRowHeight, borderRadius: 12 },
                        isTvUi && {
                          paddingHorizontal: tv.pad(10, 14),
                          gap: tv.pad(10, 12)
                        },
                        (movingChannelUrl === item.url || isDraggingThis) && {
                          backgroundColor: theme.active,
                          borderColor: theme.accent,
                          borderWidth: 2
                        },
                        active && movingChannelUrl !== item.url && {
                          backgroundColor: theme.active,
                          borderColor: theme.activeBorder
                        }
                      ]}
                    >
                      {({ focused }) => (
                        <>
                          <Text
                            style={{
                              width: isTvUi ? tv.dim(26, 34) : 22,
                              textAlign: "right",
                              color: active || focused ? theme.accent : COLORS.muted,
                              fontSize: isTvUi ? tv.font(11, 14) : 11,
                              fontWeight: "800",
                              fontVariant: ["tabular-nums"]
                            }}
                          >
                            {index + 1}
                          </Text>
                          <ChannelLogo
                            uri={item.logo}
                            name={item.name}
                            selected={active || focused}
                            size={isTvUi ? tv.dim(36, 48) : 34}
                          />
                          <View style={styles.drawerRowText}>
                            <Text
                              numberOfLines={1}
                              style={[
                                styles.drawerChannelName,
                                isTvUi && { fontSize: tv.font(13.5, 18) },
                                (active || focused) && { color: theme.accent }
                              ]}
                            >
                              {item.name}
                            </Text>
                            {epgLine ? (
                              <>
                                <Text
                                  numberOfLines={1}
                                  style={[
                                    styles.drawerChannelEpg,
                                    isTvUi && { fontSize: tv.font(10.5, 13.5) }
                                  ]}
                                >
                                  {nowNext.current ? "● " : ""}
                                  {epgLine}
                                </Text>
                                {nowNext.current && (
                                  <View style={styles.drawerEpgProgressTrack}>
                                    <View
                                      style={[
                                        styles.drawerEpgProgressFill,
                                        { width: `${epgProgress}%` }
                                      ]}
                                    />
                                  </View>
                                )}
                              </>
                            ) : (
                              <Text
                                numberOfLines={1}
                                style={[
                                  styles.drawerChannelCat,
                                  isTvUi && { fontSize: tv.font(10, 13) }
                                ]}
                              >
                                {item.category}
                              </Text>
                            )}
                          </View>
                          {drawerEditMode ? (
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                              {movingChannelUrl === item.url && (
                                <View
                                  style={{
                                    paddingHorizontal: 7,
                                    paddingVertical: 2,
                                    borderRadius: 6,
                                    backgroundColor: theme.accent
                                  }}
                                >
                                  <Text style={{ color: theme.onAccent, fontSize: 10, fontWeight: "900" }}>
                                    TAŞI
                                  </Text>
                                </View>
                              )}
                              {onToggleFavoriteChannel && (
                                <FocusablePressable
                                  disableFocusScale
                                  focusRadius={8}
                                  accessibilityLabel={favoriteSet.has(item.url) ? "Favorilerden çıkar" : "Favorilere ekle"}
                                  onPress={() => onToggleFavoriteChannel(item)}
                                  style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}
                                >
                                  {favoriteSet.has(item.url) ? (
                                    <StarFilledIcon size={16} color={COLORS.amber} />
                                  ) : (
                                    <StarIcon size={16} color={COLORS.muted} />
                                  )}
                                </FocusablePressable>
                              )}
                            </View>
                          ) : active ? (
                            <View
                              style={{
                                width: 8,
                                height: 8,
                                borderRadius: 4,
                                backgroundColor: "#EF4444"
                              }}
                            />
                          ) : favoriteSet.has(item.url) ? (
                            <StarFilledIcon size={12} color={COLORS.amber} />
                          ) : null}
                        </>
                      )}
                    </FocusablePressable>
                    </Animated.View>
                  );
                }}
              />
              </View>
            </View>

            <Pressable
              focusable={!isTvUi && drawerChannels.length > 0 && !drawerSearchVisible}
              accessible={!isTvUi}
              accessibilityLabel="Kanal listesini kapat"
              onPress={closeDrawer}
              style={styles.drawerDismissArea}
            />

            {/* Popup Picker for M3U Lists or Categories */}
            <Modal
              visible={pickerMode !== "none"}
              transparent
              animationType="fade"
              onRequestClose={() => setPickerMode("none")}
            >
              <View style={styles.pickerBackdrop}>
                <Pressable
                  accessible={false}
                  focusable={false}
                  style={StyleSheet.absoluteFill}
                  onPress={() => setPickerMode("none")}
                />
                <View
                  style={[
                    styles.pickerCard,
                    { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
                  ]}
                >
                  <View style={styles.pickerHeader}>
                    <Text style={[styles.pickerTitle, isTvUi && { fontSize: tv.font(16, 20) }]}>
                      {pickerMode === "playlist" ? "M3U Listeleri" : "Kategoriler"}
                    </Text>
                    <FocusablePressable
                      disableFocusScale
                      focusRadius={10}
                      accessibilityLabel="Kapat"
                      onPress={() => setPickerMode("none")}
                      style={[
                        styles.modalIconBtn,
                        isTvUi && { width: 42, height: 42 },
                        { backgroundColor: theme.card }
                      ]}
                    >
                      <CloseIcon size={isTvUi ? 20 : 16} color={COLORS.text} />
                    </FocusablePressable>
                  </View>

                  <ScrollView contentContainerStyle={styles.pickerList} showsVerticalScrollIndicator={false}>
                    {pickerMode === "playlist"
                      ? (() => {
                          const firstEnabledIdx = playlists.findIndex(p => p.enabled);
                          const preferredIdx = firstEnabledIdx >= 0 ? firstEnabledIdx : 0;
                          return playlists.map((pl, idx) => (
                            <FocusablePressable
                              key={pl.id}
                              hasTVPreferredFocus={isTvUi && idx === preferredIdx}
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
                                {pl.enabled && <CheckIcon size={12} color="#050506" />}
                              </View>
                              <Text style={styles.pickerRowText}>
                                {pl.name} ({pl.channels.length} kanal)
                              </Text>
                            </FocusablePressable>
                          ));
                        })()
                      : drawerCategories.map(cat => {
                          const activeCat = drawerCategory === cat;
                          return (
                            <FocusablePressable
                              key={cat}
                              hasTVPreferredFocus={isTvUi && activeCat}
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
                              {activeCat && <CheckIcon size={14} color={theme.accent} />}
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
          <>
            <View pointerEvents="none" style={styles.bufferingOverlay}>
              <ActivityIndicator color={theme.accent} size="large" />
            </View>
            {!!statusHint && (
              <View
                pointerEvents="none"
                importantForAccessibility="no-hide-descendants"
                style={[styles.subtleErrorWrap, hudVisible && { bottom: 92 }]}
              >
                <View style={styles.subtleErrorPill}>
                  <Text numberOfLines={2} style={styles.subtleErrorText}>
                    {statusHint}
                  </Text>
                </View>
              </View>
            )}
          </>
        )}

        {!!error && (
          <View
            pointerEvents="none"
            importantForAccessibility="no-hide-descendants"
            style={[styles.subtleErrorWrap, hudVisible && { bottom: 92 }]}
          >
            <View style={styles.subtleErrorPill}>
              <ActivityIndicator color="rgba(226, 232, 240, 0.72)" size="small" />
              <Text numberOfLines={2} style={styles.subtleErrorText}>
                {error}
              </Text>
            </View>
          </View>
        )}

    </>
  ) : null;

  /* INLINE PLAYER CARD */
  return (
    <View
      style={
        isFullscreen
          ? styles.fullscreenRoot
          : [styles.inlineContainer, { backgroundColor: theme.surface }]
      }
      {...(isFullscreen ? panResponder.panHandlers : undefined)}
    >
      <StatusBar barStyle="light-content" hidden={isFullscreen} />
      <View style={isFullscreen ? styles.fullscreenVideoLayer : styles.inlineVideoBox}>
        {source.url ? (
          <VideoView
            ref={videoViewRef}
            player={player}
            style={isFullscreen ? styles.fullscreenVideo : styles.inlineVideo}
            contentFit={videoContentFit}
            nativeControls={false}
            surfaceType={Platform.isTV && !isWsaOrEmulatorDevice() ? "surfaceView" : "textureView"}
            allowsPictureInPicture={!isTvUi && !isDesktopOrWsa}
            startsPictureInPictureAutomatically={false}
            fullscreenOptions={{ enable: false }}
            onFirstFrameRender={onFirstFrameRender}
          />
        ) : null}

        {isFullscreen ? (
          fullscreenOverlays
        ) : (
          <>
            <Pressable
              focusable={!isTvUi}
              accessible={!isTvUi}
              accessibilityLabel="Tam ekran yap"
              onPress={onToggleFullscreen}
              style={StyleSheet.absoluteFill}
            />

        {!source.url && !error && (
          <View pointerEvents="none" style={styles.blurredBackdropWrap}>
            {source.posterUrl ? (
              <Image
                source={{ uri: source.posterUrl }}
                style={styles.blurredBackdropImage}
                resizeMode="cover"
                fadeDuration={isTvUi ? 0 : 120}
                blurRadius={isTvUi ? 0 : 24}
              />
            ) : isTvUi ? (
              <View style={[styles.blurredBackdropImage, { backgroundColor: "#060910" }]} />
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
                    <Stop offset="55%" stopColor="#060910" stopOpacity="1" />
                    <Stop offset="100%" stopColor={theme.active} stopOpacity="0.95" />
                  </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="100" height="100" fill="url(#beqBgInl)" />
                <Circle cx="78" cy="24" r="32" fill={theme.accent} opacity="0.14" />
              </Svg>
            )}
            <View style={styles.blurredBackdropScrim} />
          </View>
        )}

        {/* Top subtle badges on inline video */}
        {!error && (
          <View pointerEvents="none" style={styles.inlineOverlayBadges}>
            {source.isLive ? (
              <View style={styles.liveBadge}>
                <Animated.View style={[styles.liveBadgeDot, { opacity: livePulse }]} />
                <Text style={styles.liveBadgeText}>CANLI</Text>
              </View>
            ) : (
              <View style={styles.inlineTimeBadge}>
                <Text style={styles.inlineTimeBadgeText}>
                  {hasDuration ? `${formatTime(currentTime)} / ${formatTime(duration)}` : formatTime(currentTime)}
                </Text>
              </View>
            )}
            <View style={styles.inlineBadgeRight}>
              {!!source.quality && (
                <View
                  style={[
                    styles.metaBadge,
                    { backgroundColor: "rgba(7,9,14,0.75)", borderColor: theme.accentBorder }
                  ]}
                >
                  <Text style={[styles.metaBadgeText, { color: theme.accent }]}>
                    {source.quality}
                  </Text>
                </View>
              )}
              {!!formatLabel && (
                <View style={[styles.metaBadgeNeutral, { backgroundColor: "rgba(7,9,14,0.75)" }]}>
                  <Text style={styles.metaBadgeNeutralText}>{formatLabel}</Text>
                </View>
              )}
            </View>
          </View>
        )}

        {isBuffering && !error && (
          <>
            <View pointerEvents="none" style={styles.bufferingOverlay}>
              <ActivityIndicator color={theme.accent} size="small" />
            </View>
            {!!statusHint && (
              <View
                pointerEvents="none"
                importantForAccessibility="no-hide-descendants"
                style={styles.subtleErrorWrap}
              >
                <View style={styles.subtleErrorPill}>
                  <Text numberOfLines={2} style={styles.subtleErrorText}>
                    {statusHint}
                  </Text>
                </View>
              </View>
            )}
          </>
        )}

        {!!error && (
          <View
            pointerEvents="none"
            importantForAccessibility="no-hide-descendants"
            style={styles.subtleErrorWrap}
          >
            <View style={styles.subtleErrorPill}>
              <ActivityIndicator color="rgba(226, 232, 240, 0.72)" size="small" />
              <Text numberOfLines={2} style={styles.subtleErrorText}>
                {error}
              </Text>
            </View>
          </View>
        )}
          </>
        )}
      </View>

      {!isFullscreen && (
        <>
      {/* Progress Line */}
      <View style={styles.inlineProgressTrack}>
        <View
          style={[
            styles.inlineProgressFill,
            {
              backgroundColor: source.isLive && !hasDuration ? "#ff3b5c" : theme.accent,
              width: `${progressPct}%`
            }
          ]}
        />
      </View>

      {/* Polished Control Strip */}
      <View style={[styles.controlStrip, { backgroundColor: theme.surfaceElevated }]}>
        <FocusablePressable
          disableFocusScale
          focusRadius={8}
          accessibilityLabel="Tam ekran yap"
          onPress={onToggleFullscreen}
          containerStyle={{ flex: 1, minWidth: 0 }}
          style={styles.stripInfo}
        >
          <View style={styles.stripTextCol}>
            <Text numberOfLines={1} style={[styles.stripTitle, isTvUi && { fontSize: tv.font(13, 17) }]}>
              {source.title}
            </Text>
            {!!subtitleText && (
              <Text numberOfLines={1} style={[styles.stripSubtitle, isTvUi && { fontSize: tv.font(11, 14) }]}>
                {subtitleText}
              </Text>
            )}
          </View>
        </FocusablePressable>

        <View style={styles.stripControls}>
          {nextEpisode && onSelectEpisode && (
            <FocusablePressable
              disableFocusScale
              accessibilityLabel="Sonraki bölüm"
              onPress={() => onSelectEpisode(nextEpisode)}
              style={[
                styles.stripPillBtn,
                isTvUi && { height: tv.dim(32, 38), paddingHorizontal: 12 },
                { backgroundColor: theme.accent, borderColor: theme.accent }
              ]}
            >
              <SkipForwardIcon size={isTvUi ? 15 : 13} color={theme.onAccent} />
              <Text style={[styles.stripPillText, isTvUi && { fontSize: tv.font(11, 14) }, { color: theme.onAccent }]}>
                Sonraki
              </Text>
            </FocusablePressable>
          )}
          {episodes.length > 0 && onSelectEpisode && (
            <FocusablePressable
              disableFocusScale
              accessibilityLabel="Bölüm seç"
              onPress={() => {
                setEpisodeSeasonFilter(
                  typeof source.season === "number" ? source.season : "all"
                );
                setEpisodePickerVisible(true);
              }}
              style={[
                styles.stripPillBtn,
                isTvUi && { height: tv.dim(32, 38), paddingHorizontal: 12 },
                { borderColor: theme.accentBorder, backgroundColor: theme.card }
              ]}
            >
              <EpisodesIcon size={isTvUi ? 15 : 13} color={theme.accent} />
              <Text style={[styles.stripPillText, isTvUi && { fontSize: tv.font(11, 14) }, { color: theme.accent }]}>
                {episodes.length}
              </Text>
            </FocusablePressable>
          )}
          {availableSources.length > 0 && onSelectSource && (
            <FocusablePressable
              disableFocusScale
              accessibilityLabel="Kaynak değiştir"
              onPress={() => setSourcePickerVisible(true)}
              style={[
                styles.stripPillBtn,
                isTvUi && { height: tv.dim(32, 38), paddingHorizontal: 12 },
                { borderColor: theme.accentBorder, backgroundColor: theme.card }
              ]}
            >
              <SlidersIcon size={isTvUi ? 15 : 13} color={theme.accent} />
              <Text style={[styles.stripPillText, isTvUi && { fontSize: tv.font(11, 14) }, { color: theme.accent }]}>
                {availableSources.length}
              </Text>
            </FocusablePressable>
          )}

          {!source.isLive && (
            <FocusablePressable
              disableFocusScale
              accessibilityLabel={isPaused ? "Oynat" : "Duraklat"}
              onPress={handleTogglePlay}
              style={[
                styles.stripBtn,
                styles.stripPlayBtn,
                isTvUi && { width: tv.dim(36, 44), height: tv.dim(36, 44) },
                { backgroundColor: theme.accent }
              ]}
            >
              {isPaused ? (
                <View style={{ marginLeft: 1 }}>
                  <PlayIcon size={isTvUi ? 15 : 13} color={theme.onAccent} />
                </View>
              ) : (
                <PauseIcon size={isTvUi ? 15 : 13} color={theme.onAccent} />
              )}
            </FocusablePressable>
          )}

          {source.url && !isTvUi ? (
            <FocusablePressable
              accessibilityLabel="Sistem PiP moduna geç"
              onPress={() => void handleTriggerPip()}
              style={[styles.stripBtn, { backgroundColor: theme.card }]}
            >
              <PipIcon size={14} color={COLORS.text} />
            </FocusablePressable>
          ) : null}

          {source.url ? (
            <FocusablePressable
              disableFocusScale
              accessibilityLabel="Oynatıcı ayarları"
              onPress={() => {
                setPlayerSettingsPage("main");
                setPlayerSettingsVisible(true);
              }}
              style={[
                styles.stripBtn,
                isTvUi && { width: tv.dim(36, 44), height: tv.dim(36, 44) },
                { backgroundColor: theme.card }
              ]}
            >
              <SettingsGearIcon size={isTvUi ? 16 : 14} color={COLORS.text} />
            </FocusablePressable>
          ) : null}

          <FocusablePressable
            disableFocusScale
            accessibilityLabel="Tam ekran"
            onPress={onToggleFullscreen}
            style={[
              styles.stripBtn,
              isTvUi && { width: tv.dim(36, 44), height: tv.dim(36, 44) },
              { backgroundColor: theme.card }
            ]}
          >
            <ExpandIcon size={isTvUi ? 16 : 14} color={COLORS.text} />
          </FocusablePressable>

          <FocusablePressable
            accessibilityLabel="Yayını kapat"
            onPress={onClose}
            style={[styles.stripBtn, styles.stripCloseBtn]}
          >
            <CloseIcon size={14} color={COLORS.error} />
          </FocusablePressable>
        </View>
      </View>
        </>
      )}

      {sharedModals}
    </View>
  );
});

const styles = StyleSheet.create({
  fullscreenRoot: {
    flex: 1,
    backgroundColor: "#000000"
  },
  fullscreenVideoLayer: {
    flex: 1,
    position: "relative"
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
    top: 20,
    left: 22,
    zIndex: 9
  },
  zapPill: {
    maxWidth: 320,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(7, 10, 16, 0.84)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.16)"
  },
  zapPillText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700"
  },
  livePulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4
  },
  fullscreenOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10,
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingVertical: 20
  },
  topGradientScrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 120
  },
  bottomGradientScrim: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 140
  },
  fullscreenTopBar: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 14,
    zIndex: 2
  },
  fullscreenTopLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minWidth: 0
  },
  hudCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(10, 14, 22, 0.64)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.18)"
  },
  hudTitleBlock: {
    flex: 1,
    minWidth: 0
  },
  hudTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8
  },
  hudTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: "800",
    letterSpacing: -0.2,
    flexShrink: 1
  },
  hudSubtitle: {
    color: "rgba(230, 237, 247, 0.78)",
    fontSize: 12,
    fontWeight: "600",
    marginTop: 2
  },
  liveBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    backgroundColor: "rgba(255, 46, 76, 0.22)",
    borderWidth: 1,
    borderColor: "rgba(255, 59, 92, 0.55)"
  },
  liveBadgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#ff3b5c"
  },
  liveBadgeText: {
    color: "#ff5c77",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.8
  },
  metaBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1
  },
  metaBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.4
  },
  metaBadgeNeutral: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: "rgba(255, 255, 255, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.14)"
  },
  metaBadgeNeutralText: {
    color: COLORS.text,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.4
  },
  fullscreenTopActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 0
  },
  hudActionBtn: {
    height: 30,
    paddingHorizontal: 10,
    borderRadius: RADII.pill,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    backgroundColor: "rgba(10, 14, 22, 0.56)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.16)"
  },
  hudActionText: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: "700"
  },
  bottomBarLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  inlineSourceWrap: {
    flexShrink: 0,
    justifyContent: "center"
  },
  centerTransportRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 28,
    zIndex: 2
  },
  centerSecondaryBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(8, 12, 20, 0.56)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.18)"
  },
  centerPlayBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    elevation: 12,
    shadowOpacity: 0.45,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 }
  },
  fullscreenBottomWrap: {
    width: "100%",
    zIndex: 2,
    gap: 4
  },
  dpadScrubHintRow: {
    alignItems: "center"
  },
  dpadScrubHintText: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.2
  },
  progressRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    borderWidth: 2,
    borderColor: "transparent"
  },
  progressRowFocused: {
    paddingVertical: 6
  },
  progressFocusableWrap: {
    flex: 1,
    justifyContent: "center"
  },
  tvScrubStepBtn: {
    width: 34,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  tvScrubArrowBtn: {
    borderRadius: RADII.pill,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center"
  },
  tvScrubArrowText: {
    fontSize: 11,
    fontWeight: "800",
    fontVariant: ["tabular-nums"]
  },
  timeLabel: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700",
    minWidth: 48,
    textAlign: "center",
    fontVariant: ["tabular-nums"]
  },
  liveInlineTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    backgroundColor: "rgba(255, 59, 92, 0.18)",
    borderWidth: 1,
    borderColor: "rgba(255, 59, 92, 0.4)"
  },
  liveInlineText: {
    color: "#ff5c77",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.8
  },
  progressTrackHit: {
    flex: 1,
    height: 30,
    justifyContent: "center"
  },
  seekPreviewCard: {
    position: "absolute",
    bottom: 34,
    borderRadius: RADII.md,
    borderWidth: 1.5,
    overflow: "hidden",
    backgroundColor: "#070a11",
    elevation: 14,
    shadowColor: "#000000",
    shadowOpacity: 0.65,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 }
  },
  seekPreviewBody: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6
  },
  seekPreviewMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5
  },
  seekPctText: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: "700",
    fontVariant: ["tabular-nums"]
  },
  seekCurrentMarker: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: "#ffffff"
  },
  seekPreviewMedia: {
    width: "100%",
    height: 98,
    backgroundColor: "#0a0c10",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden"
  },
  seekPreviewSpinner: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center"
  },
  seekPreviewImage: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: "100%",
    height: "100%"
  },
  seekPreviewScrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(5, 8, 14, 0.62)"
  },
  seekPreviewCenter: {
    alignItems: "center",
    gap: 4
  },
  seekPreviewTime: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "900",
    fontVariant: ["tabular-nums"],
    letterSpacing: 0.3
  },
  seekDeltaPill: {
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: RADII.pill,
    borderWidth: 1
  },
  seekDeltaText: {
    fontSize: 9,
    fontWeight: "800",
    fontVariant: ["tabular-nums"]
  },
  seekPreviewBarTrack: {
    height: 3,
    width: "100%",
    backgroundColor: "rgba(255, 255, 255, 0.18)"
  },
  seekPreviewBarFill: {
    height: "100%"
  },
  progressTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: "rgba(255, 255, 255, 0.24)",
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
    marginLeft: -7,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: "#ffffff",
    shadowOpacity: 0.55,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 }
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
    paddingHorizontal: 26,
    paddingVertical: 14,
    borderRadius: 20,
    backgroundColor: "rgba(8, 12, 20, 0.82)",
    borderWidth: 1,
    alignItems: "center"
  },
  bigSeekTime: {
    color: COLORS.text,
    fontSize: 40,
    fontWeight: "900",
    letterSpacing: 0.5,
    fontVariant: ["tabular-nums"]
  },
  bigSeekTotal: {
    color: "rgba(255, 255, 255, 0.68)",
    fontSize: 14,
    fontWeight: "700",
    marginTop: 2,
    fontVariant: ["tabular-nums"]
  },
  seekRippleWrap: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: "34%",
    zIndex: 22,
    alignItems: "center",
    justifyContent: "center"
  },
  seekRippleLeft: {
    left: 0
  },
  seekRippleRight: {
    right: 0
  },
  seekRippleBox: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: "center",
    gap: 8,
    elevation: 12,
    shadowColor: "#000000",
    shadowOpacity: 0.45,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 }
  },
  seekRippleIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  seekRippleText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 0.3,
    fontVariant: ["tabular-nums"]
  },
  nextEpCard: {
    position: "absolute",
    right: 20,
    bottom: 24,
    width: 268,
    zIndex: 25,
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 13,
    gap: 8,
    elevation: 16,
    shadowColor: "#000000",
    shadowOpacity: 0.55,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 }
  },
  nextEpHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  nextEpKicker: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8
  },
  nextEpCountdown: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: "800",
    fontVariant: ["tabular-nums"]
  },
  nextEpTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700"
  },
  nextEpBarTrack: {
    height: 3,
    borderRadius: 2,
    backgroundColor: "rgba(255, 255, 255, 0.14)",
    overflow: "hidden"
  },
  nextEpBarFill: {
    height: "100%",
    borderRadius: 2
  },
  nextEpActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 2
  },
  nextEpPrimaryBtn: {
    flex: 1,
    height: 34,
    borderRadius: RADII.pill,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 12
  },
  nextEpPrimaryText: {
    fontSize: 12,
    fontWeight: "800"
  },
  nextEpCancelBtn: {
    height: 34,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14
  },
  nextEpCancelText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700"
  },
  /* DRAWER */
  drawerBackdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 20,
    flexDirection: "row",
    backgroundColor: "rgba(0, 0, 0, 0.44)"
  },
  drawerPanel: {
    width: 300,
    maxWidth: "45%",
    height: "100%",
    borderRightWidth: 1,
    borderRightColor: COLORS.borderStrong,
    paddingTop: 14,
    paddingHorizontal: 12
  },
  drawerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  drawerTitleGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  drawerTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800"
  },
  drawerCountPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADII.pill
  },
  drawerCountText: {
    fontSize: 11,
    fontWeight: "800"
  },
  drawerHeaderActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  drawerIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  drawerSearchBox: {
    height: 38,
    marginTop: 10,
    paddingHorizontal: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  drawerSearchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 12,
    paddingVertical: 0
  },
  drawerFilterBar: {
    flexDirection: "row",
    gap: 8,
    marginTop: 10,
    marginBottom: 10
  },
  drawerFilterWrap: {
    flex: 1,
    minWidth: 0
  },
  drawerFilterBtn: {
    width: "100%",
    height: 38,
    paddingHorizontal: 10,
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
    fontSize: 12,
    fontWeight: "700"
  },
  drawerList: {
    paddingBottom: 20
  },
  drawerRow: {
    height: 62,
    marginBottom: 6,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    borderRadius: RADII.md,
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderWidth: 1,
    borderColor: "transparent",
    gap: 8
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
  drawerChannelCat: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 2
  },
  drawerChannelEpg: {
    color: "#93C5FD",
    fontSize: 10.5,
    fontWeight: "600",
    marginTop: 2
  },
  drawerEpgProgressTrack: {
    height: 2.5,
    borderRadius: 2,
    backgroundColor: "rgba(147, 197, 253, 0.18)",
    overflow: "hidden",
    marginTop: 4
  },
  drawerEpgProgressFill: {
    height: "100%",
    borderRadius: 2,
    backgroundColor: "#3B82F6"
  },
  drawerPlayingDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    marginRight: 4
  },
  drawerDismissArea: {
    flex: 1
  },
  /* PICKER MODALS */
  pickerBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.76)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24
  },
  pickerCard: {
    width: "100%",
    maxWidth: 440,
    maxHeight: "82%",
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
  pickerTitleWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  pickerTitleIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center"
  },
  pickerTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800"
  },
  pickerSubtitle: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 1
  },
  modalIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.border
  },
  seasonFilterWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    flexShrink: 0,
    gap: 8,
    paddingBottom: 12
  },
  seasonFilterRow: {
    gap: 8,
    paddingBottom: 10
  },
  seasonChip: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  seasonChipText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700"
  },
  pickerList: {
    gap: 8,
    paddingHorizontal: 4,
    paddingTop: 4,
    paddingBottom: 6
  },
  pickerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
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
  pickerRowText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700"
  },
  episodeNumberBox: {
    minWidth: 32,
    height: 32,
    paddingHorizontal: 6,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center"
  },
  episodeNumberText: {
    fontSize: 12,
    fontWeight: "800"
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
  optionBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4
  },
  miniBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5
  },
  miniBadgeText: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.3
  },
  /* INLINE PLAYER */
  inlineContainer: {
    marginHorizontal: 16,
    marginTop: 4,
    marginBottom: 8,
    borderRadius: RADII.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    elevation: 6,
    shadowColor: "#000000",
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 }
  },
  inlineVideoBox: {
    height: 192,
    width: "100%",
    backgroundColor: "#000000"
  },
  inlineVideo: {
    width: "100%",
    height: "100%"
  },
  inlineOverlayBadges: {
    position: "absolute",
    top: 10,
    left: 10,
    right: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  inlineBadgeRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5
  },
  inlineTimeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    backgroundColor: "rgba(7, 9, 14, 0.72)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.14)"
  },
  inlineTimeBadgeText: {
    color: COLORS.text,
    fontSize: 10,
    fontWeight: "700",
    fontVariant: ["tabular-nums"]
  },
  inlineProgressTrack: {
    height: 3,
    width: "100%",
    backgroundColor: "rgba(255, 255, 255, 0.14)"
  },
  inlineProgressFill: {
    height: "100%"
  },
  controlStrip: {
    minHeight: 50,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border
  },
  stripInfo: {
    flex: 1,
    minWidth: 0
  },
  stripTextCol: {
    flex: 1,
    minWidth: 0
  },
  stripTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "800"
  },
  stripSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: "600",
    marginTop: 1
  },
  stripControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  stripBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.border
  },
  stripPlayBtn: {
    borderColor: "transparent"
  },
  stripPillBtn: {
    height: 32,
    paddingHorizontal: 9,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 1
  },
  stripPillText: {
    fontSize: 11,
    fontWeight: "800"
  },
  stripCloseBtn: {
    backgroundColor: COLORS.errorSoft,
    borderColor: "transparent"
  },
  /* BUFFERING / ERROR */
  bufferingOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center"
  },
  bufferingCard: {
    paddingHorizontal: 22,
    paddingVertical: 18,
    borderRadius: RADII.lg,
    alignItems: "center",
    backgroundColor: "rgba(8, 12, 20, 0.68)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)"
  },
  subtleErrorWrap: {
    position: "absolute",
    left: 20,
    right: 20,
    bottom: 24,
    zIndex: 2,
    alignItems: "center",
    justifyContent: "center"
  },
  subtleErrorPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "rgba(10, 14, 22, 0.54)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.10)",
    maxWidth: 420
  },
  subtleErrorText: {
    color: "rgba(226, 232, 240, 0.74)",
    fontSize: 12,
    fontWeight: "600",
    flexShrink: 1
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
    backgroundColor: "rgba(5, 7, 11, 0.78)"
  },
  errorCard: {
    paddingHorizontal: 22,
    paddingVertical: 18,
    borderRadius: RADII.xl,
    backgroundColor: "rgba(15, 20, 29, 0.94)",
    borderWidth: 1,
    borderColor: "rgba(255, 107, 132, 0.35)",
    alignItems: "center",
    maxWidth: 360
  },
  errorIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.errorSoft,
    marginBottom: 10
  },
  errorTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
    marginBottom: 4
  },
  errorMsg: {
    color: COLORS.textSecondary,
    fontSize: 12,
    textAlign: "center",
    lineHeight: 17
  },
  retryBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADII.md,
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  retryBtnText: {
    color: COLORS.background,
    fontSize: 12,
    fontWeight: "800"
  },
  errorActionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginTop: 14,
    flexWrap: "wrap"
  },
  statusHintText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700",
    marginTop: 10
  },
  nfEpBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.58)"
  },
  nfEpDrawer: {
    position: "absolute",
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 10,
    overflow: "hidden"
  },
  nfEpHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
    flexShrink: 0,
    gap: 8
  },
  nfEpHeaderTitle: {
    color: COLORS.text,
    fontSize: 14.5,
    fontWeight: "800"
  },
  nfEpCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center"
  },
  nfEpSeasonRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 1
  },
  nfEpSeasonChip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1
  },
  nfEpSeasonText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "700"
  },
  nfEpList: {
    gap: 6,
    paddingBottom: 6
  },
  nfEpRow: {
    position: "relative",
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 10,
    borderWidth: 1,
    overflow: "hidden"
  },
  nfEpActiveBar: {
    position: "absolute",
    left: 0,
    top: 8,
    bottom: 8,
    width: 3,
    borderTopRightRadius: 3,
    borderBottomRightRadius: 3,
    zIndex: 5
  },
  nfEpMainTouch: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 7,
    gap: 10
  },
  nfEpThumbWrap: {
    width: 74,
    height: 42,
    borderRadius: 7,
    overflow: "hidden",
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    flexShrink: 0,
    position: "relative"
  },
  nfEpThumbImg: {
    width: "100%",
    height: "100%"
  },
  nfEpThumbFallback: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 255, 255, 0.08)"
  },
  nfEpThumbFallbackNum: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: "800"
  },
  nfEpThumbActiveScrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.42)",
    alignItems: "center",
    justifyContent: "center"
  },
  nfEpThumbNumBadge: {
    position: "absolute",
    left: 4,
    bottom: 4,
    minWidth: 17,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: 4,
    backgroundColor: "rgba(0, 0, 0, 0.72)",
    alignItems: "center",
    justifyContent: "center"
  },
  nfEpThumbNumBadgeText: {
    color: "#FFFFFF",
    fontSize: 9.5,
    fontWeight: "800"
  },
  nfEpThumbProgressTrack: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 2.5,
    backgroundColor: "rgba(255, 255, 255, 0.24)"
  },
  nfEpTitle: {
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: "600",
    lineHeight: 16.5
  },
  nfEpMetaText: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "600",
    marginTop: 2
  },
  nfEpWatchedBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8
  },
  nfEpProgressFill: {
    height: "100%"
  }
});
