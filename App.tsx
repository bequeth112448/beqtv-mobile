import React, { useEffect, useMemo, useState } from "react";
import {
  AppState,
  BackHandler,
  Keyboard,
  Platform,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  View,
  useWindowDimensions
} from "react-native";
import { useEventListener } from "expo";
import { File as ExpoFile, Paths } from "expo-file-system";
import * as ScreenOrientation from "expo-screen-orientation";
import * as SecureStore from "expo-secure-store";
import { useVideoPlayer } from "expo-video";
import {
  checkGitHubOtaUpdate,
  downloadAndApplyGitHubOta,
  isGitHubOtaSupported,
  markGitHubOtaHealthy,
  type GitHubOtaManifest
} from "./src/ota/githubOtaBridge";
import { discoverSubRepoUrlsForPlugin } from "./src/cloudstream/cs3SubRepos";
import {
  createNativeCs3Provider,
  hasNativeLinkStreaming,
  installNativeCs3,
  isNativeCs3Supported,
  loadNativeLinksStream,
  removeNativeCs3
} from "./src/cloudstream/nativeBridge";
import {
  canonicalRepoIdentity,
  cleanResourceUrl,
  deduplicateRepos,
  doesPluginBelongToRepo,
  fetchCloudStreamRepo,
  fetchCloudStreamRepos,
  isSamePlugin,
  normalizeRepoUrl,
  parseDefaultReposList,
  parseNuvioManifest,
  pruneOrphanedAndDuplicatePlugins
} from "./src/cloudstream/repo";
import {
  compileJsProvider,
  createCloudStreamBridge,
  loadProviderFromPlugin
} from "./src/cloudstream/runtime";
import { loadCloudStreamState, saveCloudStreamState } from "./src/cloudstream/storage";
import type {
  CloudStreamPluginEntry,
  CloudStreamRepo,
  EpisodeItem,
  InstalledPlugin
} from "./src/cloudstream/types";
import { AnimatedScreenTransition } from "./src/components/AnimatedScreenTransition";
import { ApkUpdateModal } from "./src/components/ApkUpdateModal";
import { EditPlaylistModal } from "./src/components/EditPlaylistModal";
import { ErrorBoundary } from "./src/components/ErrorBoundary";
import { FocusablePressable } from "./src/components/FocusablePressable";
import { HomeIcon } from "./src/components/HomeIcon";
import { MandatoryUpdateScreen } from "./src/components/MandatoryUpdateScreen";
import { SourceModal } from "./src/components/SourceModal";
import { BottomGlassAmbientGlow, MobileGlassTabBar } from "./src/components/MobileGlassTabBar";
import { SafeLiquidGlassBackdrop } from "./src/components/SafeLiquidGlass";
import { PlusIcon } from "./src/components/PlayerIcons";
import { ConnectedRemoteControlBar } from "./src/components/RemoteControlBar";
import { setRemoteStatus } from "./src/remote/remoteStatusStore";
import { TvNavRail } from "./src/components/TvNavRail";
import { UpdateBanner } from "./src/components/UpdateBanner";
import { VideoPlayerBar, type PlaybackSource } from "./src/components/VideoPlayerBar";
import { isDesktopOrWsaWindow, isTvOrWsaDevice, isWsaOrEmulatorDevice } from "./src/deviceEnv";
import { useAppSafeInsets } from "./src/safeArea";
import {
  isNativeFrameMonitorSupported,
  resetNativeFrameMonitor,
  startNativeFrameMonitor,
  stopNativeFrameMonitor,
  subscribeFrozenFrame
} from "./src/player/frameMonitorBridge";
import {
  discoverRemotePeers,
  fetchRemotePeerStatus,
  isNativeRemoteSupported,
  sendRemoteCommand,
  startRemoteService,
  subscribeRemoteCommands,
  subscribeRemotePeers,
  updateLocalRemoteStatus,
  updateLocalRemoteStatusQuiet,
  type LocalDeviceInfo,
  type RemoteCommand,
  type RemotePeer,
  type RemotePlaybackStatus
} from "./src/remote/remoteBridge";
import { loadPersistedLogoCache, savePersistedLogoCache } from "./src/logoCacheStorage";
import {
  hydrateLogoCache,
  preloadChannelLogos,
  setAutoResolveLogos
} from "./src/logoResolver";
import { Channel, findMatchingChannelBackups, parseM3U } from "./src/playlist";
import { DEFAULT_EMBEDDED_M3U } from "./src/defaultPlaylist";
import { matchesSearchQuery, tokenizeSearchQuery } from "./src/searchUtils";
import {
  buildStreamHeaders,
  cacheStreamContentType,
  formatContentTypeLabel,
  formatPlaybackErrorMessage,
  getCachedStreamContentType,
  getFallbackContentTypes,
  getSourceQualityScore,
  inferInitialContentType,
  isCodecUnsupportedError,
  isExtractorFormatError,
  isHardNotFoundError,
  isLikelyPromoClipDuration,
  isLikelyPromoSourceLabel,
  isStreamMarkedUnplayable,
  isStrictlyWrongVideoLangSource,
  isUnsupportedProtocolUrl,
  isUserAgentBlockedError,
  markStreamUnplayable,
  matchesPreferredSourceServer,
  prioritizePreferredSource,
  probeStreamReachable,
  rankSourcesForPlayback,
  recordSourceHostFailure,
  recordSourceHostSuccess,
  sniffStreamContentType,
  type StreamContentType
} from "./src/streamHelper";
import {
  loadSavedPlaylists,
  prefixPlaylistChannels,
  savePlaylists,
  type SavedPlaylist
} from "./src/playlistStorage";
import { DiscoverScreen } from "./src/screens/DiscoverScreen";
import { HomeHubScreen, type HubSection } from "./src/screens/HomeHubScreen";
import { LiveTvScreen } from "./src/screens/LiveTvScreen";
import { PluginsScreen } from "./src/screens/PluginsScreen";
import { SettingsScreen } from "./src/screens/SettingsScreen";
import {
  DEFAULT_APP_SETTINGS,
  loadAppSettings,
  saveAppSettings,
  type AppSettings
} from "./src/settingsStorage";
import {
  loadWatchHistory,
  saveWatchHistory,
  upsertWatchHistoryItem,
  type WatchHistoryItem
} from "./src/watchHistoryStorage";
import {
  buildEpisodeHistoryWindow,
  clearShowEpisodeProgress,
  EMPTY_LIBRARY_STATE,
  findEpisodeIndex,
  isSameSeriesOrEpisodeSource,
  normalizeLibraryTitle,
  toggleEpisodeWatched,
  toggleFavoriteChannel,
  toggleWatchlistItem,
  upsertEpisodeProgress,
  type FavoriteChannelItem,
  type LibraryState,
  type WatchlistItem
} from "./src/libraryLogic";
import { loadLibraryState, saveLibraryState } from "./src/libraryStorage";
import { getCatalogCacheStats } from "./src/catalogCacheLogic";
import {
  deleteCatalogCache,
  loadCatalogCache,
  setCatalogCacheMaxMb
} from "./src/catalogCacheStorage";
import { setResolvedSourceCacheMaxMb } from "./src/resolvedSourceCache";
import {
  COLORS,
  RADII,
  THEME_PRESETS,
  ThemeContext
} from "./src/theme";
import {
  applyChannelOrder,
  loadChannelOrder,
  moveChannelInOrder,
  placeChannelAt,
  saveChannelOrder
} from "./src/channelOrderStorage";
import {
  TvModeContext,
  TvMotionContext,
  setGlobalTvScrollSpeed,
  useTvScale
} from "./src/tvScale";
import {
  extractReleaseTagFromAtom,
  extractReleaseTagFromUrl,
  isRemoteVersionNewer
} from "./src/versionUtils";
import { DeviceGateScreen } from "./src/components/DeviceGateScreen";
import {
  EMPTY_DEVICE_REGISTRY,
  evaluateDeviceAccess,
  type DeviceRegistry
} from "./src/deviceAuthLogic";
import {
  DEVICE_ADMIN_PANEL_URL,
  checkDeviceWithFirebaseServer,
  downloadCloudSyncBackup,
  fetchDeviceDefaults,
  getOrCreateDeviceCode,
  loadAdminUnlocked,
  loadCachedDeviceRegistry,
  saveAdminUnlocked,
  uploadCloudSyncBackup,
  watchDeviceWithFirebaseServer
} from "./src/deviceAuthStorage";
import { recordAppError } from "./src/errorLog";
import appConfig from "./app.json";

const CURRENT_APP_VERSION = appConfig.expo?.version || "1.0.0";

const PLAYLIST_KEY = "beqtv.playlist-url";
const LAST_LIVE_CHANNEL_KEY = "beqtv.last-live-channel-id";
const ADMIN_DEFAULTS_VERSION_KEY = "beqtv.admin-defaults-version";
const DEFAULT_CLOUDSTREAM_REPO_URL =
  "https://raw.githubusercontent.com/Wiojelt/WioLand/builds/repo.json";
const DEFAULT_CLOUDSTREAM_REPO_URLS = [
  DEFAULT_CLOUDSTREAM_REPO_URL,
  "https://repo.bigbullapp.com/repo.json"
];
const DEFAULT_REPOS_MANIFEST_URL =
  "https://raw.githubusercontent.com/bequeth112448/beqtv-mobile/master/default-repos.json";
const DEFAULT_GITHUB_PLAYLIST_ID = "default-github-playlist";
const DEFAULT_GITHUB_PLAYLIST_URL = `${DEVICE_ADMIN_PANEL_URL}/api/playlist`;

function isBuiltInPlaylist(pl: Pick<SavedPlaylist, "id" | "url"> | null | undefined): boolean {
  if (!pl) return false;
  if (pl.id === DEFAULT_GITHUB_PLAYLIST_ID) return true;
  const u = (pl.url || "").trim().toLowerCase();
  if (!u) return false;
  const base = DEVICE_ADMIN_PANEL_URL.trim().toLowerCase();
  return u === DEFAULT_GITHUB_PLAYLIST_URL.toLowerCase() || (Boolean(base) && u.startsWith(base));
}
const GITHUB_RELEASES_ATOM_URL =
  "https://github.com/bequeth112448/beqtv-mobile/releases.atom";
const GITHUB_LATEST_RELEASE_URL =
  "https://github.com/bequeth112448/beqtv-mobile/releases/latest";
const GITHUB_LATEST_RELEASE_API =
  "https://api.github.com/repos/bequeth112448/beqtv-mobile/releases/latest";
const GITHUB_RELEASE_DOWNLOAD_BASE =
  "https://github.com/bequeth112448/beqtv-mobile/releases/download";
const LOCAL_PLAYLIST_MARKER = "__beqtv_local_playlist__";
const LOCAL_PLAYLIST_FILE = new ExpoFile(Paths.document, "beqtv-playlist.m3u");
const appBridge = createCloudStreamBridge();

type AppScreen = "home" | HubSection;

const NAV_ITEMS: ReadonlyArray<{ key: AppScreen; label: string; icon: string }> = [
  { key: "home", label: "Anasayfa", icon: "🏠" },
  { key: "live", label: "Canlı TV", icon: "📺" },
  { key: "discover", label: "İçerikler", icon: "🎬" },
  { key: "plugins", label: "Eklentiler", icon: "🧩" },
  { key: "settings", label: "Ayarlar", icon: "⚙️" }
];

const SECTION_TITLES: Record<HubSection, string> = {
  live: "Canlı TV",
  discover: "İçerikler",
  search: "Arama",
  plugins: "Eklentiler ve Repolar",
  settings: "Ayarlar"
};

const TV_NAV_LABELS: Record<HubSection, string> = {
  live: "Canlı TV",
  discover: "İçerikler",
  search: "Arama",
  plugins: "Eklentiler",
  settings: "Ayarlar"
};

export default function App() {
  const [activeScreen, setActiveScreen] = useState<AppScreen>("home");

  // Live TV multi-playlist state
  const [playlists, setPlaylists] = useState<SavedPlaylist[]>([]);
  const [playlistName, setPlaylistName] = useState("");
  const [playlistUrl, setPlaylistUrl] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Tümü");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingSavedPlaylist, setLoadingSavedPlaylist] = useState(true);
  const [showPlaylistForm, setShowPlaylistForm] = useState(false);
  const [editingPlaylist, setEditingPlaylist] = useState<SavedPlaylist | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState("");
  const [liveError, setLiveError] = useState("");
  const [liveNotice, setLiveNotice] = useState("");

  const [channelOrder, setChannelOrder] = useState<string[]>([]);
  const channelOrderRef = React.useRef<string[]>([]);
  channelOrderRef.current = channelOrder;

  const channels = useMemo(
    () =>
      applyChannelOrder(
        playlists.filter(pl => pl.enabled).flatMap(pl => pl.channels),
        channelOrder
      ),
    [channelOrder, playlists]
  );

  const sourceLabel = useMemo(() => {
    const active = playlists.filter(pl => pl.enabled);
    if (active.length === 0) return "";
    if (active.length === 1) return active[0].name;
    return `${active.length} liste aktif`;
  }, [playlists]);

  // CloudStream state
  const [repos, setRepos] = useState<CloudStreamRepo[]>([]);
  const [installedPlugins, setInstalledPlugins] = useState<InstalledPlugin[]>([]);
  const [activePluginId, setActivePluginId] = useState<string | null>(null);
  const [preferredRepoId, setPreferredRepoId] = useState<string | null>(null);
  const [pluginBusy, setPluginBusy] = useState(false);
  const [pluginError, setPluginError] = useState("");
  const [pluginNotice, setPluginNotice] = useState("");

  // Unified playback state
  const [playbackSource, setPlaybackSource] = useState<PlaybackSource | null>(null);
  const [availableSources, setAvailableSources] = useState<PlaybackSource[]>([]);
  const [activeEpisodes, setActiveEpisodes] = useState<EpisodeItem[]>([]);
  const [failedSourceUrls, setFailedSourceUrls] = useState<string[]>([]);
  const [manualFullscreen, setManualFullscreen] = useState(false);
  const [isPip, setIsPip] = useState(false);
  const activeEpisodesRef = React.useRef<EpisodeItem[]>([]);
  activeEpisodesRef.current = activeEpisodes;
  const tempResolvedPluginsRef = React.useRef<Map<string, InstalledPlugin>>(new Map());
  const episodeHealReqIdRef = React.useRef<number>(0);
  const episodeLoaderRef = React.useRef<
    | ((
        ep: EpisodeItem,
        opts?: {
          preferredPluginId?: string;
          preferredPluginName?: string;
          preferredServerName?: string;
          preferredPluginUrl?: string;
          preferredRepoId?: string;
          preferredRepoName?: string;
          preferredRepoUrl?: string;
          seriesUrl?: string;
          strictPin?: boolean;
          resumeAtSeconds?: number;
          skipPluginId?: string;
          showTitle?: string;
          posterUrl?: string;
          episodes?: EpisodeItem[];
        }
      ) => void)
    | null
  >(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [playerError, setPlayerError] = useState("");
  const mobileBlurTargetRef = React.useRef<React.ComponentRef<typeof View>>(null);
  const rescanAttemptCountRef = React.useRef(0);
  const rescanTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoExitPlayerTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearRescanTimers = React.useCallback(() => {
    if (rescanTimerRef.current) {
      clearTimeout(rescanTimerRef.current);
      rescanTimerRef.current = null;
    }
    if (autoExitPlayerTimerRef.current) {
      clearTimeout(autoExitPlayerTimerRef.current);
      autoExitPlayerTimerRef.current = null;
    }
  }, []);
  const [playerStatusHint, setPlayerStatusHint] = useState("");
  const [isBuffering, setIsBuffering] = useState(false);
  const [remotePeers, setRemotePeers] = useState<RemotePeer[]>([]);
  const [connectedPeer, setConnectedPeer] = useState<RemotePeer | null>(null);
  const [incomingPeers, setIncomingPeers] = useState<RemotePeer[]>([]);
  const [castToRemote, setCastToRemote] = useState(true);
  const remoteSupported = useMemo(() => isNativeRemoteSupported(), []);
  const localDeviceInfoRef = React.useRef<LocalDeviceInfo | null>(null);
  const connectedPeerRef = React.useRef<RemotePeer | null>(null);
  connectedPeerRef.current = connectedPeer;
  const incomingPeersCountRef = React.useRef<number>(0);
  incomingPeersCountRef.current = incomingPeers.length;
  const castToRemoteRef = React.useRef(true);
  castToRemoteRef.current = castToRemote;
  const channelsRef = React.useRef<Channel[]>([]);
  channelsRef.current = channels;
  const lastRemotePushRef = React.useRef(0);
  const remotePollSeqRef = React.useRef(0);
  const postCommandPollTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const currentTimeRef = React.useRef(0);
  const durationRef = React.useRef(0);
  const activeScreenRef = React.useRef<AppScreen>("home");
  activeScreenRef.current = activeScreen;
  const isPlayerPausedRef = React.useRef(false);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const tvMotionPrefs = useMemo(
    () => ({
      focusScale: "auto" as const,
      focusSpeed: settings.tvFocusSpeed,
      scrollSpeed: settings.tvScrollSpeed
    }),
    [settings.tvFocusSpeed, settings.tvScrollSpeed]
  );
  useEffect(() => {
    setGlobalTvScrollSpeed(settings.tvScrollSpeed);
  }, [settings.tvScrollSpeed]);
  const settingsRef = React.useRef<AppSettings>(DEFAULT_APP_SETTINGS);
  settingsRef.current = settings;
  const [settingsReady, setSettingsReady] = useState(false);
  const [catalogCacheStats, setCatalogCacheStats] = useState<{
    pluginCount: number;
    itemCount: number;
  }>({ pluginCount: 0, itemCount: 0 });
  const [catalogRefreshNonce, setCatalogRefreshNonce] = useState(0);
  const [catalogClearNonce, setCatalogClearNonce] = useState(0);
  const [discoverSearchTrigger, setDiscoverSearchTrigger] = useState(0);
  const [discoverFilterTrigger, setDiscoverFilterTrigger] = useState(0);
  const [discoverFilterMeta, setDiscoverFilterMeta] = useState<{ label: string; active: boolean }>({
    label: "Filtre",
    active: false
  });
  useEffect(() => {
    void loadCatalogCache().then(snap => {
      const s = getCatalogCacheStats(snap);
      setCatalogCacheStats({ pluginCount: s.pluginCount, itemCount: s.itemCount });
    });
  }, []);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [updateDismissed, setUpdateDismissed] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [apkUpdateUrl, setApkUpdateUrl] = useState<string | null>(null);
  const [apkUpdateVersion, setApkUpdateVersion] = useState<string>("");
  const [apkModalVisible, setApkModalVisible] = useState(false);
  const [mandatoryApkUpdate, setMandatoryApkUpdate] = useState(false);
  const [mandatoryOtaUpdate, setMandatoryOtaUpdate] = useState(false);
  const [mandatoryUpdateError, setMandatoryUpdateError] = useState("");
  const [otaReleaseNotes, setOtaReleaseNotes] = useState("");
  const pendingOtaManifestRef = React.useRef<GitHubOtaManifest | null>(null);
  const reposRef = React.useRef<CloudStreamRepo[]>([]);
  const playlistsRef = React.useRef<SavedPlaylist[]>([]);
  playlistsRef.current = playlists;
  reposRef.current = repos;
  const bootstrapDoneResolveRef = React.useRef<(() => void) | null>(null);
  const bootstrapDonePromiseRef = React.useRef<Promise<void> | null>(null);
  if (!bootstrapDonePromiseRef.current) {
    bootstrapDonePromiseRef.current = new Promise<void>(resolve => {
      bootstrapDoneResolveRef.current = resolve;
    });
  }
  const syncRemoteSourcesRef = React.useRef<((code: string) => Promise<void>) | null>(null);
  const syncRemoteInFlightRef = React.useRef<Promise<void> | null>(null);
  const installedPluginsRef = React.useRef<InstalledPlugin[]>([]);
  installedPluginsRef.current = installedPlugins;
  const [watchHistory, setWatchHistory] = useState<WatchHistoryItem[]>([]);
  const watchHistoryRef = React.useRef<WatchHistoryItem[]>([]);
  watchHistoryRef.current = watchHistory;
  const [libraryState, setLibraryState] = useState<LibraryState>(EMPTY_LIBRARY_STATE);
  const libraryStateRef = React.useRef<LibraryState>(EMPTY_LIBRARY_STATE);
  libraryStateRef.current = libraryState;
  const [deviceAuthReady, setDeviceAuthReady] = useState(false);
  const [deviceCode, setDeviceCode] = useState("");
  const [isAdminUnlocked, setIsAdminUnlocked] = useState(false);
  const [deviceRegistry, setDeviceRegistry] = useState<DeviceRegistry | null>(null);
  const [checkingDeviceAuth, setCheckingDeviceAuth] = useState(false);
  const [pendingDetailItem, setPendingDetailItem] = useState<WatchlistItem | null>(null);
  const lastSavedAtRef = React.useRef<number>(0);
  const pendingResumeSeekRef = React.useRef<number | null>(null);
  const fallbackTypesRef = React.useRef<StreamContentType[]>([]);
  const playbackSourceRef = React.useRef<PlaybackSource | null>(null);
  playbackSourceRef.current = playbackSource;
  const availableSourcesRef = React.useRef<PlaybackSource[]>([]);
  availableSourcesRef.current = availableSources;
  const triedSourceUrlsRef = React.useRef<Set<string>>(new Set());
  const sourceRaceIdRef = React.useRef<number>(0);
  const episodeLinksCacheRef = React.useRef<Map<string, PlaybackSource[]>>(new Map());
  const cacheEpisodeLinks = React.useCallback((key: string, sources: PlaybackSource[]) => {
    const map = episodeLinksCacheRef.current;
    if (map.has(key)) map.delete(key);
    else if (map.size >= 24) {
      const oldest = map.keys().next().value;
      if (oldest) map.delete(oldest);
    }
    map.set(key, sources);
  }, []);
  const startupWatchdogRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeStreamTypeRef = React.useRef<StreamContentType>("auto");

  const clearStartupWatchdog = React.useCallback(() => {
    if (startupWatchdogRef.current) {
      clearTimeout(startupWatchdogRef.current);
      startupWatchdogRef.current = null;
    }
  }, []);

  const liveFailoverTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const liveHadPlayedRef = React.useRef<boolean>(false);
  const liveReconnectCountRef = React.useRef<number>(0);

  const clearLiveFailoverTimer = React.useCallback(() => {
    if (liveFailoverTimerRef.current) {
      clearTimeout(liveFailoverTimerRef.current);
      liveFailoverTimerRef.current = null;
    }
  }, []);

  const triedUaFlipUrlsRef = React.useRef<Set<string>>(new Set());
  const activeUaModeRef = React.useRef<"chrome" | "vlc" | undefined>(undefined);
  const lastPlaybackProgressAtRef = React.useRef<number>(0);
  const lastPlaybackTimeRef = React.useRef<number>(-1);
  const hasVideoFrameProgressRef = React.useRef<boolean>(false);
  const freezeTriggeredForUrlRef = React.useRef<string | null>(null);
  const detectedLiveStreamRef = React.useRef<boolean>(false);
  const firstFrameRenderedRef = React.useRef<boolean>(false);
  const firstFrameWaitStartedAtRef = React.useRef<number>(0);
  const defaultReposSeededRef = React.useRef<boolean>(false);
  const isVideoPortraitRef = React.useRef<boolean>(false);
  const [videoAspectMode, setVideoAspectMode] = useState<"unknown" | "landscape" | "portrait">(
    "unknown"
  );

  const visibleAvailableSources = useMemo(() => {
    const failedSet = failedSourceUrls.length > 0 ? new Set(failedSourceUrls) : null;
    return availableSources.filter(
      s =>
        !isUnsupportedProtocolUrl(s.url) &&
        !isStreamMarkedUnplayable(s.url) &&
        (!failedSet || !failedSet.has(s.url))
    );
  }, [availableSources, failedSourceUrls]);

  const { width, height } = useWindowDimensions();
  const isTvLayout = Platform.isTV || (width >= 820 && height >= 480 && width > height);
  const tv = useTvScale(isTvLayout);
  const isLandscapeMobile = !isTvLayout && width > height;
  const isFullscreen =
    Boolean(playbackSource) && !isPip && (manualFullscreen || isLandscapeMobile);
  const safeInsets = useAppSafeInsets(isTvLayout, isFullscreen);
  const prevLandscapeRef = React.useRef(width > height);
  const playerBackHandlerRef = React.useRef<(() => boolean) | null>(null);
  const discoverBackHandlerRef = React.useRef<(() => boolean) | null>(null);

  useEffect(() => {
    const isNowLandscape = width > height;
    const wasLandscape = prevLandscapeRef.current;
    prevLandscapeRef.current = isNowLandscape;

    // When rotating back from landscape to portrait on mobile, only exit fullscreen on Discover when auto-lock is enabled for landscape videos
    if (
      !isTvLayout &&
      wasLandscape &&
      !isNowLandscape &&
      activeScreen !== "live" &&
      activeScreen !== "home" &&
      !isVideoPortraitRef.current &&
      settingsRef.current.autoLandscapePlayer
    ) {
      setManualFullscreen(false);
    }
  }, [width, height, activeScreen, isTvLayout]);

  const player = useVideoPlayer(null, videoPlayer => {
    videoPlayer.loop = false;
    videoPlayer.timeUpdateEventInterval = isTvOrWsaDevice() ? 1.0 : 0.5;
  });

  const [adaptiveLiveBufferSec, setAdaptiveLiveBufferSec] = useState<number>(() =>
    isTvOrWsaDevice() ? 22 : 26
  );

  useEffect(() => {
    try {
      const isLiveStream = Boolean(playbackSource?.isLive);
      const lowMemPlayer = isTvLayout || isWsaOrEmulatorDevice();
      player.timeUpdateEventInterval = lowMemPlayer ? 1.0 : 0.5;
      player.bufferOptions = isLiveStream
        ? {
            preferredForwardBufferDuration: adaptiveLiveBufferSec,
            minBufferForPlayback: 0.25,
            maxBufferBytes: (lowMemPlayer ? 18 : 48) * 1024 * 1024,
            prioritizeTimeOverSizeThreshold: true
          }
        : {
            preferredForwardBufferDuration: lowMemPlayer ? 15 : 40,
            minBufferForPlayback: lowMemPlayer ? 1.0 : 2,
            maxBufferBytes: (lowMemPlayer ? 22 : 56) * 1024 * 1024,
            prioritizeTimeOverSizeThreshold: false
          };
      player.maxResolution = null;
    } catch {
      // Ignore on unsupported platforms
    }
  }, [adaptiveLiveBufferSec, isTvLayout, player, playbackSource?.isLive]);

  useEffect(() => {
    const mb = settings.cacheMaxSizeMb || 100;
    setCatalogCacheMaxMb(mb);
    setResolvedSourceCacheMaxMb(mb);
  }, [settings.cacheMaxSizeMb]);

  const persistProgressForSource = React.useCallback(
    (src: PlaybackSource | null, pos: number, dur: number, commitState = true) => {
      if (!src || src.isLive || !src.url || dur <= 0) return;
      if (
        isLikelyPromoClipDuration(dur, Boolean(src.episodeData), {
          isPortrait: isVideoPortraitRef.current,
          hasExplicitPromoLabel: isLikelyPromoSourceLabel(src),
          isSingleSource: availableSourcesRef.current.length <= 1,
          title: `${src.title || ""} ${src.showTitle || ""}`,
          sourceLabel: `${src.serverName || ""} ${src.quality || ""}`
        })
      ) {
        return;
      }
      const epWindow = buildEpisodeHistoryWindow(
        activeEpisodesRef.current,
        {
          episodeData: src.episodeData,
          season: src.season,
          episode: src.episode,
          episodeName: src.episodeName
        },
        200
      );
      const entry: WatchHistoryItem = {
        id: src.id,
        title: src.title,
        showTitle: src.showTitle,
        season: src.season,
        episode: src.episode,
        episodeName: src.episodeName,
        episodeData: src.episodeData,
        pluginId: src.pluginId,
        pluginName: src.pluginName,
        pluginLanguage: src.pluginLanguage,
        pluginUrl: src.pluginUrl,
        repoId: src.repoId,
        repoName: src.repoName,
        repoUrl: src.repoUrl,
        seriesUrl: src.seriesUrl,
        episodes: epWindow.map(ep => ({
          name: ep.name,
          data: ep.data,
          season: ep.season,
          episode: ep.episode,
          posterUrl: ep.posterUrl
        })),
        subtitle: src.subtitle,
        url: src.url,
        isM3u8: src.isM3u8,
        quality: src.quality,
        serverName: src.serverName,
        headers: src.headers,
        posterUrl: src.posterUrl,
        positionSeconds: pos,
        durationSeconds: dur,
        updatedAt: new Date().toISOString(),
        sources: availableSourcesRef.current
          .filter(s => Boolean(s.url) && isSameSeriesOrEpisodeSource(src, s))
          .slice(0, 8)
          .map(s => ({
            id: s.id,
            title: s.title,
            subtitle: s.subtitle,
            url: s.url,
            isM3u8: s.isM3u8,
            quality: s.quality,
            serverName: s.serverName,
            headers: s.headers,
            pluginId: s.pluginId || src.pluginId,
            pluginName: s.pluginName || src.pluginName,
            pluginLanguage: s.pluginLanguage || src.pluginLanguage,
            pluginUrl: s.pluginUrl || src.pluginUrl,
            repoId: s.repoId || src.repoId,
            repoName: s.repoName || src.repoName,
            repoUrl: s.repoUrl || src.repoUrl,
            seriesUrl: s.seriesUrl || src.seriesUrl
          }))
      };
      const next = upsertWatchHistoryItem(watchHistoryRef.current, entry);
      if (next !== watchHistoryRef.current) {
        watchHistoryRef.current = next;
        if (commitState) setWatchHistory(next);
        void saveWatchHistory(next);
      }
      if (src.showTitle) {
        const nextEpisodeProgress = upsertEpisodeProgress(
          libraryStateRef.current.episodeProgress,
          {
            showTitle: src.showTitle,
            episodeData: src.episodeData,
            season: src.season,
            episode: src.episode,
            episodeName: src.episodeName,
            positionSeconds: pos,
            durationSeconds: dur
          }
        );
        if (nextEpisodeProgress !== libraryStateRef.current.episodeProgress) {
          const nextLib: LibraryState = {
            ...libraryStateRef.current,
            episodeProgress: nextEpisodeProgress
          };
          libraryStateRef.current = nextLib;
          if (commitState) setLibraryState(nextLib);
          void saveLibraryState(nextLib);
        }
      }
    },
    []
  );

  const loadedEpisodeDataForPlayerRef = React.useRef<string | null>(null);
  const promoSkippedForUrlRef = React.useRef<string | null>(null);
  const lastAutoNextFromEpisodeRef = React.useRef<{ episodeData: string; at: number } | null>(
    null
  );
  const episodeTransitionLockUntilRef = React.useRef<number>(0);
  const reextractedResumeKeyRef = React.useRef<string | null>(null);

  const handleShortPromoClipIfDetected = React.useCallback(
    (src: PlaybackSource | null, dur: number): boolean => {
      if (!src || !src.url || src.isLive || detectedLiveStreamRef.current) {
        return false;
      }
      if (player.isLive) {
        detectedLiveStreamRef.current = true;
        return false;
      }
      try {
        const trackSize =
          player.videoTrack?.size ?? player.availableVideoTracks?.[0]?.size;
        if (trackSize && trackSize.width > 0 && trackSize.height > 0) {
          const isPortraitNow = trackSize.height > trackSize.width;
          if (isPortraitNow !== isVideoPortraitRef.current) {
            isVideoPortraitRef.current = isPortraitNow;
            setVideoAspectMode(isPortraitNow ? "portrait" : "landscape");
          }
        }
      } catch {
        // Ignore if track metadata isn't ready yet
      }
      const list = availableSourcesRef.current;
      const hasExplicitPromoLabel = isLikelyPromoSourceLabel(src);
      // Wait for track dimensions before deciding on short VOD videos unless explicitly labeled as promo
      if (
        !hasExplicitPromoLabel &&
        !isVideoPortraitRef.current &&
        dur > 0 &&
        dur <= 120
      ) {
        try {
          const knownSize = player.videoTrack?.size;
          if (!knownSize || knownSize.width <= 0 || knownSize.height <= 0) {
            return false;
          }
        } catch {
          return false;
        }
      }
      const hasAltSource = list.some(
        s =>
          s.url !== src.url &&
          !triedSourceUrlsRef.current.has(s.url) &&
          !isStreamMarkedUnplayable(s.url)
      );
      if (
        !isLikelyPromoClipDuration(dur, Boolean(src.episodeData), {
          isPortrait: isVideoPortraitRef.current,
          hasExplicitPromoLabel,
          isSingleSource: !hasAltSource,
          title: `${src.title || ""} ${src.showTitle || ""}`,
          sourceLabel: `${src.serverName || ""} ${src.quality || ""}`
        })
      ) {
        return false;
      }
      if (promoSkippedForUrlRef.current === src.url) {
        return true;
      }
      promoSkippedForUrlRef.current = src.url;
      clearStartupWatchdog();
      clearLiveFailoverTimer();
      try {
        player.pause();
      } catch {
        // Ignore if player already paused/unloaded
      }
      markStreamUnplayable(src.url);
      triedSourceUrlsRef.current.add(src.url);
      setFailedSourceUrls(prev => (prev.includes(src.url) ? prev : [...prev, src.url]));

      const nextIdx = list.findIndex(
        s =>
          s.url !== src.url &&
          !triedSourceUrlsRef.current.has(s.url) &&
          !isStreamMarkedUnplayable(s.url)
      );
      if (nextIdx >= 0) {
        const nextSrc = list[nextIdx];
        setPlayerStatusHint(
          `Kısa tanıtım/uyarı videosu atlandı, çalışan kaynağa geçiliyor (${triedSourceUrlsRef.current.size + 1}/${list.length})…`
        );
        setIsBuffering(true);
        setPlayerError("");
        setPlaybackSource({ ...nextSrc });
        return true;
      }

      setIsBuffering(false);
      setPlayerStatusHint("");
      setPlayerError(
        `Bu kaynak gerçek içerik yerine ${Math.round(dur)} saniyelik tanıtım/ücretli içerik uyarısı videosu döndürdü. Başka bir sağlayıcı veya kaynak seçebilirsin.`
      );
      return true;
    },
    [clearLiveFailoverTimer, clearStartupWatchdog, player]
  );

  useEventListener(player, "timeUpdate", event => {
    const src = playbackSourceRef.current;
    if (!src || !src.url) {
      return;
    }
    if (src.episodeData && loadedEpisodeDataForPlayerRef.current !== src.episodeData) {
      return;
    }
    const dur = player.duration || 0;
    if (dur > 0 && handleShortPromoClipIfDetected(src, dur)) {
      return;
    }
    currentTimeRef.current = event.currentTime;
    durationRef.current = dur;

    if (src.url) {
      if (
        lastPlaybackTimeRef.current < 0 ||
        Math.abs(event.currentTime - lastPlaybackTimeRef.current) >= 0.08
      ) {
        lastPlaybackTimeRef.current = event.currentTime;
        lastPlaybackProgressAtRef.current = Date.now();
        if (event.currentTime > 0.2) {
          hasVideoFrameProgressRef.current = true;
        }
        if (freezeTriggeredForUrlRef.current === src.url) {
          freezeTriggeredForUrlRef.current = null;
        }
      }
      if (dur <= 0 && !src.episodeData && hasVideoFrameProgressRef.current) {
        detectedLiveStreamRef.current = true;
      }
    }

    const now = Date.now();
    if (
      remoteSupported &&
      incomingPeersCountRef.current > 0 &&
      now - lastRemotePushRef.current >= 1500
    ) {
      lastRemotePushRef.current = now;
      const epList = activeEpisodesRef.current;
      const epIdx =
        !src.isLive && epList.length > 1
          ? findEpisodeIndex(epList, {
              episodeData: src.episodeData,
              season: src.season,
              episode: src.episode,
              episodeName: src.episodeName
            })
          : -1;
      updateLocalRemoteStatusQuiet({
        title: src.title || "",
        subtitle: src.subtitle || "",
        url: src.url || "",
        isLive: Boolean(src.isLive),
        isPaused: Boolean(isPlayerPausedRef.current),
        currentTime: event.currentTime,
        duration: dur,
        quality: src.quality,
        activeScreen: activeScreenRef.current,
        sources: availableSourcesRef.current
          .filter(s => Boolean(s.url))
          .slice(0, 20)
          .map((s, idx) => ({
            url: s.url,
            label: s.serverName || s.subtitle || `Kaynak ${idx + 1}`,
            quality: s.quality
          })),
        isSeries: epIdx >= 0,
        hasPrevEpisode: epIdx > 0,
        hasNextEpisode: epIdx >= 0 && epIdx + 1 < epList.length
      });
    }

    if (src && !src.isLive && src.url && dur > 0) {
      if (now - lastSavedAtRef.current >= 20000) {
        lastSavedAtRef.current = now;
        persistProgressForSource(src, event.currentTime, dur, false);
      }
    }
  });

  const resolvePinnedPluginForSource = React.useCallback(
    async (ref: {
      pluginId?: string;
      pluginName?: string;
      pluginUrl?: string;
      repoId?: string;
      repoName?: string;
      repoUrl?: string;
    }): Promise<InstalledPlugin | undefined> => {
      const targetId = (ref.pluginId || "").trim();
      const targetName = (ref.pluginName || "").trim().toLocaleLowerCase("tr-TR");
      const targetUrl = (ref.pluginUrl || "").trim();
      const targetRepoId = (ref.repoId || "").trim();
      const targetRepoUrl = (ref.repoUrl || "").trim();
      const targetRepoName = (ref.repoName || "").trim().toLocaleLowerCase("tr-TR");
      const installed = installedPluginsRef.current;

      // 1. Exact ID match in installed plugins or temp cache
      if (targetId) {
        const exactInstalled = installed.find(p => p.id === targetId);
        if (exactInstalled) return exactInstalled;
        const exactTemp = tempResolvedPluginsRef.current.get(targetId);
        if (exactTemp) return exactTemp;
      }

      // 2. Exact URL + repo/name match in installed plugins (for multi-provider bundles)
      if (targetUrl) {
        const urlMatches = installed.filter(p => p.url === targetUrl);
        if (urlMatches.length === 1 && (!targetName || urlMatches[0].name.trim().toLocaleLowerCase("tr-TR") === targetName)) {
          return urlMatches[0];
        }
        if (urlMatches.length > 1) {
          const exactName = urlMatches.find(
            p =>
              p.id === targetId ||
              (targetName && p.name.trim().toLocaleLowerCase("tr-TR") === targetName)
          );
          if (exactName) return exactName;
        }
      }

      // 3. Resolve exact repo + exact plugin directly (works even when DiscoverScreen is unmounted, e.g. from HomeHubScreen!)
      const allRepos = reposRef.current;
      if (!targetId && !targetUrl) return undefined;
      const baseId = targetId ? targetId.split("::")[0] : "";
      const repoMatchesPin = (repo: CloudStreamRepo) =>
        (Boolean(targetRepoId) && repo.id === targetRepoId) ||
        (Boolean(targetRepoUrl) && repo.url === targetRepoUrl) ||
        (Boolean(targetRepoName) && repo.name.trim().toLocaleLowerCase("tr-TR") === targetRepoName);

      const orderedRepos = [
        ...allRepos.filter(repoMatchesPin),
        ...allRepos.filter(r => !repoMatchesPin(r))
      ];

      for (const repo of orderedRepos) {
        const repoPlugins = repo.plugins || [];
        const entry =
          (targetUrl ? repoPlugins.find(p => p.url === targetUrl) : undefined) ||
          (targetId ? repoPlugins.find(p => p.id === targetId) : undefined) ||
          (baseId ? repoPlugins.find(p => p.id.split("::")[0] === baseId) : undefined);
        if (!entry) continue;

        const entryBaseId = entry.id.split("::")[0];
        if (entry.runtimeType === "cs3-dex") {
          if (!isNativeCs3Supported()) continue;
          try {
            const installRes = await installNativeCs3(entryBaseId, entry.url);
            if (installRes.kind !== "provider") continue;
            const allProviders = installRes.providers || [];
            const mainPageProviders = allProviders.filter(p => p.hasMainPage);
            const userProviders =
              mainPageProviders.length > 1 ? mainPageProviders : allProviders.slice(0, 1);
            const nowIso = new Date().toISOString();
            const built: InstalledPlugin[] =
              userProviders.length > 0
                ? userProviders.map(sub => ({
                    ...entry,
                    id: userProviders.length > 1 ? `${entryBaseId}::${sub.name}` : entryBaseId,
                    name: userProviders.length > 1 ? sub.name : sub.name || entry.name,
                    language: sub.lang || entry.language,
                    tvTypes: sub.tvTypes?.length ? sub.tvTypes : entry.tvTypes,
                    installedAt: nowIso,
                    enabled: true,
                    repoName: repo.name,
                    repoId: repo.id,
                    repoUrl: repo.url,
                    hasMainApi: true
                  }))
                : [
                    {
                      ...entry,
                      id: entryBaseId,
                      installedAt: nowIso,
                      enabled: true,
                      repoName: repo.name,
                      repoId: repo.id,
                      repoUrl: repo.url,
                      hasMainApi: true
                    }
                  ];
            for (const b of built) {
              tempResolvedPluginsRef.current.set(b.id, b);
            }
            const exact =
              (targetId ? built.find(b => b.id === targetId) : undefined) ||
              (targetName
                ? built.find(b => b.name.trim().toLocaleLowerCase("tr-TR") === targetName)
                : undefined) ||
              (built.length === 1 ? built[0] : undefined);
            if (exact) return exact;
          } catch {
            // Try next repo match only if this one fails to install
          }
          continue;
        }

        const jsEntry: InstalledPlugin = {
          ...entry,
          id: entryBaseId,
          installedAt: new Date().toISOString(),
          enabled: true,
          repoName: repo.name,
          repoId: repo.id,
          repoUrl: repo.url,
          hasMainApi: true
        };
        tempResolvedPluginsRef.current.set(jsEntry.id, jsEntry);
        return jsEntry;
      }

      return undefined;
    },
    []
  );

  const ensureSeriesEpisodesLoaded = React.useCallback(
    async (src: PlaybackSource | null) => {
      if (!src || src.isLive || !src.seriesUrl || !src.pluginId) return;
      const healId = ++episodeHealReqIdRef.current;
      const targetSeriesUrl = src.seriesUrl;
      const targetPluginId = src.pluginId;
      try {
        const plugin = await resolvePinnedPluginForSource({
          pluginId: src.pluginId,
          pluginName: src.pluginName,
          pluginUrl: src.pluginUrl,
          repoId: src.repoId,
          repoName: src.repoName,
          repoUrl: src.repoUrl
        });
        if (!plugin || episodeHealReqIdRef.current !== healId) return;
        const activeNow = playbackSourceRef.current;
        if (!activeNow || activeNow.seriesUrl !== targetSeriesUrl || activeNow.pluginId !== targetPluginId) {
          return;
        }
        const prov =
          plugin.runtimeType === "cs3-dex"
            ? createNativeCs3Provider(plugin)
            : await loadProviderFromPlugin(plugin);
        const loaded = await prov.load(targetSeriesUrl, appBridge);
        if (episodeHealReqIdRef.current !== healId) return;
        const latestNow = playbackSourceRef.current;
        if (!latestNow || latestNow.seriesUrl !== targetSeriesUrl || latestNow.pluginId !== targetPluginId) {
          return;
        }
        const fetchedEps = loaded?.episodes || [];
        if (fetchedEps.length === 0) return;

        // Verify the restored episode list belongs to this exact series & contains current episode
        const matchedIdx = findEpisodeIndex(fetchedEps, {
          episodeData: latestNow.episodeData,
          season: latestNow.season,
          episode: latestNow.episode,
          episodeName: latestNow.episodeName
        });
        if (latestNow.episodeData && matchedIdx < 0) return;

        setActiveEpisodes(fetchedEps);
        activeEpisodesRef.current = fetchedEps;
        if (matchedIdx >= 0 && fetchedEps[matchedIdx]?.data && !latestNow.episodeData) {
          const healedSrc: PlaybackSource = {
            ...latestNow,
            episodeData: fetchedEps[matchedIdx].data,
            season: latestNow.season ?? fetchedEps[matchedIdx].season,
            episode: latestNow.episode ?? fetchedEps[matchedIdx].episode,
            episodeName: latestNow.episodeName || fetchedEps[matchedIdx].name
          };
          playbackSourceRef.current = healedSrc;
          setPlaybackSource(healedSrc);
        }
        const dur = durationRef.current || 0;
        const cur = currentTimeRef.current || 0;
        if (dur > 0) {
          persistProgressForSource(playbackSourceRef.current, cur, dur, false);
        }
      } catch {
        // Silent best-effort episode-list heal on resume
      }
    },
    [persistProgressForSource, resolvePinnedPluginForSource]
  );

  const loadEpisodeDirectly = React.useCallback(async (
    ep: EpisodeItem,
    isAuto = false,
    opts?: {
      preferredPluginId?: string;
      preferredPluginName?: string;
      preferredServerName?: string;
      preferredPluginUrl?: string;
      preferredRepoId?: string;
      preferredRepoName?: string;
      preferredRepoUrl?: string;
      seriesUrl?: string;
      strictPin?: boolean;
      resumeAtSeconds?: number;
    }
  ) => {
    const currentSrc = playbackSourceRef.current;
    episodeTransitionLockUntilRef.current = Date.now() + 4500;
    loadedEpisodeDataForPlayerRef.current = null;
    if (!isAuto) {
      lastAutoNextFromEpisodeRef.current = null;
    }
    currentTimeRef.current = 0;
    durationRef.current = 0;
    try {
      player.pause();
    } catch {
      // Ignore if player is already idle/unloaded
    }

    const raceId = ++sourceRaceIdRef.current;
    const pinnedPluginId = opts?.preferredPluginId || currentSrc?.pluginId || "";
    const pinnedPluginUrl = opts?.preferredPluginUrl || currentSrc?.pluginUrl || "";
    const pinnedRepoId = opts?.preferredRepoId || currentSrc?.repoId || "";
    const pinnedRepoName = opts?.preferredRepoName || currentSrc?.repoName || "";
    const pinnedRepoUrl = opts?.preferredRepoUrl || currentSrc?.repoUrl || "";
    const pinnedSeriesUrl = opts?.seriesUrl || currentSrc?.seriesUrl || "";
    const showName = currentSrc?.showTitle || currentSrc?.title?.split(" • ")[0] || "";
    const preferredPluginName = opts?.preferredPluginName || currentSrc?.pluginName || "";
    const preferredServerName = opts?.preferredServerName || currentSrc?.serverName;
    const preferredSubtitle = currentSrc?.subtitle;

    const badge =
      typeof ep.season === "number" || typeof ep.episode === "number"
        ? `${typeof ep.season === "number" ? `S${ep.season} ` : ""}${typeof ep.episode === "number" ? `B${ep.episode}` : ""}`.trim()
        : "";
    const nextTitle = showName
      ? `${showName} • ${badge ? `${badge} ` : ""}${ep.name}`
      : ep.name;

    triedSourceUrlsRef.current.clear();
    setFailedSourceUrls([]);
    setPlayerError("");

    const loadingPlaceholder: PlaybackSource = {
      id: `${pinnedPluginId || "pinned"}@@${ep.data}`,
      title: nextTitle,
      subtitle: preferredPluginName || "Yükleniyor…",
      url: "",
      isLive: false,
      posterUrl: ep.posterUrl || currentSrc?.posterUrl,
      showTitle: showName || undefined,
      season: ep.season,
      episode: ep.episode,
      episodeName: ep.name,
      episodeData: ep.data,
      pluginId: pinnedPluginId || undefined,
      pluginName: preferredPluginName || undefined,
      pluginLanguage: currentSrc?.pluginLanguage,
      pluginUrl: pinnedPluginUrl || undefined,
      repoId: pinnedRepoId || undefined,
      repoName: pinnedRepoName || undefined,
      repoUrl: pinnedRepoUrl || undefined,
      seriesUrl: pinnedSeriesUrl || undefined,
      serverName: preferredServerName || undefined,
      resumeAtSeconds: opts?.resumeAtSeconds && opts.resumeAtSeconds > 5 ? opts.resumeAtSeconds : undefined
    };

    // Fast synchronous lookup first; only resolve temp repo plugins asynchronously when missing
    let plugin = pinnedPluginId
      ? installedPluginsRef.current.find(p => p.id === pinnedPluginId) ||
        tempResolvedPluginsRef.current.get(pinnedPluginId)
      : undefined;

    if (!plugin && (pinnedPluginId || pinnedPluginUrl)) {
      playbackSourceRef.current = loadingPlaceholder;
      setAvailableSources([]);
      setIsBuffering(true);
      setPlayerStatusHint(
        preferredPluginName
          ? `${preferredPluginName} eklentisi hazırlanıyor…`
          : "Aynı eklenti hazırlanıyor…"
      );
      setPlaybackSource(loadingPlaceholder);
      plugin = await resolvePinnedPluginForSource({
        pluginId: pinnedPluginId || undefined,
        pluginName: preferredPluginName || undefined,
        pluginUrl: pinnedPluginUrl || undefined,
        repoId: pinnedRepoId || undefined,
        repoName: pinnedRepoName || undefined,
        repoUrl: pinnedRepoUrl || undefined
      });
      if (sourceRaceIdRef.current !== raceId) return;
    }

    if (!plugin) {
      if (episodeLoaderRef.current) {
        episodeLoaderRef.current(ep, {
          preferredPluginId: pinnedPluginId || undefined,
          preferredPluginName: preferredPluginName || undefined,
          preferredServerName: preferredServerName || undefined,
          preferredPluginUrl: pinnedPluginUrl || undefined,
          preferredRepoId: pinnedRepoId || undefined,
          preferredRepoName: pinnedRepoName || undefined,
          preferredRepoUrl: pinnedRepoUrl || undefined,
          seriesUrl: pinnedSeriesUrl || undefined,
          strictPin: true,
          resumeAtSeconds: opts?.resumeAtSeconds,
          showTitle: showName || undefined,
          posterUrl: ep.posterUrl || currentSrc?.posterUrl,
          episodes: activeEpisodesRef.current
        });
        return;
      }
      setIsBuffering(false);
      setPlayerStatusHint("");
      setPlayerError(
        `${preferredPluginName || "İzlenen eklenti"} bulunamadı. Aynı repoyu kontrol edip tekrar deneyebilirsin.`
      );
      return;
    }

    const effRepoId = plugin.repoId || pinnedRepoId || undefined;
    const effRepoName = plugin.repoName || pinnedRepoName || undefined;
    const effRepoUrl = plugin.repoUrl || pinnedRepoUrl || undefined;
    const effPluginUrl = plugin.url || pinnedPluginUrl || undefined;
    const preferredRef = {
      pluginId: plugin.id,
      pluginName: preferredPluginName || plugin.name,
      serverName: preferredServerName || undefined,
      subtitle: preferredSubtitle || undefined
    };

    const applyResume = (s: PlaybackSource): PlaybackSource =>
      opts?.resumeAtSeconds && opts.resumeAtSeconds > 5
        ? { ...s, resumeAtSeconds: opts.resumeAtSeconds }
        : s;

    // Instant 0ms path: reuse prefetched links ONLY when they belong to the exact same plugin + episode!
    const cacheKey = `${plugin.id}@@${ep.data}`;
    const rawCachedSources = episodeLinksCacheRef.current.get(cacheKey);
    const cachedSources = rawCachedSources?.filter(
      s =>
        !isUnsupportedProtocolUrl(s.url) &&
        !isStreamMarkedUnplayable(s.url) &&
        (!s.episodeData || s.episodeData === ep.data) &&
        (!s.pluginId || s.pluginId === plugin.id)
    );
    if (!opts?.resumeAtSeconds && cachedSources && cachedSources.length > 0) {
      const orderedCached = prioritizePreferredSource(cachedSources, preferredRef).map(s => ({
        ...s,
        pluginId: plugin.id,
        pluginName: plugin.name,
        pluginLanguage: plugin.language,
        pluginUrl: effPluginUrl,
        repoId: effRepoId,
        repoName: effRepoName,
        repoUrl: effRepoUrl,
        seriesUrl: pinnedSeriesUrl || s.seriesUrl || undefined
      }));
      playbackSourceRef.current = orderedCached[0];
      setAvailableSources(orderedCached);
      setPlayerStatusHint("");
      setIsBuffering(true);
      setPlaybackSource(orderedCached[0]);
      return;
    }

    const loadingSrc: PlaybackSource = {
      ...loadingPlaceholder,
      id: `${plugin.id}@@${ep.data}`,
      subtitle: plugin.name,
      pluginId: plugin.id,
      pluginName: plugin.name,
      pluginLanguage: plugin.language,
      pluginUrl: effPluginUrl,
      repoId: effRepoId,
      repoName: effRepoName,
      repoUrl: effRepoUrl,
      seriesUrl: pinnedSeriesUrl || undefined
    };
    playbackSourceRef.current = loadingSrc;
    setAvailableSources([]);
    setIsBuffering(true);
    setPlayerStatusHint(
      opts?.resumeAtSeconds
        ? `${plugin.name} üzerinden kayıtlı kaynak yenileniyor…`
        : `${plugin.name} üzerinden sonraki bölüm yükleniyor…`
    );
    setPlaybackSource(loadingSrc);

    // Strictly stay pinned to the exact same repo & plugin on Next Episode / Resume (never hijack with unrelated shows/plugins!)
    const fallbackToOtherProviders = (): boolean => false;

    try {
      let started = false;
      let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
      const seen = new Set<string>();
      const deadUrls = new Set<string>();
      const blockedUrls = new Set<string>();
      const collected: PlaybackSource[] = [];
      const workingCollected: PlaybackSource[] = [];
      let pendingProbes = 0;
      const probeWaiters: Array<() => void> = [];
      const notifyProbesIdle = () => {
        if (pendingProbes > 0) return;
        while (probeWaiters.length > 0) {
          probeWaiters.shift()?.();
        }
      };
      const waitForProbes = (maxWaitMs = 900): Promise<void> => {
        if (pendingProbes <= 0) return Promise.resolve();
        return new Promise<void>(resolve => {
          let done = false;
          const finish = () => {
            if (done) return;
            done = true;
            clearTimeout(timer);
            resolve();
          };
          const timer = setTimeout(finish, maxWaitMs);
          probeWaiters.push(finish);
        });
      };

      const clearFallbackTimer = () => {
        if (fallbackTimer) {
          clearTimeout(fallbackTimer);
          fallbackTimer = null;
        }
      };

      const orderWithPreference = (list: PlaybackSource[]): PlaybackSource[] =>
        prioritizePreferredSource(
          rankSourcesForPlayback(list, settingsRef.current.preferredVideoLang),
          preferredRef
        );

      const pickNonDead = (list: PlaybackSource[]) => {
        const eligible = list.filter(
          s =>
            !deadUrls.has(s.url) &&
            !isUnsupportedProtocolUrl(s.url) &&
            !isStreamMarkedUnplayable(s.url)
        );
        const nonBlocked = eligible.filter(s => !blockedUrls.has(s.url));
        return orderWithPreference(nonBlocked.length > 0 ? nonBlocked : eligible);
      };

      const startEpisodeWithList = (list: PlaybackSource[], cacheable = false) => {
        clearFallbackTimer();
        if (started || sourceRaceIdRef.current !== raceId || list.length === 0) return;
        started = true;
        const ranked = orderWithPreference(list).map(applyResume);
        if (cacheable) {
          cacheEpisodeLinks(cacheKey, orderWithPreference(list));
        }
        setAvailableSources(ranked);
        setPlayerStatusHint("");
        setPlaybackSource(ranked[0]);
      };

      const hasPreferredServer = Boolean(preferredServerName && preferredServerName.trim());

      const pushLink = (l: {
        url: string;
        name?: string;
        source?: string;
        quality?: string;
        isM3u8?: boolean;
        headers?: Record<string, string>;
      }) => {
        if (!l?.url || seen.has(l.url) || sourceRaceIdRef.current !== raceId) return;
        if (isUnsupportedProtocolUrl(l.url) || isStreamMarkedUnplayable(l.url)) return;
        seen.add(l.url);
        const mapped: PlaybackSource = {
          id: `${plugin.id}@@${ep.data}-${collected.length}`,
          title: nextTitle,
          subtitle: `${plugin.name} • ${l.source || ""}${l.quality ? ` (${l.quality})` : ""}`,
          serverName: l.name || l.source || `Kaynak ${collected.length + 1}`,
          quality: l.quality,
          url: l.url,
          isLive: false,
          isM3u8: l.isM3u8,
          headers: l.headers,
          posterUrl: ep.posterUrl || currentSrc?.posterUrl,
          showTitle: showName || undefined,
          season: ep.season,
          episode: ep.episode,
          episodeName: ep.name,
          episodeData: ep.data,
          pluginId: plugin.id,
          pluginName: plugin.name,
          pluginLanguage: plugin.language,
          pluginUrl: effPluginUrl,
          repoId: effRepoId,
          repoName: effRepoName,
          repoUrl: effRepoUrl,
          seriesUrl: pinnedSeriesUrl || undefined,
          resumeAtSeconds: opts?.resumeAtSeconds && opts.resumeAtSeconds > 5 ? opts.resumeAtSeconds : undefined
        };
        collected.push(mapped);

        if (!started && !fallbackTimer) {
          fallbackTimer = setTimeout(() => {
            fallbackTimer = null;
            if (workingCollected.length > 0) {
              startEpisodeWithList(workingCollected, true);
            } else {
              startEpisodeWithList(pickNonDead(collected), false);
            }
          }, hasPreferredServer ? 1200 : 900);
        }

        pendingProbes += 1;
        void probeStreamReachable(mapped.url, mapped.headers, 850, false)
          .then(status => {
            if (sourceRaceIdRef.current !== raceId) return;
            if (status === "dead") {
              deadUrls.add(mapped.url);
              return;
            }
            if (status === "blocked") {
              blockedUrls.add(mapped.url);
              return;
            }
            if (status === "working") {
              workingCollected.push(mapped);
              cacheEpisodeLinks(cacheKey, orderWithPreference(workingCollected));
              if (!started) {
                const isSamePreferred =
                  !hasPreferredServer || matchesPreferredSourceServer(mapped, preferredRef);
                if (
                  isSamePreferred &&
                  !isStrictlyWrongVideoLangSource(
                    mapped,
                    settingsRef.current.preferredVideoLang
                  )
                ) {
                  startEpisodeWithList([mapped], true);
                }
              } else {
                setAvailableSources(prev => {
                  const existing = new Set(prev.map(s => s.url));
                  if (existing.has(mapped.url)) return prev;
                  return orderWithPreference([...prev, mapped]);
                });
              }
            }
          })
          .finally(() => {
            pendingProbes = Math.max(0, pendingProbes - 1);
            notifyProbesIdle();
          });
      };

      if (plugin.runtimeType === "cs3-dex" && hasNativeLinkStreaming()) {
        const finalLinks = await loadNativeLinksStream(plugin.id, ep.data, pushLink);
        for (const l of finalLinks) {
          if (
            l?.url &&
            !seen.has(l.url) &&
            !isUnsupportedProtocolUrl(l.url) &&
            !isStreamMarkedUnplayable(l.url)
          ) {
            pushLink(l);
          }
        }
        if (!started && sourceRaceIdRef.current === raceId) {
          await waitForProbes(900);
        }
        clearFallbackTimer();
        if (!started && sourceRaceIdRef.current === raceId) {
          const fallbackList =
            workingCollected.length > 0 ? workingCollected : pickNonDead(collected);
          if (fallbackList.length > 0) {
            startEpisodeWithList(fallbackList);
          } else if (!fallbackToOtherProviders()) {
            setIsBuffering(false);
            setPlayerStatusHint("");
            setPlayerError(`${plugin.name} üzerinde bu bölüm için çalışan kaynak bulunamadı.`);
          }
        }
      } else {
        const prov =
          plugin.runtimeType === "cs3-dex"
            ? createNativeCs3Provider(plugin)
            : await loadProviderFromPlugin(plugin);
        const extracted = await prov.loadLinks(ep.data, appBridge);
        if (sourceRaceIdRef.current !== raceId) return;
        for (const l of extracted) {
          pushLink(l);
        }
        if (!started && sourceRaceIdRef.current === raceId) {
          await waitForProbes(900);
        }
        clearFallbackTimer();
        if (!started && sourceRaceIdRef.current === raceId) {
          const fallbackList =
            workingCollected.length > 0 ? workingCollected : pickNonDead(collected);
          if (fallbackList.length > 0) {
            startEpisodeWithList(fallbackList);
          } else if (!fallbackToOtherProviders()) {
            setIsBuffering(false);
            setPlayerStatusHint("");
            setPlayerError(`${plugin.name} üzerinde bu bölüm için çalışan kaynak bulunamadı.`);
          }
        }
      }
    } catch (err) {
      if (sourceRaceIdRef.current === raceId) {
        if (fallbackToOtherProviders()) return;
        setIsBuffering(false);
        setPlayerStatusHint("");
        setPlayerError(
          err instanceof Error
            ? `${plugin.name}: ${err.message}`
            : `${plugin.name} üzerinden bölüm kaynakları alınamadı.`
        );
      }
    }
  }, [player, resolvePinnedPluginForSource]);

  const cancelledAutoNextEpisodeRef = React.useRef<string | null>(null);

  const requestNextEpisodeFromCurrent = React.useCallback(
    (expectedEpisodeData?: string, explicitNextEp?: EpisodeItem) => {
      const currentSrc = playbackSourceRef.current;
      const list = activeEpisodesRef.current;
      if (!currentSrc || currentSrc.isLive || list.length < 2) {
        return;
      }
      if (expectedEpisodeData && currentSrc.episodeData && currentSrc.episodeData !== expectedEpisodeData) {
        return;
      }
      const guardKey = currentSrc.episodeData || `${currentSrc.season ?? 0}:${currentSrc.episode ?? 0}:${currentSrc.episodeName || ""}`;
      if (cancelledAutoNextEpisodeRef.current === guardKey) {
        return;
      }
      const now = Date.now();
      if (now < episodeTransitionLockUntilRef.current) {
        return;
      }
      if (
        lastAutoNextFromEpisodeRef.current?.episodeData === guardKey &&
        now - lastAutoNextFromEpisodeRef.current.at < 30_000
      ) {
        return;
      }

      const idx = findEpisodeIndex(list, {
        episodeData: currentSrc.episodeData,
        season: currentSrc.season,
        episode: currentSrc.episode,
        episodeName: currentSrc.episodeName
      });
      const nextEp =
        idx >= 0 && idx + 1 < list.length
          ? list[idx + 1]
          : explicitNextEp && explicitNextEp.data !== currentSrc.episodeData && list.some(e => e.data === explicitNextEp.data)
            ? explicitNextEp
            : null;
      if (!nextEp) return;

      lastAutoNextFromEpisodeRef.current = { episodeData: guardKey, at: now };
      void loadEpisodeDirectly(nextEp, true);
    },
    [loadEpisodeDirectly]
  );

  useEventListener(player, "playToEnd", () => {
    const currentSrc = playbackSourceRef.current;
    if (!currentSrc || currentSrc.isLive || !currentSrc.url || !currentSrc.episodeData) {
      return;
    }
    if (loadedEpisodeDataForPlayerRef.current !== currentSrc.episodeData) {
      return;
    }
    const dur = player.duration || 0;
    const cur = player.currentTime || 0;
    // Ignore spurious early playToEnd events; allow short vertical/shorts drama episodes (>= 8s) to advance
    if (!Number.isFinite(dur) || dur < 8 || cur < Math.max(3, dur - 8)) {
      return;
    }
    if (
      isLikelyPromoClipDuration(dur, true, {
        isPortrait: isVideoPortraitRef.current,
        hasExplicitPromoLabel: isLikelyPromoSourceLabel(currentSrc),
        isSingleSource: availableSourcesRef.current.length <= 1,
        title: `${currentSrc.title || ""} ${currentSrc.showTitle || ""}`,
        sourceLabel: `${currentSrc.serverName || ""} ${currentSrc.quality || ""}`
      })
    ) {
      return;
    }
    requestNextEpisodeFromCurrent(currentSrc.episodeData);
  });

  const loadStreamWithType = React.useCallback(
    (
      src: PlaybackSource,
      contentType: StreamContentType,
      forceUaMode?: "chrome" | "vlc"
    ) => {
      activeStreamTypeRef.current = contentType;
      activeUaModeRef.current = forceUaMode;
      loadedEpisodeDataForPlayerRef.current = src.episodeData || null;
      lastPlaybackProgressAtRef.current = Date.now();
      lastPlaybackTimeRef.current = -1;
      hasVideoFrameProgressRef.current = false;
      freezeTriggeredForUrlRef.current = null;
      detectedLiveStreamRef.current = Boolean(src.isLive);
      firstFrameRenderedRef.current = false;
      firstFrameWaitStartedAtRef.current = 0;
      isVideoPortraitRef.current = false;
      setVideoAspectMode("unknown");
      resetNativeFrameMonitor();
      clearStartupWatchdog();
      const headers = buildStreamHeaders(src.url, src.isLive, src.headers, forceUaMode);
      player.replace({
        uri: src.url,
        contentType,
        headers
      });
      player.play();

      const hasBackup = availableSourcesRef.current.some(
        s => s.url !== src.url && !triedSourceUrlsRef.current.has(s.url)
      );
      startupWatchdogRef.current = setTimeout(() => {
        const currentSrc = playbackSourceRef.current;
        if (!currentSrc || currentSrc.url !== src.url) return;
        recordSourceHostFailure(currentSrc.url);
        triedSourceUrlsRef.current.add(currentSrc.url);
        setFailedSourceUrls(prev =>
          prev.includes(currentSrc.url) ? prev : [...prev, currentSrc.url]
        );
        const list = availableSourcesRef.current;
        if (settingsRef.current.autoSourceSwitch && list.length > 1) {
          const nextIdx = list.findIndex(
            s => s.url !== currentSrc.url && !triedSourceUrlsRef.current.has(s.url)
          );
          if (nextIdx >= 0) {
            setPlayerStatusHint(
              `Kaynak yanıt vermedi, sonraki kaynak deneniyor (${triedSourceUrlsRef.current.size + 1}/${list.length})…`
            );
            setIsBuffering(true);
            setPlayerError("");
            setPlaybackSource({ ...list[nextIdx] });
            return;
          }
        }
        const epKey =
          !currentSrc.isLive && currentSrc.episodeData && currentSrc.pluginId
            ? `${currentSrc.pluginId}@@${currentSrc.episodeData}`
            : "";
        if (epKey && reextractedResumeKeyRef.current !== epKey && currentSrc.episodeData) {
          const matchedIdx = findEpisodeIndex(activeEpisodesRef.current, {
            episodeData: currentSrc.episodeData,
            season: currentSrc.season,
            episode: currentSrc.episode,
            episodeName: currentSrc.episodeName
          });
          const matchedEp =
            matchedIdx >= 0
              ? activeEpisodesRef.current[matchedIdx]
              : {
                  name: currentSrc.episodeName || currentSrc.title,
                  data: currentSrc.episodeData,
                  season: currentSrc.season,
                  episode: currentSrc.episode,
                  posterUrl: currentSrc.posterUrl
                };
          reextractedResumeKeyRef.current = epKey;
          const resumeAt = Math.max(currentTimeRef.current || 0, currentSrc.resumeAtSeconds || 0);
          void loadEpisodeDirectly(matchedEp, false, {
            preferredPluginId: currentSrc.pluginId,
            preferredPluginName: currentSrc.pluginName,
            preferredServerName: currentSrc.serverName,
            preferredPluginUrl: currentSrc.pluginUrl,
            preferredRepoId: currentSrc.repoId,
            preferredRepoName: currentSrc.repoName,
            preferredRepoUrl: currentSrc.repoUrl,
            seriesUrl: currentSrc.seriesUrl,
            strictPin: true,
            resumeAtSeconds: resumeAt > 5 ? resumeAt : undefined
          });
          return;
        }
        setIsBuffering(false);
        setPlayerStatusHint("");
        setPlayerError("Kaynak yanıt vermedi. Başka bir kaynak deneyebilirsin.");
      }, hasBackup ? 5000 : 8000);
    },
    [player, clearStartupWatchdog, loadEpisodeDirectly]
  );

  const scheduleLiveFailover = React.useCallback(
    (currentSrc: PlaybackSource, reasonLabel: string, immediateOnError = false) => {
      if (!settingsRef.current.liveFailoverEnabled) return;
      const isLiveLike = Boolean(currentSrc.isLive || detectedLiveStreamRef.current);
      if (!isLiveLike || !currentSrc.url) return;
      clearLiveFailoverTimer();
      clearStartupWatchdog();

      const list = availableSourcesRef.current;
      const hasNextSource = list.some(
        s => s.url !== currentSrc.url && !triedSourceUrlsRef.current.has(s.url)
      );

      if (!hasNextSource && liveReconnectCountRef.current >= 2) {
        // Reset tried set & cycle continuously while the player stays open
        triedSourceUrlsRef.current.clear();
        liveReconnectCountRef.current = 0;
        setPlayerError("Yayın bağlantısı yeniden deneniyor…");
        return;
      }

      const liveFailoverSec = settingsRef.current.liveFailoverTimeoutSeconds || 10;
      const failoverDelayMs =
        immediateOnError && hasNextSource ? 400 : Math.max(1000, liveFailoverSec * 1000);
      setPlayerStatusHint(
        hasNextSource
          ? immediateOnError
            ? `${reasonLabel} • yedek kaynağa geçiliyor…`
            : `${reasonLabel} • ${liveFailoverSec} saniye sonra yeni kaynağa geçiliyor…`
          : `${reasonLabel} • ${liveFailoverSec} saniye sonra yeniden bağlanılıyor…`
      );
      setIsBuffering(true);
      setPlayerError("");

      liveFailoverTimerRef.current = setTimeout(() => {
        liveFailoverTimerRef.current = null;
        const activeSrc = playbackSourceRef.current;
        const activeLiveLike = Boolean(
          activeSrc && (activeSrc.isLive || detectedLiveStreamRef.current)
        );
        if (!activeSrc || activeSrc.url !== currentSrc.url || !activeLiveLike) {
          return;
        }
        const currentList = availableSourcesRef.current;
        const nextIdx = currentList.findIndex(
          s => s.url !== activeSrc.url && !triedSourceUrlsRef.current.has(s.url)
        );
        if (nextIdx >= 0) {
          triedSourceUrlsRef.current.add(activeSrc.url);
          setFailedSourceUrls(prev =>
            prev.includes(activeSrc.url) ? prev : [...prev, activeSrc.url]
          );
          const nextSrc = currentList[nextIdx];
          liveHadPlayedRef.current = false;
          liveReconnectCountRef.current = 0;
          setPlayerStatusHint(
            `Yeni kaynağa geçiliyor (${triedSourceUrlsRef.current.size + 1}/${currentList.length})…`
          );
          setIsBuffering(true);
          setPlayerError("");
          setPlaybackSource({ ...nextSrc });
          return;
        }

        if (liveReconnectCountRef.current < 2) {
          liveReconnectCountRef.current += 1;
          liveHadPlayedRef.current = false;
          const retryType =
            activeSrc.contentType ||
            getCachedStreamContentType(activeSrc.url) ||
            inferInitialContentType(activeSrc.url, activeSrc.isM3u8);
          setPlayerStatusHint(
            `Yayına yeniden bağlanılıyor (${liveReconnectCountRef.current}/2)…`
          );
          try {
            loadStreamWithType(activeSrc, retryType);
          } catch {
            setIsBuffering(false);
            setPlayerStatusHint("");
            setPlayerError("Yayın yeniden başlatılamadı.");
          }
          return;
        }

        setIsBuffering(false);
        setPlayerStatusHint("");
        setPlayerError("Yayın kesildi. Başka bir kanal seçebilirsin.");
      }, failoverDelayMs);
    },
    [clearLiveFailoverTimer, clearStartupWatchdog, loadStreamWithType]
  );

  const syncAspectModeFromSize = React.useCallback(
    (size?: { width?: number; height?: number } | null) => {
      if (!size || !size.width || !size.height || size.width <= 0 || size.height <= 0) {
        return;
      }
      const isPortraitNow = size.height > size.width;
      if (isPortraitNow !== isVideoPortraitRef.current) {
        isVideoPortraitRef.current = isPortraitNow;
      }
      setVideoAspectMode(prev => {
        const next = isPortraitNow ? "portrait" : "landscape";
        return prev === next ? prev : next;
      });
    },
    []
  );

  useEventListener(player, "videoTrackChange", event => {
    const sz = event.videoTrack?.size;
    if (sz && sz.width > 0 && sz.height > 0) {
      syncAspectModeFromSize(sz);
    }
  });

  useEventListener(player, "sourceLoad", event => {
    const track = event.availableVideoTracks?.find(
      t => t?.size && t.size.width > 0 && t.size.height > 0
    );
    if (track?.size) {
      syncAspectModeFromSize(track.size);
    }
  });

  useEventListener(player, "statusChange", event => {
    if (event.status === "loading") {
      setIsBuffering(true);
      const activeSrc = playbackSourceRef.current;
      const isLiveLike = Boolean(activeSrc && (activeSrc.isLive || detectedLiveStreamRef.current));
      if (activeSrc && isLiveLike && liveHadPlayedRef.current && settingsRef.current.liveFailoverEnabled) {
        scheduleLiveFailover(activeSrc, "Yayın kesildi");
      }
    } else if (event.status === "readyToPlay") {
      try {
        syncAspectModeFromSize(
          player.videoTrack?.size ?? player.availableVideoTracks?.[0]?.size
        );
      } catch {
        // Ignore if track metadata isn't ready yet
      }
      const activeSrc = playbackSourceRef.current;
      const initialDur = player.duration || 0;
      const isMatchingEpisode =
        !activeSrc?.episodeData ||
        loadedEpisodeDataForPlayerRef.current === activeSrc.episodeData;
      if (
        activeSrc &&
        isMatchingEpisode &&
        initialDur > 0 &&
        handleShortPromoClipIfDetected(activeSrc, initialDur)
      ) {
        return;
      }
      clearStartupWatchdog();
      clearLiveFailoverTimer();
      liveReconnectCountRef.current = 0;
      if (activeSrc?.url) {
        recordSourceHostSuccess(activeSrc.url);
      }
      setIsBuffering(false);
      setPlayerStatusHint("");
      setPlayerError("");
      if (activeSrc && !hasVideoFrameProgressRef.current) {
        lastPlaybackProgressAtRef.current = Date.now();
      }
      if (activeSrc && !firstFrameRenderedRef.current && firstFrameWaitStartedAtRef.current === 0) {
        firstFrameWaitStartedAtRef.current = Date.now();
      }
      if (activeSrc && (activeSrc.isLive || detectedLiveStreamRef.current)) {
        liveHadPlayedRef.current = true;
      }
      if (activeSrc?.url && activeStreamTypeRef.current !== "auto") {
        cacheStreamContentType(activeSrc.url, activeStreamTypeRef.current);
      }
      if (pendingResumeSeekRef.current !== null && pendingResumeSeekRef.current > 0) {
        const target = pendingResumeSeekRef.current;
        pendingResumeSeekRef.current = null;
        try {
          player.currentTime = target;
        } catch {
          // Ignore seek error
        }
      }

      if (activeSrc && !activeSrc.isLive && activeSrc.url) {
        const dur = player.duration || 0;
        if (dur > 0) {
          lastSavedAtRef.current = Date.now();
          persistProgressForSource(activeSrc, player.currentTime || 0, dur);
        }
      }

      // Silently prefetch the next episode's links while current episode plays (strictly same repo & plugin!)
      const epList = activeEpisodesRef.current;
      if (activeSrc && !activeSrc.isLive && epList.length > 1) {
        const curIdx = findEpisodeIndex(epList, {
          episodeData: activeSrc.episodeData,
          season: activeSrc.season,
          episode: activeSrc.episode,
          episodeName: activeSrc.episodeName
        });
        if (curIdx >= 0 && curIdx + 1 < epList.length) {
          const nextEp = epList[curIdx + 1];
          const pId = activeSrc.pluginId || "";
          const plugin = pId
            ? installedPluginsRef.current.find(p => p.id === pId) ||
              tempResolvedPluginsRef.current.get(pId)
            : undefined;
          if (plugin) {
            const nextKey = `${plugin.id}@@${nextEp.data}`;
            if (!episodeLinksCacheRef.current.has(nextKey)) {
              const showName = activeSrc.showTitle || activeSrc.title.split(" • ")[0] || "";
              const badge =
                typeof nextEp.season === "number" || typeof nextEp.episode === "number"
                  ? `${typeof nextEp.season === "number" ? `S${nextEp.season} ` : ""}${typeof nextEp.episode === "number" ? `B${nextEp.episode}` : ""}`.trim()
                  : "";
              const nextTitle = showName
                ? `${showName} • ${badge ? `${badge} ` : ""}${nextEp.name}`
                : nextEp.name;
              void (async () => {
                try {
                  const prov =
                    plugin.runtimeType === "cs3-dex"
                      ? createNativeCs3Provider(plugin)
                      : await loadProviderFromPlugin(plugin);
                  const links = await prov.loadLinks(nextEp.data, appBridge);
                  if (links.length > 0) {
                    const ranked = rankSourcesForPlayback(
                      links.map((l, idx) => ({
                        id: `${plugin.id}@@${nextEp.data}-${idx}`,
                        title: nextTitle,
                        subtitle: `${plugin.name} • ${l.source}`,
                        serverName: l.name || l.source || `Kaynak ${idx + 1}`,
                        quality: l.quality,
                        url: l.url,
                        isLive: false,
                        isM3u8: l.isM3u8,
                        headers: l.headers,
                        posterUrl: nextEp.posterUrl || activeSrc.posterUrl,
                        showTitle: showName || undefined,
                        season: nextEp.season,
                        episode: nextEp.episode,
                        episodeName: nextEp.name,
                        episodeData: nextEp.data,
                        pluginId: plugin.id,
                        pluginName: plugin.name,
                        pluginLanguage: plugin.language,
                        pluginUrl: plugin.url || activeSrc.pluginUrl,
                        repoId: plugin.repoId || activeSrc.repoId,
                        repoName: plugin.repoName || activeSrc.repoName,
                        repoUrl: plugin.repoUrl || activeSrc.repoUrl,
                        seriesUrl: activeSrc.seriesUrl
                      })),
                      settingsRef.current.preferredVideoLang
                    );
                    cacheEpisodeLinks(
                      nextKey,
                      prioritizePreferredSource(ranked, {
                        pluginId: activeSrc.pluginId,
                        pluginName: activeSrc.pluginName,
                        serverName: activeSrc.serverName,
                        subtitle: activeSrc.subtitle
                      })
                    );
                  }
                } catch {
                  // Ignore background prefetch failure
                }
              })();
            }
          }
        }
      }
    } else if (event.status === "idle") {
      clearStartupWatchdog();
      const activeSrc = playbackSourceRef.current;
      const isLiveLike = Boolean(activeSrc && (activeSrc.isLive || detectedLiveStreamRef.current));
      if (activeSrc && isLiveLike && liveHadPlayedRef.current) {
        scheduleLiveFailover(activeSrc, "Yayın durdu");
      } else {
        setIsBuffering(false);
      }
    } else if (event.status === "error") {
      clearStartupWatchdog();
      const errMsg = event.error?.message || "";
      const currentSrc = playbackSourceRef.current;
      const isCodecErr = isCodecUnsupportedError(errMsg);

      // Hardware decoder / Dolby Vision errors can NEVER be fixed by flipping UA or container format.
      // Blacklist immediately and switch straight to another working source if available.
      if (!isCodecErr) {
        // Retry once with alternate User-Agent (Chrome <-> VLC) if server blocks the current UA (403/401/406)
        if (
          currentSrc &&
          currentSrc.url &&
          isUserAgentBlockedError(errMsg) &&
          !triedUaFlipUrlsRef.current.has(currentSrc.url)
        ) {
          triedUaFlipUrlsRef.current.add(currentSrc.url);
          const inferredForUa = inferInitialContentType(currentSrc.url, currentSrc.isM3u8);
          const wasChrome =
            activeUaModeRef.current === "chrome" ||
            (!activeUaModeRef.current &&
              (!currentSrc.isLive || inferredForUa === "hls" || inferredForUa === "dash"));
          const altUa: "chrome" | "vlc" = wasChrome ? "vlc" : "chrome";
          setPlayerStatusHint("Alternatif bağlantı kimliği deneniyor…");
          setIsBuffering(true);
          try {
            loadStreamWithType(currentSrc, activeStreamTypeRef.current, altUa);
            return;
          } catch {
            // Fall through to format fallback
          }
        }

        const hasNextUntried = Boolean(
          currentSrc &&
            availableSourcesRef.current.some(
              s => s.url !== currentSrc.url && !triedSourceUrlsRef.current.has(s.url)
            )
        );
        const isHardOrBlocked =
          isHardNotFoundError(errMsg) || isUserAgentBlockedError(errMsg);

        // Auto-probe alternative container formats (HLS/DASH/MP4/Auto) unless hard 404/403/network error.
        // When another untried source is already waiting, try at most 1 format (preferring HLS) before switching.
        if (currentSrc && !isHardOrBlocked && fallbackTypesRef.current.length > 0) {
          let nextType: StreamContentType;
          if (hasNextUntried) {
            const hlsIdx = fallbackTypesRef.current.indexOf("hls");
            nextType =
              hlsIdx >= 0
                ? fallbackTypesRef.current.splice(hlsIdx, 1)[0]
                : fallbackTypesRef.current.shift()!;
            fallbackTypesRef.current = [];
          } else {
            nextType = fallbackTypesRef.current.shift()!;
          }
          setPlayerStatusHint(
            `Alternatif biçim deneniyor (${formatContentTypeLabel(nextType)})…`
          );
          setIsBuffering(true);
          try {
            loadStreamWithType(currentSrc, nextType, activeUaModeRef.current);
            return;
          } catch {
            // Fall through to source failover / error
          }
        }

        // Live stream (Live TV or plugin live) dropped/errored: switch quickly or reconnect
        if (currentSrc && (currentSrc.isLive || detectedLiveStreamRef.current)) {
          scheduleLiveFailover(currentSrc, "Yayın bağlantısı koptu", true);
          return;
        }
      }

      // Permanently blacklist only definite hardware codec/Dolby Vision or 404/410 failures;
      // transient network/403 hiccups are only skipped for the current playback attempt.
      if (currentSrc && currentSrc.url) {
        if (isCodecErr || isHardNotFoundError(errMsg)) {
          markStreamUnplayable(currentSrc.url);
        }
        triedSourceUrlsRef.current.add(currentSrc.url);
        setFailedSourceUrls(prev =>
          prev.includes(currentSrc.url) ? prev : [...prev, currentSrc.url]
        );
      }

      // Automatic failover to next untried source (always enabled on hardware codec errors like Dolby Vision)
      if (
        (settingsRef.current.autoSourceSwitch || isCodecErr) &&
        currentSrc &&
        availableSourcesRef.current.length > 1
      ) {
        const list = availableSourcesRef.current;
        const nextIdx = list.findIndex(
          s =>
            s.url !== currentSrc.url &&
            !triedSourceUrlsRef.current.has(s.url) &&
            !isStreamMarkedUnplayable(s.url)
        );
        if (nextIdx >= 0) {
          const nextSrc = list[nextIdx];
          setPlayerStatusHint(
            isCodecErr
              ? "Cihaz bu biçimi desteklemiyor, çalışan kaynağa geçiliyor…"
              : `Kaynak çalışmadı, sonraki kaynak deneniyor (${triedSourceUrlsRef.current.size + 1}/${list.length})…`
          );
          setIsBuffering(true);
          setPlayerError("");
          setPlaybackSource({ ...nextSrc });
          return;
        }
      }

      if (
        currentSrc &&
        !currentSrc.isLive &&
        currentSrc.episodeData &&
        currentSrc.pluginId
      ) {
        const epKey = `${currentSrc.pluginId}@@${currentSrc.episodeData}`;
        if (reextractedResumeKeyRef.current !== epKey) {
          const matchedIdx = findEpisodeIndex(activeEpisodesRef.current, {
            episodeData: currentSrc.episodeData,
            season: currentSrc.season,
            episode: currentSrc.episode,
            episodeName: currentSrc.episodeName
          });
          const matchedEp =
            matchedIdx >= 0
              ? activeEpisodesRef.current[matchedIdx]
              : {
                  name: currentSrc.episodeName || currentSrc.title,
                  data: currentSrc.episodeData,
                  season: currentSrc.season,
                  episode: currentSrc.episode,
                  posterUrl: currentSrc.posterUrl
                };
          reextractedResumeKeyRef.current = epKey;
          const resumeAt = Math.max(currentTimeRef.current || 0, currentSrc.resumeAtSeconds || 0);
          if (isCodecErr && episodeLoaderRef.current) {
            setPlayerStatusHint("Cihaz bu kodeği desteklemiyor, başka sağlayıcı deneniyor…");
            setIsBuffering(true);
            setPlayerError("");
            episodeLoaderRef.current(matchedEp, {
              skipPluginId: currentSrc.pluginId,
              strictPin: false,
              resumeAtSeconds: resumeAt > 5 ? resumeAt : undefined,
              showTitle: currentSrc.showTitle || currentSrc.title,
              posterUrl: matchedEp.posterUrl || currentSrc.posterUrl,
              episodes: activeEpisodesRef.current
            });
            return;
          }
          void loadEpisodeDirectly(matchedEp, false, {
            preferredPluginId: currentSrc.pluginId,
            preferredPluginName: currentSrc.pluginName,
            preferredServerName: currentSrc.serverName,
            preferredPluginUrl: currentSrc.pluginUrl,
            preferredRepoId: currentSrc.repoId,
            preferredRepoName: currentSrc.repoName,
            preferredRepoUrl: currentSrc.repoUrl,
            seriesUrl: currentSrc.seriesUrl,
            strictPin: true,
            resumeAtSeconds: resumeAt > 5 ? resumeAt : undefined
          });
          return;
        }
      }

      setIsBuffering(false);
      setPlayerStatusHint("");
      setPlayerError(formatPlaybackErrorMessage(errMsg));
    }
  });

  function flushCurrentProgress() {
    try {
      persistProgressForSource(
        playbackSourceRef.current,
        player.currentTime || currentTimeRef.current,
        player.duration || durationRef.current,
        true
      );
    } catch {
      // Ignore if player already released
    }
  }

  function closePlayerCompletely() {
    sourceRaceIdRef.current += 1;
    rescanAttemptCountRef.current = 0;
    clearRescanTimers();
    clearStartupWatchdog();
    clearLiveFailoverTimer();
    triedSourceUrlsRef.current.clear();
    liveHadPlayedRef.current = false;
    liveReconnectCountRef.current = 0;
    freezeTriggeredForUrlRef.current = null;
    promoSkippedForUrlRef.current = null;
    detectedLiveStreamRef.current = false;
    loadedEpisodeDataForPlayerRef.current = null;
    isVideoPortraitRef.current = false;
    setVideoAspectMode("unknown");
    const snapshotSrc = playbackSourceRef.current;
    const snapshotTime = currentTimeRef.current;
    const snapshotDur = durationRef.current;
    currentTimeRef.current = 0;
    durationRef.current = 0;
    setDrawerOpen(false);
    setIsPip(false);
    setPlaybackSource(null);
    setAvailableSources([]);
    setActiveEpisodes([]);
    setFailedSourceUrls([]);
    setManualFullscreen(false);
    setPlayerStatusHint("");
    if (snapshotSrc && !snapshotSrc.isLive && snapshotSrc.url && snapshotDur > 0) {
      setTimeout(() => {
        persistProgressForSource(snapshotSrc, snapshotTime, snapshotDur, true);
      }, 0);
    }
  }

  function goHome() {
    closePlayerCompletely();
    setActiveScreen("home");
  }

  function enterPip() {
    if (!playbackSourceRef.current) return;
    setDrawerOpen(false);
    setManualFullscreen(false);
    setIsPip(true);
  }

  function expandPip() {
    const src = playbackSourceRef.current;
    if (!src) return;
    setIsPip(false);
    setActiveScreen(src.isLive ? "live" : "discover");
    if (Platform.isTV || isTvLayout || src.isLive) {
      setManualFullscreen(true);
    }
  }

  // Start LAN discovery & HTTP control server when native module is available
  useEffect(() => {
    let active = true;
    const buildRemoteSources = (list: PlaybackSource[]) =>
      list
        .filter(s => Boolean(s.url))
        .slice(0, 20)
        .map((s, idx) => ({
          url: s.url,
          label: s.serverName || s.subtitle || `Kaynak ${idx + 1}`,
          quality: s.quality
        }));

    const buildRemoteEpisodeMeta = (src: PlaybackSource | null, eps: EpisodeItem[]) => {
      if (!src || src.isLive || eps.length < 2 || !src.episodeData) {
        return { isSeries: false, hasPrevEpisode: false, hasNextEpisode: false };
      }
      const idx = eps.findIndex(ep => ep.data === src.episodeData);
      if (idx < 0) {
        return { isSeries: false, hasPrevEpisode: false, hasNextEpisode: false };
      }
      return {
        isSeries: true,
        hasPrevEpisode: idx > 0,
        hasNextEpisode: idx + 1 < eps.length
      };
    };

    const pushStatusNow = (overrides?: {
      isPaused?: boolean;
      currentTime?: number;
      duration?: number;
      source?: PlaybackSource | null;
      sources?: PlaybackSource[];
      episodes?: EpisodeItem[];
      activeScreen?: AppScreen;
    }) => {
      if (!remoteSupported) return;
      const src =
        overrides?.source !== undefined ? overrides.source : playbackSourceRef.current;
      const list = overrides?.sources ?? availableSourcesRef.current;
      const epList = overrides?.episodes ?? activeEpisodesRef.current;
      let pausedNow = overrides?.isPaused;
      if (pausedNow === undefined) {
        try {
          pausedNow = Boolean(src?.url && isPlayerPausedRef.current);
        } catch {
          pausedNow = false;
        }
      }
      lastRemotePushRef.current = Date.now();
      updateLocalRemoteStatus({
        title: src?.title || "",
        subtitle: src?.subtitle || "",
        url: src?.url || "",
        isLive: Boolean(src?.isLive),
        isPaused: Boolean(src?.url && pausedNow),
        currentTime:
          overrides?.currentTime !== undefined ? overrides.currentTime : currentTimeRef.current,
        duration:
          overrides?.duration !== undefined ? overrides.duration : durationRef.current,
        quality: src?.quality,
        activeScreen: overrides?.activeScreen ?? activeScreenRef.current,
        sources: buildRemoteSources(list),
        ...buildRemoteEpisodeMeta(src, epList)
      });
    };

    const unsubPeers = subscribeRemotePeers(peers => {
      if (active) setRemotePeers(peers);
    });
    const unsubCommands = subscribeRemoteCommands(cmd => {
      if (!active) return;
      switch (cmd.action) {
        case "play_source": {
          if (cmd.source?.url) {
            sourceRaceIdRef.current += 1;
            triedSourceUrlsRef.current.clear();
            setFailedSourceUrls([]);
            setIsPip(false);
            setDrawerOpen(false);
            setPlayerError("");
            setPlayerStatusHint("");
            setIsBuffering(true);
            const nextSources =
              cmd.availableSources && cmd.availableSources.length > 0
                ? cmd.availableSources
                : [cmd.source];
            const nextEps = cmd.episodes && cmd.episodes.length > 0 ? cmd.episodes : [];
            setAvailableSources(nextSources);
            setActiveEpisodes(nextEps);
            setPlaybackSource(cmd.source);
            setManualFullscreen(true);
            isPlayerPausedRef.current = false;
            pushStatusNow({
              source: cmd.source,
              sources: nextSources,
              episodes: nextEps,
              isPaused: false,
              currentTime: 0
            });
          }
          break;
        }
        case "select_source": {
          const list = availableSourcesRef.current;
          const target = list.find(s => s.url === cmd.url);
          if (target) {
            sourceRaceIdRef.current += 1;
            triedSourceUrlsRef.current.clear();
            setFailedSourceUrls([]);
            setPlayerError("");
            setPlayerStatusHint("Kaynak değiştiriliyor…");
            setIsBuffering(true);
            setPlaybackSource(target);
            isPlayerPausedRef.current = false;
            pushStatusNow({
              source: target,
              sources: list,
              isPaused: false,
              currentTime: 0
            });
          }
          break;
        }
        case "toggle_play":
          try {
            const nextPaused = Boolean(player.playing);
            if (nextPaused) player.pause();
            else player.play();
            isPlayerPausedRef.current = nextPaused;
            pushStatusNow({ isPaused: nextPaused });
          } catch {
            // ignore
          }
          break;
        case "play":
          try {
            player.play();
            isPlayerPausedRef.current = false;
            pushStatusNow({ isPaused: false });
          } catch {
            // ignore
          }
          break;
        case "pause":
          try {
            player.pause();
            isPlayerPausedRef.current = true;
            pushStatusNow({ isPaused: true });
          } catch {
            // ignore
          }
          break;
        case "seek_by":
          try {
            const dur = durationRef.current;
            const nextTime = Math.max(
              0,
              dur > 0
                ? Math.min(dur, currentTimeRef.current + cmd.seconds)
                : currentTimeRef.current + cmd.seconds
            );
            player.currentTime = nextTime;
            pushStatusNow({ currentTime: nextTime });
          } catch {
            // ignore
          }
          break;
        case "seek_to":
          try {
            const dur = durationRef.current;
            const nextTime = Math.max(
              0,
              dur > 0 ? Math.min(dur, cmd.seconds) : cmd.seconds
            );
            player.currentTime = nextTime;
            pushStatusNow({ currentTime: nextTime });
          } catch {
            // ignore
          }
          break;
        case "step_channel": {
          const cur = playbackSourceRef.current;
          if (cur && !cur.isLive) {
            const epList = activeEpisodesRef.current;
            const epIdx = findEpisodeIndex(epList, {
              episodeData: cur.episodeData,
              season: cur.season,
              episode: cur.episode,
              episodeName: cur.episodeName
            });
            if (epIdx >= 0 && epList.length > 1) {
              const targetEp = epList[epIdx + cmd.direction];
              if (targetEp) {
                void loadEpisodeDirectly(targetEp);
              }
            }
            // Standalone movie or out-of-range episode: never jump to Live TV or seek ±60s
            break;
          }

          const list = channelsRef.current;
          if (list.length > 0) {
            const idx = cur ? list.findIndex(c => c.id === cur.id) : -1;
            const nextIdx = idx === -1 ? 0 : (idx + cmd.direction + list.length) % list.length;
            const nextCh = list[nextIdx];
            if (nextCh) {
              const nextSrc: PlaybackSource = {
                id: nextCh.id,
                title: nextCh.name,
                subtitle: nextCh.category,
                url: nextCh.url,
                isLive: true
              };
              setPlaybackSource(nextSrc);
              setManualFullscreen(true);
              isPlayerPausedRef.current = false;
              pushStatusNow({
                source: nextSrc,
                episodes: [],
                isPaused: false,
                currentTime: 0,
                duration: 0
              });
            }
          }
          break;
        }
        case "home":
          goHome();
          pushStatusNow({ activeScreen: "home" });
          break;
        case "close_player":
          closePlayerCompletely();
          isPlayerPausedRef.current = false;
          pushStatusNow({ source: null, sources: [], episodes: [], isPaused: false, currentTime: 0, duration: 0 });
          break;
        case "navigate":
          setActiveScreen(cmd.screen);
          pushStatusNow({ activeScreen: cmd.screen });
          break;
        case "peer_heartbeat": {
          const incoming = cmd.peer;
          if (!incoming?.id) break;
          if (localDeviceInfoRef.current?.id && incoming.id === localDeviceInfoRef.current.id) {
            break;
          }
          const now = Date.now();
          const name = incoming.name || (incoming.deviceType === "tv" ? "BeqTV" : "Bağlı Cihaz");
          const deviceType = incoming.deviceType === "tv" ? ("tv" as const) : ("phone" as const);
          const ip = incoming.ip || "";
          const port = incoming.port || 47588;
          setIncomingPeers(prev => {
            const idx = prev.findIndex(p => p.id === incoming.id);
            if (idx >= 0) {
              const existing = prev[idx];
              // Mutate lastSeen in place when metadata is unchanged so TV doesn't re-render every 4s
              if (
                existing.name === name &&
                existing.deviceType === deviceType &&
                existing.ip === ip &&
                existing.port === port
              ) {
                existing.lastSeen = now;
                return prev;
              }
            }
            const entry: RemotePeer = {
              id: incoming.id,
              name,
              deviceType,
              ip,
              port,
              lastSeen: now
            };
            if (idx < 0) return [...prev, entry];
            const next = [...prev];
            next[idx] = entry;
            return next;
          });
          break;
        }
        case "peer_disconnect": {
          if (!cmd.peerId) break;
          setIncomingPeers(prev => prev.filter(p => p.id !== cmd.peerId));
          break;
        }
      }
    });

    if (isNativeRemoteSupported()) {
      void startRemoteService().then(info => {
        if (active && info) {
          localDeviceInfoRef.current = info;
        }
      });
    }

    return () => {
      active = false;
      unsubPeers();
      unsubCommands();
    };
  }, [player, remoteSupported]);

  // Immediately push play/pause transitions to connected phones without waiting for timeUpdate
  useEventListener(player, "playingChange", event => {
    const pausedNow = !event.isPlaying;
    isPlayerPausedRef.current = pausedNow;
    if (event.isPlaying) {
      lastPlaybackProgressAtRef.current = Date.now();
    } else if (playbackSourceRef.current && !playbackSourceRef.current.isLive) {
      flushCurrentProgress();
    }
    if (!remoteSupported || incomingPeersCountRef.current === 0) return;
    lastRemotePushRef.current = Date.now();
    const src = playbackSourceRef.current;
    const epList = activeEpisodesRef.current;
    const epIdx =
      src && !src.isLive && epList.length > 1
        ? findEpisodeIndex(epList, {
            episodeData: src.episodeData,
            season: src.season,
            episode: src.episode,
            episodeName: src.episodeName
          })
        : -1;
    updateLocalRemoteStatus({
      title: src?.title || "",
      subtitle: src?.subtitle || "",
      url: src?.url || "",
      isLive: Boolean(src?.isLive),
      isPaused: Boolean(src?.url && pausedNow),
      currentTime: currentTimeRef.current,
      duration: durationRef.current,
      quality: src?.quality,
      activeScreen: activeScreenRef.current,
      sources: availableSourcesRef.current
        .filter(s => Boolean(s.url))
        .slice(0, 20)
        .map((s, idx) => ({
          url: s.url,
          label: s.serverName || s.subtitle || `Kaynak ${idx + 1}`,
          quality: s.quality
        })),
      isSeries: epIdx >= 0,
      hasPrevEpisode: epIdx > 0,
      hasNextEpisode: epIdx >= 0 && epIdx + 1 < epList.length
    });
  });

  // Publish metadata changes to connected phones (skip LAN broadcasts when idle with no peers)
  useEffect(() => {
    if (!remoteSupported || incomingPeersCountRef.current === 0) return;
    lastRemotePushRef.current = Date.now();
    let isPausedNow = isPlayerPausedRef.current;
    try {
      if (playbackSource?.url) {
        isPausedNow = !player.playing;
        isPlayerPausedRef.current = isPausedNow;
      } else {
        isPausedNow = false;
        isPlayerPausedRef.current = false;
      }
    } catch {
      // ignore
    }
    const epIdx =
      playbackSource && !playbackSource.isLive && activeEpisodes.length > 1
        ? findEpisodeIndex(activeEpisodes, {
            episodeData: playbackSource.episodeData,
            season: playbackSource.season,
            episode: playbackSource.episode,
            episodeName: playbackSource.episodeName
          })
        : -1;
    updateLocalRemoteStatus({
      title: playbackSource?.title || "",
      subtitle: playbackSource?.subtitle || "",
      url: playbackSource?.url || "",
      isLive: Boolean(playbackSource?.isLive),
      isPaused: isPausedNow,
      currentTime: currentTimeRef.current,
      duration: durationRef.current,
      quality: playbackSource?.quality,
      activeScreen,
      sources: availableSources
        .filter(s => Boolean(s.url))
        .slice(0, 20)
        .map((s, idx) => ({
          url: s.url,
          label: s.serverName || s.subtitle || `Kaynak ${idx + 1}`,
          quality: s.quality
        })),
      isSeries: epIdx >= 0,
      hasPrevEpisode: epIdx > 0,
      hasNextEpisode: epIdx >= 0 && epIdx + 1 < activeEpisodes.length
    });
  }, [activeEpisodes, activeScreen, availableSources, incomingPeers.length, playbackSource, player, remoteSupported]);

  const isTvLayoutRef = React.useRef(isTvLayout);
  isTvLayoutRef.current = isTvLayout;

  // Poll connected peer's live playback status and announce presence via heartbeat
  useEffect(() => {
    if (!connectedPeer) {
      setRemoteStatus(null);
      return;
    }
    let cancelled = false;
    const targetPeer = connectedPeer;

    const getLocalIdentity = () => {
      const info = localDeviceInfoRef.current;
      if (info?.id) {
        return {
          id: info.id,
          name: info.name || (info.deviceType === "tv" ? "BeqTV" : "Telefon"),
          deviceType: info.deviceType,
          ip: info.ip,
          port: info.port
        };
      }
      const tvNow = isTvLayoutRef.current;
      return {
        id: `client-${tvNow ? "tv" : "phone"}`,
        name: tvNow ? "BeqTV" : "Telefon",
        deviceType: tvNow ? ("tv" as const) : ("phone" as const)
      };
    };

    const sendHeartbeat = () => {
      if (cancelled || AppState.currentState !== "active") return;
      void sendRemoteCommand(targetPeer, {
        action: "peer_heartbeat",
        peer: getLocalIdentity()
      });
    };

    const poll = async () => {
      if (cancelled || AppState.currentState !== "active") return;
      const seq = ++remotePollSeqRef.current;
      const st = await fetchRemotePeerStatus(targetPeer);
      if (!cancelled && st && seq === remotePollSeqRef.current) {
        setRemoteStatus(prev => {
          if (
            prev &&
            prev.title === st.title &&
            prev.url === st.url &&
            prev.isLive === st.isLive &&
            prev.isPaused === st.isPaused &&
            Math.floor(prev.currentTime || 0) === Math.floor(st.currentTime || 0) &&
            Math.floor(prev.duration || 0) === Math.floor(st.duration || 0) &&
            prev.activeScreen === st.activeScreen &&
            prev.isSeries === st.isSeries &&
            prev.hasPrevEpisode === st.hasPrevEpisode &&
            prev.hasNextEpisode === st.hasNextEpisode &&
            (prev.sources?.length || 0) === (st.sources?.length || 0)
          ) {
            return prev;
          }
          return st;
        });
      }
    };

    sendHeartbeat();
    const retryHbTimer = !localDeviceInfoRef.current ? setTimeout(sendHeartbeat, 1200) : null;
    const hbInterval = setInterval(sendHeartbeat, 4000);
    void poll();
    const id = setInterval(() => void poll(), 1200);
    return () => {
      cancelled = true;
      if (retryHbTimer) clearTimeout(retryHbTimer);
      clearInterval(hbInterval);
      clearInterval(id);
      const localId = localDeviceInfoRef.current?.id || `client-${isTvLayoutRef.current ? "tv" : "phone"}`;
      void sendRemoteCommand(targetPeer, { action: "peer_disconnect", peerId: localId }, 1500);
    };
  }, [connectedPeer]);

  // Auto-expire incoming remote connections if heartbeat stops (e.g. app closed or Wi-Fi lost)
  useEffect(() => {
    if (incomingPeers.length === 0) return;
    const timer = setInterval(() => {
      const cutoff = Date.now() - 14000;
      setIncomingPeers(prev => {
        const next = prev.filter(p => (p.lastSeen ?? 0) >= cutoff);
        return next.length === prev.length ? prev : next;
      });
    }, 3000);
    return () => clearInterval(timer);
  }, [incomingPeers.length]);

  function handleSendPeerCommand(cmd: RemoteCommand) {
    const peer = connectedPeerRef.current;
    if (!peer) return;
    // Bump poll sequence so any in-flight poll started before this command cannot overwrite optimistic state
    remotePollSeqRef.current += 1;

    setRemoteStatus(prev => {
      if (cmd.action === "play_source" && cmd.source?.url) {
        const list =
          cmd.availableSources && cmd.availableSources.length > 0
            ? cmd.availableSources
            : [cmd.source];
        return {
          title: cmd.source.title,
          subtitle: cmd.source.subtitle,
          url: cmd.source.url,
          isLive: Boolean(cmd.source.isLive),
          isPaused: false,
          currentTime: 0,
          duration: 0,
          quality: cmd.source.quality,
          activeScreen: cmd.source.isLive ? "live" : "discover",
          sources: list
            .filter(s => Boolean(s.url))
            .slice(0, 20)
            .map((s, idx) => ({
              url: s.url,
              label: s.serverName || s.subtitle || `Kaynak ${idx + 1}`,
              quality: s.quality
            }))
        };
      }
      if (!prev) return prev;
      switch (cmd.action) {
        case "toggle_play":
          return { ...prev, isPaused: !prev.isPaused };
        case "play":
          return { ...prev, isPaused: false };
        case "pause":
          return { ...prev, isPaused: true };
        case "seek_to":
          return {
            ...prev,
            currentTime: Math.max(
              0,
              prev.duration > 0 ? Math.min(prev.duration, cmd.seconds) : cmd.seconds
            )
          };
        case "seek_by":
          return {
            ...prev,
            currentTime: Math.max(
              0,
              prev.duration > 0
                ? Math.min(prev.duration, prev.currentTime + cmd.seconds)
                : prev.currentTime + cmd.seconds
            )
          };
        case "select_source": {
          const picked = prev.sources?.find(s => s.url === cmd.url);
          return {
            ...prev,
            url: cmd.url,
            quality: picked?.quality ?? prev.quality,
            isPaused: false,
            currentTime: 0
          };
        }
        case "close_player":
          return { ...prev, title: "", url: "", isPaused: false, currentTime: 0, duration: 0, sources: [] };
        default:
          return prev;
      }
    });

    void sendRemoteCommand(peer, cmd).then(() => {
      if (postCommandPollTimerRef.current) {
        clearTimeout(postCommandPollTimerRef.current);
      }
      postCommandPollTimerRef.current = setTimeout(() => {
        postCommandPollTimerRef.current = null;
        if (AppState.currentState !== "active") return;
        const seq = ++remotePollSeqRef.current;
        void fetchRemotePeerStatus(peer).then(st => {
          if (st && connectedPeerRef.current?.id === peer.id && seq === remotePollSeqRef.current) {
            setRemoteStatus(st);
          }
        });
      }, 240);
    });
  }

  const lockedLandscapeForPlayerRef = React.useRef(false);
  const enteredPlayerFromPortraitRef = React.useRef(false);
  const orientationRestoreTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const currentDimsRef = React.useRef({ width, height });
  currentDimsRef.current = { width, height };
  const hasPlaybackSource = Boolean(playbackSource);

  useEffect(() => {
    return () => {
      if (orientationRestoreTimerRef.current) {
        clearTimeout(orientationRestoreTimerRef.current);
        orientationRestoreTimerRef.current = null;
      }
    };
  }, []);

  // Dynamic orientation lock matching video aspect ratio ("Videoya göre oynatıcıyı kilitle")
  useEffect(() => {
    if (Platform.isTV) return;
    const clearRestoreTimer = () => {
      if (orientationRestoreTimerRef.current) {
        clearTimeout(orientationRestoreTimerRef.current);
        orientationRestoreTimerRef.current = null;
      }
    };

    // On Android TV, WSA, or desktop freeform windows, never force orientation locks
    // (ScreenOrientation.lockAsync causes WSA window resize loops and broken PiP vanish).
    if (Platform.isTV || isDesktopOrWsaWindow(currentDimsRef.current.width, currentDimsRef.current.height)) {
      clearRestoreTimer();
      lockedLandscapeForPlayerRef.current = false;
      enteredPlayerFromPortraitRef.current = false;
      return;
    }

    if (hasPlaybackSource && !isPip && settings.autoLandscapePlayer) {
      if (!lockedLandscapeForPlayerRef.current && !isTvLayout) {
        enteredPlayerFromPortraitRef.current =
          currentDimsRef.current.height > currentDimsRef.current.width;
      }
      clearRestoreTimer();
      lockedLandscapeForPlayerRef.current = true;

      if (videoAspectMode === "portrait") {
        void ScreenOrientation.lockAsync(
          ScreenOrientation.OrientationLock.PORTRAIT_UP
        ).catch(() => {});
        return;
      }

      if (videoAspectMode === "landscape" || playbackSource?.isLive) {
        if (!isTvLayout || currentDimsRef.current.height > currentDimsRef.current.width) {
          void ScreenOrientation.lockAsync(
            ScreenOrientation.OrientationLock.LANDSCAPE
          ).catch(() => {});
        }
        return;
      }

      // Unknown VOD dimensions: wait briefly so vertical shorts do not flicker sideways first
      const fallbackTimer = setTimeout(() => {
        if (isVideoPortraitRef.current) {
          void ScreenOrientation.lockAsync(
            ScreenOrientation.OrientationLock.PORTRAIT_UP
          ).catch(() => {});
        } else if (!isTvLayout) {
          void ScreenOrientation.lockAsync(
            ScreenOrientation.OrientationLock.LANDSCAPE
          ).catch(() => {});
        }
      }, 900);
      return () => clearTimeout(fallbackTimer);
    } else if (lockedLandscapeForPlayerRef.current) {
      const shouldReturnPortrait = enteredPlayerFromPortraitRef.current;
      lockedLandscapeForPlayerRef.current = false;
      enteredPlayerFromPortraitRef.current = false;
      clearRestoreTimer();
      if (shouldReturnPortrait) {
        void ScreenOrientation.lockAsync(
          ScreenOrientation.OrientationLock.PORTRAIT_UP
        )
          .catch(() => {})
          .finally(() => {
            orientationRestoreTimerRef.current = setTimeout(() => {
              orientationRestoreTimerRef.current = null;
              void ScreenOrientation.unlockAsync().catch(() => {});
            }, 450);
          });
      } else {
        void ScreenOrientation.unlockAsync().catch(() => {});
      }
    } else if (!isTvLayout) {
      void ScreenOrientation.unlockAsync().catch(() => {});
    }
  }, [
    isTvLayout,
    hasPlaybackSource,
    isPip,
    playbackSource?.isLive,
    settings.autoLandscapePlayer,
    videoAspectMode
  ]);

  const autoPlayedLiveEntryRef = React.useRef(false);
  useEffect(() => {
    if (activeScreen !== "live") {
      autoPlayedLiveEntryRef.current = false;
      return;
    }
    if (autoPlayedLiveEntryRef.current) return;
    if (connectedPeer && castToRemote) return;
    if (channels.length > 0 && !playbackSourceRef.current) {
      autoPlayedLiveEntryRef.current = true;
      void (async () => {
        let target: Channel = channels[0];
        try {
          const lastId = await SecureStore.getItemAsync(LAST_LIVE_CHANNEL_KEY);
          if (lastId) {
            const matched = channels.find(ch => ch.id === lastId);
            if (matched) target = matched;
          }
        } catch {
          // fallback to first channel
        }
        if (playbackSourceRef.current) return;
        setPlaybackSource({
          id: target.id,
          title: target.name,
          subtitle: target.category,
          url: target.url,
          isLive: true
        });
        setManualFullscreen(true);
      })();
    }
  }, [activeScreen, castToRemote, channels, connectedPeer]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (isFullscreen) {
        if (playerBackHandlerRef.current?.()) {
          return true;
        }
        if (drawerOpen) {
          setDrawerOpen(false);
          return true;
        }
        if (playbackSource?.isLive && activeScreen === "live") {
          goHome();
          return true;
        }
        closePlayerCompletely();
        return true;
      }
      if (playbackSource) {
        closePlayerCompletely();
        return true;
      }
      if (activeScreen === "discover" && discoverBackHandlerRef.current?.()) {
        return true;
      }
      if (activeScreen !== "home") {
        goHome();
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [isFullscreen, drawerOpen, activeScreen, playbackSource]);

  useEffect(() => {
    let mounted = true;
    loadChannelOrder()
      .then(order => {
        if (mounted && order.length > 0) {
          channelOrderRef.current = order;
          setChannelOrder(order);
        }
      })
      .catch(() => {});
    loadAppSettings()
      .then(loadedSettings => {
        if (!mounted) return;
        setSettings(loadedSettings);
        setAutoResolveLogos(true);
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setSettingsReady(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;

    async function bootstrap() {
      try {
        const [savedSource, storedPlaylists, csState, cachedLogos, storedHistory, storedLibrary] =
          await Promise.all([
            SecureStore.getItemAsync(PLAYLIST_KEY),
            loadSavedPlaylists(),
            loadCloudStreamState(),
            loadPersistedLogoCache(),
            loadWatchHistory(),
            loadLibraryState()
          ]);
        if (mounted && storedHistory.length > 0) {
          watchHistoryRef.current = storedHistory;
          setWatchHistory(storedHistory);
        }
        if (mounted) {
          libraryStateRef.current = storedLibrary;
          setLibraryState(storedLibrary);
        }

        let initialPlaylists = storedPlaylists;

        // Migrate legacy single-playlist storage into multi-playlist list once
        if (initialPlaylists.length === 0 && savedSource) {
          if (savedSource === LOCAL_PLAYLIST_MARKER && LOCAL_PLAYLIST_FILE.exists) {
            const parsed = parseM3U(await LOCAL_PLAYLIST_FILE.text());
            if (parsed.length > 0) {
              const id = `pl-${Date.now()}`;
              initialPlaylists = [
                {
                  id,
                  name: "Yerel M3U",
                  sourceType: "local",
                  enabled: true,
                  channels: prefixPlaylistChannels(id, parsed),
                  updatedAt: new Date().toISOString()
                }
              ];
              await savePlaylists(initialPlaylists);
            }
          } else if (savedSource.startsWith("https://")) {
            try {
              const res = await fetch(savedSource, {
                headers: {
                  Accept: "application/x-mpegURL, application/vnd.apple.mpegurl, text/plain, */*"
                }
              });
              if (res.ok) {
                const parsed = parseM3U(await res.text());
                if (parsed.length > 0) {
                  const id = `pl-${Date.now()}`;
                  const host = new URL(savedSource).hostname;
                  initialPlaylists = [
                    {
                      id,
                      name: host,
                      sourceType: "url",
                      url: savedSource,
                      enabled: true,
                      channels: prefixPlaylistChannels(id, parsed),
                      updatedAt: new Date().toISOString()
                    }
                  ];
                  await savePlaylists(initialPlaylists);
                }
              }
            } catch {
              // Ignore migration fetch error
            }
          }
        }

        const dedupedRepos = deduplicateRepos(csState.repos);
        const { validPlugins: syncedPlugins, removedBaseIds } =
          pruneOrphanedAndDuplicatePlugins(dedupedRepos, csState.installedPlugins);
        for (const oldBaseId of removedBaseIds) {
          void removeNativeCs3(oldBaseId);
        }
        const alreadySeeded =
          Boolean(csState.defaultReposSeeded) ||
          dedupedRepos.length > 0 ||
          syncedPlugins.length > 0;
        defaultReposSeededRef.current = alreadySeeded;

        if (
          dedupedRepos.length !== csState.repos.length ||
          syncedPlugins.length !== csState.installedPlugins.length ||
          (alreadySeeded && !csState.defaultReposSeeded)
        ) {
          await saveCloudStreamState({
            repos: dedupedRepos,
            installedPlugins: syncedPlugins,
            defaultReposSeeded: alreadySeeded
          });
        }

        if (mounted) {
          hydrateLogoCache(cachedLogos);
          reposRef.current = dedupedRepos;
          installedPluginsRef.current = syncedPlugins;
          setRepos(dedupedRepos);
          setInstalledPlugins(syncedPlugins);

          // Read GitHub-hosted default-repos.json and seed ONLY URLs never seeded on this device
          // (ZERO automatic plugin installs, NEVER re-added after manual removal).
          const existingSeededSet = new Set<string>(
            (csState.seededRepoUrls || []).map(u => u.trim().toLowerCase())
          );
          if (existingSeededSet.size === 0 && defaultReposSeededRef.current) {
            // Migrate legacy installs that only had WioLand seeded once
            existingSeededSet.add(DEFAULT_CLOUDSTREAM_REPO_URL.trim().toLowerCase());
            for (const r of dedupedRepos) {
              if (r.url) existingSeededSet.add(r.url.trim().toLowerCase());
            }
          }
          requestAnimationFrame(() => setTimeout(() => {
            void (async () => {
              let manifestUrls: string[] = [];
              try {
                const controller =
                  typeof AbortController === "function" ? new AbortController() : null;
                const timer = controller
                  ? setTimeout(() => controller.abort(), 5000)
                  : null;
                try {
                  const res = await fetch(`${DEFAULT_REPOS_MANIFEST_URL}?t=${Date.now()}`, {
                    headers: {
                      Accept: "application/json, text/plain, */*",
                      "Cache-Control": "no-cache"
                    },
                    signal: controller?.signal
                  });
                  if (res.ok) {
                    const parsed = parseDefaultReposList(await res.json());
                    if (parsed.length > 0) manifestUrls = parsed;
                  }
                } finally {
                  if (timer) clearTimeout(timer);
                }
              } catch {
                // Fall back to default repo URLs if offline during launch
              }
              if (manifestUrls.length === 0) {
                manifestUrls = [...DEFAULT_CLOUDSTREAM_REPO_URLS];
              }
              const pendingUrls = manifestUrls.filter(
                url => !existingSeededSet.has(url.trim().toLowerCase())
              );
              if (pendingUrls.length === 0) {
                if (!defaultReposSeededRef.current) {
                  defaultReposSeededRef.current = true;
                  await saveCloudStreamState({
                    repos: reposRef.current,
                    installedPlugins: installedPluginsRef.current,
                    defaultReposSeeded: true,
                    seededRepoUrls: Array.from(existingSeededSet)
                  });
                }
                return;
              }
              const nextSeededSet = new Set(existingSeededSet);
              try {
                const settled = await Promise.allSettled(
                  pendingUrls.map(async url => ({
                    url,
                    repos: await fetchCloudStreamRepos(url)
                  }))
                );
                if (!mounted) return;
                const fetchedRepos: CloudStreamRepo[] = [];
                for (const item of settled) {
                  if (item.status === "fulfilled" && item.value.repos.length > 0) {
                    fetchedRepos.push(...item.value.repos);
                    nextSeededSet.add(item.value.url.trim().toLowerCase());
                  }
                }
                const mergedRepos =
                  fetchedRepos.length > 0
                    ? deduplicateRepos([...reposRef.current, ...fetchedRepos])
                    : reposRef.current;
                if (fetchedRepos.length > 0) {
                  defaultReposSeededRef.current = true;
                  reposRef.current = mergedRepos;
                  setRepos(mergedRepos);
                  if (!preferredRepoId) {
                    setPreferredRepoId(fetchedRepos[0].id);
                  }
                }
                if (nextSeededSet.size > existingSeededSet.size || mergedRepos.length > 0) {
                  await saveCloudStreamState({
                    repos: mergedRepos,
                    installedPlugins: installedPluginsRef.current,
                    defaultReposSeeded: mergedRepos.length > 0,
                    seededRepoUrls: Array.from(nextSeededSet)
                  });
                }
              } catch {
                // Keep unseeded so next check retries cleanly if device was offline during launch
              }
            })();
          }, 0));

          const firstRunnable = syncedPlugins.find(
            p =>
              p.enabled &&
              p.hasMainApi !== false &&
              (p.runtimeType === "js-provider" ||
                (isNativeCs3Supported() && p.runtimeType === "cs3-dex"))
          );
          if (firstRunnable) setActivePluginId(firstRunnable.id);

          // Ensure embedded default channel list is always present (no 404 dependency)
          const existingEmbedded = initialPlaylists.find(
            pl => pl.id === DEFAULT_GITHUB_PLAYLIST_ID
          );
          if (!existingEmbedded || existingEmbedded.channels.length === 0) {
            const embeddedChannels = parseM3U(DEFAULT_EMBEDDED_M3U);
            if (embeddedChannels.length > 0) {
              const embeddedPlaylist: SavedPlaylist = {
                id: DEFAULT_GITHUB_PLAYLIST_ID,
                name: "BeqTV Kanallar",
                sourceType: "url",
                url: DEFAULT_GITHUB_PLAYLIST_URL,
                enabled: existingEmbedded ? existingEmbedded.enabled : true,
                channels: prefixPlaylistChannels(
                  DEFAULT_GITHUB_PLAYLIST_ID,
                  embeddedChannels
                ),
                updatedAt: new Date().toISOString()
              };
              initialPlaylists = [
                embeddedPlaylist,
                ...initialPlaylists.filter(pl => pl.id !== DEFAULT_GITHUB_PLAYLIST_ID)
              ];
              await savePlaylists(initialPlaylists);
            }
          }

          playlistsRef.current = initialPlaylists;
          setPlaylists(initialPlaylists);
          bootstrapDoneResolveRef.current?.();

          // Silent refresh from private device-gated server endpoint (/api/playlist)
          void (async () => {
            try {
              const deviceId = await getOrCreateDeviceCode();
              const fetchStartMs = Date.now();
              const ghRes = await fetch(
                `${DEFAULT_GITHUB_PLAYLIST_URL}?code=${encodeURIComponent(deviceId)}&t=${Date.now()}`,
                {
                  headers: {
                    Accept:
                      "application/x-mpegURL, application/vnd.apple.mpegurl, text/plain, */*",
                    "Cache-Control": "no-cache"
                  }
                }
              );
              const rttMs = Date.now() - fetchStartMs;
              if (mounted) {
                const nextBuf =
                  rttMs < 400
                    ? isTvLayoutRef.current ? 18 : 20
                    : rttMs < 1200
                      ? isTvLayoutRef.current ? 24 : 30
                      : isTvLayoutRef.current ? 35 : 45;
                setAdaptiveLiveBufferSec(nextBuf);
              }
              if (!ghRes.ok) return;
              const ghChannels = parseM3U(await ghRes.text());
              if (ghChannels.length === 0 || !mounted) return;
              const latestPlaylists = playlistsRef.current || [];
              const existingGh = latestPlaylists.find(
                pl => pl.id === DEFAULT_GITHUB_PLAYLIST_ID
              );
              const migratingFromLegacy =
                !existingGh || existingGh.url !== DEFAULT_GITHUB_PLAYLIST_URL;
              const ghPlaylist: SavedPlaylist = {
                id: DEFAULT_GITHUB_PLAYLIST_ID,
                name: "BeqTV Kanallar",
                sourceType: "url",
                url: DEFAULT_GITHUB_PLAYLIST_URL,
                enabled: migratingFromLegacy ? true : existingGh.enabled,
                channels: prefixPlaylistChannels(DEFAULT_GITHUB_PLAYLIST_ID, ghChannels),
                updatedAt: new Date().toISOString()
              };
              const merged = [
                ghPlaylist,
                ...latestPlaylists.filter(pl => pl.id !== DEFAULT_GITHUB_PLAYLIST_ID)
              ];
              playlistsRef.current = merged;
              setPlaylists(merged);
              await savePlaylists(merged);
              if (ghPlaylist.enabled) {
                setLiveNotice(`${ghChannels.length} kanal güncellendi.`);
                void preloadChannelLogos(ghPlaylist.channels, entries => {
                  void savePersistedLogoCache(entries);
                });
              }
            } catch {
              // Existing cached list remains active
            }
          })();

          const activeChannels = initialPlaylists
            .filter(pl => pl.enabled)
            .flatMap(pl => pl.channels);
          if (activeChannels.length > 0) {
            setLiveNotice(`${activeChannels.length} kanal otomatik yüklendi.`);
            void preloadChannelLogos(activeChannels, entries => {
              void savePersistedLogoCache(entries);
            });
          }
        }
      } catch {
        if (mounted) {
          setLiveError("Kayıtlı kanal listeleri açılamadı.");
        }
      } finally {
        bootstrapDoneResolveRef.current?.();
        if (mounted) setLoadingSavedPlaylist(false);
      }
    }

    void bootstrap();
    return () => {
      mounted = false;
    };
  }, []);

  // The release can appear in the feed before CI has uploaded BeqTV.apk; only announce it once the file is downloadable.
  const apkFileReady = async (url: string): Promise<boolean> => {
    try {
      const res = await fetch(url, { method: "HEAD", headers: { "Cache-Control": "no-cache" } });
      return res.ok;
    } catch {
      return false;
    }
  };

  const checkLatestApkRelease = async (
    allowApiFallback = true
  ): Promise<{
    found: boolean;
    version: string;
    url: string | null;
  }> => {
    // 1. Primary: public releases.atom XML feed (zero API rate limit, works on all Android OkHttp versions)
    try {
      const atomRes = await fetch(`${GITHUB_RELEASES_ATOM_URL}?t=${Date.now()}`, {
        headers: { "Cache-Control": "no-cache" }
      });
      if (atomRes.ok) {
        const xml = await atomRes.text();
        const atomTag = extractReleaseTagFromAtom(xml);
        if (atomTag) {
          const directUrl = `${GITHUB_RELEASE_DOWNLOAD_BASE}/${encodeURIComponent(atomTag)}/BeqTV.apk`;
          if (isRemoteVersionNewer(atomTag, CURRENT_APP_VERSION)) {
            if (!(await apkFileReady(directUrl))) {
              return { found: false, version: "", url: null };
            }
            return { found: true, version: atomTag, url: directUrl };
          }
          return { found: false, version: atomTag, url: null };
        }
      }
    } catch {
      // Fall back to HEAD redirect below
    }

    // 2. Secondary: rate-limit-free GitHub releases/latest redirect URL (HEAD)
    try {
      const headRes = await fetch(GITHUB_LATEST_RELEASE_URL, {
        method: "HEAD",
        headers: { "Cache-Control": "no-cache" }
      });
      const redirectedTag = extractReleaseTagFromUrl(headRes.url || "");
      if (redirectedTag) {
        const directUrl = `${GITHUB_RELEASE_DOWNLOAD_BASE}/${encodeURIComponent(redirectedTag)}/BeqTV.apk`;
        if (isRemoteVersionNewer(redirectedTag, CURRENT_APP_VERSION)) {
          if (!(await apkFileReady(directUrl))) {
            return { found: false, version: "", url: null };
          }
          return { found: true, version: redirectedTag, url: directUrl };
        }
        return { found: false, version: redirectedTag, url: null };
      }
    } catch {
      // Fall back to GitHub REST API only when allowed
    }

    if (!allowApiFallback) {
      throw new Error("Rate-limit-safe release check unavailable");
    }

    // 3. Final fallback (manual check only): GitHub REST API (60 req/hr unauthenticated limit)
    const res = await fetch(GITHUB_LATEST_RELEASE_API, {
      headers: { Accept: "application/vnd.github+json" }
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      tag_name?: string;
      assets?: Array<{ name?: string; browser_download_url?: string }>;
    } | null;
    if (!data?.assets?.length) {
      return { found: false, version: "", url: null };
    }
    const apkAsset = data.assets.find(
      a =>
        typeof a.name === "string" &&
        (a.name.toLowerCase() === "beqtv.apk" || a.name.toLowerCase().endsWith(".apk")) &&
        typeof a.browser_download_url === "string"
    );
    const remoteTag = data.tag_name || "";
    if (apkAsset?.browser_download_url && isRemoteVersionNewer(remoteTag, CURRENT_APP_VERSION)) {
      return { found: true, version: remoteTag || "Yeni", url: apkAsset.browser_download_url };
    }
    return { found: false, version: remoteTag, url: null };
  };

  useEffect(() => {
    let mounted = true;
    let lastCheckAt = 0;

    const runApkCheck = () => {
      checkLatestApkRelease(false)
        .then(result => {
          if (!mounted) return;
          if (result.found && result.url) {
            setApkUpdateUrl(result.url);
            setApkUpdateVersion(result.version || "Yeni");
            setMandatoryApkUpdate(true);
          } else if (!result.found && result.version) {
            setApkUpdateUrl(null);
            setApkUpdateVersion("");
            setMandatoryApkUpdate(false);
          }
        })
        .catch(() => {});
    };

    const runOtaCheck = () => {
      if (!__DEV__ && isGitHubOtaSupported()) {
        checkGitHubOtaUpdate()
          .then(result => {
            if (mounted && result.isAvailable && result.manifest) {
              pendingOtaManifestRef.current = result.manifest;
              setOtaReleaseNotes((result.manifest.message || "").trim());
              setUpdateAvailable(true);
              setUpdateDismissed(false);
              setMandatoryOtaUpdate(true);
              setMandatoryUpdateError("");
            }
          })
          .catch(() => {});
      }
    };

    markGitHubOtaHealthy();

    const runBothChecks = (forceForeground = false) => {
      if (!settingsReady) return;
      if (AppState.currentState !== "active") return;
      if (!forceForeground && playbackSourceRef.current?.url) return;
      const now = Date.now();
      if (now - lastCheckAt < 4000) return;
      lastCheckAt = now;
      runApkCheck();
      runOtaCheck();
    };

    if (settingsReady) {
      runBothChecks(true);
    }
    const intervalId = setInterval(() => runBothChecks(false), 30_000);
    const appStateSub = AppState.addEventListener("change", nextState => {
      if (nextState === "active") {
        runBothChecks(true);
      } else if (playbackSourceRef.current && !playbackSourceRef.current.isLive) {
        flushCurrentProgress();
      }
    });

    return () => {
      mounted = false;
      clearInterval(intervalId);
      appStateSub.remove();
      if (postCommandPollTimerRef.current) {
        clearTimeout(postCommandPollTimerRef.current);
        postCommandPollTimerRef.current = null;
      }
    };
  }, [settingsReady]);

  function handleDownloadApkUpdate() {
    if (!apkUpdateUrl) return;
    setApkModalVisible(true);
  }

  async function handleApplyUpdate() {
    if (isUpdating) return;
    setIsUpdating(true);
    setMandatoryUpdateError("");
    try {
      let manifest = pendingOtaManifestRef.current;
      if (!manifest) {
        const refreshed = await checkGitHubOtaUpdate();
        if (refreshed.isAvailable && refreshed.manifest) {
          manifest = refreshed.manifest;
          pendingOtaManifestRef.current = manifest;
        }
      }
      if (!manifest) {
        setIsUpdating(false);
        setMandatoryOtaUpdate(false);
        setUpdateAvailable(false);
        return;
      }
      let result: { appliedImmediately: boolean };
      try {
        result = await downloadAndApplyGitHubOta(manifest);
      } catch (firstErr) {
        // Retry once with a fresh manifest in case a newer OTA replaced the cached bundle URL
        const refreshed = await checkGitHubOtaUpdate(true);
        if (refreshed.isAvailable && refreshed.manifest) {
          pendingOtaManifestRef.current = refreshed.manifest;
          setOtaReleaseNotes((refreshed.manifest.message || "").trim());
          result = await downloadAndApplyGitHubOta(refreshed.manifest);
        } else {
          throw firstErr;
        }
      }
      const { appliedImmediately } = result;
      pendingOtaManifestRef.current = null;
      setIsUpdating(false);
      setMandatoryOtaUpdate(false);
      setUpdateAvailable(false);
      setUpdateDismissed(true);
      setMandatoryUpdateError("");
      setPluginNotice(
        appliedImmediately
          ? "Güncelleme uygulanıyor..."
          : "Güncelleme indirildi. Uygulamayı kapatıp yeniden açtığında aktif olacak."
      );
    } catch (err) {
      recordAppError("ota", err);
      const detail =
        err instanceof Error && err.message ? err.message.trim().slice(0, 140) : "";
      setIsUpdating(false);
      setUpdateDismissed(false);
      setMandatoryUpdateError(
        detail
          ? `Güncelleme indirilemedi (${detail}). Lütfen tekrar dene.`
          : "Güncelleme indirilemedi. İnternet bağlantını kontrol edip tekrar dene."
      );
    }
  }

  async function handleCheckForUpdatesManually(): Promise<string> {
    try {
      const apkResult = await checkLatestApkRelease(true);
      if (apkResult.found && apkResult.url) {
        setApkUpdateUrl(apkResult.url);
        setApkUpdateVersion(apkResult.version || "Yeni");
        setMandatoryApkUpdate(true);
        return `Yeni APK sürümü (${apkResult.version}) bulundu! Güncelleme ekranı açılıyor.`;
      }
    } catch {
      // Continue to GitHub OTA check even if APK check fails
    }
    if (__DEV__ || !isGitHubOtaSupported()) {
      return "Geliştirme modunda veya eski APK sürümünde GitHub OTA kapalıdır.";
    }
    try {
      const result = await checkGitHubOtaUpdate();
      if (result.isAvailable && result.manifest) {
        pendingOtaManifestRef.current = result.manifest;
        setOtaReleaseNotes((result.manifest.message || "").trim());
        setUpdateAvailable(true);
        setUpdateDismissed(false);
        setMandatoryOtaUpdate(true);
        setMandatoryUpdateError("");
        return "Yeni güncelleme bulundu! Güncelleme ekranı açılıyor.";
      }
      return "Uygulama zaten güncel.";
    } catch {
      return "Güncelleme kontrol edilemedi. İnternet bağlantını kontrol et.";
    }
  }

  useEffect(() => {
    if (!playbackSource) {
      clearStartupWatchdog();
      clearLiveFailoverTimer();
      liveHadPlayedRef.current = false;
      liveReconnectCountRef.current = 0;
      fallbackTypesRef.current = [];
      triedSourceUrlsRef.current.clear();
      triedUaFlipUrlsRef.current.clear();
      pendingResumeSeekRef.current = null;
      try {
        player.pause();
      } catch {
        // Ignore if player released
      }
      setIsBuffering(false);
      setPlayerError("");
      setPlayerStatusHint("");
      currentTimeRef.current = 0;
      durationRef.current = 0;
      setManualFullscreen(false);
      return;
    }

    // Resolving placeholder: clear previous video frame immediately and show blurred backdrop
    if (!playbackSource.url) {
      clearStartupWatchdog();
      clearLiveFailoverTimer();
      fallbackTypesRef.current = [];
      try {
        player.pause();
        player.replace(null);
      } catch {
        // Ignore if player released
      }
      setPlayerError("");
      setIsBuffering(true);
      currentTimeRef.current = 0;
      durationRef.current = 0;
      return;
    }

    const unsupportedProto = isUnsupportedProtocolUrl(playbackSource.url);
    if (unsupportedProto) {
      clearStartupWatchdog();
      clearLiveFailoverTimer();
      setIsBuffering(false);
      setPlayerStatusHint("");
      setPlayerError(
        `${unsupportedProto} protokolü dahili oynatıcıda desteklenmiyor. Başka bir kaynak seçebilirsin.`
      );
      return;
    }

    pendingResumeSeekRef.current =
      playbackSource.resumeAtSeconds && playbackSource.resumeAtSeconds > 5
        ? playbackSource.resumeAtSeconds
        : null;

    let cancelled = false;
    const cachedType = getCachedStreamContentType(playbackSource.url);
    const initialType =
      playbackSource.contentType ||
      cachedType ||
      inferInitialContentType(playbackSource.url, playbackSource.isM3u8);

    setPlayerError("");
    setPlayerStatusHint("");
    currentTimeRef.current = 0;
    durationRef.current = 0;
    setIsBuffering(true);

    const startWithType = (resolvedType: StreamContentType) => {
      if (cancelled) return;
      fallbackTypesRef.current = getFallbackContentTypes(resolvedType);
      try {
        loadStreamWithType(playbackSource, resolvedType);
      } catch (err) {
        clearStartupWatchdog();
        setIsBuffering(false);
        setPlayerError(err instanceof Error ? err.message : "Yayın başlatılamadı.");
      }
    };

    if (initialType === "auto") {
      const sniffTimeoutMs = playbackSource.isLive
        ? isTvLayoutRef.current
          ? 450
          : 600
        : isTvLayoutRef.current
          ? 800
          : 1200;
      void sniffStreamContentType(
        playbackSource.url,
        playbackSource.headers,
        sniffTimeoutMs,
        playbackSource.isLive
      ).then(sniffedType => {
        startWithType(sniffedType);
      });
    } else {
      startWithType(initialType);
    }

    return () => {
      cancelled = true;
      clearStartupWatchdog();
      clearLiveFailoverTimer();
      try {
        player.pause();
      } catch {
        // Ignore on unmount
      }
    };
  }, [player, playbackSource, loadStreamWithType, clearStartupWatchdog, clearLiveFailoverTimer]);

  // Configurable freeze / black-screen watchdog (default 10s for Live TV, 5s for VOD):
  // 1) currentTime stall (all streams, OTA + APK)
  // 2) missing onFirstFrameRender after readyToPlay (black screen even when audio/time ticks)
  // 3) native 32x18 BeqTvFrameMonitor identical-frame / black-screen detector (live streams on new APK)
  useEffect(() => {
    const activeUrl = playbackSource?.url;
    if (!activeUrl || playerError) {
      stopNativeFrameMonitor();
      return;
    }

    const getWaitThresholdMs = (isLiveLike: boolean) =>
      isLiveLike
        ? Math.max(5, settingsRef.current.liveFailoverTimeoutSeconds || 10) * 1000
        : Math.max(5, settingsRef.current.autoSourceSwitchTimeoutSeconds || 10) * 1000;

    const triggerFailover = (reasonLabel: string) => {
      const activeSrc = playbackSourceRef.current;
      if (!activeSrc || activeSrc.url !== activeUrl) return;
      if (liveFailoverTimerRef.current) return;
      if (freezeTriggeredForUrlRef.current === activeUrl) return;

      freezeTriggeredForUrlRef.current = activeUrl;
      clearStartupWatchdog();
      stopNativeFrameMonitor();

      const isLiveLike = Boolean(activeSrc.isLive || detectedLiveStreamRef.current);
      const secLabel = Math.round(getWaitThresholdMs(isLiveLike) / 1000);

      const list = availableSourcesRef.current;
      const nextIdx = list.findIndex(
        s => s.url !== activeUrl && !triedSourceUrlsRef.current.has(s.url)
      );
      if (nextIdx >= 0) {
        triedSourceUrlsRef.current.add(activeUrl);
        setFailedSourceUrls(prev =>
          prev.includes(activeUrl) ? prev : [...prev, activeUrl]
        );
        const nextSrc = list[nextIdx];
        liveHadPlayedRef.current = false;
        liveReconnectCountRef.current = 0;
        setPlayerStatusHint(
          `${reasonLabel} (${secLabel} sn), yeni kaynağa geçiliyor (${triedSourceUrlsRef.current.size + 1}/${list.length})…`
        );
        setIsBuffering(true);
        setPlayerError("");
        setPlaybackSource({ ...nextSrc });
        return;
      }

      if (isLiveLike && liveReconnectCountRef.current < 2) {
        liveReconnectCountRef.current += 1;
        liveHadPlayedRef.current = false;
        const retryType =
          activeSrc.contentType ||
          getCachedStreamContentType(activeSrc.url) ||
          inferInitialContentType(activeSrc.url, activeSrc.isM3u8);
        setPlayerStatusHint(
          `${reasonLabel}, yayına yeniden bağlanılıyor (${liveReconnectCountRef.current}/2)…`
        );
        setIsBuffering(true);
        setPlayerError("");
        try {
          loadStreamWithType(activeSrc, retryType, activeUaModeRef.current);
        } catch {
          setIsBuffering(false);
          setPlayerStatusHint("");
          setPlayerError(`${reasonLabel}. Başka bir kaynak seçebilirsin.`);
        }
        return;
      }

      setIsBuffering(false);
      setPlayerStatusHint("");
      setPlayerError(`${reasonLabel} (${secLabel} sn). Başka bir kaynak seçebilirsin.`);
    };

    // Native PixelCopy frame monitor is only used on real Android TV hardware.
    // On phones & Windows 11 WSA (including spoofed Magisk WSA), JS currentTime + firstFrame
    // stall detection handles live failover cleanly without risking D3D11/ANGLE PixelCopy freezes.
    const nativeSupported = Platform.isTV && !isWsaOrEmulatorDevice() && isNativeFrameMonitorSupported();
    let nativeRunning = false;
    const unsubNative = nativeSupported
      ? subscribeFrozenFrame(event => {
          const isPausedByUser =
            isPlayerPausedRef.current && player.status === "readyToPlay";
          if (isPausedByUser) return;
          // Vertical videos have black sidebars (pillarboxing) that can skew average luma;
          // short VOD clips (<120s) should also never trigger live black-screen failover.
          if (
            event.reason === "black" &&
            (isVideoPortraitRef.current ||
              (!playbackSourceRef.current?.isLive &&
                durationRef.current > 0 &&
                durationRef.current <= 120))
          ) {
            return;
          }
          triggerFailover(
            event.reason === "black"
              ? "Yayın siyah ekranda kaldı"
              : "Görüntü sabit/donmuş kaldı"
          );
        })
      : () => {};

    const syncNativeMonitor = () => {
      if (!nativeSupported) return;
      const activeSrc = playbackSourceRef.current;
      const isLiveLike = Boolean(activeSrc && (activeSrc.isLive || detectedLiveStreamRef.current));
      const isPausedByUser =
        isPlayerPausedRef.current && player.status === "readyToPlay";
      const shouldRun = Boolean(
        isLiveLike &&
          settingsRef.current.liveFailoverEnabled &&
          !isPausedByUser &&
          !isVideoPortraitRef.current &&
          firstFrameRenderedRef.current &&
          freezeTriggeredForUrlRef.current !== activeUrl
      );
      if (shouldRun && !nativeRunning) {
        nativeRunning = startNativeFrameMonitor(2000, getWaitThresholdMs(true));
      } else if (!shouldRun && nativeRunning) {
        stopNativeFrameMonitor();
        nativeRunning = false;
      }
    };

    const timerId = setInterval(() => {
      if (AppState.currentState !== "active") {
        lastPlaybackProgressAtRef.current = Date.now();
        return;
      }
      const activeSrc = playbackSourceRef.current;
      if (!activeSrc || activeSrc.url !== activeUrl) return;
      if (liveFailoverTimerRef.current) return;
      if (freezeTriggeredForUrlRef.current === activeUrl) return;

      const isLiveLike = Boolean(activeSrc.isLive || detectedLiveStreamRef.current);
      if (isLiveLike && !settingsRef.current.liveFailoverEnabled) return;
      if (!isLiveLike && !settingsRef.current.autoSourceSwitch) return;

      const isPausedByUser =
        isPlayerPausedRef.current && player.status === "readyToPlay";
      if (isPausedByUser || (!isLiveLike && player.status === "loading")) {
        lastPlaybackProgressAtRef.current = Date.now();
        if (firstFrameWaitStartedAtRef.current > 0 && !firstFrameRenderedRef.current) {
          firstFrameWaitStartedAtRef.current = Date.now();
        }
        syncNativeMonitor();
        return;
      }

      syncNativeMonitor();

      const waitThresholdMs = getWaitThresholdMs(isLiveLike);

      // True black-screen check: never flag vertical videos, short VODs (<90s),
      // or VOD streams whose currentTime is actively advancing (some Android decoders skip onFirstFrameRender).
      const isShortVod = !isLiveLike && durationRef.current > 0 && durationRef.current <= 90;
      const isAdvancingVod =
        !isLiveLike && (hasVideoFrameProgressRef.current || (player.currentTime || 0) > 0.3);
      if (
        !isVideoPortraitRef.current &&
        !isShortVod &&
        !isAdvancingVod &&
        !firstFrameRenderedRef.current &&
        firstFrameWaitStartedAtRef.current > 0 &&
        Date.now() - firstFrameWaitStartedAtRef.current >= waitThresholdMs
      ) {
        triggerFailover("Yayın siyah ekranda kaldı");
        return;
      }

      if (lastPlaybackProgressAtRef.current <= 0) return;
      const stalledMs = Date.now() - lastPlaybackProgressAtRef.current;
      if (stalledMs < waitThresholdMs) return;

      triggerFailover("Yayın dondu / siyah ekran");
    }, 1000);

    return () => {
      clearInterval(timerId);
      unsubNative();
      stopNativeFrameMonitor();
    };
  }, [
    player,
    playbackSource?.url,
    playerError,
    settings.liveFailoverTimeoutSeconds,
    clearStartupWatchdog,
    loadStreamWithType
  ]);

  const favoriteChannelUrls = useMemo(
    () => libraryState.favoriteChannels.map(c => c.url),
    [libraryState.favoriteChannels]
  );

  const categories = useMemo(() => {
    const base = Array.from(new Set(channels.map(channel => channel.category)));
    return favoriteChannelUrls.length > 0
      ? ["Tümü", "Favoriler", ...base]
      : ["Tümü", ...base];
  }, [channels, favoriteChannelUrls.length]);

  // Yazarken arama kutusu takılmasın diye liste süzme işi ertelenir.
  const deferredSearch = React.useDeferredValue(search);

  const filteredChannels = useMemo(() => {
    const tokens = tokenizeSearchQuery(deferredSearch);
    const favSet = new Set(favoriteChannelUrls);
    return channels.filter(
      channel =>
        (selectedCategory === "Tümü" ||
          (selectedCategory === "Favoriler"
            ? favSet.has(channel.url)
            : channel.category === selectedCategory)) &&
        (tokens.length === 0 || matchesSearchQuery(channel.name, deferredSearch, tokens))
    );
  }, [channels, favoriteChannelUrls, deferredSearch, selectedCategory]);

  async function persistCloudStream(
    nextRepos: CloudStreamRepo[],
    nextPlugins: InstalledPlugin[]
  ) {
    reposRef.current = nextRepos;
    installedPluginsRef.current = nextPlugins;
    setRepos(nextRepos);
    setInstalledPlugins(nextPlugins);
    defaultReposSeededRef.current = true;
    await saveCloudStreamState({
      repos: nextRepos,
      installedPlugins: nextPlugins,
      defaultReposSeeded: true
    });
  }

  async function persistPlaylists(nextPlaylists: SavedPlaylist[]) {
    setPlaylists(nextPlaylists);
    await savePlaylists(nextPlaylists);
  }

  async function loadPlaylist(candidateUrl = playlistUrl) {
    const value = candidateUrl.trim();
    if (!value) {
      setLiveError("Önce M3U bağlantısı gir.");
      return;
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(value);
    } catch {
      setLiveError("Geçerli bir HTTPS M3U bağlantısı gir.");
      return;
    }

    if (parsedUrl.protocol !== "https:") {
      setLiveError("Güvenlik için kanal listesi bağlantısı HTTPS olmalı.");
      return;
    }

    Keyboard.dismiss();
    setLoading(true);
    setLiveError("");
    setLiveNotice("");

    try {
      const response = await fetch(parsedUrl.toString(), {
        headers: { Accept: "application/x-mpegURL, application/vnd.apple.mpegurl, text/plain, */*" }
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const parsedChannels = parseM3U(await response.text());
      if (parsedChannels.length === 0) {
        throw new Error("Kanal listesinde geçerli M3U kanalı bulunamadı.");
      }

      const id = `pl-${Date.now()}`;
      const label = playlistName.trim() || parsedUrl.hostname;
      const prefixed = prefixPlaylistChannels(id, parsedChannels);
      const newPlaylist: SavedPlaylist = {
        id,
        name: label,
        sourceType: "url",
        url: parsedUrl.toString(),
        enabled: true,
        channels: prefixed,
        updatedAt: new Date().toISOString()
      };

      const nextPlaylists = [newPlaylist, ...playlists];
      await persistPlaylists(nextPlaylists);
      setPlaylistName("");
      setPlaylistUrl("");
      setSelectedCategory("Tümü");
      setSearch("");
      setShowPlaylistForm(false);
      setLiveNotice(`${label}: ${parsedChannels.length} kanal eklendi.`);
      void preloadChannelLogos(prefixed, entries => {
        void savePersistedLogoCache(entries);
      });
    } catch (loadError) {
      setLiveError(
        loadError instanceof Error && loadError.message.startsWith("HTTP ")
          ? `Kanal listesi alınamadı (${loadError.message}).`
          : loadError instanceof Error && loadError.message.includes("geçerli M3U")
            ? loadError.message
            : "Kanal listesi alınamadı. Bağlantıyı ve internet erişimini kontrol et."
      );
    } finally {
      setLoading(false);
    }
  }

  async function chooseLocalPlaylist() {
    Keyboard.dismiss();
    setLoading(true);
    setLiveError("");
    setLiveNotice("");

    try {
      const result = await ExpoFile.pickFileAsync({ mimeTypes: "*/*" });
      if (result.canceled) return;

      const file = result.result;
      if (file.size > 10 * 1024 * 1024) {
        setLiveError("M3U dosyası 10 MB sınırını aşıyor.");
        return;
      }

      const contents = await file.text();
      const parsedChannels = parseM3U(contents);
      if (parsedChannels.length === 0) {
        setLiveError("Dosyada geçerli M3U kanalı bulunamadı.");
        return;
      }

      const id = `pl-${Date.now()}`;
      const label = playlistName.trim() || file.name.replace(/\.(m3u8?|txt)$/i, "");
      const prefixed = prefixPlaylistChannels(id, parsedChannels);
      const newPlaylist: SavedPlaylist = {
        id,
        name: label,
        sourceType: "local",
        enabled: true,
        channels: prefixed,
        updatedAt: new Date().toISOString()
      };

      const nextPlaylists = [newPlaylist, ...playlists];
      await persistPlaylists(nextPlaylists);
      setPlaylistName("");
      setPlaylistUrl("");
      setSelectedCategory("Tümü");
      setSearch("");
      setShowPlaylistForm(false);
      setLiveNotice(`${label}: ${parsedChannels.length} kanal eklendi.`);
      void preloadChannelLogos(prefixed, entries => {
        void savePersistedLogoCache(entries);
      });
    } catch {
      setLiveError("Dosya seçilemedi veya okunamadı.");
    } finally {
      setLoading(false);
    }
  }

  function handleTogglePlaylist(playlistId: string) {
    const target = playlists.find(pl => pl.id === playlistId);
    if (isBuiltInPlaylist(target)) return;
    const nextPlaylists = playlists.map(pl =>
      pl.id === playlistId ? { ...pl, enabled: !pl.enabled } : pl
    );
    void persistPlaylists(nextPlaylists);
    setSelectedCategory("Tümü");
  }

  function handleRemovePlaylist(playlistId: string) {
    const target = playlists.find(pl => pl.id === playlistId);
    if (isBuiltInPlaylist(target)) return;
    const nextPlaylists = playlists.filter(pl => pl.id !== playlistId);
    void persistPlaylists(nextPlaylists);
    if (nextPlaylists.filter(pl => pl.enabled).length === 0 && playbackSource?.isLive) {
      setPlaybackSource(null);
    }
    setLiveNotice("Liste kaldırıldı.");
  }

  async function handleSavePlaylistEdit(
    playlistId: string,
    rawName: string,
    rawUrl?: string
  ) {
    const target = playlists.find(pl => pl.id === playlistId);
    if (!target) return;

    const trimmedName = rawName.trim();
    if (!trimmedName) {
      setEditError("Liste adı boş olamaz.");
      return;
    }

    let nextUrl = target.url;
    let nextChannels = target.channels;

    if (target.sourceType === "url" && rawUrl !== undefined) {
      const candidate = rawUrl.trim();
      let parsed: URL;
      try {
        parsed = new URL(candidate);
      } catch {
        setEditError("Geçerli bir HTTPS M3U bağlantısı gir.");
        return;
      }
      if (parsed.protocol !== "https:") {
        setEditError("Güvenlik için bağlantı HTTPS olmalı.");
        return;
      }
      nextUrl = parsed.toString();

      if (nextUrl !== target.url) {
        setEditSaving(true);
        setEditError("");
        try {
          const response = await fetch(nextUrl, {
            headers: {
              Accept: "application/x-mpegURL, application/vnd.apple.mpegurl, text/plain, */*"
            }
          });
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const parsedChannels = parseM3U(await response.text());
          if (parsedChannels.length === 0) {
            throw new Error("Kanal listesinde geçerli M3U kanalı bulunamadı.");
          }
          nextChannels = prefixPlaylistChannels(target.id, parsedChannels);
        } catch (err) {
          setEditError(
            err instanceof Error ? err.message : "Yeni M3U bağlantısı yüklenemedi."
          );
          setEditSaving(false);
          return;
        } finally {
          setEditSaving(false);
        }
      }
    }

    const nextPlaylists = playlists.map(pl =>
      pl.id === playlistId
        ? {
            ...pl,
            name: trimmedName,
            url: nextUrl,
            channels: nextChannels,
            updatedAt: new Date().toISOString()
          }
        : pl
    );

    await persistPlaylists(nextPlaylists);
    setEditingPlaylist(null);
    setEditError("");
    setLiveNotice(`${trimmedName} güncellendi.`);
  }

  async function removeAllPlaylists() {
    try {
      await SecureStore.deleteItemAsync(PLAYLIST_KEY);
      if (LOCAL_PLAYLIST_FILE.exists) LOCAL_PLAYLIST_FILE.delete();
      const builtInOnly = playlists.filter(pl => pl.id === DEFAULT_GITHUB_PLAYLIST_ID);
      await persistPlaylists(builtInOnly);
      if (builtInOnly.length === 0 && playbackSource?.isLive) {
        setPlaybackSource(null);
      }
    } catch {
      setLiveError("Kayıtlı kaynaklar kaldırılamadı.");
      return;
    }

    setPlaylistUrl("");
    setLiveNotice("");
    setLiveError("");
  }

  async function handleAddRepo(rawUrl: string) {
    setPluginBusy(true);
    setPluginError("");
    setPluginNotice("");
    try {
      const addedList = await fetchCloudStreamRepos(rawUrl);
      const nextRepos = deduplicateRepos([...addedList, ...reposRef.current]);
      await persistCloudStream(nextRepos, installedPluginsRef.current);
      setPreferredRepoId(addedList[0]?.id || null);
      const totalPlugins = addedList.reduce((acc, r) => acc + r.plugins.length, 0);
      setPluginNotice(
        addedList.length > 1
          ? `${addedList.length} repo eklendi (toplam ${totalPlugins} eklenti).`
          : `${addedList[0].name} eklendi (${addedList[0].plugins.length} eklenti).`
      );
    } catch (err) {
      setPluginError(err instanceof Error ? err.message : "Repo eklenemedi.");
      throw err;
    } finally {
      setPluginBusy(false);
    }
  }

  async function handleRefreshRepo(repo: CloudStreamRepo) {
    setPluginBusy(true);
    setPluginError("");
    setPluginNotice("");
    try {
      const updated = await fetchCloudStreamRepo(repo.url);
      const nextRepos = reposRef.current.map(r => (r.id === repo.id ? { ...updated, id: repo.id } : r));
      await persistCloudStream(nextRepos, installedPluginsRef.current);
      setPluginNotice(`${updated.name} güncellendi (${updated.plugins.length} eklenti).`);
    } catch (err) {
      setPluginError(err instanceof Error ? err.message : "Repo güncellenemedi.");
    } finally {
      setPluginBusy(false);
    }
  }

  function handleRemoveRepo(repoId: string) {
    const currentRepos = reposRef.current;
    const currentPlugins = installedPluginsRef.current;
    const targetRepo = currentRepos.find(r => r.id === repoId);
    const nextRepos = currentRepos.filter(r => r.id !== repoId);

    if (!targetRepo) {
      void persistCloudStream(nextRepos, currentPlugins);
      setPluginNotice("Repo kaldırıldı.");
      return;
    }

    const removedPlugins = currentPlugins.filter(p =>
      doesPluginBelongToRepo(p, targetRepo)
    );
    const nextPlugins = currentPlugins.filter(
      p => !doesPluginBelongToRepo(p, targetRepo)
    );

    const removedBaseIds = new Set<string>();
    for (const p of removedPlugins) {
      if (p.runtimeType === "cs3-dex") {
        removedBaseIds.add(p.id.split("::")[0]);
      }
    }
    for (const baseId of removedBaseIds) {
      void removeNativeCs3(baseId);
    }

    if (
      activePluginId &&
      !nextPlugins.some(p => p.id === activePluginId)
    ) {
      const fallback = nextPlugins.find(
        p =>
          p.enabled &&
          p.hasMainApi !== false &&
          (p.runtimeType === "js-provider" ||
            (isNativeCs3Supported() && p.runtimeType === "cs3-dex"))
      );
      setActivePluginId(fallback ? fallback.id : null);
    }

    void persistCloudStream(nextRepos, nextPlugins);
    setPluginNotice(
      removedBaseIds.size > 0 || removedPlugins.length > 0
        ? `${targetRepo.name} ve altındaki ${Math.max(removedBaseIds.size, removedPlugins.length)} kurulu eklenti kaldırıldı.`
        : `${targetRepo.name} kaldırıldı.`
    );
  }

  async function handleAddJsProviderUrl(rawUrl: string) {
    setPluginBusy(true);
    setPluginError("");
    setPluginNotice("");
    try {
      const normalizedUrl = normalizeRepoUrl(rawUrl);
      const response = await fetch(normalizedUrl, {
        headers: { Accept: "application/javascript, application/json, text/plain, */*" }
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const scriptText = await response.text();
      const trimmed = scriptText.trim();
      const host = new URL(normalizedUrl).hostname;

      // Support Nuvio plugin repository manifest.json directly!
      if (trimmed.startsWith("{")) {
        try {
          const parsedJson = JSON.parse(trimmed) as unknown;
          const nuvioRepo = parseNuvioManifest(parsedJson, normalizedUrl);
          if (nuvioRepo) {
            const nowIso = new Date().toISOString();
            const newEntries: InstalledPlugin[] = nuvioRepo.plugins
              .filter(p => p.status !== 0)
              .map(p => ({
                ...p,
                installedAt: nowIso,
                enabled: true,
                repoName: nuvioRepo.name,
                repoId: nuvioRepo.id,
                repoUrl: nuvioRepo.url,
                hasMainApi: true
              }));
            const nextRepos = deduplicateRepos([nuvioRepo, ...repos]);
            const nextPlugins = [
              ...newEntries,
              ...installedPlugins.filter(
                p =>
                  p.repoId !== nuvioRepo.id &&
                  !newEntries.some(np => np.url === p.url)
              )
            ];
            await persistCloudStream(nextRepos, nextPlugins);
            setPreferredRepoId(nuvioRepo.id);
            if (newEntries[0]) {
              setActivePluginId(newEntries[0].id);
            }
            setPluginNotice(
              `${nuvioRepo.name} eklendi (${newEntries.length} Nuvio JS sağlayıcı kurulu ve Film ve Diziler'de hazır).`
            );
            return;
          }
        } catch (jsonErr) {
          if (jsonErr instanceof Error && jsonErr.message.includes("Nuvio")) {
            throw jsonErr;
          }
          // Fall through to compileJsProvider for other JSON / JS formats
        }
      }

      const compiled = compileJsProvider(scriptText, host, normalizedUrl);
      const newPlugin: InstalledPlugin = {
        id: `js-${Date.now()}`,
        name: compiled.name || host,
        internalName: compiled.name || host,
        description: `Doğrudan eklenen JS / Nuvio / Stremio sağlayıcı (${host})`,
        url: normalizedUrl,
        version: 1,
        apiVersion: 1,
        status: 1,
        language: compiled.lang,
        authors: [host],
        tvTypes: compiled.supportedTypes || ["Movie", "TvSeries"],
        repositoryUrl: normalizedUrl,
        runtimeType: "js-provider",
        installedAt: new Date().toISOString(),
        enabled: true,
        repoName: "Özel JS",
        hasMainApi: true
      };

      const nextPlugins = [
        newPlugin,
        ...installedPlugins.filter(p => p.url !== normalizedUrl)
      ];
      await persistCloudStream(repos, nextPlugins);
      setActivePluginId(newPlugin.id);
      setPluginNotice(
        `${newPlugin.name} yüklendi. "Özel JS Sağlayıcılar" altında ve Film ve Diziler sekmesinde hazır.`
      );
    } catch (err) {
      setPluginError(err instanceof Error ? err.message : "JS/Nuvio sağlayıcı eklenemedi.");
    } finally {
      setPluginBusy(false);
    }
  }

  async function handleInstallPlugin(
    plugin: CloudStreamPluginEntry,
    repoName: string,
    parentRepo?: CloudStreamRepo
  ) {
    setPluginBusy(true);
    setPluginError("");
    setPluginNotice("");
    try {
      let hasMainApi = true;
      let addedRepoCount = 0;
      let firstNewRepoId: string | null = null;
      let updatedRepos = repos;
      const baseId = plugin.id.split("::")[0];
      const nowIso = new Date().toISOString();
      let newEntries: InstalledPlugin[] = [];

      if (plugin.runtimeType === "cs3-dex") {
        const installResult = await installNativeCs3(baseId, plugin.url);
        hasMainApi = installResult.hasMainApi !== false;

        // Collect sub-repositories from both native RepositoryManager AND pure-TS .cs3 / repos-db discovery
        const candidateSubRepoUrls: string[] = [];
        if (installResult.addedRepos?.length) {
          for (const r of installResult.addedRepos) {
            if (r.url) candidateSubRepoUrls.push(r.url);
          }
        }
        const isBulkRepoPlugin =
          !hasMainApi ||
          plugin.tvTypes.some(t => t.toLowerCase() === "others") ||
          plugin.internalName.toLowerCase().includes("mega");

        if (isBulkRepoPlugin) {
          const jsDiscovered = await discoverSubRepoUrlsForPlugin(plugin);
          for (const u of jsDiscovered) {
            candidateSubRepoUrls.push(u);
          }
        }

        if (candidateSubRepoUrls.length > 0) {
          const existingRepoKeys = new Set(
            updatedRepos.map(r => canonicalRepoIdentity(r.url))
          );
          const uniqueToFetch: string[] = [];
          for (const u of candidateSubRepoUrls) {
            const key = canonicalRepoIdentity(u);
            if (key && !existingRepoKeys.has(key)) {
              existingRepoKeys.add(key);
              uniqueToFetch.push(u);
            }
          }

          if (uniqueToFetch.length > 0) {
            const settled = await Promise.allSettled(
              uniqueToFetch.map(u => fetchCloudStreamRepo(u))
            );
            const validNewRepos = settled
              .filter(
                (r): r is PromiseFulfilledResult<CloudStreamRepo> =>
                  r.status === "fulfilled"
              )
              .map(r => r.value);

            if (validNewRepos.length > 0) {
              const dedupedNew = deduplicateRepos(validNewRepos);
              addedRepoCount = dedupedNew.length;
              firstNewRepoId = dedupedNew[0]?.id || null;
              updatedRepos = deduplicateRepos([...updatedRepos, ...dedupedNew]);
            }
          }
        }

        const allProviders = installResult.providers || [];
        const mainPageProviders = allProviders.filter(p => p.hasMainPage);
        const userProviders =
          mainPageProviders.length > 1
            ? mainPageProviders
            : allProviders.slice(0, 1);

        if (userProviders.length > 1) {
          newEntries = userProviders.map((prov, idx) => ({
            ...plugin,
            id: idx === 0 ? baseId : `${baseId}::${prov.name}`,
            name: prov.name || plugin.name,
            language: prov.lang || plugin.language,
            tvTypes: prov.tvTypes?.length ? prov.tvTypes : plugin.tvTypes,
            installedAt: nowIso,
            enabled: true,
            repoName,
            repoId: parentRepo?.id,
            repoUrl: parentRepo?.url || plugin.repositoryUrl,
            hasMainApi: true
          }));
        }
      }

      if (newEntries.length === 0) {
        newEntries = [
          {
            ...plugin,
            id: baseId,
            installedAt: nowIso,
            enabled: true,
            repoName,
            repoId: parentRepo?.id,
            repoUrl: parentRepo?.url || plugin.repositoryUrl,
            hasMainApi
          }
        ];
      }

      // Clean up any legacy duplicate IDs pointing to the same .cs3 URL
      for (const existing of installedPlugins) {
        if (isSamePlugin(existing, plugin)) {
          const oldBase = existing.id.split("::")[0];
          if (oldBase !== baseId && existing.runtimeType === "cs3-dex") {
            void removeNativeCs3(oldBase);
          }
        }
      }

      const nextPlugins = [
        ...newEntries,
        ...installedPlugins.filter(
          p =>
            !isSamePlugin(p, plugin) &&
            p.id !== baseId &&
            !p.id.startsWith(`${baseId}::`)
        )
      ];
      await persistCloudStream(updatedRepos, nextPlugins);
      if (firstNewRepoId) {
        setPreferredRepoId(firstNewRepoId);
      }
      if (hasMainApi) {
        setActivePluginId(newEntries[0].id);
      }
      setPluginNotice(
        addedRepoCount > 0
          ? `${plugin.name}: ${addedRepoCount} alt repo eklendi! Yukarıdaki Repolar listesinden seçebilirsin.`
          : !hasMainApi
            ? `${plugin.name} çalıştırıldı (tüm alt repolar zaten ekli).`
            : newEntries.length > 1
              ? `${plugin.name} yüklendi (${newEntries.length} sağlayıcı hazır).`
              : `${plugin.name} yüklendi.`
      );
    } catch (err) {
      setPluginError(err instanceof Error ? err.message : "Eklenti yüklenemedi.");
    } finally {
      setPluginBusy(false);
    }
  }

  function handleUninstallPlugin(pluginId: string, pluginUrl?: string) {
    const baseId = pluginId.split("::")[0];
    const repoMatch = repos
      .flatMap(r => r.plugins)
      .find(rp => rp.id === pluginId || rp.id.split("::")[0] === baseId);
    const effectiveUrl =
      pluginUrl ||
      installedPlugins.find(p => p.id === pluginId || p.id.split("::")[0] === baseId)?.url ||
      repoMatch?.url;

    const probe = { id: baseId, url: effectiveUrl };
    const toRemove = installedPlugins.filter(
      p =>
        p.id === baseId ||
        p.id.startsWith(`${baseId}::`) ||
        isSamePlugin(p, probe)
    );

    const nativeIds = new Set<string>([baseId]);
    for (const p of toRemove) {
      if (p.runtimeType === "cs3-dex") {
        nativeIds.add(p.id.split("::")[0]);
      }
    }
    for (const nid of nativeIds) {
      void removeNativeCs3(nid);
    }

    const nextPlugins = installedPlugins.filter(
      p =>
        p.id !== baseId &&
        !p.id.startsWith(`${baseId}::`) &&
        !isSamePlugin(p, probe)
    );
    void persistCloudStream(repos, nextPlugins);

    if (
      activePluginId &&
      !nextPlugins.some(p => p.id === activePluginId)
    ) {
      const fallback = nextPlugins.find(
        p =>
          p.enabled &&
          p.hasMainApi !== false &&
          (p.runtimeType === "js-provider" ||
            (isNativeCs3Supported() && p.runtimeType === "cs3-dex"))
      );
      setActivePluginId(fallback ? fallback.id : null);
    }
    setPluginNotice("Eklenti kaldırıldı.");
  }

  function handlePlayChannel(channel: Channel) {
    void SecureStore.setItemAsync(LAST_LIVE_CHANNEL_KEY, channel.id).catch(() => {});
    const src: PlaybackSource = {
      id: channel.id,
      title: channel.name,
      subtitle: channel.category,
      url: channel.url,
      isLive: true
    };
    if (connectedPeerRef.current && castToRemoteRef.current) {
      handleSendPeerCommand({ action: "play_source", source: src });
      return;
    }
    const raceId = (sourceRaceIdRef.current += 1);
    clearStartupWatchdog();
    clearLiveFailoverTimer();
    liveHadPlayedRef.current = false;
    liveReconnectCountRef.current = 0;
    triedSourceUrlsRef.current.clear();
    setFailedSourceUrls([]);
    setIsPip(false);
    setAvailableSources([]);
    setPlaybackSource(src);
    setManualFullscreen(true);

    // Resolve backup channel entries off the tap critical path so Android TV opens instantaneously
    setTimeout(() => {
      if (sourceRaceIdRef.current !== raceId) return;
      const matchingBackups = findMatchingChannelBackups(channel, channels);
      if (matchingBackups.length <= 1) return;
      const backupSources: PlaybackSource[] = matchingBackups.map((ch, idx) => ({
        id: ch.id,
        title: ch.name,
        subtitle: ch.category,
        serverName: idx === 0 ? "Ana Kaynak" : `Yedek ${idx}`,
        url: ch.url,
        isLive: true
      }));
      setAvailableSources(backupSources);
    }, 0);
  }

  function handleUpdateSettings(patch: Partial<AppSettings>) {
    const next = { ...settings, ...patch };
    setSettings(next);
    if (patch.autoResolveLogos !== undefined) {
      setAutoResolveLogos(patch.autoResolveLogos);
    }
    void saveAppSettings(next);
  }

  function handleClearCloudStreamCache() {
    for (const p of installedPlugins) {
      if (p.runtimeType === "cs3-dex") {
        void removeNativeCs3(p.id.split("::")[0]);
      }
    }
    episodeLinksCacheRef.current.clear();
    setActivePluginId(null);
    setPreferredRepoId(null);
    void persistCloudStream([], []);
  }

  function handleResumeHistory(item: WatchHistoryItem) {
    triedSourceUrlsRef.current.clear();
    reextractedResumeKeyRef.current = null;
    setFailedSourceUrls([]);
    setIsPip(false);
    lastSavedAtRef.current = 0;
    const resumedSource: PlaybackSource = {
      id: item.id,
      title: item.title,
      subtitle: item.subtitle,
      url: item.url,
      isLive: false,
      isM3u8: item.isM3u8,
      quality: item.quality,
      serverName: item.serverName,
      headers: item.headers,
      posterUrl: item.posterUrl,
      resumeAtSeconds: item.positionSeconds,
      showTitle: item.showTitle,
      season: item.season,
      episode: item.episode,
      episodeName: item.episodeName,
      episodeData: item.episodeData,
      pluginId: item.pluginId,
      pluginName: item.pluginName,
      pluginLanguage: item.pluginLanguage,
      pluginUrl: item.pluginUrl,
      repoId: item.repoId,
      repoName: item.repoName,
      repoUrl: item.repoUrl,
      seriesUrl: item.seriesUrl
    };
    const rawSourcesList: PlaybackSource[] =
      item.sources && item.sources.length > 0
        ? item.sources
            .map(s => ({
              ...s,
              isLive: false,
              posterUrl: item.posterUrl,
              showTitle: item.showTitle,
              season: item.season,
              episode: item.episode,
              episodeName: item.episodeName,
              episodeData: item.episodeData,
              pluginId: s.pluginId ?? item.pluginId,
              pluginName: s.pluginName ?? item.pluginName,
              pluginLanguage: s.pluginLanguage ?? item.pluginLanguage,
              pluginUrl: s.pluginUrl ?? item.pluginUrl,
              repoId: s.repoId ?? item.repoId,
              repoName: s.repoName ?? item.repoName,
              repoUrl: s.repoUrl ?? item.repoUrl,
              seriesUrl: s.seriesUrl ?? item.seriesUrl
            }))
            .filter(s => isSameSeriesOrEpisodeSource(resumedSource, s))
        : [resumedSource];
    const hasExactResumed = rawSourcesList.some(s => s.url === resumedSource.url);
    const sourcesList = prioritizePreferredSource(
      hasExactResumed ? rawSourcesList : [resumedSource, ...rawSourcesList],
      {
        url: item.url,
        pluginId: item.pluginId,
        pluginName: item.pluginName,
        serverName: item.serverName,
        subtitle: item.subtitle
      }
    );
    const episodesList = item.episodes && item.episodes.length > 0 ? item.episodes : [];
    if (connectedPeerRef.current && castToRemoteRef.current) {
      handleSendPeerCommand({
        action: "play_source",
        source: resumedSource,
        availableSources: sourcesList,
        episodes: episodesList
      });
      return;
    }
    playbackSourceRef.current = resumedSource;
    activeEpisodesRef.current = episodesList;
    setAvailableSources(sourcesList);
    setActiveEpisodes(episodesList);
    setPlaybackSource(resumedSource);
    setManualFullscreen(true);

    // If a resumed series is missing its episode list or current episode, silently heal it from the exact same plugin!
    const isSeriesEntry = Boolean(item.seriesUrl && (item.showTitle || item.episodeData || typeof item.episode === "number"));
    const curEpIdx =
      episodesList.length > 0
        ? findEpisodeIndex(episodesList, {
            episodeData: item.episodeData,
            season: item.season,
            episode: item.episode,
            episodeName: item.episodeName
          })
        : -1;
    if (isSeriesEntry && (episodesList.length < 2 || curEpIdx < 0)) {
      void ensureSeriesEpisodesLoaded(resumedSource);
    }
  }

  function handleRemoveHistory(id: string) {
    const removed = watchHistoryRef.current.find(item => item.id === id);
    const removedShowKey = removed?.showTitle ? normalizeLibraryTitle(removed.showTitle) : "";
    const removedTitleKey = removed?.title ? normalizeLibraryTitle(removed.title) : "";

    const next = watchHistoryRef.current.filter(item => {
      if (item.id === id) return false;
      if (removedShowKey && item.showTitle && normalizeLibraryTitle(item.showTitle) === removedShowKey) {
        return false;
      }
      if (!removedShowKey && removedTitleKey && !item.showTitle && normalizeLibraryTitle(item.title) === removedTitleKey) {
        return false;
      }
      return true;
    });
    watchHistoryRef.current = next;
    setWatchHistory(next);
    void saveWatchHistory(next);

    if (removedShowKey) {
      const nextProgress = clearShowEpisodeProgress(
        libraryStateRef.current.episodeProgress,
        removed?.showTitle
      );
      if (nextProgress !== libraryStateRef.current.episodeProgress) {
        const nextLib: LibraryState = {
          ...libraryStateRef.current,
          episodeProgress: nextProgress
        };
        libraryStateRef.current = nextLib;
        setLibraryState(nextLib);
        void saveLibraryState(nextLib);
      }
    }
  }

  function handleToggleWatchlist(item: Omit<WatchlistItem, "id" | "addedAt">) {
    const { list } = toggleWatchlistItem(libraryStateRef.current.watchlist, item);
    const nextLib: LibraryState = { ...libraryStateRef.current, watchlist: list };
    libraryStateRef.current = nextLib;
    setLibraryState(nextLib);
    void saveLibraryState(nextLib);
  }

  function handleToggleEpisodeWatched(showTitle: string, ep: EpisodeItem) {
    const { map } = toggleEpisodeWatched(libraryStateRef.current.episodeProgress, {
      showTitle,
      episodeData: ep.data,
      season: ep.season,
      episode: ep.episode,
      episodeName: ep.name
    });
    const nextLib: LibraryState = { ...libraryStateRef.current, episodeProgress: map };
    libraryStateRef.current = nextLib;
    setLibraryState(nextLib);
    void saveLibraryState(nextLib);
  }

  function handleToggleFavoriteChannel(channel: Channel) {
    const { list } = toggleFavoriteChannel(libraryStateRef.current.favoriteChannels, {
      url: channel.url,
      name: channel.name,
      category: channel.category,
      logo: channel.logo
    });
    const nextLib: LibraryState = { ...libraryStateRef.current, favoriteChannels: list };
    libraryStateRef.current = nextLib;
    setLibraryState(nextLib);
    void saveLibraryState(nextLib);
    if (selectedCategory === "Favoriler" && list.length === 0) {
      setSelectedCategory("Tümü");
    }
  }

  function handleMoveChannel(channel: Channel, direction: -1 | 1) {
    const raw = playlists.filter(pl => pl.enabled).flatMap(pl => pl.channels);
    const next = moveChannelInOrder(raw, channelOrderRef.current, channel.url, direction);
    channelOrderRef.current = next;
    setChannelOrder(next);
    void saveChannelOrder(next);
  }

  function handleMoveChannelTo(fromUrl: string, toUrl: string) {
    const raw = playlists.filter(pl => pl.enabled).flatMap(pl => pl.channels);
    const next = placeChannelAt(raw, channelOrderRef.current, fromUrl, toUrl);
    channelOrderRef.current = next;
    setChannelOrder(next);
    void saveChannelOrder(next);
  }

  function handleOpenWatchlistItem(item: WatchlistItem) {
    setPendingDetailItem(item);
    setActiveScreen("discover");
  }

  function handlePlayFavoriteChannel(fav: FavoriteChannelItem) {
    const match = channels.find(c => c.url === fav.url);
    const target: Channel = match || {
      id: `fav-${fav.url}`,
      name: fav.name,
      category: fav.category || "Genel",
      url: fav.url,
      logo: fav.logo
    };
    setActiveScreen("live");
    handlePlayChannel(target);
  }

  function triggerFullRescanOrExit(reasonLabel?: string) {
    const currentSrc = playbackSourceRef.current;
    if (!currentSrc) return;
    clearRescanTimers();
    const attempt = (rescanAttemptCountRef.current += 1);
    if (attempt > 3) {
      setIsBuffering(false);
      setPlayerStatusHint("");
      setPlayerError("Kaynak bulunamadı, oynatıcı kapatılıyor…");
      autoExitPlayerTimerRef.current = setTimeout(() => {
        autoExitPlayerTimerRef.current = null;
        closePlayerCompletely();
      }, 1700);
      return;
    }

    const prefix = reasonLabel && /bulunamadı/i.test(reasonLabel) ? "Kaynak bulunamadı • " : "";
    setIsBuffering(true);
    setPlayerError("");
    setPlayerStatusHint(`${prefix}Kaynaklar baştan taranıyor (${attempt}/3)…`);

    rescanTimerRef.current = setTimeout(() => {
      rescanTimerRef.current = null;
      const latestSrc = playbackSourceRef.current;
      if (!latestSrc) return;
      triedSourceUrlsRef.current.clear();
      reextractedResumeKeyRef.current = null;
      setFailedSourceUrls([]);

      // 1) Series episode: trigger full fresh multi-provider scan (strictPin: false)
      if (!latestSrc.isLive && latestSrc.episodeData) {
        const matchedIdx = findEpisodeIndex(activeEpisodesRef.current, {
          episodeData: latestSrc.episodeData,
          season: latestSrc.season,
          episode: latestSrc.episode,
          episodeName: latestSrc.episodeName
        });
        const matchedEp: EpisodeItem =
          matchedIdx >= 0
            ? activeEpisodesRef.current[matchedIdx]
            : {
                name: latestSrc.episodeName || latestSrc.title,
                data: latestSrc.episodeData,
                season: latestSrc.season,
                episode: latestSrc.episode,
                posterUrl: latestSrc.posterUrl
              };
        const resumeAt = Math.max(currentTimeRef.current || 0, latestSrc.resumeAtSeconds || 0);
        if (episodeLoaderRef.current) {
          episodeLoaderRef.current(matchedEp, {
            strictPin: false,
            resumeAtSeconds: resumeAt > 5 ? resumeAt : undefined,
            showTitle: latestSrc.showTitle || latestSrc.title,
            posterUrl: matchedEp.posterUrl || latestSrc.posterUrl,
            episodes: activeEpisodesRef.current
          });
          return;
        }
        void loadEpisodeDirectly(matchedEp, false, {
          preferredPluginId: latestSrc.pluginId,
          preferredPluginName: latestSrc.pluginName,
          preferredServerName: latestSrc.serverName,
          preferredPluginUrl: latestSrc.pluginUrl,
          preferredRepoId: latestSrc.repoId,
          preferredRepoName: latestSrc.repoName,
          preferredRepoUrl: latestSrc.repoUrl,
          seriesUrl: latestSrc.seriesUrl,
          strictPin: false,
          resumeAtSeconds: resumeAt > 5 ? resumeAt : undefined
        });
        return;
      }

      // 2) Movie / multi-source list: fresh pass from first source
      const list = availableSourcesRef.current;
      if (list.length > 0) {
        const nextSrc = list[0];
        setPlaybackSource({ ...nextSrc });
        return;
      }
      if (latestSrc.url) {
        setPlaybackSource({ ...latestSrc });
        return;
      }

      // 3) No URL & no episode loader left -> advance toward exit after 3 tries
      triggerFullRescanOrExit("Oynatılabilir kaynak bulunamadı.");
    }, 1300);
  }

  // Continuously cycle through untried sources while player is open;
  // for VOD, perform up to 3 full re-scans then exit player cleanly if nothing works.
  useEffect(() => {
    if (!playerError || !playbackSource) return;
    if (/kapatılıyor/i.test(playerError)) return;
    const retryTimer = setTimeout(() => {
      const currentSrc = playbackSourceRef.current;
      if (!currentSrc) return;
      if (!currentSrc.url) {
        triggerFullRescanOrExit(playerError);
        return;
      }
      const list = availableSourcesRef.current;
      if (list.length > 1) {
        const nextIdx = list.findIndex(
          s =>
            s.url !== currentSrc.url &&
            !triedSourceUrlsRef.current.has(s.url) &&
            !isStreamMarkedUnplayable(s.url)
        );
        if (nextIdx >= 0) {
          const nextSrc = list[nextIdx];
          setPlayerStatusHint(`Kaynak deneniyor (${nextIdx + 1}/${list.length})…`);
          setIsBuffering(true);
          setPlayerError("");
          setPlaybackSource({ ...nextSrc });
          return;
        }
        if (!currentSrc.isLive) {
          triggerFullRescanOrExit("Kaynaklar yanıt vermedi");
          return;
        }
        // Live TV: keep cycling backup sources continuously while open
        triedSourceUrlsRef.current.clear();
        const curIdx = list.findIndex(s => s.url === currentSrc.url);
        const nextLive = list[(curIdx + 1) % list.length];
        if (nextLive) {
          setPlayerStatusHint("Yedek kaynak deneniyor…");
          setIsBuffering(true);
          setPlayerError("");
          setPlaybackSource({ ...nextLive });
          return;
        }
      }
      if (!currentSrc.isLive) {
        triggerFullRescanOrExit(playerError);
        return;
      }
      // Single Live TV channel: keep reconnecting while open
      triedSourceUrlsRef.current.clear();
      setPlayerStatusHint("Kaynağa yeniden bağlanılıyor…");
      setIsBuffering(true);
      setPlayerError("");
      setPlaybackSource({ ...currentSrc });
    }, 2200);
    return () => clearTimeout(retryTimer);
  }, [playerError, playbackSource]);

  function handleRetryPlayback() {
    if (!playbackSource) return;
    rescanAttemptCountRef.current = 0;
    clearRescanTimers();
    setPlaybackSource({ ...playbackSource });
  }

  const activeTheme = THEME_PRESETS[settings.themeColor] || THEME_PRESETS["obsidian-crimson"];
  const settingsPlaylists = useMemo(
    () => playlists.filter(pl => !isBuiltInPlaylist(pl)),
    [playlists]
  );
  const stableEmpty = useMemo(
    () => ({
      sources: [] as PlaybackSource[],
      episodes: [] as EpisodeItem[],
      playlists: [] as SavedPlaylist[],
      channels: [] as Channel[]
    }),
    []
  );

  const appHandlersRef = React.useRef({
    closePlayerCompletely,
    goHome,
    enterPip,
    handleTogglePlaylist,
    handlePlayChannel,
    loadEpisodeDirectly,
    requestNextEpisodeFromCurrent,
    handleToggleEpisodeWatched,
    resetNativeFrameMonitor,
    handleRetryPlayback,
    triggerFullRescanOrExit,
    handleApplyUpdate,
    handleResumeHistory,
    handleRemoveHistory,
    handleOpenWatchlistItem,
    handlePlayFavoriteChannel,
    handleToggleFavoriteChannel,
    handleMoveChannel,
    handleMoveChannelTo,
    handleToggleWatchlist,
    handleSendPeerCommand,
    handleAddRepo,
    handleRefreshRepo,
    handleRemoveRepo,
    handleAddJsProviderUrl,
    handleInstallPlugin,
    handleUninstallPlugin,
    handleUpdateSettings,
    handleClearCloudStreamCache,
    handleRemovePlaylist,
    removeAllPlaylists,
    handleCheckForUpdatesManually,
    handleDownloadApkUpdate,
    loadPlaylist,
    chooseLocalPlaylist,
    handleSavePlaylistEdit
  });
  appHandlersRef.current = {
    closePlayerCompletely,
    goHome,
    enterPip,
    handleTogglePlaylist,
    handlePlayChannel,
    loadEpisodeDirectly,
    requestNextEpisodeFromCurrent,
    handleToggleEpisodeWatched,
    resetNativeFrameMonitor,
    handleRetryPlayback,
    triggerFullRescanOrExit,
    handleApplyUpdate,
    handleResumeHistory,
    handleRemoveHistory,
    handleOpenWatchlistItem,
    handlePlayFavoriteChannel,
    handleToggleFavoriteChannel,
    handleMoveChannel,
    handleMoveChannelTo,
    handleToggleWatchlist,
    handleSendPeerCommand,
    handleAddRepo,
    handleRefreshRepo,
    handleRemoveRepo,
    handleAddJsProviderUrl,
    handleInstallPlugin,
    handleUninstallPlugin,
    handleUpdateSettings,
    handleClearCloudStreamCache,
    handleRemovePlaylist,
    removeAllPlaylists,
    handleCheckForUpdatesManually,
    handleDownloadApkUpdate,
    loadPlaylist,
    chooseLocalPlaylist,
    handleSavePlaylistEdit
  };

  const stableCbs = useMemo(
    () => ({
      closePlayer: () => {
        if (playbackSourceRef.current?.isLive && activeScreenRef.current === "live") {
          appHandlersRef.current.goHome();
          return;
        }
        appHandlersRef.current.closePlayerCompletely();
      },
      goHome: () => appHandlersRef.current.goHome(),
      enterPip: () => appHandlersRef.current.enterPip(),
      togglePlaylist: (playlistId: string) => appHandlersRef.current.handleTogglePlaylist(playlistId),
      setDrawerOpenIfLive: (open: boolean) => {
        if (activeScreenRef.current === "live") setDrawerOpen(open);
      },
      playChannel: (channel: Channel) => appHandlersRef.current.handlePlayChannel(channel),
      selectSource: (nextSrc: PlaybackSource) => {
        triedSourceUrlsRef.current.clear();
        setPlaybackSource({ ...nextSrc });
      },
      selectEpisode: (ep: EpisodeItem) => {
        cancelledAutoNextEpisodeRef.current = null;
        void appHandlersRef.current.loadEpisodeDirectly(ep, false);
      },
      autoNextEpisode: (fromEpData: string, nextEp: EpisodeItem) => {
        appHandlersRef.current.requestNextEpisodeFromCurrent(fromEpData, nextEp);
      },
      cancelAutoNextEpisode: (epData: string) => {
        cancelledAutoNextEpisodeRef.current = epData;
      },
      toggleEpisodeWatched: (showTitle: string, ep: EpisodeItem) =>
        appHandlersRef.current.handleToggleEpisodeWatched(showTitle, ep),
      firstFrameRender: () => {
        firstFrameRenderedRef.current = true;
        firstFrameWaitStartedAtRef.current = 0;
        lastPlaybackProgressAtRef.current = Date.now();
        rescanAttemptCountRef.current = 0;
        clearRescanTimers();
        appHandlersRef.current.resetNativeFrameMonitor();
      },
      toggleFullscreen: () => setManualFullscreen(prev => !prev),
      retryPlayback: () => appHandlersRef.current.handleRetryPlayback(),
      applyUpdate: () => {
        void appHandlersRef.current.handleApplyUpdate();
      },
      dismissUpdate: () => setUpdateDismissed(true),
      dismissIncomingPeer: (peerId: string) =>
        setIncomingPeers(prev => prev.filter(p => p.id !== peerId)),
      refreshPeers: () => {
        void discoverRemotePeers().then(list => setRemotePeers(list));
      },
      connectPeer: (peer: RemotePeer) => {
        setConnectedPeer(peer);
        setCastToRemote(true);
      },
      disconnectPeer: () => {
        setConnectedPeer(null);
        setRemoteStatus(null);
      },
      toggleCastMode: () => setCastToRemote(prev => !prev),
      resumeHistory: (item: WatchHistoryItem) => appHandlersRef.current.handleResumeHistory(item),
      removeHistory: (id: string) => appHandlersRef.current.handleRemoveHistory(id),
      openWatchlistItem: (item: WatchlistItem) => appHandlersRef.current.handleOpenWatchlistItem(item),
      playFavoriteChannel: (fav: FavoriteChannelItem) =>
        appHandlersRef.current.handlePlayFavoriteChannel(fav),
      selectSection: (section: AppScreen) => setActiveScreen(section),
      toggleFavoriteChannel: (channel: Channel) =>
        appHandlersRef.current.handleToggleFavoriteChannel(channel),
      moveChannel: (channel: Channel, direction: -1 | 1) =>
        appHandlersRef.current.handleMoveChannel(channel, direction),
      moveChannelTo: (fromUrl: string, toUrl: string) =>
        appHandlersRef.current.handleMoveChannelTo(fromUrl, toUrl),
      openSourceModal: () => setShowPlaylistForm(true),
      closeSourceModal: () => setShowPlaylistForm(false),
      goToPlugins: () => setActiveScreen("plugins"),
      consumePendingDetail: () => setPendingDetailItem(null),
      registerEpisodeLoader: (
        fn: (
          ep: EpisodeItem,
          opts?: {
            preferredPluginId?: string;
            preferredPluginName?: string;
            preferredServerName?: string;
            preferredPluginUrl?: string;
            preferredRepoId?: string;
            preferredRepoName?: string;
            preferredRepoUrl?: string;
            seriesUrl?: string;
            strictPin?: boolean;
            resumeAtSeconds?: number;
            skipPluginId?: string;
            showTitle?: string;
            posterUrl?: string;
            episodes?: EpisodeItem[];
          }
        ) => void
      ) => {
        episodeLoaderRef.current = fn;
      },
      toggleWatchlist: (item: Omit<WatchlistItem, "id" | "addedAt">) =>
        appHandlersRef.current.handleToggleWatchlist(item),
      startResolvingStream: (meta: {
        id: string;
        title: string;
        subtitle: string;
        isLive: boolean;
        statusHint?: string;
        posterUrl?: string;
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
        resumeAtSeconds?: number;
        episodes?: EpisodeItem[];
      }) => {
        if (connectedPeerRef.current && castToRemoteRef.current) {
          return;
        }
        clearRescanTimers();
        if (playbackSourceRef.current?.id !== meta.id) {
          rescanAttemptCountRef.current = 0;
        }
        triedSourceUrlsRef.current.clear();
        loadedEpisodeDataForPlayerRef.current = null;
        lastAutoNextFromEpisodeRef.current = null;
        episodeTransitionLockUntilRef.current = Date.now() + 4000;
        currentTimeRef.current = 0;
        durationRef.current = 0;
        setFailedSourceUrls([]);
        setIsPip(false);
        setDrawerOpen(false);
        setAvailableSources([]);
        const nextEps = meta.episodes ? meta.episodes : [];
        activeEpisodesRef.current = nextEps;
        setActiveEpisodes(nextEps);
        setPlayerError("");
        setPlayerStatusHint(meta.statusHint || "Kaynak aranıyor…");
        setIsBuffering(true);
        const resolvingSrc: PlaybackSource = {
          id: meta.id,
          title: meta.title,
          subtitle: meta.subtitle,
          url: "",
          isLive: meta.isLive,
          posterUrl: meta.posterUrl,
          showTitle: meta.showTitle,
          season: meta.season,
          episode: meta.episode,
          episodeName: meta.episodeName,
          episodeData: meta.episodeData,
          pluginId: meta.pluginId,
          pluginName: meta.pluginName,
          pluginLanguage: meta.pluginLanguage,
          pluginUrl: meta.pluginUrl,
          repoId: meta.repoId,
          repoName: meta.repoName,
          repoUrl: meta.repoUrl,
          seriesUrl: meta.seriesUrl,
          resumeAtSeconds: meta.resumeAtSeconds
        };
        playbackSourceRef.current = resolvingSrc;
        setPlaybackSource(resolvingSrc);
        setManualFullscreen(true);
      },
      resolveStreamFailed: (message: string) => {
        if (!message) {
          rescanAttemptCountRef.current = 0;
          clearRescanTimers();
          setPlaybackSource(null);
          setAvailableSources([]);
          setActiveEpisodes([]);
          setFailedSourceUrls([]);
          setPlayerStatusHint("");
          setPlayerError("");
          setIsBuffering(false);
          return;
        }
        appHandlersRef.current.triggerFullRescanOrExit(message);
      },
      appendSources: (extraSources: PlaybackSource[]) => {
        if (!extraSources || extraSources.length === 0) return;
        const activeSrc = playbackSourceRef.current;
        const compatible = activeSrc
          ? extraSources.filter(s => s.url && isSameSeriesOrEpisodeSource(activeSrc, s))
          : extraSources.filter(s => Boolean(s.url));
        if (compatible.length === 0) return;
        setAvailableSources(prev => {
          const seen = new Set(prev.map(s => s.url));
          const additions = compatible.filter(s => s.url && !seen.has(s.url));
          if (additions.length === 0) return prev;
          const ranked = rankSourcesForPlayback(
            [...prev, ...additions],
            settingsRef.current.preferredVideoLang
          );
          return activeSrc?.url
            ? prioritizePreferredSource(ranked, {
                url: activeSrc.url,
                pluginId: activeSrc.pluginId,
                pluginName: activeSrc.pluginName,
                serverName: activeSrc.serverName,
                subtitle: activeSrc.subtitle
              })
            : ranked;
        });
      },
      playStream: (
        source: PlaybackSource,
        allSources?: PlaybackSource[],
        episodesList?: EpisodeItem[]
      ) => {
        const candidates =
          allSources && allSources.length > 0 ? allSources : [source];
        if (connectedPeerRef.current && castToRemoteRef.current) {
          appHandlersRef.current.handleSendPeerCommand({
            action: "play_source",
            source,
            availableSources: candidates,
            episodes: episodesList
          });
          return;
        }
        sourceRaceIdRef.current += 1;
        reextractedResumeKeyRef.current = null;
        clearStartupWatchdog();
        clearLiveFailoverTimer();
        liveHadPlayedRef.current = false;
        liveReconnectCountRef.current = 0;
        freezeTriggeredForUrlRef.current = null;
        detectedLiveStreamRef.current = Boolean(source.isLive);
        triedSourceUrlsRef.current.clear();
        triedUaFlipUrlsRef.current.clear();
        loadedEpisodeDataForPlayerRef.current = null;
        lastAutoNextFromEpisodeRef.current = null;
        episodeTransitionLockUntilRef.current = Date.now() + 4000;
        currentTimeRef.current = 0;
        durationRef.current = 0;
        setFailedSourceUrls([]);
        setIsPip(false);
        lastSavedAtRef.current = 0;
        setDrawerOpen(false);
        setAvailableSources(prev => {
          const prevSame = prev.filter(
            s => s.url && isSameSeriesOrEpisodeSource(source, s)
          );
          if (prevSame.length === 0) return candidates;
          const seen = new Set(candidates.map(s => s.url));
          const merged = [...candidates, ...prevSame.filter(s => !seen.has(s.url))];
          const ranked = rankSourcesForPlayback(
            merged,
            settingsRef.current.preferredVideoLang
          );
          return source.url
            ? prioritizePreferredSource(ranked, {
                url: source.url,
                pluginId: source.pluginId,
                pluginName: source.pluginName,
                serverName: source.serverName,
                subtitle: source.subtitle
              })
            : ranked;
        });
        if (episodesList) {
          setActiveEpisodes(episodesList);
        }
        setManualFullscreen(true);
        setPlayerError("");
        setPlayerStatusHint("");
        setIsBuffering(true);
        playbackSourceRef.current = source;
        setPlaybackSource(source);
      },
      addRepo: (rawUrl: string) => appHandlersRef.current.handleAddRepo(rawUrl).catch(() => {}),
      refreshRepo: (repo: CloudStreamRepo) => appHandlersRef.current.handleRefreshRepo(repo),
      removeRepo: (repoId: string) => appHandlersRef.current.handleRemoveRepo(repoId),
      addJsProviderUrl: (rawUrl: string) => appHandlersRef.current.handleAddJsProviderUrl(rawUrl),
      installPlugin: (
        plugin: CloudStreamPluginEntry,
        repoName: string,
        parentRepo?: CloudStreamRepo
      ) => {
        void appHandlersRef.current.handleInstallPlugin(plugin, repoName, parentRepo);
      },
      uninstallPlugin: (pluginId: string, pluginUrl?: string) =>
        appHandlersRef.current.handleUninstallPlugin(pluginId, pluginUrl),
      openInDiscover: (pluginId: string) => {
        setActivePluginId(pluginId);
        setActiveScreen("discover");
      },
      updateSettings: (patch: Partial<AppSettings>) =>
        appHandlersRef.current.handleUpdateSettings(patch),
      clearCloudStreamCache: () => {
        void deleteCatalogCache();
        setCatalogCacheStats({ pluginCount: 0, itemCount: 0 });
        setCatalogClearNonce(n => n + 1);
        appHandlersRef.current.handleClearCloudStreamCache();
      },
      refreshCatalogCache: () => {
        setCatalogRefreshNonce(n => n + 1);
      },
      clearCatalogCache: () => {
        void deleteCatalogCache();
        setCatalogCacheStats({ pluginCount: 0, itemCount: 0 });
        setCatalogClearNonce(n => n + 1);
      },
      clearWatchHistory: () => {
        watchHistoryRef.current = [];
        setWatchHistory([]);
        void saveWatchHistory([]);
        if (Object.keys(libraryStateRef.current.episodeProgress).length > 0) {
          const nextLib: LibraryState = {
            ...libraryStateRef.current,
            episodeProgress: {}
          };
          libraryStateRef.current = nextLib;
          setLibraryState(nextLib);
          void saveLibraryState(nextLib);
        }
      },
      reportCatalogCacheStats: (stats: { pluginCount: number; itemCount: number }) => {
        setCatalogCacheStats(prev =>
          prev.pluginCount === stats.pluginCount && prev.itemCount === stats.itemCount
            ? prev
            : stats
        );
      },
      editPlaylist: (pl: SavedPlaylist) => {
        if (isBuiltInPlaylist(pl)) return;
        setEditError("");
        setEditingPlaylist(pl);
      },
      removeSinglePlaylist: (playlistId: string) =>
        appHandlersRef.current.handleRemovePlaylist(playlistId),
      removeAllPlaylists: () => {
        void appHandlersRef.current.removeAllPlaylists();
      },
      checkForUpdatesManually: () => appHandlersRef.current.handleCheckForUpdatesManually(),
      downloadApkUpdate: () => appHandlersRef.current.handleDownloadApkUpdate(),
      loadUrl: () => {
        void appHandlersRef.current.loadPlaylist();
      },
      chooseFile: () => {
        void appHandlersRef.current.chooseLocalPlaylist();
      },
      savePlaylistEdit: (id: string, name: string, url?: string) => {
        void appHandlersRef.current.handleSavePlaylistEdit(id, name, url);
      },
      closePlaylistEdit: () => {
        setEditingPlaylist(null);
        setEditError("");
      },
      sendPeerCommand: (cmd: RemoteCommand) => appHandlersRef.current.handleSendPeerCommand(cmd),
      closeApkModal: () => setApkModalVisible(false),
      registerPlayerBackHandler: (fn: (() => boolean) | null) => {
        playerBackHandlerRef.current = fn;
      },
      registerDiscoverBackHandler: (fn: (() => boolean) | null) => {
        discoverBackHandlerRef.current = fn;
      },
      changePreferredSubtitleLang: (lang: string) => {
        appHandlersRef.current.handleUpdateSettings({ preferredSubtitleLang: lang });
      }
    }),
    []
  );

  const deviceCodeRef = React.useRef(deviceCode);
  deviceCodeRef.current = deviceCode;

  const refreshDeviceRegistry = React.useCallback(async () => {
    setCheckingDeviceAuth(true);
    try {
      const code = deviceCodeRef.current || (await getOrCreateDeviceCode());
      const result = await checkDeviceWithFirebaseServer({
        code,
        deviceType: isTvLayoutRef.current ? "tv" : "mobile",
        appVersion: CURRENT_APP_VERSION
      });
      if (result.registry) {
        setDeviceRegistry(result.registry);
      } else {
        setDeviceRegistry(prev => prev ?? EMPTY_DEVICE_REGISTRY);
      }
    } finally {
      setCheckingDeviceAuth(false);
    }
  }, []);

  const handleAdminUnlock = React.useCallback(() => {
    setIsAdminUnlocked(true);
    void saveAdminUnlocked(true);
    void refreshDeviceRegistry();
  }, [refreshDeviceRegistry]);

  const handleAdminLogout = React.useCallback(() => {
    setIsAdminUnlocked(false);
    void saveAdminUnlocked(false);
  }, []);

  const handleUploadCloudSync = React.useCallback(async (syncKey: string): Promise<string> => {
    const payload = {
      libraryState: libraryStateRef.current,
      watchHistory: watchHistoryRef.current.slice(0, 60)
    };
    try {
      await uploadCloudSyncBackup(syncKey, payload);
      return `Yedeklendi (${payload.libraryState.favoriteChannels.length} favori, ${payload.libraryState.watchlist.length} liste, ${payload.watchHistory.length} geçmiş).`;
    } catch (err) {
      recordAppError("sync", err);
      throw err;
    }
  }, []);

  const handleDownloadCloudSync = React.useCallback(async (syncKey: string): Promise<string> => {
    try {
      const res = await downloadCloudSyncBackup<{
        libraryState?: LibraryState;
        watchHistory?: WatchHistoryItem[];
      }>(syncKey);
      if (!res.found || !res.payload) {
        return "Bu kod için kayıtlı bir bulut yedeği bulunamadı.";
      }
      if (res.payload.libraryState) {
        const nextLib: LibraryState = {
          ...EMPTY_LIBRARY_STATE,
          ...res.payload.libraryState
        };
        libraryStateRef.current = nextLib;
        setLibraryState(nextLib);
        void saveLibraryState(nextLib);
      }
      if (Array.isArray(res.payload.watchHistory)) {
        watchHistoryRef.current = res.payload.watchHistory;
        setWatchHistory(res.payload.watchHistory);
        void saveWatchHistory(res.payload.watchHistory);
      }
      const favCount = res.payload.libraryState?.favoriteChannels?.length ?? 0;
      const listCount = res.payload.libraryState?.watchlist?.length ?? 0;
      const histCount = res.payload.watchHistory?.length ?? 0;
      return `Geri yüklendi (${favCount} favori, ${listCount} liste, ${histCount} geçmiş).`;
    } catch (err) {
      recordAppError("sync", err);
      throw err;
    }
  }, []);

  useEffect(() => {
    let active = true;

    const refreshPrimaryServerPlaylist = async (code: string): Promise<number> => {
      try {
        const ghRes = await fetch(
          `${DEFAULT_GITHUB_PLAYLIST_URL}?code=${encodeURIComponent(code)}&t=${Date.now()}`,
          {
            headers: {
              Accept:
                "application/x-mpegURL, application/vnd.apple.mpegurl, text/plain, */*",
              "Cache-Control": "no-cache"
            }
          }
        );
        if (!ghRes.ok) return 0;
        const ghChannels = parseM3U(await ghRes.text());
        if (ghChannels.length === 0 || !active) return 0;
        const latestPlaylists = playlistsRef.current || [];
        const existingGh = latestPlaylists.find(
          pl => pl.id === DEFAULT_GITHUB_PLAYLIST_ID
        );
        const migratingFromLegacy =
          !existingGh || existingGh.url !== DEFAULT_GITHUB_PLAYLIST_URL;
        const ghPlaylist: SavedPlaylist = {
          id: DEFAULT_GITHUB_PLAYLIST_ID,
          name: "BeqTV Kanallar",
          sourceType: "url",
          url: DEFAULT_GITHUB_PLAYLIST_URL,
          enabled: migratingFromLegacy ? true : existingGh.enabled,
          channels: prefixPlaylistChannels(DEFAULT_GITHUB_PLAYLIST_ID, ghChannels),
          updatedAt: new Date().toISOString()
        };
        const merged = [
          ghPlaylist,
          ...latestPlaylists.filter(pl => pl.id !== DEFAULT_GITHUB_PLAYLIST_ID)
        ];
        playlistsRef.current = merged;
        setPlaylists(merged);
        await savePlaylists(merged);
        if (ghPlaylist.enabled) {
          void preloadChannelLogos(ghPlaylist.channels, entries => {
            void savePersistedLogoCache(entries);
          });
        }
        return ghChannels.length;
      } catch {
        return 0;
      }
    };

    const syncAdminPushedDefaults = async (code: string) => {
      try {
        if (bootstrapDonePromiseRef.current) {
          await bootstrapDonePromiseRef.current;
        }
        if (!active) return;

        // Ensure primary server playlist (/api/playlist) is fetched if missing or empty
        // (on first launch before device approval, bootstrap()'s initial fetch gets 403).
        const existingPrimary = (playlistsRef.current || []).find(
          pl => pl.id === DEFAULT_GITHUB_PLAYLIST_ID
        );
        let primaryLoadedCount = 0;
        if (!existingPrimary || existingPrimary.channels.length === 0) {
          primaryLoadedCount = await refreshPrimaryServerPlaylist(code);
        }

        const defaults = await fetchDeviceDefaults(code);
        if (!active || !defaults) return;
        const hasServerDefaults =
          (defaults.m3uLists?.length || 0) > 0 ||
          (defaults.repoUrls?.length || 0) > 0 ||
          Boolean(defaults.primaryPlaylist?.channelCount);
        if (defaults.pushVersion <= 0 && !hasServerDefaults) return;

        const lastRaw = await SecureStore.getItemAsync(ADMIN_DEFAULTS_VERSION_KEY);
        const lastVer = Number(lastRaw || "0");
        const totalLocalChannels = (playlistsRef.current || []).reduce(
          (sum, pl) => sum + (pl.channels?.length || 0),
          0
        );
        const totalLocalRepos = (reposRef.current || []).length;
        const isFreshOrEmpty =
          !Number.isFinite(lastVer) ||
          lastVer <= 0 ||
          totalLocalChannels === 0 ||
          totalLocalRepos === 0;
        const hasNewVersion =
          defaults.pushVersion > 0 && (!Number.isFinite(lastVer) || defaults.pushVersion > lastVer);

        if (!hasNewVersion && !isFreshOrEmpty) return;

        // Refresh primary server playlist on explicit admin push too
        if (hasNewVersion && primaryLoadedCount === 0 && defaults.primaryPlaylist?.channelCount) {
          primaryLoadedCount = await refreshPrimaryServerPlaylist(code);
        }

        // 1. Remove any repos deleted by admin
        const removedRepoSet = new Set(
          (defaults.removedRepoUrls || []).map(u => String(u || "").trim().toLowerCase()).filter(Boolean)
        );
        let removedRepos = 0;
        for (const existing of reposRef.current || []) {
          const u = (existing.url || "").trim().toLowerCase();
          if (u && removedRepoSet.has(u)) {
            appHandlersRef.current.handleRemoveRepo(existing.id);
            removedRepos += 1;
          }
        }

        // 2. Add any pushed CloudStream repos not already installed
        const existingRepoUrls = new Set(
          (reposRef.current || [])
            .filter(r => !removedRepoSet.has((r.url || "").trim().toLowerCase()))
            .map(r => (r.url || "").trim().toLowerCase())
        );
        let addedRepos = 0;
        let hadRepoFetchFailure = false;
        const targetRepoUrls =
          (defaults.repoUrls || []).length > 0
            ? defaults.repoUrls
            : totalLocalRepos === 0
              ? DEFAULT_CLOUDSTREAM_REPO_URLS
              : [];
        for (const repoUrl of targetRepoUrls) {
          const clean = String(repoUrl || "").trim();
          if (!clean || existingRepoUrls.has(clean.toLowerCase())) continue;
          try {
            await appHandlersRef.current.handleAddRepo(clean);
            existingRepoUrls.add(clean.toLowerCase());
            addedRepos += 1;
          } catch {
            hadRepoFetchFailure = true;
          }
        }

        // 3. Remove any M3U playlists deleted by admin
        const removedM3uIdSet = new Set((defaults.removedM3uIds || []).filter(Boolean));
        const removedM3uUrlSet = new Set(
          (defaults.removedM3uUrls || []).map(u => String(u || "").trim().toLowerCase()).filter(Boolean)
        );
        let currentPlaylists = playlistsRef.current || [];
        const beforeCount = currentPlaylists.length;
        currentPlaylists = currentPlaylists.filter(pl => {
          const plId = pl.id || "";
          const rawAdminId = plId.startsWith("admin-m3u-") ? plId.slice("admin-m3u-".length) : "";
          if (rawAdminId && removedM3uIdSet.has(rawAdminId)) return false;
          const plUrl = (pl.url || "").trim().toLowerCase();
          if (plUrl && removedM3uUrlSet.has(plUrl)) return false;
          return true;
        });
        const removedPlaylists = beforeCount - currentPlaylists.length;

        // 4. Fetch and add any pushed M3U playlists (remote URL or server-hosted uploaded file)
        const existingPlaylistIds = new Set(
          currentPlaylists.filter(pl => pl.channels.length > 0).map(pl => pl.id)
        );
        const existingPlaylistUrls = new Set(
          currentPlaylists
            .filter(pl => pl.channels.length > 0)
            .map(pl => (pl.url || "").trim().toLowerCase())
            .filter(Boolean)
        );
        const newPlaylists: SavedPlaylist[] = [];
        let hadM3uFetchFailure = false;
        for (const item of defaults.m3uLists || []) {
          const isFile = item.sourceType === "file" && Boolean(item.id);
          const id = item.id
            ? `admin-m3u-${item.id}`
            : `admin-m3u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          const fetchUrl = isFile
            ? `${DEVICE_ADMIN_PANEL_URL}/api/device/defaults/m3u/${encodeURIComponent(item.id!)}?code=${encodeURIComponent(code)}&t=${Date.now()}`
            : `${String(item?.url || "").trim()}${String(item?.url || "").includes("?") ? "&" : "?"}t=${Date.now()}`;
          const canonicalUrl = isFile
            ? `${DEVICE_ADMIN_PANEL_URL}/api/device/defaults/m3u/${encodeURIComponent(item.id!)}`
            : String(item?.url || "").trim();

          if (!canonicalUrl) continue;
          if (existingPlaylistIds.has(id) || existingPlaylistUrls.has(canonicalUrl.toLowerCase())) {
            continue;
          }
          try {
            const res = await fetch(fetchUrl, {
              headers: {
                Accept: "application/x-mpegURL, application/vnd.apple.mpegurl, text/plain, */*",
                "Cache-Control": "no-cache"
              }
            });
            if (!res.ok) {
              hadM3uFetchFailure = true;
              continue;
            }
            const parsed = parseM3U(await res.text());
            if (parsed.length === 0) {
              hadM3uFetchFailure = true;
              continue;
            }
            newPlaylists.push({
              id,
              name: (item.name || "M3U Liste").trim(),
              sourceType: isFile ? "local" : "url",
              url: canonicalUrl,
              enabled: item.enabled !== false,
              channels: prefixPlaylistChannels(id, parsed),
              updatedAt: new Date().toISOString()
            });
            existingPlaylistIds.add(id);
            existingPlaylistUrls.add(canonicalUrl.toLowerCase());
          } catch {
            hadM3uFetchFailure = true;
          }
        }
        if ((removedPlaylists > 0 || newPlaylists.length > 0) && active) {
          const newIdSet = new Set(newPlaylists.map(p => p.id));
          const latestBase = (playlistsRef.current || []).filter(pl => {
            if (newIdSet.has(pl.id)) return false;
            const plId = pl.id || "";
            const rawAdminId = plId.startsWith("admin-m3u-") ? plId.slice("admin-m3u-".length) : "";
            if (rawAdminId && removedM3uIdSet.has(rawAdminId)) return false;
            const plUrl = (pl.url || "").trim().toLowerCase();
            if (plUrl && removedM3uUrlSet.has(plUrl)) return false;
            return true;
          });
          const merged = [...latestBase, ...newPlaylists];
          playlistsRef.current = merged;
          setPlaylists(merged);
          await savePlaylists(merged);
          const addedChannels = newPlaylists
            .filter(pl => pl.enabled)
            .flatMap(pl => pl.channels);
          if (addedChannels.length > 0) {
            void preloadChannelLogos(addedChannels, entries => {
              void savePersistedLogoCache(entries);
            });
          }
        }

        if (!hadM3uFetchFailure && !hadRepoFetchFailure && defaults.pushVersion > 0) {
          await SecureStore.setItemAsync(ADMIN_DEFAULTS_VERSION_KEY, String(defaults.pushVersion));
        }
        if (
          active &&
          (primaryLoadedCount > 0 ||
            addedRepos > 0 ||
            removedRepos > 0 ||
            newPlaylists.length > 0 ||
            removedPlaylists > 0)
        ) {
          const totalAfter = (playlistsRef.current || [])
            .filter(pl => pl.enabled)
            .reduce((sum, pl) => sum + pl.channels.length, 0);
          setLiveNotice(
            primaryLoadedCount > 0 && addedRepos === 0 && newPlaylists.length === 0
              ? `${primaryLoadedCount} kanal otomatik yüklendi.`
              : `Kaynaklar güncellendi (${totalAfter} kanal).`
          );
        }
      } catch {
        // silent fallback if offline or not yet approved
      }
    };

    const syncRemoteSources = async (code: string) => {
      if (!code || !active) return;
      if (syncRemoteInFlightRef.current) {
        await syncRemoteInFlightRef.current.catch(() => {});
        if (!active) return;
      }
      const run = syncAdminPushedDefaults(code).finally(() => {
        if (syncRemoteInFlightRef.current === run) {
          syncRemoteInFlightRef.current = null;
        }
      });
      syncRemoteInFlightRef.current = run;
      await run;
    };
    syncRemoteSourcesRef.current = syncRemoteSources;

    const startWatchLoop = (code: string) => {
      let sig = "";
      let watchController: AbortController | null = null;
      const runWatch = async () => {
        while (active) {
          watchController = new AbortController();
          try {
            const watched = await watchDeviceWithFirebaseServer({
              code,
              since: sig,
              signal: watchController.signal
            });
            if (!active) break;
            sig = watched.sig;
            if (watched.changed && watched.registry) {
              setDeviceRegistry(watched.registry);
              setDeviceAuthReady(true);
              void syncRemoteSources(code);
            }
          } catch {
            if (!active) break;
            await new Promise(r => setTimeout(r, 3000));
          }
        }
      };
      void runWatch();
      return () => watchController?.abort();
    };

    let stopWatch: (() => void) | null = null;
    void (async () => {
      const [code, adminFlag, cached] = await Promise.all([
        getOrCreateDeviceCode(),
        loadAdminUnlocked(),
        loadCachedDeviceRegistry()
      ]);
      if (!active) return;
      setDeviceCode(code);
      deviceCodeRef.current = code;
      setIsAdminUnlocked(adminFlag);
      if (cached) {
        setDeviceRegistry(cached);
        setDeviceAuthReady(true);
      }
      const result = await checkDeviceWithFirebaseServer({
        code,
        deviceType: isTvLayoutRef.current ? "tv" : "mobile",
        appVersion: CURRENT_APP_VERSION
      });
      if (!active) return;
      setDeviceRegistry(result.registry ?? cached ?? EMPTY_DEVICE_REGISTRY);
      setDeviceAuthReady(true);
      void syncRemoteSources(code);
      stopWatch = startWatchLoop(code);
    })();
    const sendHeartbeat = () => {
      const code = deviceCodeRef.current;
      if (!code || AppState.currentState !== "active") return;
      void checkDeviceWithFirebaseServer({
        code,
        deviceType: isTvLayoutRef.current ? "tv" : "mobile",
        appVersion: CURRENT_APP_VERSION
      }).then(res => {
        if (active && res.registry) {
          setDeviceRegistry(res.registry);
          const totalCh = (playlistsRef.current || []).reduce(
            (sum, pl) => sum + (pl.channels?.length || 0),
            0
          );
          if (totalCh === 0 || (reposRef.current || []).length === 0) {
            void syncRemoteSources(code);
          }
        }
      });
    };
    const heartbeatTimer = setInterval(sendHeartbeat, 90_000);
    const appStateSub = AppState.addEventListener("change", nextState => {
      if (nextState === "active") {
        sendHeartbeat();
      }
    });
    return () => {
      active = false;
      syncRemoteSourcesRef.current = null;
      stopWatch?.();
      clearInterval(heartbeatTimer);
      appStateSub.remove();
    };
  }, []);

  const deviceAccess = useMemo(
    () =>
      evaluateDeviceAccess({
        deviceCode,
        isAdminUnlocked,
        registry: deviceRegistry
      }),
    [deviceCode, deviceRegistry, isAdminUnlocked]
  );

  // Immediately pull server playlist & admin defaults the moment a fresh install becomes allowed
  useEffect(() => {
    if (!deviceAccess.allowed || !deviceCode) return;
    void syncRemoteSourcesRef.current?.(deviceCode);
  }, [deviceAccess.allowed, deviceCode]);

  if (!settingsReady || !deviceAuthReady) {
    return (
      <SafeAreaView
        style={[
          styles.safeArea,
          {
            backgroundColor: "#101722",
            alignItems: "center",
            justifyContent: "center",
            paddingTop: safeInsets.top,
            paddingBottom: safeInsets.bottom
          }
        ]}
      >
        <StatusBar barStyle="light-content" hidden={isTvLayout} />
        <Text style={{ color: "#94A3B8", fontSize: isTvLayout ? 18 : 14, fontWeight: "700" }}>
          BeqTV yükleniyor…
        </Text>
      </SafeAreaView>
    );
  }

  // Mandatory updates MUST run even while a device is waiting for admin approval
  // so pending devices always receive the latest APK/OTA immediately.
  if (mandatoryApkUpdate && apkUpdateUrl) {
    return (
      <ErrorBoundary>
        <TvModeContext.Provider value={isTvLayout}>
        <ThemeContext.Provider value={activeTheme}>
          <MandatoryUpdateScreen
            isTvLayout={isTvLayout}
            mode="apk"
            versionLabel={apkUpdateVersion}
            updating={apkModalVisible}
            onUpdate={() => setApkModalVisible(true)}
            onExit={() => BackHandler.exitApp()}
          />
          <ApkUpdateModal
            isTvLayout={isTvLayout}
            visible={apkModalVisible}
            version={apkUpdateVersion}
            apkUrl={apkUpdateUrl}
            onClose={stableCbs.closeApkModal}
          />
        </ThemeContext.Provider>
        </TvModeContext.Provider>
      </ErrorBoundary>
    );
  }

  if (mandatoryOtaUpdate) {
    return (
      <ErrorBoundary>
        <TvModeContext.Provider value={isTvLayout}>
        <ThemeContext.Provider value={activeTheme}>
          <MandatoryUpdateScreen
            isTvLayout={isTvLayout}
            mode="ota"
            releaseNotes={otaReleaseNotes}
            updating={isUpdating}
            error={mandatoryUpdateError}
            onUpdate={stableCbs.applyUpdate}
            onExit={() => BackHandler.exitApp()}
          />
        </ThemeContext.Provider>
        </TvModeContext.Provider>
      </ErrorBoundary>
    );
  }

  if (!deviceAccess.allowed) {
    return (
      <ErrorBoundary>
        <TvModeContext.Provider value={isTvLayout}>
          <ThemeContext.Provider value={activeTheme}>
            <SafeAreaView
              style={[
                styles.safeArea,
                {
                  backgroundColor: activeTheme.background,
                  paddingTop: safeInsets.top,
                  paddingBottom: safeInsets.bottom
                }
              ]}
            >
              <StatusBar barStyle="light-content" hidden={isTvLayout} />
              <DeviceGateScreen
                isTvLayout={isTvLayout}
                deviceCode={deviceCode}
                access={deviceAccess}
                checking={checkingDeviceAuth}
                onRecheck={() => void refreshDeviceRegistry()}
                onAdminUnlock={handleAdminUnlock}
              />
            </SafeAreaView>
          </ThemeContext.Provider>
        </TvModeContext.Provider>
      </ErrorBoundary>
    );
  }

  const isM3uLivePlayback = Boolean(
    playbackSource?.isLive &&
      (activeScreen === "live" || channels.some(c => c.id === playbackSource.id))
  );
  const showPlayerBar = Boolean(playbackSource && !isPip);

  return (
    <ErrorBoundary>
      <TvModeContext.Provider value={isTvLayout}>
      <TvMotionContext.Provider value={tvMotionPrefs}>
      <ThemeContext.Provider value={activeTheme}>
      <SafeAreaView
        style={[
          styles.safeArea,
          isFullscreen || isTvLayout
            ? styles.fullscreenSafeArea
            : {
                backgroundColor: activeTheme.background,
                paddingTop: safeInsets.top,
                paddingLeft: safeInsets.left,
                paddingRight: safeInsets.right
              },
          !isFullscreen && { backgroundColor: activeTheme.background }
        ]}
      >
      <StatusBar barStyle="light-content" hidden={isTvLayout || isFullscreen} />

      {!isFullscreen && (
        <UpdateBanner
          isTvLayout={isTvLayout}
          visible={updateAvailable && !updateDismissed}
          updating={isUpdating}
          onPressUpdate={stableCbs.applyUpdate}
          onDismiss={stableCbs.dismissUpdate}
        />
      )}

      <SafeLiquidGlassBackdrop
        sourceName="screen"
        enabled={settings.liquidGlassEnabled}
        blurTargetRef={mobileBlurTargetRef}
        style={[styles.workspace, isTvLayout && !isFullscreen && styles.rootLayoutTv]}
      >
        {isTvLayout && !isFullscreen && (
          <TvNavRail
            activeScreen={activeScreen}
            filterActive={discoverFilterMeta.active}
            filterLabel={discoverFilterMeta.label}
            onGoHome={stableCbs.goHome}
            onSelectSection={stableCbs.selectSection}
            onTriggerSearch={() => {
              stableCbs.selectSection("search");
            }}
            onTriggerFilter={() => {
              if (activeScreen !== "discover" && activeScreen !== "search") {
                stableCbs.selectSection("discover");
              }
              setDiscoverFilterTrigger(n => n + 1);
            }}
            onOpenSourceModal={stableCbs.openSourceModal}
          />
        )}

        <View style={styles.workspace}>
          {/* Mobile Section Header (slim title bar; navigation lives in Liquid Glass bottom bar) */}
          {!isFullscreen && !isTvLayout && activeScreen !== "home" && (
          <View
            style={[
              styles.header,
              {
                backgroundColor: activeTheme.surface,
                borderBottomWidth: 1,
                borderBottomColor: activeTheme.borderTint
              },
              width > height && height < 520 && { height: 42, paddingHorizontal: 12 }
            ]}
          >
            <View style={styles.headerSpacer} />

            <Text style={styles.headerSectionTitle}>
              {SECTION_TITLES[activeScreen]}
            </Text>

            {activeScreen === "live" ? (
              <FocusablePressable
                disableFocusScale
                focusRadius={12}
                accessibilityRole="button"
                accessibilityLabel="M3U listesi ekle"
                onPress={stableCbs.openSourceModal}
                style={[
                  styles.headerButton,
                  {
                    backgroundColor: activeTheme.surfaceElevated,
                    borderColor: activeTheme.borderTint
                  }
                ]}
              >
                <PlusIcon size={14} color={activeTheme.accent} />
                <Text style={styles.headerButtonText}>M3U</Text>
              </FocusablePressable>
            ) : (
              <View style={styles.headerSpacer} />
            )}
          </View>
          )}

          {/* Single persistent VideoPlayerBar mount tree across inline and fullscreen */}
          {showPlayerBar && (
            <VideoPlayerBar
              player={player}
              source={playbackSource}
              availableSources={isM3uLivePlayback ? stableEmpty.sources : visibleAvailableSources}
              episodes={isM3uLivePlayback ? stableEmpty.episodes : activeEpisodes}
              episodeProgress={libraryState.episodeProgress}
              playlists={isM3uLivePlayback ? playlists : stableEmpty.playlists}
              channels={isM3uLivePlayback ? channels : stableEmpty.channels}
              isFullscreen={isFullscreen}
              isTvLayout={isTvLayout}
              drawerOpen={isFullscreen && isM3uLivePlayback ? drawerOpen : false}
              isBuffering={isBuffering}
              statusHint={playerStatusHint}
              hudTimeoutSeconds={3}
              preferredVideoLang={settings.preferredVideoLang}
              preferredSubtitleLang={settings.preferredSubtitleLang}
              onChangePreferredSubtitleLang={stableCbs.changePreferredSubtitleLang}
              error={playerError}
              onTogglePlaylist={stableCbs.togglePlaylist}
              onSetDrawerOpen={stableCbs.setDrawerOpenIfLive}
              onSelectChannel={stableCbs.playChannel}
              favoriteChannelUrls={isM3uLivePlayback ? favoriteChannelUrls : undefined}
              onToggleFavoriteChannel={isM3uLivePlayback ? stableCbs.toggleFavoriteChannel : undefined}
              onMoveChannel={isM3uLivePlayback ? stableCbs.moveChannel : undefined}
              onMoveChannelTo={isM3uLivePlayback ? stableCbs.moveChannelTo : undefined}
              onSelectSource={stableCbs.selectSource}
              onSelectEpisode={stableCbs.selectEpisode}
              onAutoNextEpisode={stableCbs.autoNextEpisode}
              onCancelAutoNextEpisode={stableCbs.cancelAutoNextEpisode}
              onToggleEpisodeWatched={stableCbs.toggleEpisodeWatched}
              onFirstFrameRender={stableCbs.firstFrameRender}
              onEnterPip={stableCbs.enterPip}
              onToggleFullscreen={stableCbs.toggleFullscreen}
              onGoHome={stableCbs.goHome}
              onRetry={stableCbs.retryPlayback}
              onClose={stableCbs.closePlayer}
              onRegisterBackHandler={stableCbs.registerPlayerBackHandler}
            />
          )}

          {/* Home Hub Screen */}
          {!isFullscreen && activeScreen === "home" && (
            <AnimatedScreenTransition transitionKey="home" style={styles.mainContent}>
              <HomeHubScreen
                isTvLayout={isTvLayout}
                channelCount={channels.length}
                repoCount={repos.length}
                pluginCount={installedPlugins.length}
                sourceLabel={sourceLabel}
                watchHistory={watchHistory}
                watchlist={libraryState.watchlist}
                favoriteChannels={libraryState.favoriteChannels}
                remotePeers={remotePeers}
                connectedPeer={connectedPeer}
                incomingPeers={incomingPeers}
                remoteSupported={remoteSupported}
                onDismissIncomingPeer={stableCbs.dismissIncomingPeer}
                onRefreshPeers={stableCbs.refreshPeers}
                onConnectPeer={stableCbs.connectPeer}
                onDisconnectPeer={stableCbs.disconnectPeer}
                onResumeHistory={stableCbs.resumeHistory}
                onRemoveHistory={stableCbs.removeHistory}
                onOpenWatchlistItem={stableCbs.openWatchlistItem}
                onPlayFavoriteChannel={stableCbs.playFavoriteChannel}
                onSelectSection={stableCbs.selectSection}
              />
            </AnimatedScreenTransition>
          )}

          {/* Keep DiscoverScreen mounted across discover/search and fullscreen so active link resolution is not aborted */}
          {(activeScreen === "discover" || activeScreen === "search") && (
            <View
              pointerEvents={isFullscreen ? "none" : "auto"}
              importantForAccessibility={isFullscreen ? "no-hide-descendants" : "auto"}
              style={isFullscreen ? styles.hiddenScreen : styles.mainContent}
            >
              <AnimatedScreenTransition transitionKey={activeScreen} style={styles.mainContent}>
                <DiscoverScreen
                  mode={activeScreen === "search" ? "search" : "browse"}
                  isTvLayout={isTvLayout}
                  isHidden={isFullscreen}
                  isPlayerActive={Boolean(playbackSource)}
                  repos={repos}
                  unifiedSearchEnabled={true}
                  catalogCacheEnabled={settings.catalogCacheEnabled}
                  catalogRefreshNonce={catalogRefreshNonce}
                  catalogClearNonce={catalogClearNonce}
                  tvSearchTrigger={discoverSearchTrigger}
                  tvFilterTrigger={discoverFilterTrigger}
                  onTvFilterMetaChange={setDiscoverFilterMeta}
                  onCatalogCacheStats={stableCbs.reportCatalogCacheStats}
                  detailPreviewEnabled={settings.detailPreviewEnabled}
                  preferredVideoLang={settings.preferredVideoLang}
                  installedPlugins={installedPlugins}
                  activePluginId={activePluginId}
                  onSelectPlugin={setActivePluginId}
                  watchlist={libraryState.watchlist}
                  episodeProgress={libraryState.episodeProgress}
                  watchHistory={watchHistory}
                  onToggleWatchlist={stableCbs.toggleWatchlist}
                  onToggleEpisodeWatched={stableCbs.toggleEpisodeWatched}
                  pendingDetailItem={pendingDetailItem}
                  onConsumePendingDetail={stableCbs.consumePendingDetail}
                  onRegisterEpisodeLoader={stableCbs.registerEpisodeLoader}
                  onRegisterBackHandler={stableCbs.registerDiscoverBackHandler}
                  onStartResolvingStream={stableCbs.startResolvingStream}
                  onResolveStreamFailed={stableCbs.resolveStreamFailed}
                  onPlayStream={stableCbs.playStream}
                  onAppendSources={stableCbs.appendSources}
                  onGoToPlugins={stableCbs.goToPlugins}
                />
              </AnimatedScreenTransition>
            </View>
          )}

          {/* Other Screen Content */}
          {!isFullscreen &&
            activeScreen !== "home" &&
            activeScreen !== "discover" &&
            activeScreen !== "search" && (
          <AnimatedScreenTransition transitionKey={activeScreen} style={styles.mainContent}>
            {activeScreen === "live" && (
              <LiveTvScreen
                isTvLayout={isTvLayout}
                playlists={playlists}
                channels={channels}
                filteredChannels={filteredChannels}
                categories={categories}
                selectedCategory={selectedCategory}
                selectedChannelId={playbackSource?.id}
                favoriteChannelUrls={favoriteChannelUrls}
                search={search}
                loadingSavedPlaylist={loadingSavedPlaylist}
                notice={liveNotice}
                error={liveError}
                onTogglePlaylist={stableCbs.togglePlaylist}
                onToggleFavoriteChannel={stableCbs.toggleFavoriteChannel}
                onMoveChannel={stableCbs.moveChannel}
                onSelectCategory={setSelectedCategory}
                onChangeSearch={setSearch}
                onSelectChannel={stableCbs.playChannel}
                onOpenSourceModal={stableCbs.openSourceModal}
              />
            )}

            {activeScreen === "plugins" && (
              <PluginsScreen
                isTvLayout={isTvLayout}
                repos={repos}
                installedPlugins={installedPlugins}
                preferredRepoId={preferredRepoId}
                busy={pluginBusy}
                error={pluginError}
                notice={pluginNotice}
                onAddRepo={stableCbs.addRepo}
                onRefreshRepo={stableCbs.refreshRepo}
                onRemoveRepo={stableCbs.removeRepo}
                onAddJsProviderUrl={stableCbs.addJsProviderUrl}
                onInstallPlugin={stableCbs.installPlugin}
                onUninstallPlugin={stableCbs.uninstallPlugin}
                onOpenInDiscover={stableCbs.openInDiscover}
              />
            )}

            {activeScreen === "settings" && (
              <SettingsScreen
                isTvLayout={isTvLayout}
                settings={settings}
                playlists={settingsPlaylists}
                sourceLabel={sourceLabel}
                channelCount={channels.length}
                repoCount={repos.length}
                pluginCount={installedPlugins.length}
                onUpdateSettings={stableCbs.updateSettings}
                onClearCloudStreamCache={stableCbs.clearCloudStreamCache}
                catalogCacheStats={catalogCacheStats}
                onRefreshCatalogCache={stableCbs.refreshCatalogCache}
                onClearCatalogCache={stableCbs.clearCatalogCache}
                onClearWatchHistory={stableCbs.clearWatchHistory}
                deviceCode={deviceCode}
                isAdminUnlocked={isAdminUnlocked}
                deviceRegistry={deviceRegistry}
                onRefreshDeviceRegistry={refreshDeviceRegistry}
                onAdminUnlock={handleAdminUnlock}
                onAdminLogout={handleAdminLogout}
                appVersion={CURRENT_APP_VERSION}
                onTogglePlaylist={stableCbs.togglePlaylist}
                onEditPlaylist={stableCbs.editPlaylist}
                onRemoveSinglePlaylist={stableCbs.removeSinglePlaylist}
                onOpenSourceModal={stableCbs.openSourceModal}
                onRemovePlaylist={stableCbs.removeAllPlaylists}
                onGoToPlugins={stableCbs.goToPlugins}
                updateAvailable={updateAvailable}
                isUpdating={isUpdating}
                onCheckForUpdate={stableCbs.checkForUpdatesManually}
                onApplyUpdate={stableCbs.applyUpdate}
                apkUpdateUrl={apkUpdateUrl}
                apkUpdateVersion={apkUpdateVersion}
                onDownloadApkUpdate={stableCbs.downloadApkUpdate}
              />
            )}
          </AnimatedScreenTransition>
          )}
        </View>
        {!isFullscreen && !isTvLayout && settings.liquidGlassEnabled && settings.liquidGlassConfig.ambientGlow && (
          <BottomGlassAmbientGlow
            visible={true}
            height={settings.liquidGlassConfig.barHeight + 34 + safeInsets.bottom}
          />
        )}
      </SafeLiquidGlassBackdrop>

      {!isFullscreen && !isTvLayout && (
        <MobileGlassTabBar
          activeScreen={activeScreen}
          onSelectScreen={stableCbs.selectSection}
          blurTargetRef={mobileBlurTargetRef}
          liquidGlassEnabled={settings.liquidGlassEnabled}
          liquidGlassConfig={settings.liquidGlassConfig}
          bottomInset={safeInsets.bottom}
        />
      )}

      {!isFullscreen && (
        <>
          <SourceModal
            isTvLayout={isTvLayout}
            visible={showPlaylistForm && !editingPlaylist}
            playlistName={playlistName}
            playlistUrl={playlistUrl}
            playlists={settingsPlaylists}
            loading={loading}
            notice={liveNotice}
            error={liveError}
            onChangeName={setPlaylistName}
            onChangeUrl={setPlaylistUrl}
            onLoadUrl={stableCbs.loadUrl}
            onChooseFile={stableCbs.chooseFile}
            onTogglePlaylist={stableCbs.togglePlaylist}
            onEditPlaylist={stableCbs.editPlaylist}
            onRemovePlaylist={stableCbs.removeSinglePlaylist}
            onClose={stableCbs.closeSourceModal}
          />

          <EditPlaylistModal
            isTvLayout={isTvLayout}
            playlist={editingPlaylist}
            saving={editSaving}
            error={editError}
            onSave={stableCbs.savePlaylistEdit}
            onClose={stableCbs.closePlaylistEdit}
          />

          {connectedPeer && (
            <ConnectedRemoteControlBar
              isTvLayout={isTvLayout}
              peer={connectedPeer}
              castMode={castToRemote}
              onToggleCastMode={stableCbs.toggleCastMode}
              onSendCommand={stableCbs.sendPeerCommand}
              onDisconnect={stableCbs.disconnectPeer}
            />
          )}

          <ApkUpdateModal
            isTvLayout={isTvLayout}
            visible={apkModalVisible}
            version={apkUpdateVersion}
            apkUrl={apkUpdateUrl}
            onClose={stableCbs.closeApkModal}
          />
        </>
      )}
      </SafeAreaView>
    </ThemeContext.Provider>
    </TvMotionContext.Provider>
    </TvModeContext.Provider>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingTop: Platform.OS === "android" ? StatusBar.currentHeight : 0
  },
  fullscreenSafeArea: {
    paddingTop: 0
  },
  rootLayout: {
    flex: 1
  },
  rootLayoutTv: {
    flexDirection: "row"
  },
  tvSidebar: {
    width: 214,
    padding: 18,
    backgroundColor: COLORS.surface,
    borderRightWidth: 1,
    borderRightColor: COLORS.border,
    justifyContent: "space-between"
  },
  tvBrandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  tvBadge: {
    color: COLORS.accent,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1
  },
  tvNavList: {
    gap: 6,
    marginVertical: 18,
    flex: 1
  },
  tvNavItem: {
    height: 46,
    paddingHorizontal: 14,
    borderRadius: RADII.md,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: "transparent"
  },
  tvNavItemActive: {
    backgroundColor: COLORS.active,
    borderColor: COLORS.activeBorder
  },
  tvNavIcon: {
    fontSize: 15
  },
  tvNavLabel: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: "700"
  },
  tvNavLabelActive: {
    color: COLORS.accent,
    fontWeight: "800"
  },
  tvSourceBtn: {
    height: 44,
    borderRadius: RADII.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  workspace: {
    flex: 1
  },
  header: {
    height: 52,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "space-between",
    flexDirection: "row"
  },
  backHomeBtn: {
    height: 34,
    paddingHorizontal: 10,
    borderRadius: RADII.md,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  backHomeArrow: {
    color: COLORS.accent,
    fontSize: 20,
    lineHeight: 22,
    fontWeight: "700"
  },
  backHomeText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700"
  },
  headerSectionTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800"
  },
  headerSpacer: {
    width: 72
  },
  brandMark: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.accent,
    alignItems: "center",
    justifyContent: "center"
  },
  brandMarkText: {
    color: COLORS.background,
    fontSize: 18,
    fontWeight: "900"
  },
  brand: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: 0.2
  },
  headerButton: {
    height: 34,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 5,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  headerButtonPlus: {
    color: COLORS.accent,
    fontSize: 17,
    lineHeight: 19,
    fontWeight: "600"
  },
  headerButtonText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700"
  },
  mainContent: {
    flex: 1
  },
  hiddenScreen: {
    display: "none"
  },
  tabBar: {
    flexDirection: "row",
    paddingHorizontal: 8,
    paddingVertical: 7,
    gap: 4,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.surface
  },
  tabItem: {
    flex: 1,
    height: 44,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    borderWidth: 1,
    borderColor: "transparent",
    paddingHorizontal: 2
  },
  tabItemActive: {
    backgroundColor: COLORS.active,
    borderColor: COLORS.activeBorder
  },
  tabIcon: {
    fontSize: 13
  },
  tabLabel: {
    color: COLORS.muted,
    fontSize: 9,
    fontWeight: "700"
  },
  tabLabelActive: {
    color: COLORS.accent,
    fontWeight: "800"
  }
});
