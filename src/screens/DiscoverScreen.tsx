import { SmoothScroller, useTvHorizontalScroll } from "../smoothScroll";
import React, { useCallback, useEffect, useMemo, useRef, useState,
  useSyncExternalStore
} from "react";
import { createValueStore, type ValueStore } from "../valueStore";
import {
  ActivityIndicator,
  Animated,
  Easing,
  FlatList,
  findNodeHandle,
  Image,
  Keyboard,
  Modal,
  PixelRatio,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle
} from "react-native";
import { FlashList } from "@shopify/flash-list";
import {
  cancelNativeRequest,
  cancelNativeRequestsByPrefix,
  createNativeCs3Provider,
  getNativeDeviceHardwareInfo,
  hasNativeCancellableSearch,
  hasNativeLinkStreaming,
  hasNativeSearchBatch,
  installNativeCs3,
  isNativeCs3Supported,
  loadNativeLinksStream,
  searchNativeBatch,
  searchNativeCancellable,
  type NativeSearchBatchEvent
} from "../cloudstream/nativeBridge";
import { createCloudStreamBridge, loadProviderFromPlugin } from "../cloudstream/runtime";
import type {
  CloudStreamJsProvider,
  CloudStreamPluginEntry,
  CloudStreamRepo,
  ContentType,
  EpisodeItem,
  ExtractorLink,
  HomePageList,
  InstalledPlugin,
  LoadResponse,
  SearchResponseItem
} from "../cloudstream/types";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { AnimatedModalCard } from "../components/AnimatedModalCard";
import { FocusablePressable, TvFocusArtworkOverlay } from "../components/FocusablePressable";
import { TvTextInput } from "../components/TvTextInput";
import {
  HeroPreviewPlayer,
  VolumeOffIcon,
  VolumeOnIcon
} from "../components/HeroPreviewPlayer";
import { LanguageFlag } from "../components/LanguageFlag";
import { getPlatformTileBg, PlatformLogoMark } from "../components/PlatformLogoMark";
import { ScreenBackdrop } from "../components/ScreenBackdrop";
import {
  ArrowLeftIcon,
  BookmarkFilledIcon,
  BookmarkIcon,
  CheckIcon,
  ChevronDownIcon,
  CloseIcon,
  EpisodesIcon,
  FolderIcon,
  PlayIcon,
  RefreshIcon,
  SearchIcon,
  SlidersIcon
} from "../components/PlayerIcons";
import { ShimmerPlaceholder } from "../components/ShimmerPlaceholder";
import { isKnownFailedPosterUrl, SmartPosterImage } from "../components/SmartPosterImage";
import type { PlaybackSource } from "../components/VideoPlayerBar";
import {
  findEpisodeProgress,
  findMovieResumeEntry,
  isInWatchlist,
  normalizePosterUrl,
  resolveSmartSeriesResume,
  type EpisodeProgressEntry,
  type WatchlistItem
} from "../libraryLogic";
import { cleanTitleForPosterLookup, isStrictTitleMatch } from "../posterFallbackResolver";
import {
  appendNewUnifiedItems,
  buildHomeFilterChips,
  buildResultFilterChips,
  buildSourceShowcaseRows,
  buildUnifiedSearchList,
  classifyPluginCategories,
  classifyUnifiedItemCategories,
  collectUninstalledRepoPlugins,
  createUnifiedMergeIndex,
  extractCompactTitleAliases,
  isDirectLiveItem,
  isInstallerOrMetaPlugin,
  isMovieOrSeriesPlugin,
  mergeShowcaseAndCuratedItems,
  rebuildUnifiedMergeIndex,
  unifiedItemBucketKey,
  type SourceShowcaseInputSection,
  type UnifiedAltSourceEntry,
  type UnifiedCategoryKey
} from "../unifiedSearchLogic";
import {
  fetchCuratedCatalog,
  fetchCuratedMeta,
  getCachedCuratedCatalog,
  type CuratedCatalogItem,
  type CuratedCatalogPayload
} from "../curatedCatalog";
import {
  buildPlatformSeedSections,
  fetchPlatformCatalog,
  fetchPlatformHomePreviews,
  getCachedPlatformCatalog,
  PLATFORM_HUB_DEFS,
  PLATFORM_HUB_MAP,
  type PlatformCatalogItem,
  type PlatformCatalogPayload,
  type PlatformCatalogSection
} from "../platformCatalog";
import {
  buildProviderQueryVariants,
  buildSearchRootQueries,
  extractYearFromTitle,
  isLikelyMovieCollectionTitle,
  matchesFlexibleTitle,
  matchesSearchQuery,
  normalizeSearchText,
  scoreSearchRelevance,
  scoreTitleMatchQuality,
  tokenizeSearchQuery
} from "../searchUtils";
import {
  addSearchHistoryTerm,
  loadSearchHistory,
  saveSearchHistory
} from "../searchHistoryStorage";
import {
  isMatchingTempBundleRecord,
  loadTempBundleIndex,
  saveTempBundleIndex,
  type PersistedTempBundleMap
} from "../tempBundleStorage";
import {
  clearStreamProbeCache,
  getCachedStreamContentType,
  getSourceQualityScore,
  inferInitialContentType,
  isExactPreferredPlugin,
  isLikelyDolbyVisionSource,
  isStreamMarkedUnplayable,
  isStrictlyWrongVideoLangSource,
  isUnsupportedProtocolUrl,
  probeStreamReachable,
  prioritizePreferredSource,
  rankSourcesForPlayback,
  recordSourceHostFailure,
  recordSourceHostSuccess,
  scorePluginVideoLanguage,
  shouldIncludePluginForVideoLang,
  type VideoLangPref
} from "../streamHelper";
import {
  getAdaptivePerfProfile,
  getPluginHealthScore,
  isPluginCircuitOpen,
  recordPluginFailure,
  recordPluginSuccess
} from "../adaptivePerf";
import {
  getResolvedSourcesForTitle,
  recordResolvedSourceForTitle,
  removeResolvedSourceForTitle,
  warmResolvedSourceCache
} from "../resolvedSourceCache";
import { resolveYoutubeTrailerLink } from "../trailerResolver";
import {
  canLoadDexPlugin,
  cancelScheduledTasksByTag,
  configureSearchSchedulerForTier,
  getSearchSchedulerLimits,
  isDexPluginWarm,
  isSearchSchedulerCancelledError,
  scheduleSearchTask,
  setSearchSchedulerFocusMode,
  type SearchPriority
} from "../searchScheduler";

import { COLORS, RADII, type ThemePreset, useTheme } from "../theme";
import { isTvOrWsaDevice } from "../deviceEnv";
import { type TvScale, useTvMotionPrefs, useTvScale } from "../tvScale";
import type { WatchHistoryItem } from "../watchHistoryStorage";
import {
  createEmptyCatalogCache,
  getCatalogCacheStats,
  isCachedPluginStale,
  queryCatalogCacheSearch,
  upsertCachedPluginHome,
  upsertCachedSearchItems,
  setCatalogCacheLimits,
  type CatalogCacheSnapshot
} from "../catalogCacheLogic";
import {
  loadCatalogCache,
  scheduleSaveCatalogCache
} from "../catalogCacheStorage";

type DiscoverScreenProps = {
  mode?: "browse" | "search";
  isTvLayout?: boolean;
  isHidden?: boolean;
  isPlayerActive?: boolean;
  repos?: CloudStreamRepo[];
  unifiedSearchEnabled?: boolean;
  catalogCacheEnabled?: boolean;
  catalogRefreshNonce?: number;
  catalogClearNonce?: number;
  tvSearchTrigger?: number;
  tvFilterTrigger?: number;
  onTvFilterMetaChange?: (meta: { label: string; active: boolean }) => void;
  onCatalogCacheStats?: (stats: { pluginCount: number; itemCount: number }) => void;
  detailPreviewEnabled?: boolean;
  preferredVideoLang?: VideoLangPref;
  installedPlugins: InstalledPlugin[];
  activePluginId: string | null;
  onSelectPlugin: (pluginId: string) => void;
  watchlist?: WatchlistItem[];
  episodeProgress?: Record<string, EpisodeProgressEntry>;
  watchHistory?: WatchHistoryItem[];
  onToggleWatchlist?: (item: Omit<WatchlistItem, "id" | "addedAt">) => void;
  onToggleEpisodeWatched?: (showTitle: string, episode: EpisodeItem) => void;
  pendingDetailItem?: WatchlistItem | null;
  onConsumePendingDetail?: () => void;
  onStartResolvingStream: (meta: {
    id: string;
    title: string;
    subtitle: string;
    isLive: boolean;
    posterUrl?: string;
    statusHint?: string;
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
    episodes?: EpisodeItem[];
    resumeAtSeconds?: number;
  }) => void;
  onResolveStreamFailed: (message: string) => void;
  onPlayStream: (
    source: PlaybackSource,
    allSources?: PlaybackSource[],
    episodes?: EpisodeItem[]
  ) => void;
  onAppendSources?: (extraSources: PlaybackSource[]) => void;
  onRegisterEpisodeLoader?: (
    loader: (
      episode: EpisodeItem,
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
  ) => void;
  onRegisterBackHandler?: (fn: (() => boolean) | null) => void;
  onGoToPlugins: () => void;
};

type DiscoverCardItem = SearchResponseItem & {
  pluginId: string;
  pluginName: string;
  pluginLanguage?: string;
  repoName: string;
  pluginTvTypes?: string[];
  altPosterUrl?: string;
  altPosterHeaders?: Record<string, string>;
  genres?: string[];
  description?: string;
  backgroundPosterUrl?: string;
  curatedRawId?: string;
  originalTitle?: string;
  altSources?: UnifiedAltSourceEntry[];
};

type CategoryRowData = {
  id: string;
  name: string;
  subtitle?: string;
  layout?: "standard" | "top10" | "wide";
  items: DiscoverCardItem[];
};

type SearchPluginGroup = {
  pluginId: string;
  pluginName: string;
  items: DiscoverCardItem[];
  bestScore: number;
};

type SearchRepoSectionData = {
  id: string;
  repoName: string;
  totalCount: number;
  bestScore: number;
  plugins: SearchPluginGroup[];
};

const bridge = createCloudStreamBridge();

function filterPluginsByVideoLang<T>(
  list: T[],
  getPlugin: (item: T) => { language?: string; name?: string },
  pref: VideoLangPref
): T[] {
  if (pref === "all" || list.length === 0) return list;
  const exact = list.filter(item => isExactPreferredPlugin(getPlugin(item), pref));
  if (exact.length > 0) return exact;
  const compatible = list.filter(item => shouldIncludePluginForVideoLang(getPlugin(item), pref));
  return compatible.length > 0 ? compatible : list;
}

function canonicalPlatformKey(
  it: Pick<PlatformCatalogItem, "type" | "name" | "originalTitle">
): string {
  const norm =
    normalizeSearchText(it.originalTitle || it.name) ||
    normalizeSearchText(it.name);
  return `${it.type}::${norm}`;
}

function mergePlatformSections(
  hydratedSections: PlatformCatalogSection[],
  seedSections: PlatformCatalogSection[]
): PlatformCatalogSection[] {
  if (hydratedSections.length === 0) return seedSections;
  if (seedSections.length === 0) return hydratedSections;
  const byId = new Map<string, PlatformCatalogSection>();
  const orderedIds: string[] = [];
  for (const s of hydratedSections) {
    byId.set(s.id, { ...s, items: [...s.items] });
    orderedIds.push(s.id);
  }
  for (const ss of seedSections) {
    const existing = byId.get(ss.id);
    if (!existing) {
      byId.set(ss.id, { ...ss, items: [...ss.items] });
      orderedIds.push(ss.id);
      continue;
    }
    const seen = new Set(existing.items.map(it => canonicalPlatformKey(it)));
    const seenNames = new Set(
      existing.items.map(it => `${it.type}::${normalizeSearchText(it.name)}`)
    );
    for (const sit of ss.items) {
      const ck = canonicalPlatformKey(sit);
      const nk = `${sit.type}::${normalizeSearchText(sit.name)}`;
      if (seen.has(ck) || seenNames.has(nk)) continue;
      seen.add(ck);
      seenNames.add(nk);
      existing.items.push(sit);
    }
  }
  return orderedIds.map(id => byId.get(id)!).filter(Boolean);
}

const CARD_WIDTH = 120;
const TV_CARD_WIDTH = 104;
const TV_CARD_HEIGHT = 136;
const CARD_GAP = 12;
const CARD_SLOT = CARD_WIDTH + 6 + CARD_GAP;
const MAX_HOME_CACHE = 24;
const MAX_DETAIL_CACHE = 60;
const MAX_LINKS_CACHE = 100;
const SEARCH_PLUGIN_TIMEOUT_MS = 7000;
const UNIFIED_SEARCH_PLUGIN_TIMEOUT_MS = 6500;
const UNIFIED_PROVIDER_LOAD_TIMEOUT_MS = 5500;
const INSTALL_TEMP_TIMEOUT_MS = 9000;
const UNIFIED_SEARCH_MAX_MS = 26000;
const CURATED_MATCH_MAX_MS = 30000;
const EMPTY_PREVIEW_LINKS: ExtractorLink[] = [];

function isSuspiciousMoviePackEpisodes(
  episodes?: EpisodeItem[] | null,
  loadedName?: string | null
): boolean {
  if (!episodes || episodes.length === 0) return false;
  if (isLikelyMovieCollectionTitle(loadedName)) return true;
  if (episodes.length >= 2) {
    const movieLikeCount = episodes.filter(ep => {
      const n = (ep?.name || "").trim();
      if (!n) return false;
      const hasEpWord = /(?:sezon|season|b[öo]l[üu]m|episode|\bs\d+e\d+\b|\bep\.?\s*\d+\b)/i.test(n);
      if (hasEpWord) return false;
      const hasYear = /\b(19\d{2}|20[0-3]\d)\b/.test(n);
      const hasNumberedFilm = /\b(?:\d+\.\s*film|film\s*\d+|movie\s*\d+)\b/i.test(n);
      return hasYear || hasNumberedFilm;
    }).length;
    if (movieLikeCount >= Math.max(2, Math.ceil(episodes.length * 0.6))) {
      return true;
    }
  }
  return false;
}

function isValidLoadedCandidate(
  targetTitles: Array<string | undefined | null>,
  targetType: ContentType | undefined,
  targetYear: number | undefined,
  loaded: LoadResponse,
  fallbackName?: string
): { ok: boolean; quality: number; effYear?: number } {
  const hasEps = Boolean(loaded.episodes && loaded.episodes.length > 0);
  const isSeries = targetType === "TvSeries" || targetType === "Anime";
  const isMovie = targetType === "Movie";
  if (isSeries) {
    if (!hasEps || loaded.type === "Movie") return { ok: false, quality: 0 };
    if (isSuspiciousMoviePackEpisodes(loaded.episodes, loaded.name || fallbackName)) {
      return { ok: false, quality: 0 };
    }
  }
  if (isMovie) {
    if (loaded.type === "TvSeries" || loaded.type === "Anime") return { ok: false, quality: 0 };
    if (hasEps && (loaded.episodes?.length || 0) > 1) return { ok: false, quality: 0 };
  }
  const effYear =
    loaded.year ?? extractYearFromTitle(loaded.name) ?? extractYearFromTitle(fallbackName);
  if (targetYear && effYear && Math.abs(targetYear - effYear) >= 3) {
    return { ok: false, quality: 0, effYear };
  }
  const quality = scoreTitleMatchQuality(targetTitles, loaded.name || fallbackName || "", {
    targetType,
    targetYear,
    candYear: effYear
  });
  return { ok: quality > 0, quality, effYear };
}

function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  onTimeout?: () => void
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      if (onTimeout) {
        try {
          onTimeout();
        } catch {
          // ignore cleanup failure
        }
      }
      reject(new Error("timeout"));
    }, timeoutMs);
    promise.then(
      val => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(val);
      },
      err => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

const POSTER_FALLBACK_STYLE = [{ flex: 1, width: "100%" as const, height: "100%" as const, borderRadius: RADII.md }, { alignItems: "center" as const, justifyContent: "center" as const, padding: 8, backgroundColor: COLORS.card }];

const PosterCard = React.memo(function PosterCard({
  item,
  showPluginBadge,
  showSourceCount = false,
  isTvLayout = false,
  tv,
  cardWidth,
  cardHeight,
  onPress,
  onCardFocus,
  onCardBlur,
  suppressFocusOverlay = false,
  nextFocusUpNode,
  deferImage = false
}: {
  item: DiscoverCardItem;
  showPluginBadge?: boolean;
  showSourceCount?: boolean;
  isTvLayout?: boolean;
  tv?: TvScale;
  cardWidth?: number;
  cardHeight?: number;
  onPress: (item: DiscoverCardItem) => void;
  onCardFocus?: () => void;
  onCardBlur?: () => void;
  suppressFocusOverlay?: boolean;
  nextFocusUpNode?: number | null;
  deferImage?: boolean;
}) {
  const hasCustomSize = typeof cardWidth === "number" && cardWidth > 0;
  const imgW = hasCustomSize
    ? Math.max(60, cardWidth - 6)
    : isTvLayout
      ? (tv ? Math.round(TV_CARD_WIDTH * tv.k) : TV_CARD_WIDTH)
      : CARD_WIDTH;
  const imgH =
    hasCustomSize && typeof cardHeight === "number"
      ? Math.max(88, cardHeight)
      : hasCustomSize
        ? Math.round(imgW * 1.46)
        : isTvLayout
          ? (tv ? Math.round(TV_CARD_HEIGHT * tv.k) : TV_CARD_HEIGHT)
          : 172;
  const handlePress = useCallback(() => {
    onPress(item);
  }, [item, onPress]);

  return (
    <FocusablePressable
      disableFocusScale={!isTvLayout}
      hideFocusRing={isTvLayout}
      noFocusWash={isTvLayout}
      focusRadius={RADII.md}
      nextFocusUp={nextFocusUpNode ?? undefined}
      onFocus={onCardFocus}
      onPress={handlePress}
      style={[
        styles.posterCard,
        hasCustomSize ? { width: cardWidth } : isTvLayout && { width: imgW + 6 }
      ]}
    >
      {({ focused }) => (
        <>
          <View style={[styles.posterImageWrap, { width: imgW, height: imgH }]}>
              <SmartPosterImage
                uri={item.posterUrl}
                pageUrl={item.url}
                headers={item.posterHeaders}
                altPosterUrl={item.altPosterUrl}
                altPosterHeaders={item.altPosterHeaders}
                title={item.name}
                contentType={item.type}
                resizeMode="cover"
                deferLoad={deferImage}
                style={styles.posterImage}
                fallbackStyle={POSTER_FALLBACK_STYLE}
                fallbackLabel={item.name}
              />
              {!!item.quality && (
                <View style={styles.qualityBadge}>
                  <Text style={[styles.qualityBadgeText, isTvLayout && { fontSize: tv ? tv.font(9, 10) : 10 }]}>
                    {item.quality}
                  </Text>
                </View>
              )}
              {showSourceCount && !!item.altSources?.length && (
                <View style={styles.sourceCountBadge}>
                  <Text style={[styles.sourceCountBadgeText, isTvLayout && { fontSize: tv ? tv.font(9, 10) : 10 }]}>
                    {item.altSources.length + 1} kaynak
                  </Text>
                </View>
              )}
              {!!item.rating && (
                <View style={styles.ratingBadge}>
                  <Text style={[styles.ratingBadgeText, isTvLayout && { fontSize: tv ? tv.font(10, 11) : 11 }]}>
                    ★ {item.rating}
                  </Text>
                </View>
              )}
              {isTvLayout && <TvFocusArtworkOverlay active={focused} radius={RADII.md} />}
          </View>
          <Text
            numberOfLines={1}
            style={[
              styles.posterTitle,
              isTvLayout && {
                fontSize: tv ? tv.font(12, 15) : 15,
                lineHeight: tv ? tv.font(16, 19) : 19,
                marginTop: 5
              },
              isTvLayout && focused && { color: "#FFFFFF", fontWeight: "800" }
            ]}
          >
            {item.name}
          </Text>
          <Text
            numberOfLines={1}
            style={[
              styles.posterMeta,
              isTvLayout && { fontSize: tv ? tv.font(10, 12) : 12, marginTop: 1 },
              isTvLayout && focused && { color: "rgba(255, 255, 255, 0.78)" }
            ]}
          >
            {showPluginBadge
              ? `${item.pluginName} • ${item.type}`
              : `${item.type}${item.year ? ` • ${item.year}` : ""}`}
          </Text>
        </>
      )}
    </FocusablePressable>
  );
});

const WideBackdropCard = React.memo(function WideBackdropCard({
  item,
  isTvLayout = false,
  tv,
  onPress,
  onCardFocus,
  onCardBlur,
  suppressFocusOverlay = false,
  nextFocusUpNode
}: {
  item: DiscoverCardItem;
  isTvLayout?: boolean;
  tv?: TvScale;
  onPress: (item: DiscoverCardItem) => void;
  onCardFocus?: () => void;
  onCardBlur?: () => void;
  suppressFocusOverlay?: boolean;
  nextFocusUpNode?: number | null;
}) {
  const cardW = isTvLayout ? Math.round(206 * (tv ? tv.k : 1)) : 228;
  const cardH = Math.round(cardW * 0.5625);
  const handlePress = useCallback(() => {
    onPress(item);
  }, [item, onPress]);

  return (
    <FocusablePressable
      disableFocusScale={!isTvLayout}
      hideFocusRing={isTvLayout && suppressFocusOverlay}
      noFocusWash={isTvLayout}
      focusRadius={RADII.md}
      nextFocusUp={nextFocusUpNode ?? undefined}
      onFocus={onCardFocus}
      onBlur={onCardBlur}
      onPress={handlePress}
      style={[styles.wideCard, { width: cardW, height: cardH }]}
    >
      <SmartPosterImage
        uri={item.backgroundPosterUrl || item.posterUrl}
        pageUrl={item.pluginId === "__curated__" ? undefined : item.url}
        headers={item.posterHeaders}
        title={item.name}
        contentType={item.type}
        resizeMode="cover"
        style={StyleSheet.absoluteFill}
        fallbackStyle={[StyleSheet.absoluteFill, { backgroundColor: COLORS.card }]}
        fallbackLabel={item.name}
      />
      <View pointerEvents="none" style={styles.wideCardScrim}>
        <View style={styles.wideCardMetaRow}>
          {!!item.rating && (
            <Text style={[styles.wideCardRating, isTvLayout && { fontSize: tv ? tv.font(10, 12) : 12 }]}>
              ★ {item.rating}
            </Text>
          )}
          {!!item.year && (
            <Text style={[styles.wideCardYear, isTvLayout && { fontSize: tv ? tv.font(10, 12) : 12 }]}>
              {item.year}
            </Text>
          )}
        </View>
        <Text
          numberOfLines={1}
          style={[styles.wideCardTitle, isTvLayout && { fontSize: tv ? tv.font(12, 15) : 15 }]}
        >
          {item.name}
        </Text>
      </View>
    </FocusablePressable>
  );
});

const CategoryCarouselRow = React.memo(function CategoryCarouselRow({
  category,
  rowIndex = -1,
  showPluginBadge = false,
  isTvLayout = false,
  tv,
  onPressItem,
  onRowFocus,
  nextFocusUpNode
}: {
  category: CategoryRowData;
  rowIndex?: number;
  showPluginBadge?: boolean;
  isTvLayout?: boolean;
  tv?: TvScale;
  onPressItem: (item: DiscoverCardItem) => void;
  onRowFocus?: (rowIndex: number) => void;
  nextFocusUpNode?: number | null;
}) {
  const hListRef = useRef<FlatList<DiscoverCardItem>>(null);
  const theme = useTheme();
  const layout = category.layout || "standard";
  const isTop10 = layout === "top10";
  const isWide = layout === "wide";
  const cardW = isTvLayout ? (tv ? Math.round(TV_CARD_WIDTH * tv.k) : TV_CARD_WIDTH) : CARD_WIDTH;
  const cardH = isTvLayout ? (tv ? Math.round(TV_CARD_HEIGHT * tv.k) : TV_CARD_HEIGHT) : 172;
  const wideW = isTvLayout ? Math.round(206 * (tv ? tv.k : 1)) : 228;
  const wideH = Math.round(wideW * 0.5625);
  const rankW = isTvLayout ? Math.round(38 * (tv ? tv.k : 1)) : 40;
  const slotSize = isWide
    ? wideW + CARD_GAP
    : isTop10
      ? cardW + 6 + rankW + 4
      : isTvLayout
        ? cardW + 6 + CARD_GAP
        : CARD_SLOT;
  const tvHScroll = useTvHorizontalScroll(hListRef, slotSize, category.items.length);

  // Scoped GPU-synced sliding indicator for horizontal TV rows (never desyncs on vertical or horizontal scroll).
  const tvMotion = useTvMotionPrefs();
  const useRowGlide = false;
  const baseW = isWide ? wideW : cardW;
  const baseH = isWide ? wideH : cardH;
  const focusFactor =
    tvMotion.focusScale === "auto" ? 1.08 : 1 + tvMotion.focusScale / 100;
  const k = tv ? tv.k : 1;
  // Exact scaled poster bounds so the growing artwork never overflows the sliding frame.
  const scaledW = baseW * focusFactor;
  const scaledH = baseH * focusFactor;
  const cardCenterY = isWide ? 10 + baseH / 2 : 10 + (3 + baseH + 41 * k + 3) / 2;
  const artTopUnscaled = isWide ? 10 : 13;
  const ringW = Math.round(scaledW + 2);
  const ringH = Math.round(scaledH + 2);
  const ringLeft = Math.round((isWide ? 14 : 17) - (scaledW - baseW) / 2 - 1);
  const ringTop = Math.round(cardCenterY + (artTopUnscaled - cardCenterY) * focusFactor - 1);

  const scrollX = useRef(new Animated.Value(0)).current;
  const glideX = useRef(new Animated.Value(0)).current;
  const rowActiveOpacity = useRef(new Animated.Value(0)).current;
  const rowBreath = useRef(new Animated.Value(1)).current;
  const rowVisibleRef = useRef(false);
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const breathLoopRef = useRef<Animated.CompositeAnimation | null>(null);

  const indicatorTranslateX = useMemo(
    () => Animated.subtract(glideX, scrollX),
    [glideX, scrollX]
  );
  const indicatorBorderOpacity = useMemo(
    () => Animated.multiply(rowActiveOpacity, rowBreath),
    [rowActiveOpacity, rowBreath]
  );
  const nativeOnScroll = useMemo(
    () =>
      useRowGlide
        ? Animated.event(
            [{ nativeEvent: { contentOffset: { x: scrollX } } }],
            { useNativeDriver: true, listener: tvHScroll.onScroll }
          )
        : undefined,
    [scrollX, tvHScroll.onScroll, useRowGlide]
  );

  useEffect(() => {
    return () => {
      if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
      breathLoopRef.current?.stop();
    };
  }, []);

  const handleCardBlur = useCallback(() => {
    if (!useRowGlide) return;
    if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
    blurTimerRef.current = setTimeout(() => {
      rowVisibleRef.current = false;
      breathLoopRef.current?.stop();
      breathLoopRef.current = null;
      rowBreath.setValue(1);
      Animated.timing(rowActiveOpacity, {
        toValue: 0,
        duration: 110,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true
      }).start();
    }, 80);
  }, [rowActiveOpacity, rowBreath, useRowGlide]);

  const handleCardFocusAt = useCallback(
    (index: number) => {
      if (!isTvLayout) return;
      if (useRowGlide) {
        if (blurTimerRef.current) {
          clearTimeout(blurTimerRef.current);
          blurTimerRef.current = null;
        }
        const targetX = index * slotSize;
        if (!rowVisibleRef.current) {
          rowVisibleRef.current = true;
          glideX.setValue(targetX);
          Animated.timing(rowActiveOpacity, {
            toValue: 1,
            duration: 110,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true
          }).start();
          breathLoopRef.current?.stop();
          rowBreath.setValue(1);
          breathLoopRef.current = Animated.loop(
            Animated.sequence([
              Animated.timing(rowBreath, {
                toValue: 0.4,
                duration: 1100,
                easing: Easing.inOut(Easing.sin),
                useNativeDriver: true
              }),
              Animated.timing(rowBreath, {
                toValue: 1,
                duration: 1100,
                easing: Easing.inOut(Easing.sin),
                useNativeDriver: true
              })
            ])
          );
          breathLoopRef.current.start();
        } else {
          // Physically glide to the newly focused card on the GPU thread.
          Animated.spring(glideX, {
            toValue: targetX,
            stiffness: 310,
            damping: 27,
            mass: 0.72,
            useNativeDriver: true
          }).start();
        }
      }
      try {
        tvHScroll.scrollToIndex(index);
      } catch {
        // Ignore out-of-range focus scroll
      }
      if (rowIndex >= 0) {
        onRowFocus?.(rowIndex);
      }
    },
    [glideX, isTvLayout, onRowFocus, rowActiveOpacity, rowBreath, rowIndex, slotSize, tvHScroll, useRowGlide]
  );

  const renderPoster = useCallback(
    ({ item, index }: { item: DiscoverCardItem; index: number }) => {
      const onFocusThis = isTvLayout ? () => handleCardFocusAt(index) : undefined;
      if (isWide) {
        return (
          <WideBackdropCard
            item={item}
            isTvLayout={isTvLayout}
            tv={tv}
            onPress={onPressItem}
            onCardFocus={onFocusThis}
            onCardBlur={useRowGlide ? handleCardBlur : undefined}
            suppressFocusOverlay={useRowGlide}
            nextFocusUpNode={nextFocusUpNode}
          />
        );
      }
      if (isTop10) {
        return (
          <View style={[styles.top10ItemWrap, { width: slotSize - 4 }]}>
            <Text
              style={[
                styles.top10RankText,
                {
                  width: rankW + 8,
                  fontSize: isTvLayout ? Math.round(62 * (tv ? tv.k : 1)) : 68,
                  lineHeight: isTvLayout ? Math.round(68 * (tv ? tv.k : 1)) : 74
                }
              ]}
            >
              {index + 1}
            </Text>
            <View style={{ marginLeft: -10, zIndex: 2 }}>
              <PosterCard
                item={item}
                showPluginBadge={showPluginBadge}
                isTvLayout={isTvLayout}
                tv={tv}
                onPress={onPressItem}
                onCardFocus={onFocusThis}
                nextFocusUpNode={nextFocusUpNode}
              />
            </View>
          </View>
        );
      }
      return (
        <PosterCard
          item={item}
          showPluginBadge={showPluginBadge}
          isTvLayout={isTvLayout}
          tv={tv}
          onPress={onPressItem}
          onCardFocus={onFocusThis}
          onCardBlur={useRowGlide ? handleCardBlur : undefined}
          suppressFocusOverlay={useRowGlide}
          nextFocusUpNode={nextFocusUpNode}
        />
      );
    },
    [
      handleCardBlur,
      handleCardFocusAt,
      isTop10,
      isTvLayout,
      isWide,
      nextFocusUpNode,
      onPressItem,
      rankW,
      showPluginBadge,
      slotSize,
      tv,
      useRowGlide
    ]
  );

  const keyExtractor = useCallback(
    (item: DiscoverCardItem, idx: number) => `${item.pluginId}-${item.url}-${idx}`,
    []
  );

  const getItemLayout = useCallback(
    (_: ArrayLike<DiscoverCardItem> | null | undefined, index: number) => ({
      length: slotSize,
      offset: slotSize * index,
      index
    }),
    [slotSize]
  );

  const handleScrollToIndexFailed = useCallback(
    (info: { index: number; averageItemLength: number }) => {
      hListRef.current?.scrollToOffset({
        offset: Math.max(0, info.index * slotSize - 40),
        animated: true
      });
    },
    [slotSize]
  );

  return (
    <View style={[styles.section, isTvLayout && { marginTop: 6, marginBottom: 4 }]}>
      <View style={styles.sectionTitleRow}>
        <View style={[styles.sectionAccentBar, isTop10 && { height: 18 }]} />
        <Text
          numberOfLines={1}
          style={[
            styles.sectionTitle,
            { marginBottom: 0, marginLeft: 0 },
            isTvLayout && {
              fontSize: tv ? tv.font(15, 19) : 19
            }
          ]}
        >
          {category.name}
          {!isTop10 ? ` (${category.items.length})` : ""}
        </Text>
      </View>
      {!!category.subtitle && (
        <Text
          numberOfLines={1}
          style={[
            styles.sectionSubtitle,
            isTvLayout && { fontSize: tv ? tv.font(11, 13) : 13, marginBottom: 4 }
          ]}
        >
          {category.subtitle}
        </Text>
      )}
      <View style={{ position: "relative" }}>
        <FlatList
          ref={hListRef}
          horizontal
          data={category.items}
          onScroll={useRowGlide ? nativeOnScroll : isTvLayout ? tvHScroll.onScroll : undefined}
          onLayout={isTvLayout ? tvHScroll.onLayout : undefined}
          scrollEventThrottle={16}
          keyExtractor={keyExtractor}
          renderItem={renderPoster}
          getItemLayout={getItemLayout}
          onScrollToIndexFailed={handleScrollToIndexFailed}
          removeClippedSubviews={false}
          showsHorizontalScrollIndicator={false}
          initialNumToRender={isTvLayout ? 6 : isWide ? 4 : 5}
          maxToRenderPerBatch={isTvLayout ? 4 : isWide ? 3 : 5}
          windowSize={isTvLayout ? 5 : 3}
          updateCellsBatchingPeriod={50}
          contentContainerStyle={[
            styles.carousel,
            isWide && { gap: CARD_GAP },
            isTvLayout && { paddingVertical: 10, paddingHorizontal: 14 }
          ]}
        />
        {useRowGlide && (
          <>
            <Animated.View
              pointerEvents="none"
              style={{
                position: "absolute",
                left: ringLeft,
                top: ringTop,
                width: ringW,
                height: ringH,
                borderRadius: RADII.md,
                backgroundColor: theme.accentSoft,
                opacity: rowActiveOpacity,
                transform: [{ translateX: indicatorTranslateX }]
              }}
            />
            <Animated.View
              pointerEvents="none"
              style={{
                position: "absolute",
                left: ringLeft,
                top: ringTop,
                width: ringW,
                height: ringH,
                borderRadius: RADII.md,
                borderWidth: 2,
                borderColor: theme.accent,
                opacity: indicatorBorderOpacity,
                transform: [{ translateX: indicatorTranslateX }]
              }}
            />
          </>
        )}
      </View>
    </View>
  );
});

const SearchPluginRow = React.memo(function SearchPluginRow({
  group,
  sideBySide,
  isTvLayout,
  isLandscape = false,
  tv,
  theme,
  onPressItem,
  onCardFocus,
  deferImages = false
}: {
  group: SearchPluginGroup;
  sideBySide: boolean;
  isTvLayout: boolean;
  isLandscape?: boolean;
  tv?: TvScale;
  theme: ReturnType<typeof useTheme>;
  onPressItem: (item: DiscoverCardItem) => void;
  onCardFocus?: () => void;
  deferImages?: boolean;
}) {
  const hListRef = useRef<FlatList<DiscoverCardItem>>(null);
  const cardW = isTvLayout ? (tv ? Math.round(TV_CARD_WIDTH * tv.k) : TV_CARD_WIDTH) : CARD_WIDTH;
  const slotSize = isTvLayout ? cardW + 6 + CARD_GAP : CARD_SLOT;
  const tvHScroll = useTvHorizontalScroll(hListRef, slotSize, group.items.length);

  const renderPoster = useCallback(
    ({ item, index }: { item: DiscoverCardItem; index: number }) => (
      <PosterCard
        item={item}
        isTvLayout={isTvLayout}
        tv={tv}
        onPress={onPressItem}
        onCardFocus={() => {
          onCardFocus?.();
          if (isTvLayout) {
            try {
              tvHScroll.scrollToIndex(index);
            } catch {
              // ignore
            }
          }
        }}
        deferImage={deferImages}
      />
    ),
    [deferImages, isTvLayout, tv, onPressItem, onCardFocus]
  );

  const keyExtractor = useCallback(
    (item: DiscoverCardItem, idx: number) => `${item.pluginId}-${item.url}-${idx}`,
    []
  );

  const getItemLayout = useCallback(
    (_: ArrayLike<DiscoverCardItem> | null | undefined, index: number) => ({
      length: slotSize,
      offset: slotSize * index,
      index
    }),
    [slotSize]
  );

  return (
    <View style={sideBySide ? styles.searchPluginSideRow : styles.searchPluginStackRow}>
      <View
        style={[
          sideBySide ? styles.searchPluginLabelCol : styles.searchPluginLabelTop,
          sideBySide && {
            width: isTvLayout
              ? (tv ? tv.dim(126, 152) : 152)
              : isLandscape
                ? 112
                : 96,
            borderRightColor: theme.borderTint
          }
        ]}
      >
        <Text
          numberOfLines={sideBySide ? 2 : 1}
          style={[
            styles.searchPluginName,
            isTvLayout && { fontSize: tv ? tv.font(12, 14) : 14 }
          ]}
        >
          {group.pluginName}
        </Text>
        <Text
          numberOfLines={1}
          style={[
            styles.searchPluginCount,
            isTvLayout && { fontSize: tv ? tv.font(10, 12) : 12 }
          ]}
        >
          {group.items.length} sonuç
        </Text>
      </View>

      <FlatList
        ref={hListRef}
        horizontal
        data={group.items}
        onScroll={isTvLayout ? tvHScroll.onScroll : undefined}
        onLayout={isTvLayout ? tvHScroll.onLayout : undefined}
        scrollEventThrottle={16}
        keyExtractor={keyExtractor}
        renderItem={renderPoster}
        getItemLayout={getItemLayout}
        onScrollToIndexFailed={info => {
          hListRef.current?.scrollToOffset({
            offset: Math.max(0, info.index * slotSize - 40),
            animated: true
          });
        }}
        removeClippedSubviews={false}
        showsHorizontalScrollIndicator={false}
        initialNumToRender={isTvLayout ? 4 : 5}
        maxToRenderPerBatch={isTvLayout ? 2 : 5}
        windowSize={3}
        updateCellsBatchingPeriod={isTvLayout ? 80 : 50}
        style={sideBySide ? styles.searchPluginListFlex : undefined}
        contentContainerStyle={[
          sideBySide ? styles.searchPluginCarouselSide : styles.carousel,
          isTvLayout && { paddingVertical: 10, paddingHorizontal: 14 }
        ]}
      />
    </View>
  );
});

const SearchRepoSection = React.memo(function SearchRepoSection({
  section,
  sideBySide,
  isTvLayout,
  isLandscape = false,
  tv,
  theme,
  onPressItem,
  onCardFocus,
  deferImages = false
}: {
  section: SearchRepoSectionData;
  sideBySide: boolean;
  isTvLayout: boolean;
  isLandscape?: boolean;
  tv?: TvScale;
  theme: ReturnType<typeof useTheme>;
  onPressItem: (item: DiscoverCardItem) => void;
  onCardFocus?: () => void;
  deferImages?: boolean;
}) {
  return (
    <View
      style={[
        styles.searchRepoCard,
        {
          backgroundColor: theme.surfaceElevated,
          borderColor: theme.borderTint
        },
        isTvLayout && { marginHorizontal: 24, marginTop: 8, paddingVertical: 8 }
      ]}
    >
      <View style={styles.searchRepoHeader}>
        <View style={[styles.searchRepoDot, { backgroundColor: theme.accent }]} />
        <Text
          numberOfLines={1}
          style={[
            styles.searchRepoTitle,
            isTvLayout && { fontSize: tv ? tv.font(14, 18) : 18 }
          ]}
        >
          {section.repoName}
        </Text>
        <Text
          style={[
            styles.searchRepoCount,
            isTvLayout && { fontSize: tv ? tv.font(11, 13) : 13 }
          ]}
        >
          {section.plugins.length} eklenti • {section.totalCount} sonuç
        </Text>
      </View>

      {section.plugins.map((group, idx) => (
        <View
          key={`${section.id}-${group.pluginId}`}
          style={idx > 0 ? [styles.searchPluginDivider, { borderTopColor: theme.borderTint }] : undefined}
        >
          <SearchPluginRow
            group={group}
            sideBySide={sideBySide}
            isTvLayout={isTvLayout}
            isLandscape={isLandscape}
            tv={tv}
            theme={theme}
            onPressItem={onPressItem}
            onCardFocus={onCardFocus}
            deferImages={deferImages}
          />
        </View>
      ))}
    </View>
  );
});

function formatContentTypeLabel(type?: string): string {
  switch (type) {
    case "Movie":
      return "Film";
    case "TvSeries":
      return "Dizi";
    case "Anime":
      return "Anime";
    case "Live":
      return "Canlı Yayın";
    default:
      return type || "İçerik";
  }
}

const EpisodeRowItem = React.memo(function EpisodeRowItem({
  episode,
  index,
  active,
  progress,
  showSeasonBadge,
  fallbackBackdropUrl,
  pageUrl,
  posterHeaders,
  theme,
  tv,
  onSelect,
  onToggleWatched
}: {
  episode: EpisodeItem;
  index: number;
  active: boolean;
  progress?: EpisodeProgressEntry | null;
  showSeasonBadge: boolean;
  fallbackBackdropUrl?: string;
  pageUrl?: string;
  posterHeaders?: Record<string, string>;
  theme: ThemePreset;
  tv?: TvScale;
  onSelect: (ep: EpisodeItem) => void;
  onToggleWatched?: (ep: EpisodeItem) => void;
}) {
  const thumbUri = episode.posterUrl || fallbackBackdropUrl;
  const epNum = episode.episode ?? index + 1;
  const prefix =
    showSeasonBadge && typeof episode.season === "number"
      ? `S${episode.season} B${epNum}`
      : `${epNum}. Bölüm`;
  const cleanedName = (episode.name || "").trim();
  const displayTitle =
    cleanedName && !/^\d+\.?\s*b[oö]l[uü]m$/i.test(cleanedName)
      ? `${prefix} • ${cleanedName}`
      : prefix;
  const isCompleted = Boolean(progress?.completed);
  const progressRatio =
    !isCompleted && progress && progress.durationSeconds > 0
      ? Math.min(1, Math.max(0.04, progress.positionSeconds / progress.durationSeconds))
      : 0;

  return (
    <View
      style={[
        styles.episodeCard,
        tv?.isTv && { marginBottom: 10 },
        {
          padding: 0,
          gap: 0,
          backgroundColor: active ? theme.active : theme.surfaceElevated,
          borderColor: active ? theme.accentBorder : theme.borderTint
        }
      ]}
    >
      <FocusablePressable
        disableFocusScale
        containerStyle={{ flex: 1, minWidth: 0 }}
        focusRadius={RADII.md}
        onPress={() => onSelect(episode)}
        style={[
          styles.episodeMainTouch,
          tv?.isTv && { padding: tv.pad(10, 14), gap: 14 }
        ]}
      >
        <View
          style={[
            styles.episodeThumbWrap,
            tv?.isTv && { width: tv.dim(120, 168), height: tv.dim(68, 95) },
            { backgroundColor: theme.card },
            isCompleted && { opacity: 0.72 }
          ]}
        >
          <SmartPosterImage
            uri={thumbUri}
            pageUrl={pageUrl}
            headers={posterHeaders}
            style={StyleSheet.absoluteFill}
            fallbackStyle={StyleSheet.absoluteFill}
            resizeMode="cover"
          >
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
              <Text
                style={[
                  styles.episodeThumbFallbackNum,
                  tv?.isTv && { fontSize: tv.font(16, 22) },
                  { color: theme.accent }
                ]}
              >
                {epNum}
              </Text>
            </View>
          </SmartPosterImage>
          <View style={styles.episodeThumbScrim}>
            <View
              style={[
                styles.episodePlayCircle,
                tv?.isTv && { width: tv.dim(30, 38), height: tv.dim(30, 38), borderRadius: 19 },
                (active || isCompleted) && { backgroundColor: theme.accent, borderColor: theme.accent }
              ]}
            >
              {isCompleted ? (
                <CheckIcon size={tv?.isTv ? 15 : 12} color={theme.onAccent} />
              ) : (
                <View style={{ marginLeft: 1.5 }}>
                  <PlayIcon
                    size={tv?.isTv ? 13 : 11}
                    color={active ? theme.onAccent : "#FFFFFF"}
                  />
                </View>
              )}
            </View>
          </View>
          {progressRatio > 0 && (
            <View style={styles.episodeProgressTrack}>
              <View
                style={[
                  styles.episodeProgressFill,
                  {
                    width: `${Math.round(progressRatio * 100)}%`,
                    backgroundColor: theme.accent
                  }
                ]}
              />
            </View>
          )}
        </View>

        <View style={styles.episodeCopy}>
          <Text
            style={[
              styles.episodeTitle,
              tv?.isTv && {
                fontSize: tv.font(13, 18),
                lineHeight: Math.round(tv.font(13, 18) * 1.32)
              },
              active && { color: theme.accent }
            ]}
            numberOfLines={2}
          >
            {displayTitle}
          </Text>
          {!!episode.description && (
            <Text
              style={[
                styles.episodeDesc,
                tv?.isTv && {
                  fontSize: tv.font(11, 15),
                  lineHeight: Math.round(tv.font(11, 15) * 1.38)
                }
              ]}
              numberOfLines={2}
            >
              {episode.description}
            </Text>
          )}
          {isCompleted && (
            <Text style={[styles.episodeWatchedInlineText, { color: theme.accent }]}>
              İzlendi
            </Text>
          )}
        </View>
      </FocusablePressable>

      {onToggleWatched && (
        <FocusablePressable
          disableFocusScale
          focusRadius={10}
          accessibilityLabel={isCompleted ? "İzlenmedi olarak işaretle" : "İzlendi olarak işaretle"}
          onPress={() => onToggleWatched(episode)}
          style={[
            styles.episodeWatchToggleBtn,
            tv?.isTv && {
              width: tv.dim(38, 48),
              height: tv.dim(38, 48),
              marginRight: tv.pad(10, 14)
            },
            {
              backgroundColor: isCompleted ? theme.accentSoft : "transparent",
              borderColor: isCompleted ? theme.accentBorder : theme.borderTint
            }
          ]}
        >
          {isCompleted && (
            <CheckIcon size={tv?.isTv ? 17 : 15} color={theme.accent} />
          )}
        </FocusablePressable>
      )}
    </View>
  );
});

function HeroDots({
  store,
  items,
  isTvLayout,
  tv,
  accent,
  onSelect
}: {
  store: ValueStore<number>;
  items: DiscoverCardItem[];
  isTvLayout: boolean;
  tv: TvScale;
  accent: string;
  onSelect: (idx: number) => void;
}) {
  const activeIdx = useSyncExternalStore(store.subscribe, store.get) % items.length;
  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.heroDotsRow,
        isTvLayout && { right: tv.pad(16, 26), bottom: 14, gap: 6 }
      ]}
    >
      {items.map((slide, idx) => (
        <FocusablePressable
          key={`hero-dot-${slide.url}-${idx}`}
          disableFocusScale
          focusRadius={99}
          hitSlop={{ top: 10, bottom: 10, left: 5, right: 5 }}
          accessibilityLabel={`${idx + 1}. trend içeriğe geç`}
          onPress={() => onSelect(idx)}
          style={[
            styles.heroDotTouch,
            isTvLayout && { paddingVertical: 6, paddingHorizontal: 3 }
          ]}
        >
          <View
            style={[
              styles.heroDot,
              isTvLayout && { width: 9, height: 9 },
              idx === activeIdx && [
                styles.heroDotActive,
                isTvLayout && { width: 26 },
                { backgroundColor: accent }
              ]
            ]}
          />
        </FocusablePressable>
      ))}
    </View>
  );
}

export const DiscoverScreen = React.memo(function DiscoverScreen({
  mode = "browse",
  isTvLayout = false,
  isHidden = false,
  isPlayerActive = false,
  repos = [],
  unifiedSearchEnabled: _unifiedSearchEnabledProp = true,
  catalogCacheEnabled = true,
  catalogRefreshNonce = 0,
  catalogClearNonce = 0,
  tvSearchTrigger = 0,
  tvFilterTrigger = 0,
  onTvFilterMetaChange,
  onCatalogCacheStats,
  detailPreviewEnabled = false,
  preferredVideoLang = "tr",
  installedPlugins,
  activePluginId,
  onSelectPlugin,
  watchlist = [],
  episodeProgress = {},
  watchHistory = [],
  onToggleWatchlist,
  onToggleEpisodeWatched,
  pendingDetailItem,
  onConsumePendingDetail,
  onStartResolvingStream,
  onResolveStreamFailed,
  onPlayStream,
  onAppendSources,
  onRegisterEpisodeLoader,
  onRegisterBackHandler,
  onGoToPlugins
}: DiscoverScreenProps) {
  const preferredVideoLangRef = useRef<VideoLangPref>(preferredVideoLang);
  preferredVideoLangRef.current = preferredVideoLang;
  const isPlayerActiveRef = useRef(isPlayerActive);
  isPlayerActiveRef.current = isPlayerActive;
  const reopenDetailAfterPlayerRef = useRef(false);
  const prevPlayerActiveRef = useRef(isPlayerActive);
  useEffect(() => {
    const wasPlaying = prevPlayerActiveRef.current;
    prevPlayerActiveRef.current = isPlayerActive;
    if (!isPlayerActive) {
      movieStreamReqIdRef.current += 1;
      activeMovieStreamTitleRef.current = "";
      activeMovieStreamDataRef.current = null;
      activeMovieStreamResumeAtRef.current = 0;
      activeEpisodeStreamRef.current = null;
      streamAltEpisodeToPlayerRef.current = null;
      if (wasPlaying && reopenDetailAfterPlayerRef.current && detailDataRef.current) {
        reopenDetailAfterPlayerRef.current = false;
        setDetailVisible(true);
      }
    }
  }, [isPlayerActive]);
  const catalogCacheEnabledRef = useRef(catalogCacheEnabled);
  catalogCacheEnabledRef.current = catalogCacheEnabled;
  const onCatalogCacheStatsRef = useRef(onCatalogCacheStats);
  onCatalogCacheStatsRef.current = onCatalogCacheStats;
  const catalogCacheRef = useRef<CatalogCacheSnapshot>(createEmptyCatalogCache());
  const catalogCacheHydratedRef = useRef(false);
  const bundledCompatAltSourcesRef = useRef<UnifiedAltSourceEntry[]>([]);
  const detailVisibleRef = useRef(false);
  const activeMovieStreamTitleRef = useRef<string>("");
  const activeMovieStreamResumeAtRef = useRef<number>(0);
  const activeMovieStreamDataRef = useRef<LoadResponse | null>(null);
  const streamedMovieAltKeysRef = useRef<Set<string>>(new Set());
  const movieStreamReqIdRef = useRef<number>(0);
  const activeEpisodeStreamRef = useRef<{
    reqId: number;
    currentPluginId: string;
    activeUrl: string;
    seenKeys: Set<string>;
  } | null>(null);
  const streamAltEpisodeToPlayerRef = useRef<((entry: UnifiedAltSourceEntry) => void) | null>(null);
  const [catalogCacheReady, setCatalogCacheReady] = useState(false);
  const episodeProgressRef = useRef(episodeProgress);
  episodeProgressRef.current = episodeProgress;
  const onStartResolvingStreamRef = useRef(onStartResolvingStream);
  onStartResolvingStreamRef.current = onStartResolvingStream;
  const onResolveStreamFailedRef = useRef(onResolveStreamFailed);
  onResolveStreamFailedRef.current = onResolveStreamFailed;
  const onPlayStreamRef = useRef(onPlayStream);
  onPlayStreamRef.current = onPlayStream;
  const onAppendSourcesRef = useRef(onAppendSources);
  onAppendSourcesRef.current = onAppendSources;
  const onRegisterEpisodeLoaderRef = useRef(onRegisterEpisodeLoader);
  onRegisterEpisodeLoaderRef.current = onRegisterEpisodeLoader;
  const theme = useTheme();
  const tv = useTvScale(isTvLayout);
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const isLandscape = screenWidth > screenHeight;
  const adaptivePerf = useMemo(
    () =>
      // Always run the same full-speed profile on every device (phones, Android TV, WSA)
      // so TV never gets throttled down below phone speed.
      getAdaptivePerfProfile(
        {
          isTv: false,
          screenWidth: Math.max(screenWidth, 1080),
          screenHeight: Math.max(screenHeight, 2400),
          pixelRatio: Math.max(PixelRatio.get(), 2)
        },
        0
      ),
    [screenHeight, screenWidth]
  );
  const adaptivePerfRef = useRef(adaptivePerf);
  adaptivePerfRef.current = adaptivePerf;
  useEffect(() => {
    configureSearchSchedulerForTier("high");
    setCatalogCacheLimits({ maxPlugins: 250, maxIndexItems: 5000 });
  }, []);

  useEffect(() => {
    void warmResolvedSourceCache();
  }, []);

  const useCompactBar = isTvLayout || isLandscape;
  const nativeCs3Available = useMemo(() => isNativeCs3Supported(), []);
  const [tvPickerMode, setTvPickerMode] = useState<"none" | "repo" | "plugin">("none");
  const tempPluginsRef = useRef<Map<string, InstalledPlugin>>(new Map());
  const loadedTempBundlesRef = useRef<Map<string, InstalledPlugin[]>>(new Map());
  const persistedTempBundlesRef = useRef<PersistedTempBundleMap>({});
  const inflightTempBundlesRef = useRef<Map<string, Promise<InstalledPlugin[]>>>(new Map());
  const inflightProviderLoadsRef = useRef<Map<string, Promise<CloudStreamJsProvider>>>(new Map());
  const skippedTempBaseIdsRef = useRef<Set<string>>(new Set());
  const tempInstallFailCountRef = useRef<Map<string, number>>(new Map());
  const pluginFailCountRef = useRef<Map<string, number>>(new Map());

  const runnablePlugins = useMemo(
    () =>
      installedPlugins.filter(
        p =>
          p.enabled &&
          p.hasMainApi !== false &&
          (p.runtimeType === "js-provider" ||
            (nativeCs3Available && p.runtimeType === "cs3-dex"))
      ),
    [installedPlugins, nativeCs3Available]
  );

  // "all" = unified homepage & search across all sources; plugin.id = dedicated page & search for that plugin
  const [selectedSourceFilterId, setSelectedSourceFilterId] = useState<string>("all");
  const [sourceFilterQuery, setSourceFilterQuery] = useState<string>("");
  const [sourceFilterRepo, setSourceFilterRepo] = useState<string>("all");
  const [filterModalTab, setFilterModalTab] = useState<"category" | "source">("category");
  const [tvSearchExpanded, setTvSearchExpanded] = useState<boolean>(false);
  const selectedFilterPlugin = useMemo(
    () =>
      selectedSourceFilterId === "all"
        ? null
        : runnablePlugins.find(p => p.id === selectedSourceFilterId) || null,
    [runnablePlugins, selectedSourceFilterId]
  );
  useEffect(() => {
    if (selectedSourceFilterId !== "all" && !selectedFilterPlugin) {
      setSelectedSourceFilterId("all");
    }
  }, [selectedFilterPlugin, selectedSourceFilterId]);
  const unifiedSearchEnabled = !selectedFilterPlugin;

  // Group installed runnable plugins by repository name
  const repoGroups = useMemo(() => {
    const map = new Map<string, InstalledPlugin[]>();
    for (const plugin of runnablePlugins) {
      const repoKey = plugin.repoName || "Diğer";
      const list = map.get(repoKey);
      if (list) {
        list.push(plugin);
      } else {
        map.set(repoKey, [plugin]);
      }
    }
    return Array.from(map.entries()).map(([repoName, plugins]) => ({
      repoName,
      plugins
    }));
  }, [runnablePlugins]);

  const activePlugin = useMemo(
    () =>
      runnablePlugins.find(p => p.id === activePluginId) ||
      runnablePlugins[0] ||
      null,
    [activePluginId, runnablePlugins]
  );

  const [selectedRepoName, setSelectedRepoName] = useState<string>(
    () => activePlugin?.repoName || repoGroups[0]?.repoName || ""
  );

  useEffect(() => {
    if (activePlugin && activePlugin.repoName !== selectedRepoName) {
      setSelectedRepoName(activePlugin.repoName || "Diğer");
    } else if (
      repoGroups.length > 0 &&
      !repoGroups.some(g => g.repoName === selectedRepoName)
    ) {
      setSelectedRepoName(repoGroups[0].repoName);
    }
  }, [activePlugin?.id, activePlugin?.repoName, repoGroups]);

  const pluginsInSelectedRepo = useMemo(() => {
    const found = repoGroups.find(g => g.repoName === selectedRepoName);
    return found ? found.plugins : runnablePlugins;
  }, [repoGroups, runnablePlugins, selectedRepoName]);

  // Provider, Home, Detail & Links caches to eliminate lag and waiting
  const providerCacheRef = useRef<Map<string, CloudStreamJsProvider>>(new Map());
  const homeCacheRef = useRef<Map<string, HomePageList[]>>(new Map());
  const detailCacheRef = useRef<Map<string, LoadResponse>>(new Map());
  const linksCacheRef = useRef<Map<string, ExtractorLink[]>>(new Map());
  const detailReqIdRef = useRef(0);
  const linksReqIdRef = useRef(0);

  const [homeLists, setHomeLists] = useState<HomePageList[]>([]);
  const [loadingHome, setLoadingHome] = useState(false);
  const [homeError, setHomeError] = useState("");
  const [refreshNonce, setRefreshNonce] = useState(0);

  // Search state (supports Global Search across ALL installed plugins or Active Plugin)
  const [searchQuery, setSearchQuery] = useState("");
  const [submittedSearchQuery, setSubmittedSearchQuery] = useState("");
  const [searchGlobal, setSearchGlobal] = useState(true);
  const [searchResults, setSearchResults] = useState<DiscoverCardItem[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchProgress, setSearchProgress] = useState("");
  const [searchFilterVisible, setSearchFilterVisible] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [searchHistoryOpen, setSearchHistoryOpen] = useState(false);
  const [selectedSearchPluginIds, setSelectedSearchPluginIds] = useState<string[]>(
    () => runnablePlugins.map(p => p.id)
  );
  const searchReqIdRef = useRef(0);
  const userInteractedWithResultsRef = useRef(false);
  const lockedRepoOrderRef = useRef<string[]>([]);
  const lockedPluginOrderRef = useRef<Map<string, string[]>>(new Map());
  const lockedItemOrderRef = useRef<Map<string, string[]>>(new Map());
  const markSearchInteracted = useCallback(() => {
    userInteractedWithResultsRef.current = true;
  }, []);
  const [posterRevealCount, setPosterRevealCount] = useState<number>(Number.MAX_SAFE_INTEGER);
  const posterRevealTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const posterRevealSafetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestSearchResultCountRef = useRef(0);
  const isSearchingRef = useRef(false);
  isSearchingRef.current = searching;
  const isHiddenRef = useRef(isHidden);
  isHiddenRef.current = isHidden;
  useEffect(() => {
    if (isHidden) return;
    setLinks(prev => {
      if (prev.length === 0) return prev;
      const filtered = prev.filter(
        l => !isStreamMarkedUnplayable(l.url) && !isUnsupportedProtocolUrl(l.url)
      );
      return filtered.length === prev.length ? prev : filtered;
    });
  }, [isHidden]);
  const pluginLatencyRef = useRef<Map<string, number>>(new Map());
  const linkLatencyRef = useRef<Map<string, number>>(new Map());

  const stopPosterReveal = useCallback(() => {
    if (posterRevealTimerRef.current) {
      clearInterval(posterRevealTimerRef.current);
      posterRevealTimerRef.current = null;
    }
    if (posterRevealSafetyTimerRef.current) {
      clearTimeout(posterRevealSafetyTimerRef.current);
      posterRevealSafetyTimerRef.current = null;
    }
  }, []);

  // Single-shot poster reveal eliminates 260ms FlashList extraData re-render storms on TV.
  // Glide (expo-image) handles viewport-only image loading natively once unlocked.
  const startPosterReveal = useCallback(
    (reqId: number) => {
      if (searchReqIdRef.current !== reqId) return;
      if (isHiddenRef.current) return;
      stopPosterReveal();
      setPosterRevealCount(Number.MAX_SAFE_INTEGER);
    },
    [stopPosterReveal]
  );

  const searchFocusCountRef = useRef(0);
  const searchCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelSearchClose = useCallback(() => {
    if (searchCloseTimerRef.current) {
      clearTimeout(searchCloseTimerRef.current);
      searchCloseTimerRef.current = null;
    }
  }, []);

  const handleSearchAreaFocus = useCallback(() => {
    cancelSearchClose();
    searchFocusCountRef.current += 1;
    setSearchHistoryOpen(true);
  }, [cancelSearchClose]);

  const handleSearchAreaBlur = useCallback(() => {
    searchFocusCountRef.current = Math.max(0, searchFocusCountRef.current - 1);
    cancelSearchClose();
    searchCloseTimerRef.current = setTimeout(() => {
      if (searchFocusCountRef.current === 0) {
        setSearchHistoryOpen(false);
      }
      searchCloseTimerRef.current = null;
    }, 260);
  }, [cancelSearchClose]);

  const closeSearchHistory = useCallback(() => {
    cancelSearchClose();
    searchFocusCountRef.current = 0;
    setSearchHistoryOpen(false);
  }, [cancelSearchClose]);

  useEffect(() => {
    return () => {
      if (searchCloseTimerRef.current) {
        clearTimeout(searchCloseTimerRef.current);
      }
      stopPosterReveal();
    };
  }, [stopPosterReveal]);

  useEffect(() => {
    let mounted = true;
    loadSearchHistory()
      .then(items => {
        if (mounted) setRecentSearches(items);
      })
      .catch(() => {});
    loadTempBundleIndex()
      .then(map => {
        if (!mounted) return;
        persistedTempBundlesRef.current = map;
        for (const [baseId, rec] of Object.entries(map)) {
          if (rec.kind === "provider" && rec.entries.length > 0) {
            if (!loadedTempBundlesRef.current.has(baseId)) {
              loadedTempBundlesRef.current.set(baseId, rec.entries);
              for (const entry of rec.entries) {
                tempPluginsRef.current.set(entry.id, entry);
              }
            }
          }
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  // Keep selected search plugin IDs synced when plugins are added/removed
  useEffect(() => {
    setSelectedSearchPluginIds(prev => {
      const validIds = runnablePlugins.map(p => p.id);
      if (prev.length === 0) return validIds;
      const validSet = new Set(validIds);
      const kept = prev.filter(id => validSet.has(id));
      const sameLen = kept.length === prev.length;
      if (sameLen && kept.every((id, i) => id === prev[i])) return prev;
      if (kept.length > 0) return kept;
      if (validIds.length === prev.length && validIds.every((id, i) => id === prev[i])) return prev;
      return validIds;
    });
  }, [runnablePlugins]);

  // Detail modal state
  const [detailVisible, setDetailVisible] = useState(false);
  detailVisibleRef.current = detailVisible;
  useEffect(() => {
    if (isPlayerActive) {
      setSearchSchedulerFocusMode("playing");
      if (adaptivePerfRef.current.tier === "low" && providerCacheRef.current.size > 8) {
        while (providerCacheRef.current.size > 8) {
          const oldest = providerCacheRef.current.keys().next().value;
          if (!oldest) break;
          providerCacheRef.current.delete(oldest);
        }
      }
    } else if (detailVisible) {
      setSearchSchedulerFocusMode("detail");
    } else if (searching) {
      setSearchSchedulerFocusMode("searching");
    } else {
      setSearchSchedulerFocusMode("idle");
    }
  }, [detailVisible, isPlayerActive, isTvLayout, searching]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailData, setDetailData] = useState<LoadResponse | null>(null);
  const [detailPluginName, setDetailPluginName] = useState("");
  const [detailError, setDetailError] = useState("");
  const [links, setLinks] = useState<ExtractorLink[]>([]);
  const [loadingLinks, setLoadingLinks] = useState(false);
  const [selectedEpisodeName, setSelectedEpisodeName] = useState<string>("");
  const [selectedSeason, setSelectedSeason] = useState<number | "all">("all");
  const [plotExpanded, setPlotExpanded] = useState(false);
  const [heroPreviewMuted, setHeroPreviewMuted] = useState(true);
  const [heroPreviewPlaying, setHeroPreviewPlaying] = useState(false);
  const [seriesPreviewLinks, setSeriesPreviewLinks] = useState<ExtractorLink[]>([]);
  const [trailerPreviewLink, setTrailerPreviewLink] = useState<ExtractorLink | null>(null);
  const [lockedPreview, setLockedPreview] = useState<{
    sessionKey: string;
    links: ExtractorLink[];
  } | null>(null);
  useEffect(() => {
    if (!detailVisible) {
      setLockedPreview(null);
      return;
    }
    if (trailerPreviewLink) {
      const trailerKey = `trailer::${trailerPreviewLink.url}`;
      if (lockedPreview?.sessionKey !== trailerKey) {
        setLockedPreview({
          sessionKey: trailerKey,
          links: [trailerPreviewLink]
        });
      }
      return;
    }
    if (lockedPreview) return;
    const isSer = Boolean(detailData?.episodes && detailData.episodes.length > 0);
    const candidates = isSer ? seriesPreviewLinks : links;
    if (candidates.length > 0) {
      const stableTitleKey = (detailData?.name || "").trim().toLowerCase() || "__detail__";
      setLockedPreview({
        sessionKey: `preview::${stableTitleKey}`,
        links: candidates
      });
    }
  }, [detailData?.episodes, detailData?.name, detailVisible, links, lockedPreview, seriesPreviewLinks, trailerPreviewLink]);
  const [curatedResolvingSource, setCuratedResolvingSource] = useState(false);
  const [curatedSourceMessage, setCuratedSourceMessage] = useState("");
  const [curatedCastLine, setCuratedCastLine] = useState("");
  const curatedTargetRef = useRef<DiscoverCardItem | null>(null);
  const pendingHeroAutoPlayUrlRef = useRef<string | null>(null);
  const detailProviderRef = useRef<CloudStreamJsProvider | null>(null);
  const detailPluginIdRef = useRef<string>("");
  const detailDataRef = useRef<LoadResponse | null>(null);
  detailDataRef.current = detailData;
  const detailPluginNameRef = useRef<string>("");
  detailPluginNameRef.current = detailPluginName;
  const [detailAltSources, setDetailAltSources] = useState<UnifiedAltSourceEntry[]>([]);
  const [detailActiveSourceKey, setDetailActiveSourceKey] = useState<string>("");
  const [failedDetailSourceKeys, setFailedDetailSourceKeys] = useState<string[]>([]);
  const failedDetailSourceKeysRef = useRef<string[]>([]);
  failedDetailSourceKeysRef.current = failedDetailSourceKeys;
  const [verifyingAltSources, setVerifyingAltSources] = useState<boolean>(false);
  const [detailHasConfirmedSource, setDetailHasConfirmedSource] = useState<boolean>(false);
  const detailAltSourcesRef = useRef<UnifiedAltSourceEntry[]>([]);
  detailAltSourcesRef.current = detailAltSources;
  const userSwitchedDetailProviderRef = useRef<boolean>(false);

  const [unifiedCategoryFilter, setUnifiedCategoryFilter] = useState<UnifiedCategoryKey>("all");
  const [unifiedPlatformFilter, setUnifiedPlatformFilter] = useState<string>("all");
  const [sourceCategoryRows, setSourceCategoryRows] = useState<CategoryRowData[]>([]);
  const [loadingSourceCategory, setLoadingSourceCategory] = useState(false);
  const [vodShowcaseVersion, setVodShowcaseVersion] = useState(0);
  const [loadingVodShowcase, setLoadingVodShowcase] = useState(false);
  const loadingVodShowcaseRef = useRef(false);
  loadingVodShowcaseRef.current = loadingVodShowcase;
  const [platformHomePreviews, setPlatformHomePreviews] = useState<
    Map<string, PlatformCatalogItem[]>
  >(() => new Map());
  const [selectedPlatformCatalog, setSelectedPlatformCatalog] =
    useState<PlatformCatalogPayload | null>(null);
  const [loadingPlatformCatalog, setLoadingPlatformCatalog] = useState(false);
  const platformCatalogReqIdRef = useRef(0);
  const [selectedPlatformVerifiedMap, setSelectedPlatformVerifiedMap] = useState<
    Map<string, DiscoverCardItem>
  >(() => new Map());
  const [platformMatchProgress, setPlatformMatchProgress] = useState<{
    done: number;
    total: number;
    matched: number;
    active: boolean;
  }>({ done: 0, total: 0, matched: 0, active: false });
  const platformMatchReqIdRef = useRef(0);
  const platformMatchSessionRef = useRef<
    Map<
      string,
      {
        matches: Map<string, DiscoverCardItem>;
        checkedProviderCounts: Map<string, number>;
        pluginSignature: string;
      }
    >
  >(new Map());
  const vodShowcaseSectionsRef = useRef<SourceShowcaseInputSection[]>([]);
  const vodShowcaseLoadedIdsRef = useRef<Set<string>>(new Set());
  const sourceCatCacheRef = useRef<Map<UnifiedCategoryKey, CategoryRowData[]>>(new Map());
  const sourceCatReqIdRef = useRef(0);

  const searchSuggestions = useMemo(() => {
    const rawQ = searchQuery.trim();
    if (rawQ.length < 2) return [];
    const normQ = normalizeSearchText(rawQ);
    if (!normQ) return [];

    type SugEntry = {
      key: string;
      title: string;
      badge?: string;
      score: number;
    };
    const seen = new Map<string, SugEntry>();
    const consider = (titleRaw: string, badge?: string, boost = 0) => {
      const title = String(titleRaw || "").trim();
      if (!title) return;
      const norm = normalizeSearchText(title);
      if (!norm || norm === normQ) return;
      let score = 0;
      if (norm.startsWith(normQ)) score = 100 + boost;
      else if (norm.split(/\s+/).some(w => w.startsWith(normQ))) score = 70 + boost;
      else if (norm.includes(normQ)) score = 40 + boost;
      else return;
      const prev = seen.get(norm);
      if (!prev || score > prev.score) {
        seen.set(norm, { key: norm, title, badge, score });
      }
    };

    for (const term of recentSearches) {
      consider(term, "Son", 25);
    }
    const cacheSnap = catalogCacheRef.current;
    if (cacheSnap) {
      for (const item of cacheSnap.searchIndex || []) {
        const badge = item.type === "TvSeries" ? "Dizi" : item.type === "Movie" ? "Film" : undefined;
        consider(item.name, badge, 10);
      }
      for (const home of Object.values(cacheSnap.homes || {})) {
        for (const cat of home.pages || []) {
          for (const item of cat.list || []) {
            const badge = item.type === "TvSeries" ? "Dizi" : item.type === "Movie" ? "Film" : undefined;
            consider(item.name, badge, 5);
          }
        }
      }
    }
    for (const sec of vodShowcaseSectionsRef.current || []) {
      for (const item of sec.items || []) {
        const badge = item.type === "TvSeries" ? "Dizi" : item.type === "Movie" ? "Film" : undefined;
        consider(item.name, badge, 8);
      }
    }
    for (const sec of selectedPlatformCatalog?.sections || []) {
      for (const item of sec.items || []) {
        const badge = item.type === "TvSeries" ? "Dizi" : item.type === "Movie" ? "Film" : undefined;
        consider(item.name, badge, 12);
      }
    }

    return Array.from(seen.values())
      .sort((a, b) => b.score - a.score || a.title.length - b.title.length)
      .slice(0, 6);
  }, [catalogCacheReady, recentSearches, searchQuery, selectedPlatformCatalog]);
  const tempBundleSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tempBundleDirtyRef = useRef(false);

  const flushTempBundleIndex = useCallback(() => {
    if (tempBundleSaveTimerRef.current) {
      clearTimeout(tempBundleSaveTimerRef.current);
      tempBundleSaveTimerRef.current = null;
    }
    if (!tempBundleDirtyRef.current) return;
    tempBundleDirtyRef.current = false;
    void saveTempBundleIndex(persistedTempBundlesRef.current);
  }, []);

  const scheduleSaveTempBundleIndex = useCallback(() => {
    tempBundleDirtyRef.current = true;
    if (tempBundleSaveTimerRef.current) return;
    tempBundleSaveTimerRef.current = setTimeout(() => {
      tempBundleSaveTimerRef.current = null;
      if (!tempBundleDirtyRef.current) return;
      tempBundleDirtyRef.current = false;
      void saveTempBundleIndex(persistedTempBundlesRef.current);
    }, 1200);
  }, []);

  useEffect(() => {
    return () => {
      flushTempBundleIndex();
      searchReqIdRef.current += 1;
      setSearchSchedulerFocusMode("idle");
      cancelScheduledTasksByTag("cs-");
      cancelNativeRequestsByPrefix("cs-srch-");
      cancelNativeRequestsByPrefix("cs-cur-");
      cancelNativeRequestsByPrefix("cs-enr-");
      cancelNativeRequestsByPrefix("cs-plat-");
      detailReqIdRef.current += 1;
      linksReqIdRef.current += 1;
      sourceCatReqIdRef.current += 1;
      stopPosterReveal();
    };
  }, [flushTempBundleIndex, stopPosterReveal]);

  const evictTempBundle = useCallback((baseId: string) => {
    const existingEntries = loadedTempBundlesRef.current.get(baseId);
    loadedTempBundlesRef.current.delete(baseId);
    if (existingEntries) {
      for (const entry of existingEntries) {
        tempPluginsRef.current.delete(entry.id);
        providerCacheRef.current.delete(`${entry.id}@@${entry.url}`);
      }
    }
    if (persistedTempBundlesRef.current[baseId]) {
      const next = { ...persistedTempBundlesRef.current };
      delete next[baseId];
      persistedTempBundlesRef.current = next;
      scheduleSaveTempBundleIndex();
    }
  }, [scheduleSaveTempBundleIndex]);

  const getOrLoadProvider = useCallback(
    async (
      plugin: InstalledPlugin,
      priority: SearchPriority = "high"
    ): Promise<CloudStreamJsProvider> => {
      const cacheKey = `${plugin.id}@@${plugin.url}`;
      const existing = providerCacheRef.current.get(cacheKey);
      if (existing) {
        providerCacheRef.current.delete(cacheKey);
        providerCacheRef.current.set(cacheKey, existing);
        return existing;
      }

      const inflight = inflightProviderLoadsRef.current.get(cacheKey);
      if (inflight) return inflight;

      const task = (async () => {
        const compiled =
          plugin.runtimeType === "cs3-dex"
            ? createNativeCs3Provider(plugin)
            : await scheduleSearchTask(
                {
                  lane: "network",
                  priority,
                  tag: `js-load-${plugin.id}`
                },
                () => loadProviderFromPlugin(plugin)
              );
        const maxCache = getSearchSchedulerLimits().providerCacheMax;
        while (providerCacheRef.current.size >= maxCache) {
          const oldestKey = providerCacheRef.current.keys().next().value;
          if (!oldestKey) break;
          providerCacheRef.current.delete(oldestKey);
        }
        providerCacheRef.current.set(cacheKey, compiled);
        return compiled;
      })().finally(() => {
        inflightProviderLoadsRef.current.delete(cacheKey);
      });
      inflightProviderLoadsRef.current.set(cacheKey, task);
      return task;
    },
    []
  );

  const uninstalledRepoTargets = useMemo(
    () =>
      unifiedSearchEnabled
        ? collectUninstalledRepoPlugins(repos, installedPlugins, nativeCs3Available, {
            includeAllCategories: true
          })
        : [],
    [installedPlugins, nativeCs3Available, repos, unifiedSearchEnabled]
  );

  const allAvailableSourcePlugins = useMemo(
    () => [
      ...runnablePlugins.filter(p => !isInstallerOrMetaPlugin(p)),
      ...uninstalledRepoTargets.map(t => t.plugin)
    ],
    [runnablePlugins, uninstalledRepoTargets]
  );

  const homeFilterChips = useMemo(
    () => (unifiedSearchEnabled ? buildHomeFilterChips(allAvailableSourcePlugins) : []),
    [allAvailableSourcePlugins, unifiedSearchEnabled]
  );

  const findPluginById = useCallback(
    (pluginId?: string): InstalledPlugin | undefined => {
      if (!pluginId) return undefined;
      return runnablePlugins.find(p => p.id === pluginId) || tempPluginsRef.current.get(pluginId);
    },
    [runnablePlugins]
  );

  const loadTempRepoProviders = useCallback(
    async (
      plugin: CloudStreamPluginEntry,
      repo: CloudStreamRepo,
      opts?: {
        timeoutMs?: number;
        priority?: SearchPriority;
        isCancelled?: () => boolean;
        dropIfPaused?: boolean;
      }
    ): Promise<InstalledPlugin[]> => {
      const baseId = plugin.id.split("::")[0];
      const pluginVer = plugin.version || 0;
      const persisted = persistedTempBundlesRef.current[baseId];

      if (persisted && !isMatchingTempBundleRecord(persisted, plugin.url, pluginVer)) {
        evictTempBundle(baseId);
        skippedTempBaseIdsRef.current.delete(baseId);
      } else if (persisted?.kind === "skipped") {
        skippedTempBaseIdsRef.current.add(baseId);
        return [];
      } else if (persisted?.kind === "provider" && persisted.entries.length > 0) {
        if (!loadedTempBundlesRef.current.has(baseId)) {
          loadedTempBundlesRef.current.set(baseId, persisted.entries);
          for (const entry of persisted.entries) {
            tempPluginsRef.current.set(entry.id, entry);
          }
        }
        return persisted.entries;
      }

      if (skippedTempBaseIdsRef.current.has(baseId)) return [];
      const cached = loadedTempBundlesRef.current.get(baseId);
      if (cached) return cached;

      const inflight = inflightTempBundlesRef.current.get(baseId);
      if (inflight) return inflight;

      const nowIso = new Date().toISOString();
      const task = (async (): Promise<InstalledPlugin[]> => {
        try {
          if (plugin.runtimeType === "cs3-dex") {
            const schedPriority: SearchPriority = opts?.priority ?? "normal";
            if (schedPriority === "background" && !canLoadDexPlugin(baseId, schedPriority)) {
              return [];
            }
            // Each pluginId uses its own filesDir/cs3_plugins/<id> directory, inflightTempBundlesRef
            // prevents duplicate concurrent loads for the same baseId, and globalSearchScheduler +
            // Kotlin loadMutex serialize DEX loading safely. Timeout starts only once execution begins.
            const installResult = await installNativeCs3(baseId, plugin.url, {
              priority: schedPriority,
              tag: `cs-temp-${baseId}`,
              isCancelled: opts?.isCancelled,
              dropIfPaused: opts?.dropIfPaused,
              execTimeoutMs: opts?.timeoutMs ?? INSTALL_TEMP_TIMEOUT_MS
            });
            if (installResult.kind !== "provider" || installResult.hasMainApi === false) {
              skippedTempBaseIdsRef.current.add(baseId);
              const nextMap: PersistedTempBundleMap = {
                ...persistedTempBundlesRef.current,
                [baseId]: {
                  kind: "skipped",
                  url: plugin.url,
                  version: pluginVer,
                  savedAt: Date.now()
                }
              };
              persistedTempBundlesRef.current = nextMap;
              scheduleSaveTempBundleIndex();
              return [];
            }
            const allProviders = installResult.providers || [];
            const mainPageProviders = allProviders.filter(p => p.hasMainPage);
            const userProviders =
              mainPageProviders.length > 1 ? mainPageProviders : allProviders.slice(0, 1);

            const entries: InstalledPlugin[] =
              userProviders.length > 0
                ? userProviders.map(sub => {
                    const id = userProviders.length > 1 ? `${baseId}::${sub.name}` : baseId;
                    return {
                      ...plugin,
                      id,
                      name: userProviders.length > 1 ? sub.name : sub.name || plugin.name,
                      language: sub.lang || plugin.language,
                      tvTypes: sub.tvTypes?.length ? sub.tvTypes : plugin.tvTypes,
                      installedAt: nowIso,
                      enabled: true,
                      repoName: repo.name,
                      repoId: repo.id,
                      repoUrl: repo.url,
                      hasMainApi: true
                    };
                  })
                : [
                    {
                      ...plugin,
                      id: baseId,
                      installedAt: nowIso,
                      enabled: true,
                      repoName: repo.name,
                      repoId: repo.id,
                      repoUrl: repo.url,
                      hasMainApi: true
                    }
                  ];

            for (const entry of entries) {
              tempPluginsRef.current.set(entry.id, entry);
            }
            tempInstallFailCountRef.current.delete(baseId);
            loadedTempBundlesRef.current.set(baseId, entries);
            const nextMap: PersistedTempBundleMap = {
              ...persistedTempBundlesRef.current,
              [baseId]: {
                kind: "provider",
                url: plugin.url,
                version: pluginVer,
                entries,
                savedAt: Date.now()
              }
            };
            persistedTempBundlesRef.current = nextMap;
            scheduleSaveTempBundleIndex();
            return entries;
          }

          const jsEntry: InstalledPlugin = {
            ...plugin,
            id: baseId,
            installedAt: nowIso,
            enabled: true,
            repoName: repo.name,
            repoId: repo.id,
            repoUrl: repo.url,
            hasMainApi: true
          };
          await withTimeout(getOrLoadProvider(jsEntry), INSTALL_TEMP_TIMEOUT_MS);
          tempInstallFailCountRef.current.delete(baseId);
          tempPluginsRef.current.set(jsEntry.id, jsEntry);
          loadedTempBundlesRef.current.set(baseId, [jsEntry]);
          return [jsEntry];
        } catch {
          // Do not skip a plugin permanently on a single transient timeout
          const fails = (tempInstallFailCountRef.current.get(baseId) || 0) + 1;
          tempInstallFailCountRef.current.set(baseId, fails);
          if (fails >= 4) {
            skippedTempBaseIdsRef.current.add(baseId);
          }
          return [];
        } finally {
          inflightTempBundlesRef.current.delete(baseId);
        }
      })();

      inflightTempBundlesRef.current.set(baseId, task);
      return task;
    },
    [evictTempBundle, getOrLoadProvider]
  );

  const homePosterIndexRef = useRef<
    Map<string, { posterUrl: string; posterHeaders?: Record<string, string> }>
  >(new Map());

  const reportCatalogStats = useCallback((snapshot: CatalogCacheSnapshot) => {
    const s = getCatalogCacheStats(snapshot);
    onCatalogCacheStatsRef.current?.({ pluginCount: s.pluginCount, itemCount: s.itemCount });
  }, []);

  const indexHomePosters = useCallback((pages: HomePageList[]) => {
    const idx = homePosterIndexRef.current;
    for (const cat of pages) {
      for (const it of cat.list) {
        if (idx.size >= 800) break;
        const cleaned = cleanTitleForPosterLookup(it.name) || it.name;
        const key = normalizeSearchText(cleaned);
        if (!key || idx.has(key)) continue;
        const valid = normalizePosterUrl(it.posterUrl, it.url);
        if (valid && !isKnownFailedPosterUrl(valid)) {
          idx.set(key, { posterUrl: valid, posterHeaders: it.posterHeaders });
        }
      }
    }
  }, []);

  const seedVodShowcaseFromHome = useCallback(
    (
      meta: {
        id: string;
        name: string;
        repoName?: string;
        tvTypes?: string[];
      },
      pages: HomePageList[],
      replaceExisting = false
    ): boolean => {
      if (
        !isMovieOrSeriesPlugin({
          name: meta.name,
          internalName: meta.name,
          tvTypes: meta.tvTypes || []
        })
      ) {
        return false;
      }
      if (!replaceExisting && vodShowcaseLoadedIdsRef.current.has(meta.id)) {
        return false;
      }
      if (replaceExisting) {
        vodShowcaseSectionsRef.current = vodShowcaseSectionsRef.current.filter(
          sec => sec.pluginId !== meta.id
        );
      }
      vodShowcaseLoadedIdsRef.current.add(meta.id);
      let added = false;
      for (const cat of pages || []) {
        if (!cat?.list?.length) continue;
        const enrichedItems: DiscoverCardItem[] = [];
        for (const item of cat.list) {
          if (!item?.name || !item?.url || item.type === "Live") continue;
          enrichedItems.push({
            ...item,
            pluginId: meta.id,
            pluginName: meta.name,
            repoName: meta.repoName || "",
            pluginTvTypes: meta.tvTypes
          });
        }
        if (enrichedItems.length === 0) continue;
        vodShowcaseSectionsRef.current.push({
          pluginId: meta.id,
          pluginName: meta.name,
          repoName: meta.repoName || "",
          pluginTvTypes: meta.tvTypes,
          sectionName: cat.name || meta.name,
          items: enrichedItems
        });
        added = true;
      }
      return added;
    },
    []
  );

  const cacheHomePages = useCallback(
    (pluginId: string, pages: HomePageList[], pluginMeta?: InstalledPlugin) => {
      const cache = homeCacheRef.current;
      if (cache.has(pluginId)) {
        cache.delete(pluginId);
      } else if (cache.size >= MAX_HOME_CACHE) {
        const oldestKey = cache.keys().next().value;
        if (oldestKey) cache.delete(oldestKey);
      }
      cache.set(pluginId, pages);
      indexHomePosters(pages);
      if (catalogCacheEnabledRef.current && pages.length > 0) {
        const meta = pluginMeta || findPluginById(pluginId);
        if (meta) {
          const next = upsertCachedPluginHome(
            catalogCacheRef.current,
            {
              id: meta.id,
              name: meta.name,
              language: meta.language,
              repoName: meta.repoName,
              tvTypes: meta.tvTypes
            },
            pages
          );
          catalogCacheRef.current = next;
          scheduleSaveCatalogCache(next);
          reportCatalogStats(next);
        }
      }
    },
    [findPluginById, indexHomePosters, reportCatalogStats]
  );

  // Instant 0ms disk hydration on startup so Discover, categories, and search open immediately
  useEffect(() => {
    if (!catalogCacheEnabled) {
      setCatalogCacheReady(true);
      return;
    }
    if (catalogCacheHydratedRef.current) return;
    catalogCacheHydratedRef.current = true;
    let cancelled = false;
    void loadCatalogCache().then(snapshot => {
      if (cancelled) return;
      catalogCacheRef.current = snapshot;
      reportCatalogStats(snapshot);
      requestAnimationFrame(() => {
        setTimeout(() => {
        if (cancelled) return;
        void (async () => {
          let seededShowcase = false;
          const entries = Object.values(snapshot.homes).sort(
            (a, b) => b.updatedAt - a.updatedAt
          );
          for (let i = 0; i < entries.length; i++) {
            if (cancelled) return;
            const entry = entries[i];
            if (!entry.pages?.length) continue;
            if (!homeCacheRef.current.has(entry.pluginId)) {
              homeCacheRef.current.set(entry.pluginId, entry.pages);
            }
            indexHomePosters(entry.pages);
            if (
              seedVodShowcaseFromHome(
                {
                  id: entry.pluginId,
                  name: entry.pluginName,
                  repoName: entry.repoName,
                  tvTypes: entry.pluginTvTypes
                },
                entry.pages
              )
            ) {
              seededShowcase = true;
            }
            if (isTvOrWsaDevice() || (i > 0 && i % 4 === 0)) {
              await new Promise<void>(r => setTimeout(r, 0));
            }
          }
          if (cancelled) return;
          if (seededShowcase) {
            setVodShowcaseVersion(v => v + 1);
          }
          if (activePlugin && homeCacheRef.current.has(activePlugin.id)) {
            const cached = homeCacheRef.current.get(activePlugin.id);
            if (cached) {
              setHomeLists(prev => (prev.length === 0 ? cached : prev));
            }
          }
          setCatalogCacheReady(true);
        })();
        }, 0);
      });
    });
    return () => {
      cancelled = true;
    };
  }, [
    activePlugin,
    catalogCacheEnabled,
    indexHomePosters,
    reportCatalogStats,
    seedVodShowcaseFromHome
  ]);

  // Clear all in-memory + disk-synced catalog cache state when requested from Settings
  useEffect(() => {
    if (catalogClearNonce === 0) return;
    catalogCacheRef.current = createEmptyCatalogCache();
    homeCacheRef.current.clear();
    sourceCatCacheRef.current.clear();
    vodShowcaseLoadedIdsRef.current.clear();
    vodShowcaseSectionsRef.current = [];
    setVodShowcaseVersion(v => v + 1);
    setSourceCategoryRows([]);
  }, [catalogClearNonce]);

  // Gentle low-priority background refresh: updates only stale (>= 6h) or missing plugins,
  // pausing whenever playback, search, or detail modal is active so TV/phone UI never stutters.
  const catalogRefreshRunningRef = useRef(false);
  useEffect(() => {
    if (!catalogCacheEnabled || !catalogCacheReady) return;
    const forceAll = catalogRefreshNonce > 0;
    let cancelled = false;
    const startDelayMs = forceAll ? 250 : isTvLayout ? 3500 : 2500;

    const timer = setTimeout(() => {
      if (cancelled || catalogRefreshRunningRef.current) return;
      catalogRefreshRunningRef.current = true;
      void (async () => {
        try {
          const waitUntilIdle = async () => {
            let guard = 0;
            while (
              !cancelled &&
              guard < 24 &&
              (isPlayerActiveRef.current ||
                isHiddenRef.current ||
                isSearchingRef.current ||
                detailVisibleRef.current)
            ) {
              guard += 1;
              await new Promise<void>(r => setTimeout(r, 1500));
            }
          };

          const installedVod = filterPluginsByVideoLang(
            runnablePlugins.filter(p => !isInstallerOrMetaPlugin(p) && isMovieOrSeriesPlugin(p)),
            p => p,
            preferredVideoLangRef.current
          );
          const repoVod = filterPluginsByVideoLang(
            uninstalledRepoTargets.filter(t => isMovieOrSeriesPlugin(t.plugin)),
            t => t.plugin,
            preferredVideoLangRef.current
          );
          const maxRefresh = 14;
          const candidates: Array<
            | { kind: "installed"; plugin: InstalledPlugin }
            | { kind: "uninstalled"; plugin: CloudStreamPluginEntry; repo: CloudStreamRepo }
          > = [
            ...installedVod.map(plugin => ({ kind: "installed" as const, plugin })),
            ...repoVod.map(t => ({ kind: "uninstalled" as const, plugin: t.plugin, repo: t.repo }))
          ]
            .filter(target => {
              if (forceAll) return true;
              const id = target.plugin.id;
              const entry =
                catalogCacheRef.current.homes[id] ||
                Object.values(catalogCacheRef.current.homes).find(
                  h => h.pluginId.split("::")[0] === id.split("::")[0]
                );
              return isCachedPluginStale(entry);
            })
            .slice(0, maxRefresh);

          if (candidates.length === 0) return;

          let cursor = 0;
          let showcaseDirty = false;
          const workers = Math.min(isTvLayout ? 1 : 2, candidates.length);
          await Promise.all(
            Array.from({ length: workers }, async () => {
              while (cursor < candidates.length && !cancelled) {
                await waitUntilIdle();
                if (
                  cancelled ||
                  isPlayerActiveRef.current ||
                  isHiddenRef.current ||
                  isSearchingRef.current ||
                  detailVisibleRef.current
                ) {
                  return;
                }
                const target = candidates[cursor++];
                try {
                  const pluginsToLoad =
                    target.kind === "installed"
                      ? [target.plugin]
                      : await loadTempRepoProviders(target.plugin, target.repo, {
                          timeoutMs: 4500,
                          priority: "background",
                          dropIfPaused: true,
                          isCancelled: () =>
                            cancelled ||
                            isPlayerActiveRef.current ||
                            isHiddenRef.current ||
                            isSearchingRef.current ||
                            detailVisibleRef.current
                        });
                  for (const p of pluginsToLoad.slice(0, 2)) {
                    if (cancelled || isPlayerActiveRef.current || isSearchingRef.current) return;
                    if (!isMovieOrSeriesPlugin(p)) continue;
                    if (
                      !forceAll &&
                      !isCachedPluginStale(catalogCacheRef.current.homes[p.id])
                    ) {
                      continue;
                    }
                    const prov = await withTimeout(getOrLoadProvider(p), 5000);
                    const pages = await withTimeout(prov.getMainPage(bridge), 5500);
                    if (cancelled || !pages?.length) continue;
                    cacheHomePages(p.id, pages, p);
                    if (seedVodShowcaseFromHome(p, pages, true)) {
                      showcaseDirty = true;
                    }
                  }
                } catch {
                  // Skip unreachable plugin silently during background refresh
                }
                if (!cancelled) {
                  await new Promise<void>(r => setTimeout(r, isTvLayout ? 260 : 180));
                }
              }
            })
          );
          if (!cancelled && showcaseDirty && !isTvLayout) {
            sourceCatCacheRef.current.clear();
            setVodShowcaseVersion(v => v + 1);
          } else if (!cancelled && showcaseDirty) {
            sourceCatCacheRef.current.clear();
          }
        } finally {
          catalogRefreshRunningRef.current = false;
        }
      })();
    }, startDelayMs);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    cacheHomePages,
    catalogCacheEnabled,
    catalogCacheReady,
    catalogRefreshNonce,
    getOrLoadProvider,
    isTvLayout,
    loadTempRepoProviders,
    runnablePlugins,
    seedVodShowcaseFromHome,
    uninstalledRepoTargets
  ]);

  const [curatedCatalog, setCuratedCatalog] = useState<CuratedCatalogPayload | null>(
    () => getCachedCuratedCatalog()
  );
  const [loadingCurated, setLoadingCurated] = useState(false);

  useEffect(() => {
    if (!unifiedSearchEnabled) return;
    const cached = getCachedCuratedCatalog();
    if (cached) {
      setCuratedCatalog(cached);
      return;
    }
    let cancelled = false;
    setLoadingCurated(true);
    void fetchCuratedCatalog(false, enriched => {
      if (!cancelled) {
        setCuratedCatalog(enriched);
      }
    })
      .then(data => {
        if (!cancelled) {
          setCuratedCatalog(data);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingCurated(false);
      });
    return () => {
      cancelled = true;
    };
  }, [unifiedSearchEnabled]);

  useEffect(() => {
    if (
      unifiedCategoryFilter !== "all" &&
      unifiedCategoryFilter !== "movie" &&
      unifiedCategoryFilter !== "series"
    ) {
      setUnifiedPlatformFilter("all");
    }
  }, [unifiedCategoryFilter]);

  const findLocalSeedPoster = useCallback((name: string, originalTitle?: string) => {
    const idx = homePosterIndexRef.current;
    for (const candidate of [name, originalTitle]) {
      if (!candidate) continue;
      const cleaned = cleanTitleForPosterLookup(candidate) || candidate;
      const key = normalizeSearchText(cleaned);
      const hit = key ? idx.get(key) : undefined;
      if (hit?.posterUrl) return hit;
    }
    return undefined;
  }, []);

  // Background preview rows for top platforms on the default VOD home screen
  useEffect(() => {
    if (!unifiedSearchEnabled) return;
    let cancelled = false;
    void fetchPlatformHomePreviews(
      [
        "platform-netflix",
        "platform-prime",
        "platform-disney",
        "platform-blutv",
        "platform-exxen",
        "platform-tabii",
        "platform-gain"
      ],
      findLocalSeedPoster
    ).then(map => {
      if (!cancelled && map.size > 0) {
        setPlatformHomePreviews(map);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [findLocalSeedPoster, unifiedSearchEnabled]);

  // Dedicated platform catalog + targeted CloudStream plugin scan when a platform chip is selected
  useEffect(() => {
    if (!unifiedSearchEnabled || searchResults !== null) return;
    if (unifiedPlatformFilter === "all") {
      setSelectedPlatformCatalog(null);
      setLoadingPlatformCatalog(false);
      return;
    }

    const def = PLATFORM_HUB_MAP.get(unifiedPlatformFilter);
    const reqId = ++platformCatalogReqIdRef.current;
    let cancelled = false;

    const cached = getCachedPlatformCatalog(unifiedPlatformFilter);
    if (cached) {
      setSelectedPlatformCatalog(cached);
      setLoadingPlatformCatalog(false);
    } else {
      const seedSections = buildPlatformSeedSections(unifiedPlatformFilter);
      if (seedSections.length > 0) {
        setSelectedPlatformCatalog({
          platformKey: unifiedPlatformFilter,
          source: "curated-hydrated",
          featuredItems: seedSections[0]?.items.slice(0, 8) || [],
          sections: seedSections
        });
        setLoadingPlatformCatalog(false);
      } else {
        setSelectedPlatformCatalog(null);
        setLoadingPlatformCatalog(true);
      }
      void fetchPlatformCatalog(unifiedPlatformFilter, false, findLocalSeedPoster)
        .then(payload => {
          if (
            !cancelled &&
            platformCatalogReqIdRef.current === reqId &&
            payload.sections.length > 0
          ) {
            setSelectedPlatformCatalog(payload);
          }
        })
        .finally(() => {
          if (!cancelled && platformCatalogReqIdRef.current === reqId) {
            setLoadingPlatformCatalog(false);
          }
        });
    }

    // Also pull any matching CloudStream plugin (e.g. Tabii, Gain, Exxen) not yet scanned
    if (def?.pluginSearchRe) {
      const re = def.pluginSearchRe;
      const matchesInstalled = runnablePlugins.filter(
        p =>
          !isInstallerOrMetaPlugin(p) &&
          !vodShowcaseLoadedIdsRef.current.has(p.id) &&
          re.test(`${p.name || ""} ${p.internalName || ""} ${p.description || ""}`)
      );
      const matchesRepo = uninstalledRepoTargets.filter(t => {
        const baseId = t.plugin.id.split("::")[0];
        return (
          !vodShowcaseLoadedIdsRef.current.has(baseId) &&
          re.test(`${t.plugin.name || ""} ${t.plugin.internalName || ""} ${t.plugin.description || ""}`)
        );
      });
      const targeted: Array<
        | { kind: "installed"; plugin: InstalledPlugin }
        | { kind: "uninstalled"; plugin: CloudStreamPluginEntry; repo: CloudStreamRepo }
      > = [
        ...matchesInstalled.map(plugin => ({ kind: "installed" as const, plugin })),
        ...matchesRepo.map(t => ({ kind: "uninstalled" as const, plugin: t.plugin, repo: t.repo }))
      ].slice(0, isTvLayout ? 3 : 8);

      if (targeted.length > 0) {
        void Promise.all(
          targeted.map(async target => {
            const baseKey =
              target.kind === "installed" ? target.plugin.id : target.plugin.id.split("::")[0];
            try {
              const pluginsToLoad =
                target.kind === "installed"
                  ? [target.plugin]
                  : await loadTempRepoProviders(target.plugin, target.repo);
              if (target.kind === "uninstalled") {
                vodShowcaseLoadedIdsRef.current.add(baseKey);
              }
              let addedAny = false;
              for (const p of pluginsToLoad.slice(0, 4)) {
                if (cancelled) return;
                if (vodShowcaseLoadedIdsRef.current.has(p.id)) continue;
                vodShowcaseLoadedIdsRef.current.add(p.id);
                let pages = homeCacheRef.current.get(p.id);
                if (!pages) {
                  const prov = await withTimeout(getOrLoadProvider(p), 4500);
                  pages = await withTimeout(prov.getMainPage(bridge), 5000);
                  cacheHomePages(p.id, pages);
                }
                for (const cat of pages || []) {
                  if (!cat?.list?.length) continue;
                  const enrichedItems: DiscoverCardItem[] = [];
                  for (const item of cat.list) {
                    if (!item?.name || !item?.url || item.type === "Live") continue;
                    enrichedItems.push({
                      ...item,
                      pluginId: p.id,
                      pluginName: p.name,
                      repoName: p.repoName,
                      pluginTvTypes: p.tvTypes
                    });
                  }
                  if (enrichedItems.length === 0) continue;
                  vodShowcaseSectionsRef.current.push({
                    pluginId: p.id,
                    pluginName: p.name,
                    repoName: p.repoName || "",
                    pluginTvTypes: p.tvTypes,
                    sectionName: cat.name || p.name,
                    items: enrichedItems
                  });
                  addedAny = true;
                }
              }
              if (addedAny && !cancelled && platformCatalogReqIdRef.current === reqId) {
                setVodShowcaseVersion(v => v + 1);
              }
            } catch {
              vodShowcaseLoadedIdsRef.current.add(baseKey);
            }
          })
        );
      }
    }

    return () => {
      cancelled = true;
    };
  }, [
    cacheHomePages,
    findLocalSeedPoster,
    getOrLoadProvider,
    loadTempRepoProviders,
    runnablePlugins,
    searchResults,
    unifiedPlatformFilter,
    unifiedSearchEnabled,
    uninstalledRepoTargets
  ]);

  // Verified-only platform matching: checks platform titles against our own repos/plugins
  // so only actually playable items (with bundled altSources) appear on platform pages.
  useEffect(() => {
    if (!unifiedSearchEnabled || searchResults !== null || unifiedPlatformFilter === "all") {
      platformMatchReqIdRef.current += 1;
      cancelNativeRequestsByPrefix("cs-plat-");
      setSelectedPlatformVerifiedMap(prev => (prev.size === 0 ? prev : new Map()));
      setPlatformMatchProgress(prev =>
        prev.active || prev.total > 0
          ? { done: 0, total: 0, matched: 0, active: false }
          : prev
      );
      return;
    }

    const platformKey = unifiedPlatformFilter;
    const reqId = ++platformMatchReqIdRef.current;
    let cancelled = false;
    cancelNativeRequestsByPrefix("cs-plat-");

    const hydratedSections =
      selectedPlatformCatalog && selectedPlatformCatalog.platformKey === platformKey
        ? selectedPlatformCatalog.sections
        : [];
    const combinedSections = mergePlatformSections(
      hydratedSections,
      buildPlatformSeedSections(platformKey)
    );

    if (combinedSections.length === 0) {
      setSelectedPlatformVerifiedMap(prev => (prev.size === 0 ? prev : new Map()));
      setPlatformMatchProgress({ done: 0, total: 0, matched: 0, active: false });
      return;
    }

    const pluginSignature = `${runnablePlugins.length}:${uninstalledRepoTargets.length}`;
    let session = platformMatchSessionRef.current.get(platformKey);
    if (!session || session.pluginSignature !== pluginSignature) {
      session = {
        matches: new Map<string, DiscoverCardItem>(),
        checkedProviderCounts: new Map<string, number>(),
        pluginSignature
      };
      platformMatchSessionRef.current.set(platformKey, session);
    }

    // Collect unique catalog items round-robin across sections using canonical keys
    const uniqueByKey = new Map<string, PlatformCatalogItem>();
    const sectionBuckets = combinedSections.map(s => s.items);
    const maxSecLen = sectionBuckets.reduce((m, arr) => Math.max(m, arr.length), 0);
    for (let i = 0; i < maxSecLen; i++) {
      for (const arr of sectionBuckets) {
        const it = arr[i];
        if (!it) continue;
        const ck = canonicalPlatformKey(it);
        const existingIt = uniqueByKey.get(ck);
        if (!existingIt) {
          uniqueByKey.set(ck, it);
        } else if (!existingIt.posterUrl && it.posterUrl) {
          uniqueByKey.set(ck, it);
        }
      }
    }
    const allItems = Array.from(uniqueByKey.values());
    const pDef = PLATFORM_HUB_MAP.get(platformKey);

    const buildVerifiedCard = (
      it: PlatformCatalogItem,
      sources: UnifiedAltSourceEntry[]
    ): DiscoverCardItem => {
      const primary = sources[0];
      const bestPluginPoster = primary.posterUrl || sources.find(s => Boolean(s.posterUrl))?.posterUrl;
      const bestPluginHeaders = it.posterUrl
        ? undefined
        : primary.posterUrl
          ? primary.posterHeaders
          : sources.find(s => Boolean(s.posterUrl))?.posterHeaders;
      return {
        name: it.name,
        originalTitle: it.originalTitle,
        url: primary.url,
        type: primary.type && primary.type !== "Other" ? primary.type : it.type,
        posterUrl: it.posterUrl || bestPluginPoster,
        posterHeaders: bestPluginHeaders,
        backgroundPosterUrl: it.backgroundPosterUrl,
        year: it.year || primary.year,
        rating: it.rating || primary.rating,
        genres: it.genres,
        description: it.description,
        curatedRawId: it.rawId,
        pluginId: primary.pluginId,
        pluginName: primary.pluginName || pDef?.label || "",
        repoName: primary.repoName || "",
        pluginTvTypes: primary.pluginTvTypes,
        altSources: sources.length > 1 ? sources.slice(1) : undefined
      };
    };

    const isCompatibleCand = (
      target: PlatformCatalogItem,
      candType?: string,
      candYear?: number,
      candName?: string
    ): boolean => {
      if (candType === "Live") return false;
      const targetIsSeries = target.type === "TvSeries";
      const targetIsMovie = target.type === "Movie";
      const candIsSeries = candType === "TvSeries" || candType === "Anime";
      const candIsMovie = candType === "Movie";
      if ((targetIsMovie && candIsSeries) || (targetIsSeries && candIsMovie)) return false;
      const effYear = candYear ?? extractYearFromTitle(candName);
      if (target.year && effYear && Math.abs(target.year - effYear) >= 3) return false;
      return true;
    };

    const matchesTargetTitle = (
      target: PlatformCatalogItem,
      candName: string,
      candYear?: number
    ): boolean =>
      matchesFlexibleTitle([target.name, target.originalTitle], candName, {
        targetType: target.type,
        targetYear: target.year,
        candYear
      });

    const pushSourceUnique = (list: UnifiedAltSourceEntry[], entry: UnifiedAltSourceEntry) => {
      const k = `${entry.pluginId}@@${entry.url}`;
      if (!list.some(s => `${s.pluginId}@@${s.url}` === k)) {
        list.push(entry);
      }
    };

    let phaseTimer: ReturnType<typeof setTimeout> | null = null;

    // Immediately show any cached session matches (0ms, zero freeze) and paint the active platform pill first
    if (session.matches.size > 0) {
      setSelectedPlatformVerifiedMap(new Map(session.matches));
    } else {
      setSelectedPlatformVerifiedMap(prev => (prev.size === 0 ? prev : new Map()));
    }
    setPlatformMatchProgress({
      done: 0,
      total: allItems.length,
      matched: session.matches.size,
      active: true
    });

    const runDeferredMatch = async () => {
      if (cancelled || platformMatchReqIdRef.current !== reqId) return;

      // Phase 1: Fast match against already-loaded plugin home pages (zero network, prefiltered)
      const localAliasMap = new Map<string, Array<{ item: DiscoverCardItem; norm: string }>>();
      const allLocalPool: Array<{ item: DiscoverCardItem; norm: string }> = [];
      const seenLocalKeys = new Set<string>();
      const indexLocalItem = (it: DiscoverCardItem) => {
        if (!it?.pluginId || it.pluginId === "__curated__" || !it.url || it.type === "Live") return;
        const lk = `${it.pluginId}@@${it.url}`;
        if (seenLocalKeys.has(lk)) return;
        seenLocalKeys.add(lk);
        const entry = { item: it, norm: normalizeSearchText(it.name) };
        allLocalPool.push(entry);
        for (const alias of extractCompactTitleAliases(it.name)) {
          if (alias.length < 2) continue;
          const arr = localAliasMap.get(alias);
          if (arr) {
            if (arr.length < 10) arr.push(entry);
          } else {
            localAliasMap.set(alias, [entry]);
          }
        }
      };
      for (const sec of vodShowcaseSectionsRef.current) {
        for (const rawIt of sec.items) indexLocalItem(rawIt as DiscoverCardItem);
      }
      for (const p of runnablePlugins) {
        const cachedPages = homeCacheRef.current.get(p.id);
        if (!cachedPages) continue;
        for (const cat of cachedPages) {
          for (const rowIt of cat.list || []) {
            indexLocalItem({
              ...rowIt,
              pluginId: p.id,
              pluginName: p.name,
              repoName: p.repoName,
              pluginTvTypes: p.tvTypes
            });
          }
        }
      }

      const pushLocalHit = (
        target: PlatformCatalogItem,
        foundSources: UnifiedAltSourceEntry[],
        h: DiscoverCardItem
      ) => {
        if (h.altSources?.length) {
          for (const s of h.altSources) {
            if (!isCompatibleCand(target, s.type, s.year, s.name)) continue;
            if (s.name && !matchesTargetTitle(target, s.name, s.year)) continue;
            pushSourceUnique(foundSources, s);
          }
        }
        pushSourceUnique(foundSources, {
          pluginId: h.pluginId,
          pluginName: h.pluginName,
          repoName: h.repoName,
          url: h.url,
          type: h.type,
          name: h.name,
          pluginTvTypes: h.pluginTvTypes,
          posterUrl: h.posterUrl,
          posterHeaders: h.posterHeaders,
          quality: h.quality,
          year: h.year ?? extractYearFromTitle(h.name),
          rating: h.rating
        });
      };

      for (let i = 0; i < allItems.length; i++) {
        if (cancelled || platformMatchReqIdRef.current !== reqId) return;
        const it = allItems[i];
        const ck = canonicalPlatformKey(it);
        const foundSources: UnifiedAltSourceEntry[] = [];
        const existing = session!.matches.get(ck);
        if (existing) {
          pushLocalHit(it, foundSources, existing);
        }
        if (foundSources.length === 0) {
          const cachedResolved = getResolvedSourcesForTitle(
            [it.name, it.originalTitle],
            it.type
          );
          for (const rec of cachedResolved) {
            pushSourceUnique(foundSources, {
              pluginId: rec.pluginId,
              pluginName: rec.pluginName,
              repoName: "",
              url: rec.url,
              type: rec.type,
              name: rec.name || it.name,
              posterUrl: it.posterUrl,
              year: rec.year ?? it.year
            });
          }
        }
        const aliases = Array.from(
          new Set([
            ...extractCompactTitleAliases(it.name),
            ...(it.originalTitle ? extractCompactTitleAliases(it.originalTitle) : [])
          ])
        );
        for (const alias of aliases) {
          const hits = localAliasMap.get(alias);
          if (!hits) continue;
          for (const hEntry of hits) {
            const h = hEntry.item;
            if (!isCompatibleCand(it, h.type, h.year, h.name)) continue;
            if (!matchesTargetTitle(it, h.name, h.year)) continue;
            pushLocalHit(it, foundSources, h);
          }
        }
        // Fast pre-filtered sweep using normalized substring before running expensive regex matcher
        if (foundSources.length === 0 && allLocalPool.length > 0) {
          const normName = normalizeSearchText(it.name);
          const normOrig = it.originalTitle ? normalizeSearchText(it.originalTitle) : "";
          const keyToken =
            normName.split(/\s+/).find(t => t.length >= 3) ||
            normOrig.split(/\s+/).find(t => t.length >= 3) ||
            "";
          if (keyToken) {
            for (const hEntry of allLocalPool) {
              if (!hEntry.norm.includes(keyToken)) continue;
              const h = hEntry.item;
              if (!isCompatibleCand(it, h.type, h.year, h.name)) continue;
              if (!matchesTargetTitle(it, h.name, h.year)) continue;
              pushLocalHit(it, foundSources, h);
              if (foundSources.length >= 8) break;
            }
          }
        }
        if (foundSources.length > 0) {
          session!.matches.set(ck, buildVerifiedCard(it, foundSources.slice(0, 12)));
        }
        // Yield every 16 items so UI stays completely responsive even with large catalogs
        if (i > 0 && i % 16 === 0) {
          await new Promise<void>(resolve => setTimeout(resolve, 0));
        }
      }

      if (cancelled || platformMatchReqIdRef.current !== reqId) return;
      setSelectedPlatformVerifiedMap(new Map(session!.matches));
      // Instant catalog-first browsing: never block or freeze devices by live-scraping plugins
      // across every platform card upfront. Playable sources resolve lazily on Detail open!
      setPlatformMatchProgress({
        done: allItems.length,
        total: allItems.length,
        matched: session!.matches.size,
        active: false
      });
    };

    phaseTimer = setTimeout(() => {
      phaseTimer = null;
      void runDeferredMatch();
    }, isTvLayout ? 60 : 35);

    return () => {
      cancelled = true;
      if (phaseTimer) clearTimeout(phaseTimer);
      cancelNativeRequestsByPrefix("cs-plat-");
    };
  }, [
    getOrLoadProvider,
    isTvLayout,
    loadTempRepoProviders,
    runnablePlugins,
    searchResults,
    selectedPlatformCatalog,
    unifiedPlatformFilter,
    unifiedSearchEnabled,
    uninstalledRepoTargets,
    vodShowcaseVersion
  ]);

  useEffect(() => {
    if (!unifiedSearchEnabled || searchResults !== null) return;
    if (
      unifiedCategoryFilter !== "all" &&
      unifiedCategoryFilter !== "movie" &&
      unifiedCategoryFilter !== "series"
    ) {
      return;
    }

    const installedVod = filterPluginsByVideoLang(
      runnablePlugins.filter(
        p => !isInstallerOrMetaPlugin(p) && isMovieOrSeriesPlugin(p)
      ),
      p => p,
      preferredVideoLangRef.current
    );
    const scoreVodTarget = (entry: CloudStreamPluginEntry, isDiskWarm: boolean): number => {
      let s = isDiskWarm ? 40 : 0;
      const lower = `${entry.name || ""} ${entry.internalName || ""} ${entry.description || ""}`.toLowerCase();
      if (
        /(?:netflix|tabii|exxen|gain|blutv|disney|prime|sinema|rec|inat|dizipal|filmcehennem|dizibox|yabancidizi|fullhd|hdfilm|dizigom|webteizle|sezonlukdizi|selcuk)/.test(
          lower
        )
      ) {
        s += 25;
      }
      s += scorePluginVideoLanguage(entry, preferredVideoLangRef.current);
      const types = (entry.tvTypes || []).map(t => t.toLowerCase());
      if (types.includes("movie") && types.includes("tvseries")) s += 12;
      else if (types.includes("movie") || types.includes("tvseries")) s += 8;
      return s;
    };

    const repoVod = filterPluginsByVideoLang(
      uninstalledRepoTargets.filter(t => isMovieOrSeriesPlugin(t.plugin)),
      t => t.plugin,
      preferredVideoLangRef.current
    ).sort((a, b) => {
        const aBase = a.plugin.id.split("::")[0];
        const bBase = b.plugin.id.split("::")[0];
        const aWarm = persistedTempBundlesRef.current[aBase]?.kind === "provider";
        const bWarm = persistedTempBundlesRef.current[bBase]?.kind === "provider";
        return scoreVodTarget(b.plugin, bWarm) - scoreVodTarget(a.plugin, aWarm);
      });

    const maxPlugins = isTvLayout ? 3 : 12;
    const targets: Array<
      | { kind: "installed"; plugin: InstalledPlugin }
      | { kind: "uninstalled"; plugin: CloudStreamPluginEntry; repo: CloudStreamRepo }
    > = [
      ...installedVod.map(plugin => ({ kind: "installed" as const, plugin })),
      ...repoVod.map(t => ({ kind: "uninstalled" as const, plugin: t.plugin, repo: t.repo }))
    ].slice(0, maxPlugins);

    const pendingTargets = targets.filter(t => {
      const id = t.kind === "installed" ? t.plugin.id : t.plugin.id.split("::")[0];
      return !vodShowcaseLoadedIdsRef.current.has(id);
    });

    if (pendingTargets.length === 0) return;

    let cancelled = false;
    let flushTimer: ReturnType<typeof setTimeout> | null = null;
    let dirty = false;
    setLoadingVodShowcase(true);

    const scheduleFlush = () => {
      dirty = true;
      if (isTvLayout) {
        // On Android TV, batch all sections and flush once at the end so the entire
        // DiscoverScreen does not repeatedly freeze or steal D-pad focus mid-browse.
        return;
      }
      if (flushTimer || cancelled) return;
      flushTimer = setTimeout(() => {
        flushTimer = null;
        if (!cancelled && dirty) {
          dirty = false;
          setVodShowcaseVersion(v => v + 1);
        }
      }, 220);
    };

    const appendPluginPages = (p: InstalledPlugin, pages: HomePageList[]) => {
      const pKey = p.id;
      if (vodShowcaseLoadedIdsRef.current.has(pKey)) return;
      vodShowcaseLoadedIdsRef.current.add(pKey);
      let added = false;
      const perSectionCap = isTvLayout ? 18 : 60;
      for (const cat of pages || []) {
        if (!cat?.list?.length) continue;
        const enrichedItems: DiscoverCardItem[] = [];
        for (const item of cat.list) {
          if (!item?.name || !item?.url) continue;
          if (item.type === "Live") continue;
          enrichedItems.push({
            ...item,
            pluginId: p.id,
            pluginName: p.name,
            repoName: p.repoName,
            pluginTvTypes: p.tvTypes
          });
          if (enrichedItems.length >= perSectionCap) break;
        }
        if (enrichedItems.length === 0) continue;
        vodShowcaseSectionsRef.current.push({
          pluginId: p.id,
          pluginName: p.name,
          repoName: p.repoName || "",
          pluginTvTypes: p.tvTypes,
          sectionName: cat.name || p.name,
          items: enrichedItems
        });
        added = true;
      }
      if (added) scheduleFlush();
    };

    let cursor = 0;
    const concurrency = Math.min(isTvLayout ? 2 : 3, pendingTargets.length);
    const workers = Array.from({ length: concurrency }, async () => {
      while (cursor < pendingTargets.length) {
        if (cancelled) return;
        const target = pendingTargets[cursor++];
        const baseKey =
          target.kind === "installed" ? target.plugin.id : target.plugin.id.split("::")[0];
        try {
          const pluginsToLoad =
            target.kind === "installed"
              ? [target.plugin]
              : await loadTempRepoProviders(target.plugin, target.repo, {
                  timeoutMs: 4000,
                  priority: "background",
                  dropIfPaused: true,
                  isCancelled: () => cancelled
                });
          if (target.kind === "uninstalled") {
            vodShowcaseLoadedIdsRef.current.add(baseKey);
          }
          for (const p of pluginsToLoad.slice(0, 2)) {
            if (cancelled) return;
            if (!isMovieOrSeriesPlugin(p)) continue;
            let pages = homeCacheRef.current.get(p.id);
            if (!pages) {
              const prov = await withTimeout(getOrLoadProvider(p, "background"), 4000);
              pages = await withTimeout(prov.getMainPage(bridge), 4500);
              if (cancelled) return;
              const fetchedPages = pages;
              setTimeout(() => {
                if (!cancelled) {
                  cacheHomePages(p.id, fetchedPages, p);
                }
              }, 0);
            }
            appendPluginPages(p, pages);
          }
        } catch {
          vodShowcaseLoadedIdsRef.current.add(baseKey);
        }
      }
    });

    void Promise.all(workers).finally(() => {
      if (flushTimer) {
        clearTimeout(flushTimer);
        flushTimer = null;
      }
      if (!cancelled) {
        if (dirty) {
          dirty = false;
          setVodShowcaseVersion(v => v + 1);
        }
        setLoadingVodShowcase(false);
      }
    });

    return () => {
      cancelled = true;
      if (flushTimer) {
        clearTimeout(flushTimer);
        flushTimer = null;
      }
    };
  }, [
    cacheHomePages,
    getOrLoadProvider,
    isTvLayout,
    loadTempRepoProviders,
    runnablePlugins,
    searchResults,
    unifiedCategoryFilter,
    unifiedSearchEnabled,
    uninstalledRepoTargets
  ]);

  useEffect(() => {
    if (!unifiedSearchEnabled || searchResults !== null) return;
    if (
      unifiedCategoryFilter === "all" ||
      unifiedCategoryFilter === "movie" ||
      unifiedCategoryFilter === "series"
    ) {
      setLoadingSourceCategory(false);
      return;
    }

    const cached = sourceCatCacheRef.current.get(unifiedCategoryFilter);
    if (cached) {
      setSourceCategoryRows(cached);
      setLoadingSourceCategory(false);
      return;
    }

    const reqId = ++sourceCatReqIdRef.current;
    setSourceCategoryRows([]);
    setLoadingSourceCategory(true);

    const installedMatches = runnablePlugins.filter(p =>
      classifyPluginCategories(p).includes(unifiedCategoryFilter)
    );
    const repoMatches = uninstalledRepoTargets.filter(t =>
      classifyPluginCategories(t.plugin).includes(unifiedCategoryFilter)
    );

    const combined: Array<
      | { kind: "installed"; plugin: InstalledPlugin }
      | { kind: "uninstalled"; plugin: CloudStreamPluginEntry; repo: CloudStreamRepo }
    > = [
      ...installedMatches.map(plugin => ({ kind: "installed" as const, plugin })),
      ...repoMatches.map(t => ({ kind: "uninstalled" as const, plugin: t.plugin, repo: t.repo }))
    ].slice(0, 8);

    if (combined.length === 0) {
      setLoadingSourceCategory(false);
      return;
    }

    let cancelled = false;
    const rows: CategoryRowData[] = [];
    let cursor = 0;

    const flush = () => {
      if (!cancelled && sourceCatReqIdRef.current === reqId) {
        setSourceCategoryRows([...rows]);
      }
    };

    const workers = Array.from({ length: Math.min(4, combined.length) }, async () => {
      while (cursor < combined.length) {
        if (cancelled || sourceCatReqIdRef.current !== reqId) return;
        const target = combined[cursor++];
        try {
          const pluginsToLoad =
            target.kind === "installed"
              ? [target.plugin]
              : await loadTempRepoProviders(target.plugin, target.repo);
          for (const p of pluginsToLoad.slice(0, 2)) {
            if (cancelled || sourceCatReqIdRef.current !== reqId) return;
            let pages = homeCacheRef.current.get(p.id);
            if (!pages) {
              const prov = await withTimeout(getOrLoadProvider(p), 5000);
              pages = await withTimeout(prov.getMainPage(bridge), 5000);
              cacheHomePages(p.id, pages);
            }
            for (const cat of pages || []) {
              if (!cat?.list?.length) continue;
              const filteredItems = cat.list
                .map(item => ({
                  ...item,
                  pluginId: p.id,
                  pluginName: p.name,
                  repoName: p.repoName,
                  pluginTvTypes: p.tvTypes
                }))
                .filter(it =>
                  classifyUnifiedItemCategories(it).includes(unifiedCategoryFilter)
                );
              if (filteredItems.length === 0) continue;
              rows.push({
                id: `src-cat-${unifiedCategoryFilter}-${p.id}-${rows.length}`,
                name: cat.name || p.name,
                subtitle: p.name,
                items: filteredItems
              });
            }
            if (rows.length > 0) flush();
          }
        } catch {
          // Skip slow or failing plugins so other category sources show immediately
        }
      }
    });

    void Promise.all(workers).finally(() => {
      if (!cancelled && sourceCatReqIdRef.current === reqId) {
        if (rows.length > 0) {
          sourceCatCacheRef.current.set(unifiedCategoryFilter, rows);
        }
        setSourceCategoryRows([...rows]);
        setLoadingSourceCategory(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    cacheHomePages,
    getOrLoadProvider,
    loadTempRepoProviders,
    runnablePlugins,
    searchResults,
    unifiedCategoryFilter,
    unifiedSearchEnabled,
    uninstalledRepoTargets
  ]);

  useEffect(() => {
    if (unifiedSearchEnabled) return;
    let cancelled = false;

    async function initActiveHome() {
      if (!activePlugin) {
        setHomeLists([]);
        return;
      }

      setHomeError("");

      // Serve instantaneously from memory cache unless explicitly refreshed
      const cached = homeCacheRef.current.get(activePlugin.id);
      if (cached && refreshNonce === 0) {
        setHomeLists(cached);
        setLoadingHome(false);
        return;
      }

      setLoadingHome(true);
      try {
        const compiled = await getOrLoadProvider(activePlugin);
        const pages = await compiled.getMainPage(bridge);
        if (!cancelled) {
          cacheHomePages(activePlugin.id, pages);
          setHomeLists(pages);
        }
      } catch (err) {
        if (!cancelled) {
          setHomeLists([]);
          setHomeError(
            err instanceof Error ? err.message : "Eklenti içeriği yüklenemedi."
          );
        }
      } finally {
        if (!cancelled) setLoadingHome(false);
      }
    }

    void initActiveHome();
    return () => {
      cancelled = true;
    };
  }, [
    activePlugin?.id,
    activePlugin?.url,
    cacheHomePages,
    getOrLoadProvider,
    refreshNonce,
    unifiedSearchEnabled
  ]);

  function handleSelectRepo(repoName: string) {
    setSelectedRepoName(repoName);
    const group = repoGroups.find(g => g.repoName === repoName);
    if (group && group.plugins.length > 0) {
      const alreadyInRepo = group.plugins.some(p => p.id === activePlugin?.id);
      if (!alreadyInRepo) {
        setRefreshNonce(0);
        onSelectPlugin(group.plugins[0].id);
      }
    }
  }

  function handleSelectProviderChip(pluginId: string) {
    setRefreshNonce(0);
    onSelectPlugin(pluginId);
    if (!searchGlobal && searchResults !== null) {
      setSearchResults(null);
    }
  }

  const cancelBackgroundSearch = useCallback(() => {
    searchReqIdRef.current += 1;
    cancelNativeRequestsByPrefix("cs-srch-");
    if (isSearchingRef.current) {
      setSearching(false);
    }
    setSearchProgress(prev => (prev.includes("arka planda") ? "" : prev));
  }, []);

  function clearSearch() {
    searchReqIdRef.current += 1;
    cancelNativeRequestsByPrefix("cs-srch-");
    userInteractedWithResultsRef.current = false;
    lockedRepoOrderRef.current = [];
    lockedPluginOrderRef.current = new Map();
    lockedItemOrderRef.current = new Map();
    stopPosterReveal();
    latestSearchResultCountRef.current = 0;
    setPosterRevealCount(Number.MAX_SAFE_INTEGER);
    setUnifiedCategoryFilter("all");
    setSearching(false);
    setSearchProgress("");
    setSearchQuery("");
    setSubmittedSearchQuery("");
    setSearchResults(null);
  }

  async function handleSearch(overrideGlobal?: boolean, explicitQuery?: string) {
    const q = (explicitQuery ?? searchQuery).trim();
    if (!q) {
      clearSearch();
      return;
    }

    if (explicitQuery !== undefined) {
      setSearchQuery(explicitQuery);
    }

    setRecentSearches(prev => {
      const next = addSearchHistoryTerm(prev, q);
      void saveSearchHistory(next);
      return next;
    });

    closeSearchHistory();
    Keyboard.dismiss();
    const isUnified = Boolean(unifiedSearchEnabled);
    const isGlobal = isUnified ? true : false;
    const checkedPlugins = runnablePlugins.filter(p =>
      selectedSearchPluginIds.includes(p.id)
    );
    const priorityScore = (
      entry: Pick<CloudStreamPluginEntry, "id" | "url" | "name" | "language" | "runtimeType" | "tvTypes">
    ) => {
      let score = scorePluginVideoLanguage(entry, preferredVideoLangRef.current);
      const types = (entry.tvTypes || []).map(t => t.toLowerCase());
      if (types.includes("movie") || types.includes("tvseries") || types.includes("anime")) {
        score += 25;
      }
      if (providerCacheRef.current.has(`${entry.id}@@${entry.url}`)) score += 20;
      if (entry.runtimeType === "js-provider") score += 10;
      const lat = pluginLatencyRef.current.get(entry.id);
      if (lat !== undefined) {
        if (lat < 800) score += 25;
        else if (lat > 2000) score -= 35;
      }
      return score;
    };

    const installedTargets = isUnified
      ? runnablePlugins.filter(p => !isInstallerOrMetaPlugin(p))
      : isGlobal
        ? checkedPlugins.length > 0
          ? checkedPlugins
          : filterPluginsByVideoLang(
              runnablePlugins,
              p => p,
              preferredVideoLangRef.current
            )
        : activePlugin
          ? [activePlugin]
          : [];

    // Split into ready plugins (installed + already-extracted .cs3) vs cold un-downloaded .cs3 plugins.
    // Every ready plugin is searched simultaneously at once!
    const fastTargetsMap = new Map<string, InstalledPlugin>();
    for (const p of installedTargets) {
      fastTargetsMap.set(p.id, p);
    }

    const coldTargets: Array<{ plugin: CloudStreamPluginEntry; repo: CloudStreamRepo }> = [];
    if (isUnified) {
      for (const t of uninstalledRepoTargets) {
        const baseId = t.plugin.id.split("::")[0];
        const pluginVer = t.plugin.version || 0;
        const persisted = persistedTempBundlesRef.current[baseId];
        if (persisted?.kind === "skipped" && isMatchingTempBundleRecord(persisted, t.plugin.url, pluginVer)) {
          continue;
        }
        if (
          persisted?.kind === "provider" &&
          persisted.entries.length > 0 &&
          isMatchingTempBundleRecord(persisted, t.plugin.url, pluginVer)
        ) {
          if (!loadedTempBundlesRef.current.has(baseId)) {
            loadedTempBundlesRef.current.set(baseId, persisted.entries);
            for (const entry of persisted.entries) {
              tempPluginsRef.current.set(entry.id, entry);
            }
          }
          for (const entry of persisted.entries) {
            fastTargetsMap.set(entry.id, entry);
          }
          continue;
        }
        const warmEntries = loadedTempBundlesRef.current.get(baseId);
        if (warmEntries && warmEntries.length > 0) {
          for (const entry of warmEntries) {
            fastTargetsMap.set(entry.id, entry);
          }
          continue;
        }
        if (!skippedTempBaseIdsRef.current.has(baseId)) {
          coldTargets.push(t);
        }
      }
    }

    const perf = adaptivePerfRef.current;
    const fastTargets = isUnified
      ? filterPluginsByVideoLang(
          Array.from(fastTargetsMap.values()).filter(p => !isPluginCircuitOpen(p.id)),
          p => p,
          preferredVideoLangRef.current
        ).sort((a, b) => (priorityScore(b) + getPluginHealthScore(b.id)) - (priorityScore(a) + getPluginHealthScore(a.id)))
      : Array.from(fastTargetsMap.values());
    const sortedColdTargets = isUnified
      ? filterPluginsByVideoLang(
          coldTargets.filter(t => !isPluginCircuitOpen(t.plugin.id)),
          t => t.plugin,
          preferredVideoLangRef.current
        ).sort((a, b) => priorityScore(b.plugin) - priorityScore(a.plugin))
      : [];

    if (fastTargets.length === 0 && sortedColdTargets.length === 0) {
      userInteractedWithResultsRef.current = false;
      stopPosterReveal();
      latestSearchResultCountRef.current = 0;
      setPosterRevealCount(Number.MAX_SAFE_INTEGER);
      setSubmittedSearchQuery(q);
      setSearchResults([]);
      setSearching(false);
      setSearchProgress("Taranabilecek repo veya eklenti yok.");
      return;
    }

    const reqId = ++searchReqIdRef.current;
    cancelNativeRequestsByPrefix("cs-srch-");
    userInteractedWithResultsRef.current = false;
    lockedRepoOrderRef.current = [];
    lockedPluginOrderRef.current = new Map();
    lockedItemOrderRef.current = new Map();
    setUnifiedCategoryFilter("all");
    stopPosterReveal();
    const normQuery = normalizeSearchText(q);
    const searchStartedAt = Date.now();
    const isPastUnifiedDeadline = () =>
      isUnified && Date.now() - searchStartedAt >= UNIFIED_SEARCH_MAX_MS;
    const tokens = tokenizeSearchQuery(q);
    const queryVariants = isUnified
      ? buildProviderQueryVariants(q).slice(0, 1)
      : buildProviderQueryVariants(q);
    const totalCount = fastTargets.length + sortedColdTargets.length;
    const firstFlushDelayMs = perf.searchFlushFirstMs;
    const updateFlushIntervalMs = perf.searchFlushIntervalMs;
    const scoreItem = (name: string) => scoreSearchRelevance(name, q, normQuery, tokens);
    const hasValidItemPoster = (item: DiscoverCardItem) => {
      const valid = normalizePosterUrl(item.posterUrl, item.url);
      return Boolean(valid && !isKnownFailedPosterUrl(valid));
    };

    const seenKeys = new Set<string>();
    const seenBuckets = new Set<string>();
    const mergeIndex = createUnifiedMergeIndex();
    const accumulated: DiscoverCardItem[] = [];
    let displayedList: DiscoverCardItem[] = [];
    let flushTimer: ReturnType<typeof setTimeout> | null = null;
    let flushedFirst = false;
    let fastFinished = false;
    let lastFlushedAccumCount = 0;

    // Instant 0ms pre-results from persistent disk catalog cache while live searches run
    if (catalogCacheEnabledRef.current) {
      const allowedSet = isUnified
        ? undefined
        : new Set(fastTargets.map(p => p.id));
      const instantHits = queryCatalogCacheSearch(catalogCacheRef.current, q, {
        preferredVideoLang: preferredVideoLangRef.current,
        allowedPluginIds: allowedSet,
        maxResults: 60
      });
      if (instantHits.length > 0) {
        for (const hit of instantHits) {
          const dedupKey = `${hit.pluginId}@@${hit.url}`;
          if (seenKeys.has(dedupKey)) continue;
          seenKeys.add(dedupKey);
          accumulated.push({
            name: hit.name,
            url: hit.url,
            type: hit.type,
            posterUrl: hit.posterUrl,
            posterHeaders: hit.posterHeaders,
            quality: hit.quality,
            year: hit.year,
            rating: hit.rating,
            pluginId: hit.pluginId,
            pluginName: hit.pluginName,
            pluginLanguage: hit.pluginLanguage,
            repoName: hit.repoName || "",
            pluginTvTypes: hit.pluginTvTypes
          });
        }
      }
    }

    // Keep images deferred during Phase 1 unless instant cache hits already exist
    latestSearchResultCountRef.current = accumulated.length;
    setPosterRevealCount(accumulated.length > 0 ? Math.min(24, accumulated.length) : 0);
    setSubmittedSearchQuery(q);
    setSearching(true);
    setHomeError("");
    if (accumulated.length > 0) {
      const seededList = isUnified
        ? buildUnifiedSearchList(accumulated, scoreItem, hasValidItemPoster, {
            includeLive: true,
            preferredVideoLang: preferredVideoLangRef.current
          })
        : [...accumulated];
      displayedList = seededList;
      lastFlushedAccumCount = accumulated.length;
      flushedFirst = true;
      if (isUnified) {
        rebuildUnifiedMergeIndex(seededList, mergeIndex);
        for (const it of seededList) {
          const k = unifiedItemBucketKey(it);
          if (k) seenBuckets.add(k);
        }
      }
      latestSearchResultCountRef.current = seededList.length;
      setSearchResults(seededList);
      setSearchProgress(
        totalCount > 1
          ? `Önbellekten ${seededList.length} sonuç • canlı kaynaklar taranıyor (${fastTargets.length})…`
          : `Önbellekten ${seededList.length} sonuç • yenileniyor…`
      );
    } else {
      setSearchResults([]);
      setSearchProgress(
        totalCount > 1
          ? fastTargets.length > 0
            ? `Tüm kaynaklarda aynı anda aranıyor (${fastTargets.length}${sortedColdTargets.length > 0 ? ` + ${sortedColdTargets.length} yeni` : ""})…`
            : `Yeni kaynaklar hazırlanıyor (${sortedColdTargets.length})…`
          : "Aranıyor…"
      );
    }

    // Yield a frame so keyboard dismissal and instant results paint smoothly before bridge calls
    await new Promise<void>(resolve => setTimeout(resolve, isTvLayout ? 32 : 16));
    if (searchReqIdRef.current !== reqId) return;

    // Automatically deliver ALL matching names:
    // - While user hasn't scrolled or moved focus, sort merged hits once on initial flush.
    // - Subsequent flushes strictly append only newly arrived unique hits in O(delta) and attach
    //   duplicate matches as extra sources under existing cards so focus NEVER jumps.
    const commitFlush = () => {
      if (searchReqIdRef.current !== reqId) return;
      if (accumulated.length === lastFlushedAccumCount && flushedFirst) return;
      if (isHiddenRef.current) return;
      const newSlice =
        lastFlushedAccumCount > 0
          ? accumulated.slice(lastFlushedAccumCount)
          : accumulated;
      const hadDisplayed = displayedList.length > 0;
      lastFlushedAccumCount = accumulated.length;
      flushedFirst = true;

      if (!isUnified) {
        displayedList = [...accumulated];
        latestSearchResultCountRef.current = displayedList.length;
        setSearchResults(displayedList);
        if (fastFinished && displayedList.length > 0) {
          setSearching(false);
          startPosterReveal(reqId);
        } else if (!posterRevealSafetyTimerRef.current) {
          posterRevealSafetyTimerRef.current = setTimeout(() => {
            posterRevealSafetyTimerRef.current = null;
            startPosterReveal(reqId);
          }, 1200);
        }
        return;
      }

      let nextList: DiscoverCardItem[];
      if (hadDisplayed) {
        nextList = appendNewUnifiedItems(displayedList, newSlice, scoreItem, hasValidItemPoster, {
          includeLive: true,
          seenBuckets,
          mergeIndex,
          preferredVideoLang: preferredVideoLangRef.current
        });
      } else {
        nextList = buildUnifiedSearchList(accumulated, scoreItem, hasValidItemPoster, {
          includeLive: true,
          preferredVideoLang: preferredVideoLangRef.current
        });
        rebuildUnifiedMergeIndex(nextList, mergeIndex);
        seenBuckets.clear();
        for (const it of nextList) {
          const k = unifiedItemBucketKey(it);
          if (k) seenBuckets.add(k);
        }
      }

      if (nextList !== displayedList) {
        displayedList = nextList;
        latestSearchResultCountRef.current = nextList.length;
        setSearchResults(nextList);
        if (fastFinished && nextList.length > 0) {
          setSearching(false);
          startPosterReveal(reqId);
        } else if (!posterRevealSafetyTimerRef.current) {
          posterRevealSafetyTimerRef.current = setTimeout(() => {
            posterRevealSafetyTimerRef.current = null;
            startPosterReveal(reqId);
          }, 1200);
        }
      }
    };

    const scheduleFlush = (finalPass = false) => {
      if (searchReqIdRef.current !== reqId) return;
      if (finalPass) {
        if (flushTimer) {
          clearTimeout(flushTimer);
          flushTimer = null;
        }
        commitFlush();
        return;
      }
      if (accumulated.length === 0 || flushTimer) return;
      const delayMs = flushedFirst ? updateFlushIntervalMs : firstFlushDelayMs;
      flushTimer = setTimeout(() => {
        flushTimer = null;
        commitFlush();
      }, delayMs);
    };

    const pushMatches = (plugin: InstalledPlugin, items: SearchResponseItem[]) => {
      let added = false;
      for (const item of items) {
        if (!item?.url || !item?.name) continue;
        const dedupKey = `${plugin.id}@@${item.url}`;
        if (seenKeys.has(dedupKey)) continue;
        seenKeys.add(dedupKey);
        accumulated.push({
          ...item,
          pluginId: plugin.id,
          pluginName: plugin.name,
          pluginLanguage: plugin.language,
          repoName: plugin.repoName,
          pluginTvTypes: plugin.tvTypes
        });
        added = true;
      }
      if (added) {
        scheduleFlush(false);
      }
    };

    let completedFast = 0;
    let completedCold = 0;

    async function searchOnePlugin(plugin: InstalledPlugin, skipHomeFallback = false) {
      if (isPastUnifiedDeadline()) return;
      const isSearchCancelled = () => searchReqIdRef.current !== reqId || isPastUnifiedDeadline();
      const searchPriority: SearchPriority = isUnified ? "high" : "critical";
      const started = Date.now();
      const baseTimeoutMs = isUnified
        ? UNIFIED_SEARCH_PLUGIN_TIMEOUT_MS
        : SEARCH_PLUGIN_TIMEOUT_MS;
      try {
        const prov = await withTimeout(
          getOrLoadProvider(plugin, searchPriority),
          isUnified ? UNIFIED_PROVIDER_LOAD_TIMEOUT_MS : INSTALL_TEMP_TIMEOUT_MS
        );
        let remoteResults: SearchResponseItem[] = [];

        const priorLatency = pluginLatencyRef.current.get(plugin.id);
        const pluginTimeoutMs =
          isUnified && priorLatency !== undefined && priorLatency >= baseTimeoutMs
            ? 3200
            : baseTimeoutMs;
        for (const variant of queryVariants) {
          if (searchReqIdRef.current !== reqId || isPastUnifiedDeadline()) return;
          const nativeReqId =
            plugin.runtimeType === "cs3-dex" && hasNativeCancellableSearch()
              ? `cs-srch-${reqId}-${plugin.id}-${Math.random().toString(36).slice(2, 6)}`
              : "";
          try {
            const res = nativeReqId
              ? await searchNativeCancellable(plugin.id, variant, nativeReqId, {
                  priority: searchPriority,
                  tag: `cs-srch-${reqId}`,
                  isCancelled: isSearchCancelled,
                  execTimeoutMs: pluginTimeoutMs,
                  onExecTimeout: () => cancelNativeRequest(nativeReqId)
                })
              : await scheduleSearchTask(
                  {
                    lane: "network",
                    priority: searchPriority,
                    tag: `cs-srch-${reqId}`,
                    isCancelled: isSearchCancelled,
                    execTimeoutMs: pluginTimeoutMs
                  },
                  () => prov.search(variant, bridge)
                );
            const elapsedMs = Date.now() - started;
            pluginLatencyRef.current.set(plugin.id, elapsedMs);
            recordPluginSuccess(plugin.id, elapsedMs);
            if (res && res.length > 0) {
              remoteResults = res;
              break;
            }
          } catch (err) {
            const msg = err instanceof Error ? err.message : "";
            const code = (err as { code?: string })?.code || "";
            if (
              isSearchSchedulerCancelledError(err) ||
              code === "CS3_SEARCH_CANCELLED" ||
              /iptal edildi/i.test(msg)
            ) {
              return;
            }
            const isTimeoutErr =
              msg === "timeout" || /timeout|zaman aşımı/i.test(msg);
            if (isTimeoutErr) {
              pluginLatencyRef.current.set(plugin.id, baseTimeoutMs + 2000);
            } else {
              recordPluginFailure(plugin.id);
            }
            if (/dosyası bulunamadı|yeniden yükle|dex.*missing|no such file/i.test(msg)) {
              evictTempBundle(plugin.id.split("::")[0]);
              break;
            }
            if (isTimeoutErr) {
              break;
            }
          }
        }

        if (remoteResults.length > 0) {
          const strictMatches = remoteResults.filter(
            r => r?.name && matchesSearchQuery(r.name, q, tokens)
          );
          if (strictMatches.length > 0) {
            pushMatches(plugin, strictMatches);
          } else if (remoteResults.length <= 8) {
            const validAlt = remoteResults.filter(r => Boolean(r?.name && r?.url)).slice(0, 6);
            if (validAlt.length > 0) {
              pushMatches(plugin, validAlt);
            }
          }
        } else if (!skipHomeFallback) {
          const pages = await withTimeout(prov.getMainPage(bridge), SEARCH_PLUGIN_TIMEOUT_MS);
          const pageHits: SearchResponseItem[] = [];
          for (const cat of pages) {
            for (const item of cat.list) {
              if (matchesSearchQuery(item.name, q, tokens)) {
                pageHits.push(item);
              }
            }
          }
          if (pageHits.length > 0) {
            pushMatches(plugin, pageHits);
          }
        }
      } catch (outerErr) {
        const outerMsg = outerErr instanceof Error ? outerErr.message : "";
        const isTimeoutErr =
          outerMsg === "timeout" || /timeout|zaman aşımı/i.test(outerMsg);
        pluginLatencyRef.current.set(plugin.id, baseTimeoutMs + 2000);
        if (!isTimeoutErr) {
          recordPluginFailure(plugin.id);
        }
      }
    }

    async function runWithConcurrency<T>(
      items: T[],
      limit: number,
      worker: (item: T) => Promise<void>
    ) {
      if (items.length === 0) return;
      if (limit <= 0 || items.length <= limit) {
        await Promise.all(items.map(worker));
        return;
      }
      let cursor = 0;
      const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
        while (cursor < items.length) {
          if (searchReqIdRef.current !== reqId || isPastUnifiedDeadline()) return;
          const idx = cursor;
          cursor += 1;
          await worker(items[idx]);
        }
      });
      await Promise.all(workers);
    }

    // Automatically scales concurrency safely to low (TV stick), mid, or high device tier
    const fastLimit = perf.fastSearchConcurrency;
    const coldLimit = perf.coldSearchConcurrency;

    const useNativeBatch = isUnified && hasNativeSearchBatch();
    const rawNativeFastTargets = useNativeBatch
      ? fastTargets.filter(p => p.runtimeType === "cs3-dex")
      : [];
    const nativeFastTargets = [
      ...rawNativeFastTargets.filter(p => isDexPluginWarm(p.id)),
      ...rawNativeFastTargets.filter(p => !isDexPluginWarm(p.id))
    ];
    const jsFastTargets = useNativeBatch
      ? fastTargets.filter(p => p.runtimeType !== "cs3-dex")
      : fastTargets;

    const runNativeFastBatch = async () => {
      if (nativeFastTargets.length === 0) return;
      const byId = new Map(nativeFastTargets.map(p => [p.id, p]));
      const primaryQuery = queryVariants[0] || q;
      const batchReqId = `cs-srch-${reqId}-batch`;
      const batchTimeoutMs = isUnified
        ? UNIFIED_SEARCH_PLUGIN_TIMEOUT_MS
        : SEARCH_PLUGIN_TIMEOUT_MS;
      const emptyBatchPlugins: InstalledPlugin[] = [];

      const handleBatchEvent = (event: NativeSearchBatchEvent, allowVariantRetry: boolean) => {
        completedFast += 1;
        if (searchReqIdRef.current !== reqId || isPastUnifiedDeadline()) return;
        const plugin = byId.get(event.pluginId);
        if (!plugin) return;
        if (event.ok) {
          pluginLatencyRef.current.set(plugin.id, event.elapsedMs);
          recordPluginSuccess(plugin.id, event.elapsedMs);
          if (event.items.length > 0) {
            const strictMatches = event.items.filter(
              r => r?.name && matchesSearchQuery(r.name, q, tokens)
            );
            if (strictMatches.length > 0) {
              pushMatches(plugin, strictMatches);
            } else if (event.items.length <= 8) {
              const validAlt = event.items.filter(r => Boolean(r?.name && r?.url)).slice(0, 6);
              if (validAlt.length > 0) {
                pushMatches(plugin, validAlt);
              }
            }
          } else if (allowVariantRetry && queryVariants.length > 1) {
            emptyBatchPlugins.push(plugin);
          }
        } else {
          const isTimeoutErr =
            Boolean(event.error) && /timeout|zaman aşımı/i.test(event.error!);
          if (isTimeoutErr) {
            pluginLatencyRef.current.set(plugin.id, batchTimeoutMs + 2000);
          }
          recordPluginFailure(plugin.id);
          if (
            event.error &&
            /dosyası bulunamadı|yeniden yükle|dex.*missing|no such file/i.test(event.error)
          ) {
            evictTempBundle(plugin.id.split("::")[0]);
          }
        }
      };

      try {
        const nativeBatchConcurrency = getSearchSchedulerLimits().maxNativeBatch;
        await searchNativeBatch(
          nativeFastTargets.map(p => p.id),
          primaryQuery,
          batchReqId,
          nativeBatchConcurrency,
          batchTimeoutMs,
          event => handleBatchEvent(event, true)
        );
        if (
          queryVariants.length > 1 &&
          emptyBatchPlugins.length > 0 &&
          searchReqIdRef.current === reqId &&
          !isPastUnifiedDeadline()
        ) {
          await searchNativeBatch(
            emptyBatchPlugins.map(p => p.id),
            queryVariants[1],
            `cs-srch-${reqId}-batch-v2`,
            nativeBatchConcurrency,
            Math.min(batchTimeoutMs, 4200),
            event => handleBatchEvent(event, false)
          );
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "";
        const code = (err as { code?: string })?.code || "";
        if (code === "CS3_SEARCH_CANCELLED" || /iptal edildi/i.test(msg)) {
          return;
        }
        // Safe fallback: run remaining cs3 plugins individually if batch bridge failed
        if (searchReqIdRef.current === reqId && !isPastUnifiedDeadline()) {
          await runWithConcurrency(nativeFastTargets, fastLimit, async plugin => {
            try {
              if (searchReqIdRef.current !== reqId || isPastUnifiedDeadline()) return;
              await searchOnePlugin(plugin, isUnified);
            } finally {
              completedFast += 1;
            }
          });
        }
      }
    };

    await Promise.all([
      runNativeFastBatch(),
      runWithConcurrency(jsFastTargets, fastLimit, async plugin => {
        try {
          if (searchReqIdRef.current !== reqId || isPastUnifiedDeadline()) return;
          await searchOnePlugin(plugin, isUnified);
        } finally {
          completedFast += 1;
        }
      })
    ]);

    if (searchReqIdRef.current !== reqId) return;
    fastFinished = true;
    scheduleFlush(true);

    if (accumulated.length > 0) {
      setSearching(false);
      startPosterReveal(reqId);
    }

    if (
      isUnified &&
      sortedColdTargets.length > 0 &&
      !isPastUnifiedDeadline()
    ) {
      setSearchProgress(
        `${completedFast} tarandı · yeni kaynaklar (${sortedColdTargets.length}) arka planda…`
      );
      const coldSearchTasks: Promise<void>[] = [];
      const coldSearchQueue: InstalledPlugin[] = [];
      let activeColdSearches = 0;
      const pumpColdSearches = () => {
        while (
          activeColdSearches < perf.activeColdSearches &&
          coldSearchQueue.length > 0 &&
          searchReqIdRef.current === reqId &&
          !isPastUnifiedDeadline()
        ) {
          const nextSub = coldSearchQueue.shift()!;
          activeColdSearches += 1;
          const p = searchOnePlugin(nextSub, true).finally(() => {
            activeColdSearches -= 1;
            pumpColdSearches();
          });
          coldSearchTasks.push(p);
        }
      };

      await runWithConcurrency(sortedColdTargets, coldLimit, async entry => {
        try {
          if (searchReqIdRef.current !== reqId || isPastUnifiedDeadline()) return;
          const loadedSubs = await loadTempRepoProviders(entry.plugin, entry.repo, {
            timeoutMs: 9000,
            priority: "normal",
            isCancelled: () => searchReqIdRef.current !== reqId || isPastUnifiedDeadline()
          });
          if (searchReqIdRef.current !== reqId || isPastUnifiedDeadline()) return;
          for (const sub of loadedSubs) {
            coldSearchQueue.push(sub);
          }
          pumpColdSearches();
          await new Promise<void>(resolve => setTimeout(resolve, 12));
        } catch {
          // Ignore broken uninstalled plugin
        } finally {
          completedCold += 1;
          if (
            searchReqIdRef.current === reqId &&
            (completedCold % 3 === 0 || completedCold === sortedColdTargets.length)
          ) {
            setSearchProgress(
              `${completedFast} tarandı · yeni kaynaklar (${completedCold}/${sortedColdTargets.length})…`
            );
          }
        }
      });

      while (activeColdSearches > 0 || coldSearchQueue.length > 0) {
        if (searchReqIdRef.current !== reqId || isPastUnifiedDeadline()) break;
        pumpColdSearches();
        await Promise.all(coldSearchTasks.splice(0, coldSearchTasks.length));
      }
    }

    flushTempBundleIndex();

    if (catalogCacheEnabledRef.current && accumulated.length > 0) {
      const snapshotToIndex = accumulated.slice(0, 80);
      requestAnimationFrame(() => {
        setTimeout(() => {
        const now = Date.now();
        const indexable = snapshotToIndex
          .filter(item => item.type !== "Live" && item.name && item.url && item.pluginId)
          .map(item => ({
            name: item.name,
            url: item.url,
            type: item.type,
            posterUrl: item.posterUrl,
            posterHeaders: item.posterHeaders,
            quality: item.quality,
            year: item.year,
            rating: item.rating,
            pluginId: item.pluginId,
            pluginName: item.pluginName,
            pluginLanguage: item.pluginLanguage,
            repoName: item.repoName,
            pluginTvTypes: item.pluginTvTypes,
            updatedAt: now
          }));
        if (indexable.length > 0) {
          const nextSnap = upsertCachedSearchItems(catalogCacheRef.current, indexable, now);
          catalogCacheRef.current = nextSnap;
          scheduleSaveCatalogCache(nextSnap);
          reportCatalogStats(nextSnap);
        }
        }, 0);
      });
    }

    if (flushTimer) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }

    if (searchReqIdRef.current === reqId) {
      setSearching(false);
      scheduleFlush(true);
      if (accumulated.length > 0) {
        startPosterReveal(reqId);
      } else {
        stopPosterReveal();
        setPosterRevealCount(Number.MAX_SAFE_INTEGER);
      }
      const scanned = completedFast + completedCold;
      setSearchProgress(
        totalCount > 1
          ? scanned < totalCount
            ? `${scanned} / ${totalCount} kaynak tarandı`
            : `${scanned} kaynak tarandı`
          : ""
      );
    }
  }

  const cacheDetail = useCallback((key: string, data: LoadResponse) => {
    const cache = detailCacheRef.current;
    if (cache.has(key)) {
      cache.delete(key);
    } else if (cache.size >= MAX_DETAIL_CACHE) {
      const oldest = cache.keys().next().value;
      if (oldest) cache.delete(oldest);
    }
    cache.set(key, data);
  }, []);

  const cacheLinks = useCallback((key: string, data: ExtractorLink[]) => {
    const cache = linksCacheRef.current;
    if (cache.has(key)) {
      cache.delete(key);
    } else if (cache.size >= MAX_LINKS_CACHE) {
      const oldest = cache.keys().next().value;
      if (oldest) cache.delete(oldest);
    }
    cache.set(key, data);
  }, []);

  const checkProviderPlayableLinks = useCallback(
    async (
      plugin: InstalledPlugin,
      prov: CloudStreamJsProvider,
      loaded: LoadResponse,
      timeoutMs = 9500
    ): Promise<{
      status: "ok" | "empty" | "timeout" | "error";
      links: ExtractorLink[];
    }> => {
      const hasEps = Boolean(loaded.episodes && loaded.episodes.length > 0);
      const probeTargets: string[] = [];
      if (hasEps && loaded.episodes) {
        for (const ep of loaded.episodes.slice(0, 2)) {
          if (ep?.data && !probeTargets.includes(ep.data)) {
            probeTargets.push(ep.data);
          }
        }
        if (loaded.episodes.length >= 3) {
          const lastEp = loaded.episodes[loaded.episodes.length - 1];
          if (lastEp?.data && !probeTargets.includes(lastEp.data)) {
            probeTargets.push(lastEp.data);
          }
        }
      } else if (loaded.dataUrl) {
        probeTargets.push(loaded.dataUrl);
      }
      if (probeTargets.length === 0) return { status: "empty", links: [] };

      const filterAndRank = (raw: ExtractorLink[]) => {
        const valid = (raw || []).filter(
          l =>
            l?.url &&
            !isStreamMarkedUnplayable(l.url) &&
            !isUnsupportedProtocolUrl(l.url)
        );
        if (valid.length === 0) return [];
        return rankSourcesForPlayback(
          valid.map(l => ({
            ...l,
            pluginId: l.pluginId || plugin.id,
            pluginName: l.pluginName || plugin.name,
            pluginLanguage: l.pluginLanguage || plugin.language,
            serverName: l.name || l.source
          })),
          preferredVideoLangRef.current
        );
      };

      const isTimeoutErr = (err: unknown) =>
        err instanceof Error && err.message === "timeout";

      let sawTimeout = false;
      let sawError = false;

      for (const targetUrl of probeTargets) {
        const linksKey = `${plugin.id}@@${targetUrl}`;
        const cached = linksCacheRef.current.get(linksKey);
        if (cached) {
          const validCached = cached.filter(
            l =>
              l?.url &&
              !isStreamMarkedUnplayable(l.url) &&
              !isUnsupportedProtocolUrl(l.url)
          );
          if (validCached.length > 0) {
            return { status: "ok", links: validCached };
          }
          continue;
        }

        if (plugin.runtimeType === "cs3-dex" && hasNativeLinkStreaming()) {
          const streamed = await new Promise<{
            status: "ok" | "empty" | "timeout" | "error";
            links: ExtractorLink[];
          }>(resolve => {
            let settled = false;
            const collected: ExtractorLink[] = [];
            const seenUrls = new Set<string>();
            const timer = setTimeout(() => {
              if (settled) return;
              settled = true;
              resolve({ status: "timeout", links: [] });
            }, timeoutMs);

            const finish = (res: {
              status: "ok" | "empty" | "timeout" | "error";
              links: ExtractorLink[];
            }) => {
              if (settled) return;
              settled = true;
              clearTimeout(timer);
              resolve(res);
            };

            void loadNativeLinksStream(
              plugin.id,
              targetUrl,
              link => {
                if (!link?.url || seenUrls.has(link.url)) return;
                if (isStreamMarkedUnplayable(link.url) || isUnsupportedProtocolUrl(link.url)) {
                  return;
                }
                seenUrls.add(link.url);
                collected.push(link);
                const ranked = filterAndRank(collected);
                if (ranked.length > 0) {
                  cacheLinks(linksKey, ranked);
                  finish({ status: "ok", links: ranked });
                }
              },
              { isCancelled: () => settled, execTimeoutMs: timeoutMs }
            )
              .then(finalList => {
                for (const l of finalList || []) {
                  if (!l?.url || seenUrls.has(l.url)) continue;
                  if (isStreamMarkedUnplayable(l.url) || isUnsupportedProtocolUrl(l.url)) {
                    continue;
                  }
                  seenUrls.add(l.url);
                  collected.push(l);
                }
                const ranked = filterAndRank(collected);
                if (ranked.length > 0) {
                  cacheLinks(linksKey, ranked);
                  finish({ status: "ok", links: ranked });
                } else {
                  finish({ status: "empty", links: [] });
                }
              })
              .catch(err => {
                finish({
                  status: isTimeoutErr(err) ? "timeout" : "error",
                  links: []
                });
              });
          });

          if (streamed.status === "ok") return streamed;
          if (streamed.status === "timeout") {
            sawTimeout = true;
            // Don't double-wait on episode 2 when the bridge/network already timed out
            break;
          }
          if (streamed.status === "error") {
            sawError = true;
          }
          continue;
        }

        try {
          const raw = await withTimeout(prov.loadLinks(targetUrl, bridge), timeoutMs);
          const ranked = filterAndRank(raw);
          if (ranked.length > 0) {
            cacheLinks(linksKey, ranked);
            return { status: "ok", links: ranked };
          }
        } catch (err) {
          if (isTimeoutErr(err)) {
            sawTimeout = true;
            break;
          }
          sawError = true;
        }
      }

      if (sawTimeout) return { status: "timeout", links: [] };
      if (sawError) return { status: "error", links: [] };
      return { status: "empty", links: [] };
    },
    [cacheLinks]
  );

  const buildAndPlayRankedLinks = useCallback(
    (
      loadedData: LoadResponse,
      extractedLinks: ExtractorLink[],
      ep?: EpisodeItem | string,
      pluginName?: string,
      resumeAtSeconds?: number,
      preferredSource?: { pluginId?: string; pluginName?: string; serverName?: string }
    ) => {
      if (extractedLinks.length === 0) return;
      const epObj = typeof ep === "object" ? ep : undefined;
      const epName = typeof ep === "string" ? ep : epObj?.name;
      const seasonNum = epObj?.season;
      const episodeNum = epObj?.episode;
      const badge =
        typeof seasonNum === "number" || typeof episodeNum === "number"
          ? `${typeof seasonNum === "number" ? `S${seasonNum} ` : ""}${typeof episodeNum === "number" ? `B${episodeNum}` : ""}`.trim()
          : "";
      const title = epName
        ? `${loadedData.name} • ${badge ? `${badge} ` : ""}${epName}`
        : loadedData.name;
      const isLive = loadedData.type === "Live";
      const mapped: PlaybackSource[] = extractedLinks.map((l, idx) => {
        const effPluginId = l.pluginId || detailPluginIdRef.current || undefined;
        const effPluginMeta = effPluginId ? findPluginById(effPluginId) : undefined;
        const effPluginName = l.pluginName || effPluginMeta?.name || pluginName;
        return {
          id: `${loadedData.url}-${epObj?.data || epName || "main"}-${idx}`,
          title,
          subtitle: `${effPluginName ? `${effPluginName} • ` : ""}${l.source}${l.quality ? ` (${l.quality})` : ""}`,
          serverName: l.name || l.source || `Kaynak ${idx + 1}`,
          quality: l.quality,
          url: l.url,
          isLive,
          isM3u8: l.isM3u8,
          headers: l.headers,
          posterUrl: loadedData.posterUrl,
          showTitle: epObj ? loadedData.name : undefined,
          season: seasonNum,
          episode: episodeNum,
          episodeName: epName,
          episodeData: epObj?.data,
          pluginId: effPluginId,
          pluginName: effPluginName || undefined,
          pluginLanguage: l.pluginLanguage || effPluginMeta?.language,
          pluginUrl: effPluginMeta?.url,
          repoId: effPluginMeta?.repoId,
          repoName: effPluginMeta?.repoName,
          repoUrl: effPluginMeta?.repoUrl,
          seriesUrl: epObj ? loadedData.url : undefined,
          resumeAtSeconds: resumeAtSeconds && resumeAtSeconds > 5 ? resumeAtSeconds : undefined
        };
      });
      const rankedBase = rankSourcesForPlayback(mapped, preferredVideoLangRef.current);
      const ranked = preferredSource
        ? prioritizePreferredSource(rankedBase, preferredSource)
        : rankedBase;
      if (ranked.length === 0) return;
      if (detailVisibleRef.current) reopenDetailAfterPlayerRef.current = true;
      setDetailVisible(false);
      onPlayStream(ranked[0], ranked, loadedData.episodes);
    },
    [findPluginById, onPlayStream]
  );

  const mapLinkToSource = useCallback(
    (
      loadedData: LoadResponse,
      l: ExtractorLink,
      idx: number,
      ep?: EpisodeItem | string,
      pluginName?: string,
      resumeAtSeconds?: number
    ): PlaybackSource => {
      const epObj = typeof ep === "object" ? ep : undefined;
      const epName = typeof ep === "string" ? ep : epObj?.name;
      const seasonNum = epObj?.season;
      const episodeNum = epObj?.episode;
      const badge =
        typeof seasonNum === "number" || typeof episodeNum === "number"
          ? `${typeof seasonNum === "number" ? `S${seasonNum} ` : ""}${typeof episodeNum === "number" ? `B${episodeNum}` : ""}`.trim()
          : "";
      const title = epName
        ? `${loadedData.name} • ${badge ? `${badge} ` : ""}${epName}`
        : loadedData.name;
      const isLive = loadedData.type === "Live";
      const effPluginId = l.pluginId || detailPluginIdRef.current || undefined;
      const effPluginMeta = effPluginId ? findPluginById(effPluginId) : undefined;
      const effPluginName = l.pluginName || effPluginMeta?.name || pluginName;
      return {
        id: `${loadedData.url}-${epObj?.data || epName || "main"}-${idx}-${l.url}`,
        title,
        subtitle: `${effPluginName ? `${effPluginName} • ` : ""}${l.source}${l.quality ? ` (${l.quality})` : ""}`,
        serverName:
          effPluginName && l.name && !l.name.toLowerCase().includes(effPluginName.toLowerCase())
            ? `${effPluginName} · ${l.name}`
            : l.name || l.source || effPluginName || `Kaynak ${idx + 1}`,
        quality: l.quality,
        url: l.url,
        isLive,
        isM3u8: l.isM3u8,
        headers: l.headers,
        posterUrl: loadedData.posterUrl,
        showTitle: epObj ? loadedData.name : undefined,
        season: seasonNum,
        episode: episodeNum,
        episodeName: epName,
        episodeData: epObj?.data,
        pluginId: effPluginId,
        pluginName: effPluginName || undefined,
        pluginLanguage: l.pluginLanguage || effPluginMeta?.language,
        pluginUrl: effPluginMeta?.url,
        repoId: effPluginMeta?.repoId,
        repoName: effPluginMeta?.repoName,
        repoUrl: effPluginMeta?.repoUrl,
        seriesUrl: epObj ? loadedData.url : undefined,
        resumeAtSeconds: resumeAtSeconds && resumeAtSeconds > 5 ? resumeAtSeconds : undefined
      };
    },
    [findPluginById]
  );

  const loadLinksFast = useCallback(
    async (
      plugin: InstalledPlugin | null,
      prov: CloudStreamJsProvider,
      dataUrl: string,
      loadedData: LoadResponse,
      ep: EpisodeItem | undefined,
      reqId: number,
      options?: {
        autoPlay?: boolean;
        resumeAtSeconds?: number;
        skipCache?: boolean;
        onLinksUpdate?: (links: ExtractorLink[]) => void;
        isCancelled?: () => boolean;
      }
    ): Promise<ExtractorLink[]> => {
      const shouldAutoPlay = options?.autoPlay ?? true;
      const resumeAt = options?.resumeAtSeconds;
      const skipProbeCache = Boolean(options?.skipCache);
      const onLinksUpdate = options?.onLinksUpdate;
      const isCancelled = () =>
        linksReqIdRef.current !== reqId || Boolean(options?.isCancelled?.());
      const linksStartedAt = Date.now();
      let recordedLinkLatency = false;
      const recordLinkLatency = (ms: number) => {
        if (recordedLinkLatency || !plugin?.id) return;
        recordedLinkLatency = true;
        linkLatencyRef.current.set(plugin.id, ms);
      };
      const effPluginId = plugin?.id || detailPluginIdRef.current || undefined;
      const effPluginName = plugin?.name || detailPluginNameRef.current || undefined;
      let startedPlayback = false;
      let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
      const streamedUrls = new Set<string>();
      const collected: ExtractorLink[] = [];
      const workingLinks: ExtractorLink[] = [];
      const deadUrls = new Set<string>();
      const blockedUrls = new Set<string>();
      const candidateSources: PlaybackSource[] = [];
      const workingSources: PlaybackSource[] = [];

      const rankLinks = (list: ExtractorLink[]): ExtractorLink[] =>
        rankSourcesForPlayback(
          list.map(l => ({
            ...l,
            serverName: l.name || l.source
          })),
          preferredVideoLangRef.current
        );

      const emitDetailLinks = (nextList: ExtractorLink[]) => {
        if (onLinksUpdate) {
          onLinksUpdate(nextList);
        } else {
          setLinks(nextList);
        }
      };

      let syncTimer: ReturnType<typeof setTimeout> | null = null;
      let probesComplete = false;
      let pendingProbesCount = 0;
      const probeWaiters: Array<() => void> = [];
      const resolveProbeWaitersIfIdle = () => {
        if (pendingProbesCount > 0) return;
        while (probeWaiters.length > 0) {
          const resolve = probeWaiters.shift();
          resolve?.();
        }
      };
      const waitForProbes = (maxWaitMs = 900): Promise<void> => {
        if (pendingProbesCount <= 0) return Promise.resolve();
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

      const isBlockedLink = (url: string) =>
        Boolean(isUnsupportedProtocolUrl(url) || isStreamMarkedUnplayable(url));

      const computeCleanLinks = (): ExtractorLink[] => {
        const rankedWorking = rankLinks(
          workingLinks.filter(l => !isBlockedLink(l.url))
        );
        if (probesComplete && rankedWorking.length > 0) {
          return rankedWorking;
        }
        const workingUrlSet = new Set(rankedWorking.map(l => l.url));
        const eligibleRest = collected.filter(
          l =>
            !workingUrlSet.has(l.url) &&
            !deadUrls.has(l.url) &&
            !isBlockedLink(l.url)
        );
        const nonBlocked = rankLinks(
          eligibleRest.filter(l => !blockedUrls.has(l.url))
        );
        if (nonBlocked.length > 0 || !probesComplete) {
          return [...rankedWorking, ...nonBlocked];
        }
        return rankLinks(eligibleRest);
      };

      const flushDetailLinks = () => {
        if (syncTimer) {
          clearTimeout(syncTimer);
          syncTimer = null;
        }
        if (shouldAutoPlay || isCancelled()) return;
        emitDetailLinks(computeCleanLinks());
      };

      const syncDetailLinks = (immediate = false) => {
        if (shouldAutoPlay || isCancelled()) return;
        if (immediate) {
          flushDetailLinks();
          return;
        }
        if (syncTimer) return;
        syncTimer = setTimeout(() => {
          syncTimer = null;
          flushDetailLinks();
        }, 80);
      };

      const clearFallbackTimer = () => {
        if (fallbackTimer) {
          clearTimeout(fallbackTimer);
          fallbackTimer = null;
        }
        if (syncTimer) {
          clearTimeout(syncTimer);
          syncTimer = null;
        }
      };

      const isLiveStream = loadedData.type === "Live";
      const pickBestNonDead = (list: PlaybackSource[]): PlaybackSource[] => {
        const eligible = list.filter(s => !deadUrls.has(s.url) && !isBlockedLink(s.url));
        const nonBlocked = eligible.filter(s => !blockedUrls.has(s.url));
        return rankSourcesForPlayback(
          nonBlocked.length > 0 ? nonBlocked : eligible,
          preferredVideoLangRef.current
        );
      };

      const isFastPreferredLink = (link: ExtractorLink): boolean => {
        if (isLikelyDolbyVisionSource(link)) return false;
        const lower = (link.url || "").toLowerCase();
        if (/\.mkv(?:$|[?#&])/.test(lower)) return false;
        return Boolean(link.isM3u8 || /\.(?:m3u8|mp4|webm)(?:$|[?#&])/.test(lower));
      };

      const probeQueue: Array<() => void> = [];
      let activeProbes = 0;
      const MAX_CONCURRENT_PROBES = getSearchSchedulerLimits().maxConcurrentProbes;
      const scheduleProbe = (link: ExtractorLink, mapped: PlaybackSource) => {
        pendingProbesCount += 1;
        const run = () => {
          if (isCancelled()) {
            pendingProbesCount = Math.max(0, pendingProbesCount - 1);
            resolveProbeWaitersIfIdle();
            const next = probeQueue.shift();
            if (next) next();
            return;
          }
          activeProbes += 1;
          void scheduleSearchTask(
            {
              lane: "network",
              priority: shouldAutoPlay ? "critical" : "high",
              tag: `cs-probe-${reqId}`,
              isCancelled,
              maxQueueWaitMs: 4000
            },
            () =>
              probeStreamReachable(
                mapped.url,
                mapped.headers,
                2400,
                isLiveStream,
                skipProbeCache
              )
          )
            .catch(() => "unknown" as const)
            .then(status => {
              if (isCancelled()) return;
              if (status === "dead") {
                recordSourceHostFailure(link.url);
                deadUrls.add(link.url);
                if (!shouldAutoPlay) {
                  syncDetailLinks();
                }
                return;
              }
              if (status === "blocked") {
                recordSourceHostFailure(link.url);
                blockedUrls.add(link.url);
                if (!shouldAutoPlay) {
                  syncDetailLinks();
                }
                return;
              }
              if (status === "working") {
                recordSourceHostSuccess(link.url);
                recordLinkLatency(Date.now() - linksStartedAt);
                workingLinks.push(link);
                workingSources.push(mapped);
                if (!shouldAutoPlay) {
                  syncDetailLinks(workingLinks.length <= 3);
                } else if (!startedPlayback) {
                  if (
                    !isStrictlyWrongVideoLangSource(
                      mapped,
                      preferredVideoLangRef.current
                    )
                  ) {
                    startWithList([mapped]);
                  }
                } else {
                  onAppendSources?.([mapped]);
                }
                return;
              }
              // status === "unknown" (timeout or Range-GET rejected by CDN, NOT 404/410 dead):
              // Still allow ExoPlayer to try it as a fallback on TV/slower networks when no confirmed working link exists yet.
              if (status === "unknown" && !deadUrls.has(link.url)) {
                if (!shouldAutoPlay && workingLinks.length === 0) {
                  workingLinks.push(link);
                  workingSources.push(mapped);
                  syncDetailLinks(true);
                } else if (shouldAutoPlay && startedPlayback) {
                  onAppendSources?.([mapped]);
                }
              }
            })
            .finally(() => {
              activeProbes -= 1;
              pendingProbesCount = Math.max(0, pendingProbesCount - 1);
              resolveProbeWaitersIfIdle();
              const next = probeQueue.shift();
              if (next) next();
            });
        };
        if (activeProbes < MAX_CONCURRENT_PROBES) {
          run();
        } else if (isFastPreferredLink(link)) {
          probeQueue.unshift(run);
        } else {
          probeQueue.push(run);
        }
      };

      const startWithList = (list: PlaybackSource[]) => {
        if (!shouldAutoPlay) return;
        clearFallbackTimer();
        if (startedPlayback || isCancelled() || list.length === 0) return;
        startedPlayback = true;
        const ranked = rankSourcesForPlayback(list, preferredVideoLangRef.current);
        if (detailVisibleRef.current) reopenDetailAfterPlayerRef.current = true;
        setDetailVisible(false);
        onPlayStream(ranked[0], ranked, loadedData.episodes);
      };

      const handleSingleLink = (rawLink: ExtractorLink) => {
        if (!rawLink?.url || streamedUrls.has(rawLink.url)) return;
        if (isBlockedLink(rawLink.url)) return;
        if (isCancelled()) return;
        const link: ExtractorLink = {
          ...rawLink,
          pluginId: rawLink.pluginId || effPluginId,
          pluginName: rawLink.pluginName || effPluginName,
          pluginLanguage: rawLink.pluginLanguage || plugin?.language
        };
        streamedUrls.add(link.url);
        collected.push(link);
        const mapped = mapLinkToSource(
          loadedData,
          link,
          collected.length - 1,
          ep,
          effPluginName,
          resumeAt
        );
        candidateSources.push(mapped);

        if (shouldAutoPlay && isLiveStream) {
          // Live/IPTV servers often allow only 1 connection per token or hang on Range GET probes;
          // start the first live link at 0ms and append backups directly without probing.
          recordLinkLatency(Date.now() - linksStartedAt);
          if (!startedPlayback) {
            workingLinks.push(link);
            workingSources.push(mapped);
            startWithList([mapped]);
          } else {
            onAppendSources?.([mapped]);
          }
          return;
        }

        if (shouldAutoPlay && !startedPlayback && !fallbackTimer) {
          // Wait up to 900ms for the first verified working VOD source instead of launching a dead/DV link;
          // fall back to the best non-dead candidate only if probes time out or block Range GET.
          fallbackTimer = setTimeout(() => {
            fallbackTimer = null;
            if (workingSources.length > 0) {
              startWithList(workingSources);
            } else {
              startWithList(pickBestNonDead(candidateSources));
            }
          }, 900);
        }

        scheduleProbe(link, mapped);
      };

      // If a Live plugin put a direct stream URL in dataUrl, let loadLinks win for 450ms (to grab headers);
      // otherwise start playing immediately while loadLinks finishes and appends backup/headered links.
      let directLiveTimer: ReturnType<typeof setTimeout> | null = null;
      const clearDirectLiveTimer = () => {
        if (directLiveTimer) {
          clearTimeout(directLiveTimer);
          directLiveTimer = null;
        }
      };
      if (
        shouldAutoPlay &&
        isLiveStream &&
        /^https?:\/\//i.test(dataUrl) &&
        /\.(?:m3u8|mpd|ts|m2ts)(?:$|[?#])/i.test(dataUrl)
      ) {
        const directInferred = inferInitialContentType(dataUrl);
        if (directInferred !== "auto") {
          directLiveTimer = setTimeout(() => {
            directLiveTimer = null;
            if (isCancelled() || startedPlayback) return;
            const directLink: ExtractorLink = {
              url: dataUrl,
              name: loadedData.name || "Canlı Yayın",
              source: effPluginName || "Doğrudan Yayın",
              isM3u8: directInferred === "hls",
              pluginId: effPluginId,
              pluginName: effPluginName
            };
            const mappedDirect = mapLinkToSource(
              loadedData,
              directLink,
              0,
              ep,
              effPluginName,
              resumeAt
            );
            workingLinks.push(directLink);
            workingSources.push(mappedDirect);
            startWithList([mappedDirect]);
          }, 450);
        }
      }

      if (plugin?.runtimeType === "cs3-dex" && hasNativeLinkStreaming()) {
        const finalLinks = await loadNativeLinksStream(
          plugin.id,
          dataUrl,
          link => {
            clearDirectLiveTimer();
            handleSingleLink(link);
          },
          { isCancelled }
        ).finally(clearDirectLiveTimer);
        for (const link of finalLinks) {
          if (link?.url && !streamedUrls.has(link.url) && !isBlockedLink(link.url)) {
            handleSingleLink(link);
          }
        }
        if (shouldAutoPlay) {
          if (!isCancelled() && !startedPlayback && !isLiveStream) {
            await waitForProbes(900);
          }
          clearFallbackTimer();
          if (!isCancelled() && !startedPlayback) {
            if (workingSources.length > 0) {
              startWithList(workingSources);
            } else {
              startWithList(pickBestNonDead(candidateSources));
            }
          }
          probesComplete = true;
          if (!isCancelled() && startedPlayback) {
            const extras = pickBestNonDead(candidateSources);
            if (extras.length > 0) onAppendSources?.(extras);
          }
          const out = computeCleanLinks();
          if (out.length === 0) recordLinkLatency(6000);
          return out;
        }
        await waitForProbes(900);
        probesComplete = true;
        clearFallbackTimer();
        const result = computeCleanLinks();
        if (result.length === 0) recordLinkLatency(6000);
        if (!isCancelled()) {
          emitDetailLinks(result);
        }
        return result;
      }

      const extracted = await withTimeout(prov.loadLinks(dataUrl, bridge), 9500).finally(
        clearDirectLiveTimer
      );
      if (isCancelled()) return [];
      for (const link of extracted) {
        if (link?.url && !streamedUrls.has(link.url) && !isBlockedLink(link.url)) {
          handleSingleLink(link);
        }
      }
      if (!isLiveStream) {
        await waitForProbes(900);
      }
      probesComplete = true;
      clearFallbackTimer();
      if (shouldAutoPlay && !isCancelled()) {
        if (!startedPlayback) {
          if (workingSources.length > 0) {
            startWithList(workingSources);
          } else {
            startWithList(pickBestNonDead(candidateSources));
          }
        } else {
          const extras = pickBestNonDead(candidateSources);
          if (extras.length > 0) onAppendSources?.(extras);
        }
      }
      const cleanList = computeCleanLinks();
      if (cleanList.length === 0) recordLinkLatency(6000);
      if (!shouldAutoPlay && !isCancelled()) {
        emitDetailLinks(cleanList);
      }
      return cleanList;
    },
    [buildAndPlayRankedLinks, isTvLayout, mapLinkToSource, onAppendSources, onPlayStream]
  );

  const openItemDetail = useCallback(
    async (item: DiscoverCardItem, fromManualSwitch = false) => {
      cancelBackgroundSearch();
      closeSearchHistory();
      if (!fromManualSwitch) {
        userSwitchedDetailProviderRef.current = false;
        failedDetailSourceKeysRef.current = [];
        setFailedDetailSourceKeys([]);
      }

      const markDetailSourceFailed = (key: string) => {
        if (!key) return;
        if (!failedDetailSourceKeysRef.current.includes(key)) {
          failedDetailSourceKeysRef.current = [...failedDetailSourceKeysRef.current, key];
        }
        setFailedDetailSourceKeys(prev => (prev.includes(key) ? prev : [...prev, key]));
        setDetailAltSources(prev => prev.filter(e => `${e.pluginId}@@${e.url}` !== key));
        const sep = key.indexOf("@@");
        if (sep > 0) {
          const pId = key.slice(0, sep);
          const u = key.slice(sep + 2);
          const targetType =
            item.type === "TvSeries" || item.type === "Anime" ? "TvSeries" : "Movie";
          removeResolvedSourceForTitle(
            [item.name, curatedTargetRef.current?.originalTitle],
            targetType,
            pId,
            u
          );
        }
      };
      const clearDetailSourceFailed = (key: string) => {
        if (!key) return;
        if (failedDetailSourceKeysRef.current.includes(key)) {
          failedDetailSourceKeysRef.current = failedDetailSourceKeysRef.current.filter(
            k => k !== key
          );
        }
        setFailedDetailSourceKeys(prev => (prev.includes(key) ? prev.filter(k => k !== key) : prev));
      };

      let targetPlugin: InstalledPlugin | undefined = findPluginById(item.pluginId);
      const looksLiveEarly = isDirectLiveItem({
        name: item.name,
        type: item.type,
        pluginName: targetPlugin?.name || item.pluginName,
        pluginTvTypes: targetPlugin?.tvTypes || item.pluginTvTypes
      });

      let preOpenedReqId: number | null = null;
      if (!targetPlugin && !looksLiveEarly) {
        preOpenedReqId = ++detailReqIdRef.current;
        linksReqIdRef.current += 1;
        curatedTargetRef.current = null;
        if (fromManualSwitch && item.altSources && item.altSources.length > 0) {
          setDetailAltSources(
            item.altSources.filter(
              e => !failedDetailSourceKeysRef.current.includes(`${e.pluginId}@@${e.url}`)
            )
          );
        } else {
          setDetailAltSources([]);
        }
        setDetailActiveSourceKey(`${item.pluginId || ""}@@${item.url}`);
        setDetailPluginName(item.pluginName || "");
        setDetailError("");
        setSelectedEpisodeName("");
        setSelectedSeason("all");
        setPlotExpanded(false);
        if (!fromManualSwitch) {
          setHeroPreviewMuted(true);
          setHeroPreviewPlaying(false);
          setSeriesPreviewLinks([]);
          setTrailerPreviewLink(null);
        }
        setCuratedResolvingSource(false);
        setCuratedSourceMessage("");
        setCuratedCastLine("");
        setLinks([]);
        setDetailHasConfirmedSource(false);
        setLoadingLinks(false);
        setDetailVisible(true);
        setDetailData({
          name: item.name,
          url: item.url,
          type: item.type,
          posterUrl: item.posterUrl,
          posterHeaders: item.posterHeaders,
          year: item.year,
          rating: item.rating
        });
        setLoadingDetail(true);
      }

      const resolvePluginEntry = async (
        pluginId?: string
      ): Promise<InstalledPlugin | undefined> => {
        let found = findPluginById(pluginId);
        if (!found && pluginId) {
          const baseId = pluginId.split("::")[0];
          for (const repo of repos) {
            const match = (repo.plugins || []).find(p => p.id.split("::")[0] === baseId);
            if (match) {
              try {
                const loaded = await withTimeout(
                  loadTempRepoProviders(match, repo, { timeoutMs: 3500 }),
                  4500
                );
                found = loaded.find(p => p.id === pluginId) || loaded[0];
              } catch {
                // Skip slow or broken repo bundle without freezing detail UI
              }
              break;
            }
          }
        }
        return found;
      };

      if (!targetPlugin) {
        targetPlugin =
          (await resolvePluginEntry(item.pluginId)) ||
          (fromManualSwitch ? undefined : activePlugin || undefined);
      }
      if (preOpenedReqId !== null && detailReqIdRef.current !== preOpenedReqId) {
        return;
      }
      if (!targetPlugin) {
        if (preOpenedReqId !== null) {
          setLoadingDetail(false);
          const failedKey = `${item.pluginId || ""}@@${item.url}`;
          markDetailSourceFailed(failedKey);
          const remainingCount = detailAltSourcesRef.current.filter(
            e =>
              `${e.pluginId}@@${e.url}` !== failedKey &&
              !failedDetailSourceKeysRef.current.includes(`${e.pluginId}@@${e.url}`)
          ).length;
          setDetailError(
            remainingCount > 0
              ? "Bu sağlayıcı yüklenemedi. Başka bir sağlayıcı seçebilirsiniz."
              : "Bu içerik için gerekli eklenti yüklenemedi."
          );
        }
        return;
      }

      const reqId = preOpenedReqId ?? ++detailReqIdRef.current;
      const lReqId = ++linksReqIdRef.current;
      const detailKey = `${targetPlugin.id}@@${item.url}`;

      const primaryEntry: UnifiedAltSourceEntry = {
        pluginId: targetPlugin.id,
        pluginName: targetPlugin.name,
        pluginLanguage: targetPlugin.language,
        repoName: targetPlugin.repoName || item.repoName || "",
        url: item.url,
        type: item.type,
        name: item.name,
        pluginTvTypes: targetPlugin.tvTypes || item.pluginTvTypes,
        posterUrl: item.posterUrl,
        posterHeaders: item.posterHeaders,
        quality: item.quality,
        year: item.year,
        rating: item.rating
      };
      const primaryKey = `${primaryEntry.pluginId}@@${primaryEntry.url}`;
      const primaryIsSeries = item.type === "TvSeries" || item.type === "Anime";
      const primaryIsMovie = item.type === "Movie";
      const primaryYear = item.year ?? extractYearFromTitle(item.name);
      const compatAlts = fromManualSwitch
        ? (item.altSources || []).filter(alt => Boolean(alt.pluginId && alt.url))
        : (item.altSources || []).filter(alt => {
            if (!alt.pluginId || !alt.url) return false;
            const altIsSeries = alt.type === "TvSeries" || alt.type === "Anime";
            const altIsMovie = alt.type === "Movie";
            if ((primaryIsSeries && altIsMovie) || (primaryIsMovie && altIsSeries)) return false;
            const altYear = alt.year ?? extractYearFromTitle(alt.name);
            if (primaryYear && altYear && Math.abs(primaryYear - altYear) >= 3) return false;
            return true;
          });
      const incomingAlts = fromManualSwitch
        ? compatAlts
        : filterPluginsByVideoLang(
            compatAlts,
            alt => ({ language: alt.pluginLanguage, name: alt.pluginName }),
            preferredVideoLangRef.current
          );
      const rawAltSources = incomingAlts.filter(
        alt => `${alt.pluginId}@@${alt.url}` !== primaryKey
      );
      const allBundledSources =
        rawAltSources.length > 0
          ? incomingAlts.some(alt => `${alt.pluginId}@@${alt.url}` === primaryKey)
            ? incomingAlts
            : [primaryEntry, ...rawAltSources]
          : [primaryEntry];
      if (!fromManualSwitch) {
        bundledCompatAltSourcesRef.current = allBundledSources;
      } else if (allBundledSources.length > bundledCompatAltSourcesRef.current.length) {
        bundledCompatAltSourcesRef.current = allBundledSources;
      }

      detailPluginIdRef.current = targetPlugin.id;
      detailPluginNameRef.current = targetPlugin.name;
      curatedTargetRef.current = null;
      if (fromManualSwitch) {
        setDetailAltSources(prev =>
          prev.filter(e => !failedDetailSourceKeysRef.current.includes(`${e.pluginId}@@${e.url}`))
        );
      } else {
        setDetailAltSources(allBundledSources);
      }
      setVerifyingAltSources(false);
      setDetailHasConfirmedSource(false);
      setLinks([]);
      setDetailActiveSourceKey(`${targetPlugin.id}@@${item.url}`);
      setCuratedResolvingSource(false);
      setCuratedSourceMessage("");
      setCuratedCastLine("");
      setDetailPluginName(targetPlugin.name);
      setDetailError("");
      setSelectedEpisodeName("");
      setSelectedSeason("all");
      setPlotExpanded(false);
      if (!fromManualSwitch) {
        setHeroPreviewMuted(true);
        setHeroPreviewPlaying(false);
        setSeriesPreviewLinks([]);
        setTrailerPreviewLink(null);
      }

      const playLiveDirectly = async (
        loaded: LoadResponse,
        alreadyResolving: boolean
      ) => {
        const liveLoaded: LoadResponse =
          loaded.type === "Live" ? loaded : { ...loaded, type: "Live" };
        if (!liveLoaded.dataUrl) {
          if (alreadyResolving) {
            onResolveStreamFailed("Bu canlı yayın için oynatılabilir kaynak bulunamadı.");
          } else {
            setDetailError("Bu canlı yayın için oynatılabilir kaynak bulunamadı.");
          }
          return;
        }
        const linksKey = `${targetPlugin.id}@@${liveLoaded.dataUrl}`;
        const existingLinks = linksCacheRef.current.get(linksKey);
        if (existingLinks && existingLinks.length > 0) {
          if (linksReqIdRef.current !== lReqId) return;
          setDetailVisible(false);
          setLinks(existingLinks);
          setLoadingLinks(false);
          buildAndPlayRankedLinks(
            liveLoaded,
            existingLinks,
            undefined,
            targetPlugin.name,
            0
          );
          return;
        }

        setDetailVisible(false);
        if (!alreadyResolving) {
          onStartResolvingStream({
            id: `${targetPlugin.id}-${liveLoaded.url}`,
            title: liveLoaded.name || item.name,
            subtitle: targetPlugin.name,
            isLive: true,
            posterUrl: liveLoaded.posterUrl || item.posterUrl,
            statusHint: "Canlı yayın bağlantısı alınıyor…"
          });
        }
        setLinks([]);
        setLoadingLinks(true);
        try {
          const prov = await withTimeout(getOrLoadProvider(targetPlugin), INSTALL_TEMP_TIMEOUT_MS);
          if (detailReqIdRef.current !== reqId || linksReqIdRef.current !== lReqId) {
            return;
          }
          detailProviderRef.current = prov;
          const extracted = await loadLinksFast(
            targetPlugin,
            prov,
            liveLoaded.dataUrl,
            liveLoaded,
            undefined,
            lReqId,
            { autoPlay: true, resumeAtSeconds: 0 }
          );
          if (extracted.length > 0) {
            cacheLinks(linksKey, extracted);
          }
          if (linksReqIdRef.current !== lReqId) return;
          setLinks(extracted);
          if (extracted.length === 0) {
            onResolveStreamFailed("Bu canlı yayın için oynatılabilir kaynak bulunamadı.");
          }
        } catch (err) {
          if (linksReqIdRef.current === lReqId) {
            const msg =
              err instanceof Error
                ? err.message
                : "Canlı yayın bağlantısı alınamadı.";
            onResolveStreamFailed(msg);
          }
        } finally {
          if (linksReqIdRef.current === lReqId) {
            setLoadingLinks(false);
          }
        }
      };

      const cachedDetail = detailCacheRef.current.get(detailKey);
      const cachedHasEpisodes = Boolean(
        cachedDetail?.episodes && cachedDetail.episodes.length > 0
      );
      const startAsDirectLive =
        !cachedHasEpisodes &&
        isDirectLiveItem({
          name: item.name,
          type: cachedDetail?.type || item.type,
          pluginName: targetPlugin.name,
          pluginTvTypes: targetPlugin.tvTypes
        });

      // Live streams bypass the detail screen and jump straight into the player
      let resolvingStarted = false;
      if (startAsDirectLive) {
        if (cachedDetail) {
          setDetailData(cachedDetail);
          setLoadingDetail(false);
          await playLiveDirectly(cachedDetail, false);
          return;
        }
        if (
          /^https?:\/\//i.test(item.url) &&
          /\.(?:m3u8|mpd|ts|m2ts)(?:$|[?#])/i.test(item.url)
        ) {
          const directInferred = inferInitialContentType(item.url);
          const directLoaded: LoadResponse = {
            name: item.name,
            url: item.url,
            type: "Live",
            dataUrl: item.url,
            posterUrl: item.posterUrl,
            posterHeaders: item.posterHeaders
          };
          setDetailVisible(false);
          setDetailData(directLoaded);
          setLoadingDetail(false);
          setLinks([]);
          setLoadingLinks(false);
          buildAndPlayRankedLinks(
            directLoaded,
            [
              {
                url: item.url,
                name: item.name,
                source: targetPlugin.name,
                isM3u8: directInferred === "hls"
              }
            ],
            undefined,
            targetPlugin.name,
            0
          );
          return;
        }
        setDetailVisible(false);
        setLoadingDetail(true);
        setLinks([]);
        setLoadingLinks(false);
        resolvingStarted = true;
        onStartResolvingStream({
          id: `${targetPlugin.id}-${item.url}`,
          title: item.name,
          subtitle: targetPlugin.name,
          isLive: true,
          posterUrl: item.posterUrl,
          statusHint: "Canlı yayın bağlantısı alınıyor…"
        });
      } else {
        // Always open the Netflix-style detail screen immediately for movies/series
        setDetailVisible(true);
        setDetailData(
          cachedDetail || {
            name: item.name,
            url: item.url,
            type: item.type,
            posterUrl: item.posterUrl,
            posterHeaders: item.posterHeaders,
            year: item.year,
            rating: item.rating
          }
        );
        setLoadingDetail(!cachedDetail);

        // Show cached links right away for single-stream items (movies)
        let preseededLinks: ExtractorLink[] = [];
        if (cachedDetail && cachedDetail.dataUrl && !cachedHasEpisodes) {
          const rawCachedLinks = linksCacheRef.current.get(
            `${targetPlugin.id}@@${cachedDetail.dataUrl}`
          );
          const cachedLinks = rawCachedLinks?.filter(
            l => !isStreamMarkedUnplayable(l.url) && !isUnsupportedProtocolUrl(l.url)
          );
          if (cachedLinks && cachedLinks.length > 0) {
            preseededLinks = cachedLinks.map(l => ({
              ...l,
              pluginId: l.pluginId || targetPlugin!.id,
              pluginName: l.pluginName || targetPlugin!.name
            }));
            setLinks(preseededLinks);
            setLoadingLinks(false);
            try {
              detailProviderRef.current = await getOrLoadProvider(targetPlugin);
            } catch {
              // ignore
            }
            if (rawAltSources.length === 0) {
              return;
            }
          }
        }

        if (preseededLinks.length === 0) {
          setLinks([]);
          setLoadingLinks(false);
        }
      }

      const linksByProvider = new Map<string, ExtractorLink[]>();
      const providerKey = `${targetPlugin.id}@@${item.url}`;
      const hasMultipleProviders = rawAltSources.length > 0;
      const isLiveWithAlts = startAsDirectLive && hasMultipleProviders;

      const formatTaggedLink = (l: ExtractorLink): ExtractorLink => {
        const provLabel = l.pluginName || "";
        const sourceText =
          hasMultipleProviders &&
          provLabel &&
          !(l.source || "").toLowerCase().includes(provLabel.toLowerCase())
            ? `${provLabel}${l.source ? ` • ${l.source}` : ""}`
            : l.source;
        return {
          ...l,
          source: sourceText
        };
      };

      const publishMergedLinks = (): ExtractorLink[] => {
        const seen = new Set<string>();
        const merged: ExtractorLink[] = [];
        for (const groupLinks of linksByProvider.values()) {
          for (const raw of groupLinks) {
            if (!raw?.url || seen.has(raw.url)) continue;
            if (isStreamMarkedUnplayable(raw.url) || isUnsupportedProtocolUrl(raw.url)) {
              continue;
            }
            seen.add(raw.url);
            merged.push(formatTaggedLink(raw));
          }
        }
        const ranked = rankSourcesForPlayback(
          merged.map(l => ({ ...l, serverName: l.name || l.source })),
          preferredVideoLangRef.current
        );
        if (linksReqIdRef.current === lReqId && !startAsDirectLive) {
          setLinks(ranked);
        }
        return ranked;
      };

      const scoreAltEntry = (alt: UnifiedAltSourceEntry): number => {
        let s = 0;
        const p = findPluginById(alt.pluginId);
        if (p && providerCacheRef.current.has(`${p.id}@@${p.url}`)) s += 40;
        if (detailCacheRef.current.has(`${alt.pluginId}@@${alt.url}`)) s += 25;
        const linkLat = linkLatencyRef.current.get(alt.pluginId);
        if (linkLat !== undefined) {
          if (linkLat < 1000) s += 30;
          else if (linkLat > 4000) s -= 30;
        }
        const sLat = pluginLatencyRef.current.get(alt.pluginId);
        if (sLat !== undefined && sLat < 900) s += 20;
        return s;
      };

      let primaryConfirmedWorking = false;
      let primaryConfirmedFailed = false;
      let anyVerifiedWorking = false;
      let lockedWorkingProviderKey = "";
      let activeBgVerifiers = 0;
      let verifyingBundledStarted = false;
      let enricherStarted = false;
      let bestSeriesQuality = 0;
      let bestSeriesEpCount = 0;
      const addedVerifiedKeys = new Set<string>();
      const verifiedAltMap = new Map<
        string,
        {
          plugin: InstalledPlugin;
          prov: CloudStreamJsProvider;
          loaded: LoadResponse;
          entry: UnifiedAltSourceEntry;
          playable: ExtractorLink[];
          quality: number;
        }
      >();

      const beginBgVerify = () => {
        activeBgVerifiers += 1;
        if (detailReqIdRef.current === reqId && !startAsDirectLive) {
          setVerifyingAltSources(true);
        }
      };
      const endBgVerify = () => {
        activeBgVerifiers = Math.max(0, activeBgVerifiers - 1);
        if (activeBgVerifiers === 0 && detailReqIdRef.current === reqId) {
          setVerifyingAltSources(false);
          if (primaryConfirmedFailed && !anyVerifiedWorking && !resolvingStarted) {
            setDetailError(prev => prev || "Bu içerik için oynatılabilir kaynak bulunamadı.");
          }
        }
      };

      const addVerifiedDetailAltSource = (entry: UnifiedAltSourceEntry) => {
        if (detailReqIdRef.current !== reqId || startAsDirectLive) return;
        const key = `${entry.pluginId}@@${entry.url}`;
        if (!entry.pluginId || !entry.url || failedDetailSourceKeysRef.current.includes(key)) {
          return;
        }
        if (addedVerifiedKeys.has(key)) return;
        addedVerifiedKeys.add(key);
        setDetailAltSources(prev =>
          prev.some(e => `${e.pluginId}@@${e.url}` === key) ? prev : [...prev, entry]
        );
        if (activeEpisodeStreamRef.current) {
          streamAltEpisodeToPlayerRef.current?.(entry);
        }
      };

      const promoteVerifiedWorkingProvider = (
        candPlugin: InstalledPlugin,
        candProv: CloudStreamJsProvider,
        altLoaded: LoadResponse,
        altKey: string,
        playableLinks: ExtractorLink[],
        matchQuality?: number
      ) => {
        if (detailReqIdRef.current !== reqId || startAsDirectLive) return;
        if (
          lockedWorkingProviderKey &&
          lockedWorkingProviderKey !== altKey &&
          !failedDetailSourceKeysRef.current.includes(lockedWorkingProviderKey)
        ) {
          return;
        }
        const altHasEps = Boolean(altLoaded.episodes && altLoaded.episodes.length > 0);
        anyVerifiedWorking = true;
        if (playableLinks.length > 0) {
          lockedWorkingProviderKey = altKey;
          setDetailHasConfirmedSource(true);
        }
        if (typeof matchQuality === "number" && matchQuality > bestSeriesQuality) {
          bestSeriesQuality = matchQuality;
          bestSeriesEpCount = altLoaded.episodes?.length || 0;
        } else if (altHasEps) {
          const epLen = altLoaded.episodes?.length || 0;
          if (epLen > bestSeriesEpCount) bestSeriesEpCount = epLen;
        }
        detailPluginIdRef.current = candPlugin.id;
        detailPluginNameRef.current = candPlugin.name;
        detailProviderRef.current = candProv;
        setDetailPluginName(candPlugin.name);
        setDetailActiveSourceKey(altKey);
        setDetailError("");
        setLoadingDetail(false);
        setDetailData(prev => ({
          ...altLoaded,
          name: prev?.name || altLoaded.name,
          type: altHasEps ? "TvSeries" : prev?.type && prev.type !== "Other" ? prev.type : altLoaded.type,
          posterUrl: prev?.posterUrl || altLoaded.posterUrl,
          backgroundPosterUrl: prev?.backgroundPosterUrl || altLoaded.backgroundPosterUrl,
          plot: prev?.plot || altLoaded.plot,
          rating: prev?.rating || altLoaded.rating,
          year: prev?.year || altLoaded.year,
          tags: prev?.tags?.length ? prev.tags : altLoaded.tags
        }));
        if (altHasEps && detailPreviewEnabled && playableLinks.length > 0) {
          setSeriesPreviewLinks(playableLinks);
        }
      };

      const promoteFirstAvailableVerifiedAlt = (): boolean => {
        for (const [altKey, info] of verifiedAltMap.entries()) {
          if (failedDetailSourceKeysRef.current.includes(altKey)) continue;
          if (info.playable.length === 0) continue;
          promoteVerifiedWorkingProvider(
            info.plugin,
            info.prov,
            info.loaded,
            altKey,
            info.playable,
            info.quality
          );
          if (!info.loaded.episodes?.length) {
            linksByProvider.set(altKey, info.playable);
            publishMergedLinks();
          }
          return true;
        }
        return false;
      };

      const isTimeoutErr = (err: unknown) =>
        err instanceof Error && err.message === "timeout";

      const tryAutoSwitchManualFallback = async (failedKey: string): Promise<boolean> => {
        const candidates = detailAltSourcesRef.current.filter(
          e =>
            `${e.pluginId}@@${e.url}` !== failedKey &&
            !failedDetailSourceKeysRef.current.includes(`${e.pluginId}@@${e.url}`)
        );
        for (const alt of candidates) {
          if (detailReqIdRef.current !== reqId) return false;
          const altKey = `${alt.pluginId}@@${alt.url}`;
          try {
            const altPlugin = await resolvePluginEntry(alt.pluginId);
            if (!altPlugin || detailReqIdRef.current !== reqId) {
              continue;
            }
            const altProv = await withTimeout(getOrLoadProvider(altPlugin), 6000);
            if (detailReqIdRef.current !== reqId) return false;
            const altLoaded =
              detailCacheRef.current.get(altKey) ||
              (await withTimeout(altProv.load(alt.url, bridge), 6000));
            if (detailReqIdRef.current !== reqId) return false;
            cacheDetail(altKey, altLoaded);
            const probe = await checkProviderPlayableLinks(altPlugin, altProv, altLoaded, 9500);
            if (detailReqIdRef.current !== reqId) return false;
            if (probe.status === "empty" || probe.status === "error") {
              markDetailSourceFailed(altKey);
              continue;
            }
            if (probe.status === "timeout") {
              continue;
            }
            addVerifiedDetailAltSource(alt);
            if (!altLoaded.episodes?.length) {
              linksByProvider.set(altKey, probe.links);
              publishMergedLinks();
            }
            promoteVerifiedWorkingProvider(altPlugin, altProv, altLoaded, altKey, probe.links);
            return true;
          } catch (err) {
            if (!isTimeoutErr(err)) {
              markDetailSourceFailed(altKey);
            }
          }
        }
        return false;
      };

      const runAltMovieSources = async (
        promoteIfPrimaryEmpty: () => boolean
      ): Promise<number> => {
        if (!hasMultipleProviders || startAsDirectLive) return 0;
        const sortedAlts = [...rawAltSources].sort((a, b) => scoreAltEntry(b) - scoreAltEntry(a));
        const limit = adaptivePerfRef.current.tier === "low" ? 3 : 4;
        let cursor = 0;
        let foundCount = 0;
        let promoted = false;
        beginBgVerify();
        try {
          const workers = Array.from({ length: Math.min(limit, sortedAlts.length) }, async () => {
            while (cursor < sortedAlts.length) {
              if (
                primaryHasEpisodes ||
                detailReqIdRef.current !== reqId ||
                linksReqIdRef.current !== lReqId
              ) {
                return;
              }
              const alt = sortedAlts[cursor++];
              const altKey = `${alt.pluginId}@@${alt.url}`;
              try {
                const altPlugin = await resolvePluginEntry(alt.pluginId);
                if (!altPlugin || detailReqIdRef.current !== reqId || linksReqIdRef.current !== lReqId) {
                  continue;
                }
                const altProv = await withTimeout(getOrLoadProvider(altPlugin), 3000);
                if (detailReqIdRef.current !== reqId || linksReqIdRef.current !== lReqId) continue;
                const altDetailKey = `${altPlugin.id}@@${alt.url}`;
                const altCachedDetail = detailCacheRef.current.get(altDetailKey);
                const altLoaded =
                  altCachedDetail || (await withTimeout(altProv.load(alt.url, bridge), 3500));
                if (detailReqIdRef.current !== reqId || linksReqIdRef.current !== lReqId) continue;
                if (!altCachedDetail) cacheDetail(altDetailKey, altLoaded);
                // Do not merge episode-bearing series links into a movie link list
                if (
                  (altLoaded.episodes && altLoaded.episodes.length > 0) ||
                  altLoaded.type === "TvSeries" ||
                  altLoaded.type === "Anime"
                ) {
                  continue;
                }
                if (!altLoaded.dataUrl) {
                  markDetailSourceFailed(altKey);
                  continue;
                }
                const altEffYear =
                  altLoaded.year ?? extractYearFromTitle(altLoaded.name) ?? extractYearFromTitle(alt.name);
                if (primaryYear && altEffYear && Math.abs(primaryYear - altEffYear) >= 3) {
                  continue;
                }

                const altLinksKey = `${altPlugin.id}@@${altLoaded.dataUrl}`;
                const rawCachedAltLinks = linksCacheRef.current.get(altLinksKey);
                const validCachedAlt = rawCachedAltLinks?.filter(
                  l => !isStreamMarkedUnplayable(l.url) && !isUnsupportedProtocolUrl(l.url)
                );
                const handleVerifiedMovieAlt = (verifiedLinks: ExtractorLink[]) => {
                  const tagged = verifiedLinks.map(l => ({
                    ...l,
                    pluginId: l.pluginId || altPlugin.id,
                    pluginName: l.pluginName || altPlugin.name,
                    pluginLanguage: l.pluginLanguage || altPlugin.language
                  }));
                  linksByProvider.set(altKey, tagged);
                  foundCount += tagged.length;
                  if (tagged.length > 0) {
                    setDetailHasConfirmedSource(true);
                    setDetailError("");
                  }
                  const verifiedEntry: UnifiedAltSourceEntry = {
                    ...alt,
                    pluginId: altPlugin.id,
                    pluginName: altPlugin.name,
                    pluginLanguage: altPlugin.language,
                    type: "Movie",
                    name: altLoaded.name || alt.name,
                    posterUrl: alt.posterUrl || altLoaded.posterUrl,
                    year: altEffYear || alt.year || primaryYear,
                    rating: altLoaded.rating || alt.rating
                  };
                  verifiedAltMap.set(altKey, {
                    plugin: altPlugin,
                    prov: altProv,
                    loaded: altLoaded,
                    entry: verifiedEntry,
                    playable: tagged,
                    quality: 2
                  });
                  addVerifiedDetailAltSource(verifiedEntry);
                  publishMergedLinks();
                  if (
                    tagged.length > 0 &&
                    (!lockedWorkingProviderKey ||
                      failedDetailSourceKeysRef.current.includes(lockedWorkingProviderKey) ||
                      failedDetailSourceKeysRef.current.includes(providerKey)) &&
                    !userSwitchedDetailProviderRef.current
                  ) {
                    promoteVerifiedWorkingProvider(
                      altPlugin,
                      altProv,
                      altLoaded,
                      altKey,
                      tagged,
                      2
                    );
                  }
                  // If the user already pressed Play for this movie, stream newly found links live into the player!
                  if (
                    activeMovieStreamDataRef.current &&
                    activeMovieStreamTitleRef.current === activeMovieStreamDataRef.current.name &&
                    activeMovieStreamDataRef.current.name === (detailDataRef.current?.name || item.name)
                  ) {
                    const liveSources = tagged
                      .filter(l => l.url && !isStreamMarkedUnplayable(l.url) && !isUnsupportedProtocolUrl(l.url))
                      .map((l, idx) =>
                        mapLinkToSource(
                          activeMovieStreamDataRef.current!,
                          l,
                          idx,
                          undefined,
                          altPlugin.name,
                          activeMovieStreamResumeAtRef.current
                        )
                      );
                    if (liveSources.length > 0) {
                      onAppendSourcesRef.current?.(liveSources);
                    }
                  }
                  if (
                    (!promoted && promoteIfPrimaryEmpty()) ||
                    (!anyVerifiedWorking && primaryConfirmedFailed)
                  ) {
                    promoted = true;
                    promoteVerifiedWorkingProvider(
                      altPlugin,
                      altProv,
                      altLoaded,
                      altKey,
                      tagged,
                      2
                    );
                  }
                };

                if (validCachedAlt && validCachedAlt.length > 0) {
                  handleVerifiedMovieAlt(validCachedAlt);
                  continue;
                }

                const extracted = await loadLinksFast(
                  altPlugin,
                  altProv,
                  altLoaded.dataUrl,
                  altLoaded,
                  undefined,
                  lReqId,
                  {
                    autoPlay: false,
                    onLinksUpdate: nextList => {
                      if (linksReqIdRef.current !== lReqId || nextList.length === 0) return;
                      handleVerifiedMovieAlt(nextList);
                    }
                  }
                );
                if (extracted.length > 0) {
                  cacheLinks(altLinksKey, extracted);
                  handleVerifiedMovieAlt(extracted);
                } else {
                  markDetailSourceFailed(altKey);
                }
              } catch (err) {
                // Only hide sources on real failures, never on transient timeouts
                if (!isTimeoutErr(err)) {
                  markDetailSourceFailed(altKey);
                }
              }
            }
          });
          await Promise.all(workers);
          return foundCount;
        } finally {
          endBgVerify();
        }
      };

      const launchBackgroundLiveBackups = () => {
        if (!isLiveWithAlts) return;
        const distinctAltPlugins = new Set<string>([targetPlugin!.id]);
        const liveAlts = rawAltSources
          .filter(alt => {
            if (distinctAltPlugins.has(alt.pluginId)) return false;
            distinctAltPlugins.add(alt.pluginId);
            return true;
          })
          .slice(0, 3);
        if (liveAlts.length === 0) return;
        void (async () => {
          for (const alt of liveAlts) {
            if (detailReqIdRef.current !== reqId || linksReqIdRef.current !== lReqId) return;
            try {
              const altPlugin = await resolvePluginEntry(alt.pluginId);
              if (!altPlugin) continue;
              const altProv = await withTimeout(getOrLoadProvider(altPlugin), 4000);
              const altLoaded = await withTimeout(altProv.load(alt.url, bridge), 3500);
              if (!altLoaded.dataUrl) continue;
              const altLinks = await withTimeout(altProv.loadLinks(altLoaded.dataUrl, bridge), 4000);
              if (linksReqIdRef.current !== lReqId || !altLinks.length) continue;
              const backups: PlaybackSource[] = altLinks
                .filter(l => l?.url && !isUnsupportedProtocolUrl(l.url) && !isStreamMarkedUnplayable(l.url))
                .map((l, idx) =>
                  mapLinkToSource(
                    { ...altLoaded, type: "Live" },
                    { ...l, pluginId: altPlugin.id, pluginName: altPlugin.name },
                    idx,
                    undefined,
                    altPlugin.name,
                    0
                  )
                );
              if (backups.length > 0) {
                onAppendSources?.(backups);
              }
            } catch {
              // Silent background backup fetch failure
            }
          }
        })();
      };

      const verifyBundledSourcesInBg = () => {
        if (
          verifyingBundledStarted ||
          fromManualSwitch ||
          startAsDirectLive ||
          rawAltSources.length === 0
        ) {
          return;
        }
        verifyingBundledStarted = true;
        const sortedAlts = [...rawAltSources].sort((a, b) => scoreAltEntry(b) - scoreAltEntry(a));
        beginBgVerify();
        void (async () => {
          try {
            let cursor = 0;
            const workers = Math.min(adaptivePerfRef.current.tier === "low" ? 4 : 6, sortedAlts.length);
            await Promise.all(
              Array.from({ length: workers }, async () => {
                while (cursor < sortedAlts.length) {
                  if (detailReqIdRef.current !== reqId) return;
                  const alt = sortedAlts[cursor++];
                  const altKey = `${alt.pluginId}@@${alt.url}`;
                  if (failedDetailSourceKeysRef.current.includes(altKey) || verifiedAltMap.has(altKey)) {
                    continue;
                  }
                  try {
                    const altPlugin = await resolvePluginEntry(alt.pluginId);
                    if (!altPlugin || detailReqIdRef.current !== reqId) {
                      continue;
                    }
                    const altProv = await withTimeout(getOrLoadProvider(altPlugin), 3000);
                    if (detailReqIdRef.current !== reqId) return;
                    const altDetailKey = `${altPlugin.id}@@${alt.url}`;
                    const altLoaded =
                      detailCacheRef.current.get(altDetailKey) ||
                      (await withTimeout(altProv.load(alt.url, bridge), 3500));
                    if (detailReqIdRef.current !== reqId) return;
                    cacheDetail(altDetailKey, altLoaded);

                    const altHasEps = Boolean(altLoaded.episodes && altLoaded.episodes.length > 0);
                    const effType: "Movie" | "TvSeries" =
                      item.type === "TvSeries" || item.type === "Anime"
                        ? "TvSeries"
                        : item.type === "Movie"
                          ? "Movie"
                          : altHasEps
                            ? "TvSeries"
                            : "Movie";
                    if (effType === "TvSeries") {
                      const epCountForCheck = altLoaded.episodes?.length || 0;
                      if (
                        !altHasEps ||
                        (altLoaded.type === "Movie" && epCountForCheck < 2) ||
                        isSuspiciousMoviePackEpisodes(altLoaded.episodes, altLoaded.name || alt.name)
                      ) {
                        continue;
                      }
                    } else {
                      if (
                        altLoaded.type === "TvSeries" ||
                        altLoaded.type === "Anime" ||
                        (altHasEps && (altLoaded.episodes?.length || 0) > 1)
                      ) {
                        continue;
                      }
                      if (!altLoaded.dataUrl) {
                        markDetailSourceFailed(altKey);
                        continue;
                      }
                    }
                    const altEffYear =
                      altLoaded.year ?? extractYearFromTitle(altLoaded.name) ?? extractYearFromTitle(alt.name);
                    if (primaryYear && altEffYear && Math.abs(primaryYear - altEffYear) >= 3) {
                      continue;
                    }
                    const matchQuality = Math.max(
                      1,
                      scoreTitleMatchQuality(
                        [item.name, item.originalTitle],
                        altLoaded.name || alt.name,
                        {
                          targetType: effType,
                          targetYear: primaryYear,
                          candYear: altEffYear
                        }
                      )
                    );

                    const verifiedEntry: UnifiedAltSourceEntry = {
                      ...alt,
                      pluginId: altPlugin.id,
                      pluginName: altPlugin.name,
                      pluginLanguage: altPlugin.language,
                      type: altHasEps ? "TvSeries" : effType,
                      name: altLoaded.name || alt.name,
                      posterUrl: alt.posterUrl || altLoaded.posterUrl,
                      year: altEffYear || alt.year || primaryYear,
                      rating: altLoaded.rating || alt.rating
                    };

                    const probe = await checkProviderPlayableLinks(
                      altPlugin,
                      altProv,
                      altLoaded,
                      8500
                    );
                    if (detailReqIdRef.current !== reqId) return;
                    if (probe.status === "empty" || probe.status === "error") {
                      if (altHasEps && (altLoaded.episodes?.length || 0) >= 2) {
                        // Episode 1 may be temporarily dead on this provider while other episodes work;
                        // keep the compatible series provider visible so the user can switch to it.
                        addVerifiedDetailAltSource(verifiedEntry);
                      } else {
                        markDetailSourceFailed(altKey);
                      }
                      continue;
                    }
                    if (probe.status === "timeout") {
                      // Keep slow bundled provider visible rather than hiding a working source
                      addVerifiedDetailAltSource(verifiedEntry);
                      continue;
                    }

                    const playable = probe.links;
                    if (playable.length > 0) {
                      setDetailHasConfirmedSource(true);
                    }
                    verifiedAltMap.set(altKey, {
                      plugin: altPlugin,
                      prov: altProv,
                      loaded: altLoaded,
                      entry: verifiedEntry,
                      playable,
                      quality: matchQuality
                    });
                    addVerifiedDetailAltSource(verifiedEntry);

                    if (!altHasEps) {
                      linksByProvider.set(altKey, playable);
                      publishMergedLinks();
                    }
                    const epCount = altLoaded.episodes?.length || 0;
                    const isBetterSeries =
                      altHasEps &&
                      (matchQuality > bestSeriesQuality ||
                        (matchQuality === bestSeriesQuality && epCount > bestSeriesEpCount));
                    if (
                      playable.length > 0 &&
                      !lockedWorkingProviderKey &&
                      !userSwitchedDetailProviderRef.current
                    ) {
                      promoteVerifiedWorkingProvider(
                        altPlugin,
                        altProv,
                        altLoaded,
                        altKey,
                        playable,
                        matchQuality
                      );
                    }
                  } catch (err) {
                    if (!isTimeoutErr(err)) {
                      markDetailSourceFailed(altKey);
                    }
                  }
                }
              })
            );
          } finally {
            endBgVerify();
          }
        })();
      };

      const launchBackgroundSourceEnricher = (primaryLoaded: LoadResponse) => {
        if (fromManualSwitch || startAsDirectLive) return;
        if (rawAltSources.length >= 8 && !primaryConfirmedFailed) return;
        if (enricherStarted) return;
        enricherStarted = true;
        cancelNativeRequestsByPrefix("cs-enr-");
        const primaryHasEps = Boolean(primaryLoaded.episodes && primaryLoaded.episodes.length > 0);
        const itemType: "Movie" | "TvSeries" =
          primaryHasEps || item.type === "TvSeries" || item.type === "Anime"
            ? "TvSeries"
            : "Movie";
        const desiredBucket = itemType === "TvSeries" ? "series" : "movie";
        const targetYear = primaryLoaded.year || item.year;
        const queryVariants = buildSearchRootQueries(primaryLoaded.name || item.name);
        const variant = queryVariants[0] || (primaryLoaded.name || item.name).trim();
        if (!variant) return;

        const seenAltKeys = new Set<string>(
          allBundledSources.map(a => `${a.pluginId}@@${a.url}`)
        );
        const seenPluginIds = new Set<string>(
          allBundledSources.map(a => a.pluginId)
        );
        const deadline = Date.now() + 16000;

        const rawPool: InstalledPlugin[] = [];
        const seenPoolIds = new Set<string>();
        const pushPool = (p: InstalledPlugin) => {
          if (seenPoolIds.has(p.id) || seenPluginIds.has(p.id)) return;
          if (isInstallerOrMetaPlugin(p)) return;
          const cats = classifyPluginCategories(p);
          if (cats.includes("live") && cats.length === 1) return;
          if ((pluginFailCountRef.current.get(p.id) || 0) >= 5) return;
          if (isPluginCircuitOpen(p.id)) return;
          seenPoolIds.add(p.id);
          rawPool.push(p);
        };
        for (const p of runnablePlugins) pushPool(p);
        for (const subs of loadedTempBundlesRef.current.values()) {
          for (const sub of subs) pushPool(sub);
        }
        const pool = filterPluginsByVideoLang(
          rawPool,
          p => p,
          preferredVideoLangRef.current
        ).sort(
          (a, b) =>
            scorePluginVideoLanguage(b, preferredVideoLangRef.current) +
            getPluginHealthScore(b.id) +
            (isDexPluginWarm(b.id) ? 55 : 0) -
            (scorePluginVideoLanguage(a, preferredVideoLangRef.current) +
              getPluginHealthScore(a.id) +
              (isDexPluginWarm(a.id) ? 55 : 0))
        );
        if (pool.length === 0) return;

        const matchesBucketStrict = (t?: string) => {
          if (!t || t === "Other") return true;
          if (desiredBucket === "series") return t === "TvSeries" || t === "Anime";
          return t === "Movie";
        };

        const perf = adaptivePerfRef.current;
        const isLowTier = perf.tier === "low";
        const searchConcurrency = isLowTier
          ? Math.max(3, Math.min(5, perf.fastSearchConcurrency))
          : Math.max(4, perf.fastSearchConcurrency);
        const verifyConcurrency = Math.min(
          Math.max(isLowTier ? 3 : 5, perf.altVerifyWorkers),
          10
        );
        const searchTimeoutMs = 2800;
        const loadTimeoutMs = 3800;
        const probeTimeoutMs = 8500;

        beginBgVerify();
        void (async () => {
          try {
            const MAX_ENRICHER_ALTS = Number.MAX_SAFE_INTEGER;
            // Stage 2: decoupled verification queue so slow load/probe calls never block plugin discovery
            const verifyQueue: Array<{ candPlugin: InstalledPlugin; match: SearchResponseItem }> = [];
            const verifyTasks: Promise<void>[] = [];
            let activeVerify = 0;

            const verifyOne = async (candPlugin: InstalledPlugin, match: SearchResponseItem) => {
              if (
                detailReqIdRef.current !== reqId ||
                Date.now() >= deadline ||
                verifiedAltMap.size >= MAX_ENRICHER_ALTS
              ) {
                return;
              }
              const altKey = `${candPlugin.id}@@${match.url}`;
              if (seenAltKeys.has(altKey) || failedDetailSourceKeysRef.current.includes(altKey)) {
                return;
              }
              seenAltKeys.add(altKey);
              seenPluginIds.add(candPlugin.id);
              try {
                const candProv = await withTimeout(getOrLoadProvider(candPlugin, "high"), 4200);
                if (detailReqIdRef.current !== reqId || Date.now() >= deadline) return;
                const altLoaded =
                  detailCacheRef.current.get(altKey) ||
                  (await withTimeout(candProv.load(match.url, bridge), loadTimeoutMs));
                cacheDetail(altKey, altLoaded);
                if (detailReqIdRef.current !== reqId) return;

                const altHasEps = Boolean(altLoaded.episodes && altLoaded.episodes.length > 0);
                const loadedCheck = isValidLoadedCandidate(
                  [primaryLoaded.name, item.name],
                  itemType,
                  targetYear,
                  altLoaded,
                  match.name
                );
                if (!loadedCheck.ok) return;
                const loadedEffYear = loadedCheck.effYear;
                const loadedQuality = loadedCheck.quality;

                const entry: UnifiedAltSourceEntry = {
                  pluginId: candPlugin.id,
                  pluginName: candPlugin.name,
                  pluginLanguage: candPlugin.language,
                  repoName: candPlugin.repoName || "",
                  url: match.url,
                  type: altHasEps ? "TvSeries" : match.type || itemType,
                  name: altLoaded.name || match.name,
                  pluginTvTypes: candPlugin.tvTypes,
                  posterUrl: match.posterUrl || primaryLoaded.posterUrl,
                  posterHeaders: match.posterHeaders,
                  quality: match.quality,
                  year: loadedEffYear || match.year || targetYear,
                  rating: altLoaded.rating || match.rating
                };

                if (itemType === "TvSeries" && altHasEps) {
                  // Show validated series provider in the switcher immediately while probing episode 1
                  addVerifiedDetailAltSource(entry);
                  const probe = await checkProviderPlayableLinks(
                    candPlugin,
                    candProv,
                    altLoaded,
                    probeTimeoutMs
                  );
                  if (detailReqIdRef.current !== reqId) return;
                  if (probe.status === "empty" || probe.status === "error") {
                    markDetailSourceFailed(altKey);
                    return;
                  }
                  if (probe.status === "timeout") {
                    return;
                  }
                  const playable = probe.links;
                  if (playable.length > 0) {
                    setDetailHasConfirmedSource(true);
                  }
                  verifiedAltMap.set(altKey, {
                    plugin: candPlugin,
                    prov: candProv,
                    loaded: altLoaded,
                    entry,
                    playable,
                    quality: loadedQuality
                  });
                  const epCount = altLoaded.episodes?.length || 0;
                  const isBetterSeries =
                    loadedQuality > bestSeriesQuality ||
                    (loadedQuality === bestSeriesQuality && epCount > bestSeriesEpCount);
                  if (playable.length > 0 && detailPreviewEnabled) {
                    setSeriesPreviewLinks(prev => {
                      const seen = new Set(prev.map(l => l.url));
                      const extras = playable.filter(l => l?.url && !seen.has(l.url));
                      if (extras.length === 0) return prev;
                      return [...prev, ...extras].slice(0, 8);
                    });
                  }
                  if (
                    playable.length > 0 &&
                    !lockedWorkingProviderKey &&
                    !userSwitchedDetailProviderRef.current
                  ) {
                    promoteVerifiedWorkingProvider(
                      candPlugin,
                      candProv,
                      altLoaded,
                      altKey,
                      playable,
                      loadedQuality
                    );
                  }
                } else if (itemType === "Movie" && altLoaded.dataUrl) {
                  const probe = await checkProviderPlayableLinks(
                    candPlugin,
                    candProv,
                    altLoaded,
                    probeTimeoutMs
                  );
                  if (detailReqIdRef.current !== reqId) return;
                  if (probe.status === "empty" || probe.status === "error") {
                    markDetailSourceFailed(altKey);
                    return;
                  }
                  if (probe.status === "timeout") {
                    return;
                  }
                  const validAltLinks = probe.links;
                  if (validAltLinks.length > 0) {
                    setDetailHasConfirmedSource(true);
                  }
                  verifiedAltMap.set(altKey, {
                    plugin: candPlugin,
                    prov: candProv,
                    loaded: altLoaded,
                    entry,
                    playable: validAltLinks,
                    quality: loadedQuality
                  });
                  addVerifiedDetailAltSource(entry);
                  if (linksReqIdRef.current === lReqId) {
                    linksByProvider.set(altKey, validAltLinks);
                    publishMergedLinks();
                  }
                  if (
                    activeMovieStreamDataRef.current &&
                    activeMovieStreamTitleRef.current === activeMovieStreamDataRef.current.name &&
                    validAltLinks.length > 0
                  ) {
                    const liveMapped = validAltLinks.map((l, idx) =>
                      mapLinkToSource(
                        activeMovieStreamDataRef.current!,
                        {
                          ...l,
                          pluginId: l.pluginId || candPlugin.id,
                          pluginName: l.pluginName || candPlugin.name,
                          pluginLanguage: l.pluginLanguage || candPlugin.language
                        },
                        idx,
                        undefined,
                        candPlugin.name,
                        activeMovieStreamResumeAtRef.current
                      )
                    );
                    if (liveMapped.length > 0) {
                      onAppendSourcesRef.current?.(liveMapped);
                    }
                  }
                  if (
                    validAltLinks.length > 0 &&
                    !lockedWorkingProviderKey &&
                    !userSwitchedDetailProviderRef.current
                  ) {
                    promoteVerifiedWorkingProvider(
                      candPlugin,
                      candProv,
                      altLoaded,
                      altKey,
                      validAltLinks,
                      loadedQuality
                    );
                  }
                } else {
                  markDetailSourceFailed(altKey);
                }
              } catch {
                // Silent best-effort enrichment
              }
            };

            const pumpVerify = () => {
              while (
                activeVerify < verifyConcurrency &&
                verifyQueue.length > 0 &&
                detailReqIdRef.current === reqId &&
                Date.now() < deadline
              ) {
                const next = verifyQueue.shift()!;
                activeVerify += 1;
                const p = verifyOne(next.candPlugin, next.match).finally(() => {
                  activeVerify -= 1;
                  pumpVerify();
                });
                verifyTasks.push(p);
              }
            };

            const handleSearchHits = (candPlugin: InstalledPlugin, hits: SearchResponseItem[]) => {
              if (detailReqIdRef.current !== reqId || !hits?.length) return;
              const match = hits.find(c => {
                if (c.type === "Live" || !matchesBucketStrict(c.type)) return false;
                const cEffYear = c.year ?? extractYearFromTitle(c.name);
                if (targetYear && cEffYear && Math.abs(targetYear - cEffYear) >= 3) {
                  return false;
                }
                return matchesFlexibleTitle([primaryLoaded.name, item.name], c.name, {
                  targetType: itemType,
                  targetYear,
                  candYear: cEffYear
                });
              });
              if (!match) return;
              const altKey = `${candPlugin.id}@@${match.url}`;
              if (seenAltKeys.has(altKey) || failedDetailSourceKeysRef.current.includes(altKey)) {
                return;
              }
              verifyQueue.push({ candPlugin, match });
              pumpVerify();
            };

            // Stage 1: Fast parallel search discovery (Kotlin searchBatch for cs3-dex + concurrent JS workers)
            const useNativeBatch = hasNativeSearchBatch();
            const rawNativePool = useNativeBatch
              ? pool.filter(p => p.runtimeType === "cs3-dex")
              : [];
            const nativePool = [
              ...rawNativePool.filter(p => isDexPluginWarm(p.id)),
              ...rawNativePool.filter(p => !isDexPluginWarm(p.id))
            ];
            const jsPool = useNativeBatch
              ? pool.filter(p => p.runtimeType !== "cs3-dex")
              : pool;

            const runNativeEnrichBatch = async () => {
              if (nativePool.length === 0) return;
              const byId = new Map(nativePool.map(p => [p.id, p]));
              const batchReqId = `cs-enr-${reqId}-batch`;
              const nativeBatchConcurrency = getSearchSchedulerLimits().maxNativeBatch;
              const emptyPlugins: InstalledPlugin[] = [];
              let batchCancelled = false;
              const onBatchEvt = (event: NativeSearchBatchEvent, allowRetry: boolean) => {
                if (detailReqIdRef.current !== reqId || Date.now() >= deadline) return;
                if (verifiedAltMap.size >= MAX_ENRICHER_ALTS) {
                  if (!batchCancelled) {
                    batchCancelled = true;
                    cancelNativeRequest(batchReqId);
                  }
                  return;
                }
                const candPlugin = byId.get(event.pluginId);
                if (!candPlugin) return;
                if (event.ok) {
                  pluginLatencyRef.current.set(candPlugin.id, event.elapsedMs);
                  recordPluginSuccess(candPlugin.id, event.elapsedMs);
                  if (event.items.length > 0) {
                    handleSearchHits(candPlugin, event.items);
                  } else if (allowRetry && queryVariants.length > 1) {
                    emptyPlugins.push(candPlugin);
                  }
                } else {
                  recordPluginFailure(candPlugin.id);
                }
              };
              try {
                await searchNativeBatch(
                  nativePool.map(p => p.id),
                  variant,
                  batchReqId,
                  nativeBatchConcurrency,
                  searchTimeoutMs,
                  event => onBatchEvt(event, true)
                );
                if (
                  queryVariants.length > 1 &&
                  emptyPlugins.length > 0 &&
                  detailReqIdRef.current === reqId &&
                  Date.now() < deadline
                ) {
                  await searchNativeBatch(
                    emptyPlugins.map(p => p.id),
                    queryVariants[1],
                    `cs-enr-${reqId}-batch-v2`,
                    nativeBatchConcurrency,
                    Math.min(searchTimeoutMs, 4200),
                    event => onBatchEvt(event, false)
                  );
                }
              } catch (err) {
                const msg = err instanceof Error ? err.message : "";
                const code = (err as { code?: string })?.code || "";
                if (code === "CS3_SEARCH_CANCELLED" || /iptal edildi/i.test(msg)) return;
                // Fallback to per-plugin search if native batch bridge fails unexpectedly
                let fbIdx = 0;
                await Promise.all(
                  Array.from({ length: Math.min(searchConcurrency, nativePool.length) }, async () => {
                    while (fbIdx < nativePool.length && Date.now() < deadline && verifiedAltMap.size < MAX_ENRICHER_ALTS) {
                      if (detailReqIdRef.current !== reqId) return;
                      const candPlugin = nativePool[fbIdx++];
                      const started = Date.now();
                      const nativeReqId = hasNativeCancellableSearch()
                        ? `cs-enr-${reqId}-${candPlugin.id}-${Math.random().toString(36).slice(2, 6)}`
                        : "";
                      try {
                        const hits = await withTimeout(
                          nativeReqId
                            ? searchNativeCancellable(candPlugin.id, variant, nativeReqId)
                            : (await withTimeout(getOrLoadProvider(candPlugin), 3200)).search(variant, bridge),
                          searchTimeoutMs,
                          nativeReqId ? () => cancelNativeRequest(nativeReqId) : undefined
                        );
                        recordPluginSuccess(candPlugin.id, Date.now() - started);
                        handleSearchHits(candPlugin, hits || []);
                      } catch {
                        recordPluginFailure(candPlugin.id);
                      }
                    }
                  })
                );
              }
            };

            const runJsEnrichPool = async () => {
              if (jsPool.length === 0) return;
              let idx = 0;
              const workers = Math.min(searchConcurrency, jsPool.length);
              await Promise.all(
                Array.from({ length: workers }, async () => {
                  while (idx < jsPool.length && Date.now() < deadline && verifiedAltMap.size < MAX_ENRICHER_ALTS) {
                    if (detailReqIdRef.current !== reqId) return;
                    const candPlugin = jsPool[idx++];
                    const started = Date.now();
                    try {
                      const candProv = await withTimeout(getOrLoadProvider(candPlugin), 3200);
                      if (detailReqIdRef.current !== reqId || Date.now() >= deadline) return;
                      const nativeReqId =
                        candPlugin.runtimeType === "cs3-dex" && hasNativeCancellableSearch()
                          ? `cs-enr-${reqId}-${candPlugin.id}-${Math.random().toString(36).slice(2, 6)}`
                          : "";
                      const hits = await withTimeout(
                        nativeReqId
                          ? searchNativeCancellable(candPlugin.id, variant, nativeReqId)
                          : candProv.search(variant, bridge),
                        searchTimeoutMs,
                        nativeReqId ? () => cancelNativeRequest(nativeReqId) : undefined
                      );
                      recordPluginSuccess(candPlugin.id, Date.now() - started);
                      handleSearchHits(candPlugin, hits || []);
                    } catch {
                      recordPluginFailure(candPlugin.id);
                    }
                  }
                })
              );
            };

            const runUninstalledEnrichPool = async () => {
              const filteredRepoTargets = filterPluginsByVideoLang(
                uninstalledRepoTargets.filter(t => {
                  const baseId = t.plugin.id.split("::")[0];
                  if (skippedTempBaseIdsRef.current.has(baseId)) return false;
                  if (seenPoolIds.has(t.plugin.id) || seenPluginIds.has(t.plugin.id)) return false;
                  if (loadedTempBundlesRef.current.has(baseId)) return false;
                  if (isPluginCircuitOpen(t.plugin.id)) return false;
                  const cats = classifyPluginCategories(t.plugin);
                  if (cats.includes("live") && cats.length === 1) return false;
                  return true;
                }),
                t => t.plugin,
                preferredVideoLangRef.current
              ).sort((a, b) => {
                const aWarm = persistedTempBundlesRef.current[a.plugin.id.split("::")[0]]?.kind === "provider" ? 1 : 0;
                const bWarm = persistedTempBundlesRef.current[b.plugin.id.split("::")[0]]?.kind === "provider" ? 1 : 0;
                if (bWarm !== aWarm) return bWarm - aWarm;
                return (
                  scorePluginVideoLanguage(b.plugin, preferredVideoLangRef.current) -
                  scorePluginVideoLanguage(a.plugin, preferredVideoLangRef.current)
                );
              });
              if (filteredRepoTargets.length === 0) return;

              let rIdx = 0;
              const repoWorkers = Math.min(Math.max(3, perf.coldSearchConcurrency), filteredRepoTargets.length);
              await Promise.all(
                Array.from({ length: repoWorkers }, async () => {
                  while (rIdx < filteredRepoTargets.length && Date.now() < deadline) {
                    if (detailReqIdRef.current !== reqId) return;
                    const target = filteredRepoTargets[rIdx++];
                    try {
                      const loadedSubs = await loadTempRepoProviders(target.plugin, target.repo, {
                        timeoutMs: 7500,
                        priority: "high",
                        isCancelled: () => detailReqIdRef.current !== reqId || Date.now() >= deadline
                      });
                      if (detailReqIdRef.current !== reqId || Date.now() >= deadline) return;
                      const freshSubs = loadedSubs.filter(
                        sub => !seenPoolIds.has(sub.id) && !seenPluginIds.has(sub.id)
                      );
                      for (const sub of freshSubs) seenPoolIds.add(sub.id);
                      await Promise.all(
                        freshSubs.map(async sub => {
                          if (detailReqIdRef.current !== reqId || Date.now() >= deadline) return;
                          const started = Date.now();
                          try {
                            const nativeReqId =
                              sub.runtimeType === "cs3-dex" && hasNativeCancellableSearch()
                                ? `cs-enr-${reqId}-${sub.id}-${Math.random().toString(36).slice(2, 6)}`
                                : "";
                            const hits = await withTimeout(
                              nativeReqId
                                ? searchNativeCancellable(sub.id, variant, nativeReqId, {
                                    priority: "high",
                                    tag: `cs-enr-${reqId}`,
                                    isCancelled: () => detailReqIdRef.current !== reqId || Date.now() >= deadline,
                                    execTimeoutMs: searchTimeoutMs,
                                    onExecTimeout: () => cancelNativeRequest(nativeReqId)
                                  })
                                : (await withTimeout(getOrLoadProvider(sub, "high"), 3200)).search(variant, bridge),
                              searchTimeoutMs,
                              nativeReqId ? () => cancelNativeRequest(nativeReqId) : undefined
                            );
                            recordPluginSuccess(sub.id, Date.now() - started);
                            handleSearchHits(sub, hits || []);
                          } catch {
                            recordPluginFailure(sub.id);
                          }
                        })
                      );
                    } catch {
                      // Skip unreachable temp repo plugin silently
                    }
                  }
                })
              );
            };

            await Promise.all([runNativeEnrichBatch(), runJsEnrichPool(), runUninstalledEnrichPool()]);
            pumpVerify();
            if (verifyTasks.length > 0) {
              await Promise.allSettled(verifyTasks);
            }
          } finally {
            endBgVerify();
          }
        })();
      };

      // If cached primary movie already had links AND altSources exist, merge alts in background right away!
      if (!startAsDirectLive && cachedDetail && cachedDetail.dataUrl && !cachedHasEpisodes) {
        const rawCachedLinks = linksCacheRef.current.get(
          `${targetPlugin.id}@@${cachedDetail.dataUrl}`
        );
        const validCached = (rawCachedLinks || []).filter(
          l => !isStreamMarkedUnplayable(l.url) && !isUnsupportedProtocolUrl(l.url)
        );
        if (validCached.length > 0) {
          primaryConfirmedWorking = true;
          anyVerifiedWorking = true;
          if (!lockedWorkingProviderKey) lockedWorkingProviderKey = detailKey;
          setDetailHasConfirmedSource(true);
          clearDetailSourceFailed(detailKey);
          addVerifiedDetailAltSource(primaryEntry);
          linksByProvider.set(
            providerKey,
            validCached.map(l => ({
              ...l,
              pluginId: l.pluginId || targetPlugin!.id,
              pluginName: l.pluginName || targetPlugin!.name,
              pluginLanguage: l.pluginLanguage || targetPlugin!.language
            }))
          );
          publishMergedLinks();
          launchBackgroundSourceEnricher(cachedDetail);
          if (rawAltSources.length > 0) {
            setLoadingLinks(true);
            try {
              await runAltMovieSources(() => false);
            } finally {
              if (linksReqIdRef.current === lReqId) {
                setLoadingLinks(false);
              }
            }
          }
          return;
        }
      }

      let primaryLoadedOk = false;
      let primaryHasEpisodes = false;
      let altMoviePromise: Promise<number> | null = null;
      if (!startAsDirectLive && hasMultipleProviders && item.type !== "TvSeries" && item.type !== "Anime") {
        setLoadingLinks(true);
        altMoviePromise = runAltMovieSources(() => !primaryLoadedOk || primaryConfirmedFailed);
      }

      try {
        const prov = await withTimeout(getOrLoadProvider(targetPlugin), INSTALL_TEMP_TIMEOUT_MS);
        if (detailReqIdRef.current !== reqId) return;
        detailProviderRef.current = prov;

        const loaded = cachedDetail || (await withTimeout(prov.load(item.url, bridge), 7000));
        if (detailReqIdRef.current !== reqId) return;

        primaryLoadedOk = true;
        if (!cachedDetail) {
          cacheDetail(detailKey, loaded);
        }
        const loadedHasEpisodes = Boolean(
          loaded.episodes && loaded.episodes.length > 0
        );
        primaryHasEpisodes = loadedHasEpisodes;

        // If prov.load confirmed this is a live stream (no episodes), skip detail screen and play directly
        if (
          !loadedHasEpisodes &&
          (resolvingStarted ||
            isDirectLiveItem({
              name: loaded.name || item.name,
              type: loaded.type,
              pluginName: targetPlugin.name,
              pluginTvTypes: targetPlugin.tvTypes
            }))
        ) {
          setDetailData(loaded);
          setLoadingDetail(false);
          launchBackgroundLiveBackups();
          await playLiveDirectly(loaded, resolvingStarted);
          return;
        }

        // Edge case: item looked live beforehand but actually contains series episodes
        if (resolvingStarted) {
          onResolveStreamFailed("");
          setDetailVisible(true);
        }

        setDetailData(prev => ({
          ...loaded,
          name: loaded.name || prev?.name || item.name,
          type: loaded.type && loaded.type !== "Other" ? loaded.type : item.type,
          posterUrl: loaded.posterUrl || prev?.posterUrl || item.posterUrl,
          backgroundPosterUrl:
            loaded.backgroundPosterUrl || prev?.backgroundPosterUrl
        }));
        setLoadingDetail(false);
        if (!loadedHasEpisodes && !loaded.dataUrl) {
          primaryConfirmedFailed = true;
          markDetailSourceFailed(detailKey);
          if (!promoteFirstAvailableVerifiedAlt()) {
            if (fromManualSwitch) {
              const switched = await tryAutoSwitchManualFallback(detailKey);
              if (!switched && detailReqIdRef.current === reqId) {
                setDetailError("Bu içerik için bölüm veya oynatılabilir kaynak bulunamadı.");
              }
            } else {
              verifyBundledSourcesInBg();
              launchBackgroundSourceEnricher(loaded);
              setDetailError("Bu içerik için bölüm veya oynatılabilir kaynak bulunamadı.");
            }
          }
          return;
        }
        clearDetailSourceFailed(detailKey);

        // Series/Anime with episodes: verify playable links before exposing provider chips;
        // also reuse verified Episode 1 links for detail preview when enabled.
        if (loadedHasEpisodes && loaded.episodes) {
          if (!fromManualSwitch && rawAltSources.length > 0) {
            verifyBundledSourcesInBg();
          }
          launchBackgroundSourceEnricher(loaded);
          const probeTargetPlugin = targetPlugin;
          beginBgVerify();
          void (async () => {
            try {
              const probe = await checkProviderPlayableLinks(
                probeTargetPlugin,
                prov,
                loaded,
                8500
              );
              if (detailReqIdRef.current !== reqId) return;
              if (probe.status === "ok") {
                const playable = probe.links;
                primaryConfirmedWorking = true;
                anyVerifiedWorking = true;
                if (playable.length > 0) {
                  if (!lockedWorkingProviderKey) lockedWorkingProviderKey = detailKey;
                  setDetailHasConfirmedSource(true);
                  setDetailError("");
                }
                const q = scoreTitleMatchQuality(
                  [item.name, item.originalTitle],
                  loaded.name || item.name,
                  {
                    targetType: "TvSeries",
                    targetYear: primaryYear,
                    candYear: loaded.year ?? extractYearFromTitle(loaded.name)
                  }
                );
                if (bestSeriesQuality === 0 && bestSeriesEpCount === 0) {
                  bestSeriesQuality = q;
                  bestSeriesEpCount = loaded.episodes?.length || 0;
                }
                clearDetailSourceFailed(detailKey);
                addVerifiedDetailAltSource(primaryEntry);
                if (detailPreviewEnabled && detailPluginIdRef.current === probeTargetPlugin.id) {
                  setSeriesPreviewLinks(playable);
                }
              } else if (probe.status === "timeout") {
                // Slow working primary should stay visible and selectable instead of being hidden
                anyVerifiedWorking = true;
                addVerifiedDetailAltSource(primaryEntry);
              } else {
                primaryConfirmedFailed = true;
                markDetailSourceFailed(detailKey);
                if (!promoteFirstAvailableVerifiedAlt()) {
                  if (fromManualSwitch) {
                    const switched = await tryAutoSwitchManualFallback(detailKey);
                    if (!switched && detailReqIdRef.current === reqId) {
                      setDetailError("Bu sağlayıcıda oynatılabilir bölüm kaynağı bulunamadı.");
                    }
                  } else {
                    launchBackgroundSourceEnricher(loaded);
                    if (!verifyingBundledStarted && !enricherStarted) {
                      setDetailError("Bu içerik için oynatılabilir bölüm kaynağı bulunamadı.");
                    }
                  }
                }
              }
            } finally {
              endBgVerify();
            }
          })();
          return;
        }

        launchBackgroundSourceEnricher(loaded);

        // Movies: preload playable sources from primary (and any altSources already running in parallel!)
        if (loaded.dataUrl) {
          const linksKey = `${targetPlugin.id}@@${loaded.dataUrl}`;
          const existingLinks = linksCacheRef.current.get(linksKey)?.filter(
            l => !isStreamMarkedUnplayable(l.url) && !isUnsupportedProtocolUrl(l.url)
          );
          if (existingLinks && existingLinks.length > 0) {
            primaryConfirmedWorking = true;
            anyVerifiedWorking = true;
            if (!lockedWorkingProviderKey) lockedWorkingProviderKey = detailKey;
            setDetailHasConfirmedSource(true);
            clearDetailSourceFailed(detailKey);
            addVerifiedDetailAltSource(primaryEntry);
            linksByProvider.set(
              providerKey,
              existingLinks.map(l => ({
                ...l,
                pluginId: l.pluginId || targetPlugin!.id,
                pluginName: l.pluginName || targetPlugin!.name,
                pluginLanguage: l.pluginLanguage || targetPlugin!.language
              }))
            );
            publishMergedLinks();
            if (!altMoviePromise) {
              setLoadingLinks(false);
              return;
            }
            try {
              await altMoviePromise;
            } finally {
              if (linksReqIdRef.current === lReqId) {
                setLoadingLinks(false);
              }
            }
            return;
          }

          setLoadingLinks(true);
          try {
            const primaryLinksPromise = loadLinksFast(
              targetPlugin,
              prov,
              loaded.dataUrl,
              loaded,
              undefined,
              lReqId,
              {
                autoPlay: false,
                onLinksUpdate: nextList => {
                  if (linksReqIdRef.current !== lReqId) return;
                  if (nextList.length > 0) {
                    primaryConfirmedWorking = true;
                    anyVerifiedWorking = true;
                    if (!lockedWorkingProviderKey) lockedWorkingProviderKey = detailKey;
                    setDetailHasConfirmedSource(true);
                    clearDetailSourceFailed(detailKey);
                    addVerifiedDetailAltSource(primaryEntry);
                  }
                  linksByProvider.set(providerKey, nextList);
                  publishMergedLinks();
                }
              }
            ).then(extracted => {
              if (extracted.length > 0) {
                primaryConfirmedWorking = true;
                anyVerifiedWorking = true;
                if (!lockedWorkingProviderKey) lockedWorkingProviderKey = detailKey;
                setDetailHasConfirmedSource(true);
                clearDetailSourceFailed(detailKey);
                addVerifiedDetailAltSource(primaryEntry);
                cacheLinks(linksKey, extracted);
                linksByProvider.set(providerKey, extracted);
                publishMergedLinks();
              }
              return extracted;
            });

            const [primaryExtracted] = await Promise.all([
              primaryLinksPromise,
              altMoviePromise ?? Promise.resolve(0)
            ]);
            const finalMerged = publishMergedLinks();
            if (primaryExtracted.length === 0) {
              primaryConfirmedFailed = true;
              markDetailSourceFailed(detailKey);
              if (finalMerged.length > 0) {
                promoteFirstAvailableVerifiedAlt();
              } else if (fromManualSwitch && detailReqIdRef.current === reqId) {
                const switched = await tryAutoSwitchManualFallback(detailKey);
                if (!switched && detailReqIdRef.current === reqId) {
                  setDetailError("Bu içerik için uygun kaynak bulunamadı.");
                }
              } else if (linksReqIdRef.current === lReqId) {
                setDetailError("Bu içerik için uygun kaynak bulunamadı.");
                launchBackgroundSourceEnricher(loaded);
              }
            }
          } finally {
            if (linksReqIdRef.current === lReqId) {
              setLoadingLinks(false);
            }
          }
        } else if (altMoviePromise) {
          primaryConfirmedFailed = true;
          markDetailSourceFailed(detailKey);
          setLoadingLinks(true);
          try {
            await altMoviePromise;
            const finalMerged = publishMergedLinks();
            if (finalMerged.length > 0) {
              promoteFirstAvailableVerifiedAlt();
            } else if (linksReqIdRef.current === lReqId) {
              setDetailError("Bu içerik için uygun kaynak bulunamadı.");
            }
          } finally {
            if (linksReqIdRef.current === lReqId) {
              setLoadingLinks(false);
            }
          }
        }
      } catch (err) {
        if (!isTimeoutErr(err)) {
          primaryConfirmedFailed = true;
          markDetailSourceFailed(detailKey);
        }
        if (altMoviePromise && !primaryHasEpisodes && !resolvingStarted) {
          try {
            await altMoviePromise;
            const finalMerged = publishMergedLinks();
            if (detailReqIdRef.current === reqId) {
              setLoadingDetail(false);
              setLoadingLinks(false);
              if (finalMerged.length > 0) {
                promoteFirstAvailableVerifiedAlt();
              } else {
                const msg = err instanceof Error ? err.message : "İçerik detayları alınamadı.";
                setDetailError(msg);
              }
            }
            return;
          } catch {
            // Fall through to error message below
          }
        }
        if (detailReqIdRef.current === reqId) {
          setLoadingDetail(false);
          setLoadingLinks(false);
          const baseMsg = err instanceof Error ? err.message : "İçerik detayları alınamadı.";
          if (resolvingStarted) {
            onResolveStreamFailed(baseMsg);
          } else if (promoteFirstAvailableVerifiedAlt()) {
            return;
          } else if (fromManualSwitch) {
            const switched = await tryAutoSwitchManualFallback(detailKey);
            if (!switched && detailReqIdRef.current === reqId) {
              setDetailError(baseMsg);
            }
          } else {
            setDetailError(baseMsg);
            verifyBundledSourcesInBg();
            launchBackgroundSourceEnricher({
              name: item.name,
              url: item.url,
              type: item.type,
              posterUrl: item.posterUrl,
              year: item.year,
              rating: item.rating
            });
          }
        }
      }
    },
    [
      activePlugin,
      buildAndPlayRankedLinks,
      cacheDetail,
      cacheLinks,
      cancelBackgroundSearch,
      checkProviderPlayableLinks,
      closeSearchHistory,
      detailPreviewEnabled,
      findPluginById,
      getOrLoadProvider,
      isTvLayout,
      loadLinksFast,
      loadTempRepoProviders,
      mapLinkToSource,
      onAppendSources,
      onResolveStreamFailed,
      onStartResolvingStream,
      repos,
      runnablePlugins
    ]
  );

  const openCuratedDetail = useCallback(
    async (item: DiscoverCardItem) => {
      cancelBackgroundSearch();
      closeSearchHistory();
      userSwitchedDetailProviderRef.current = false;
      const reqId = ++detailReqIdRef.current;
      const lReqId = ++linksReqIdRef.current;
      cancelNativeRequestsByPrefix("cs-cur-");
      const curatedType: "Movie" | "TvSeries" = item.type === "TvSeries" ? "TvSeries" : "Movie";
      const rawId =
        item.curatedRawId ||
        item.url.replace(/^(Movie|TvSeries)-/i, "");

      detailPluginIdRef.current = "__curated__";
      detailProviderRef.current = null;
      curatedTargetRef.current = item;
      bundledCompatAltSourcesRef.current = [];
      setDetailAltSources([]);
      setDetailActiveSourceKey("");
      failedDetailSourceKeysRef.current = [];
      setFailedDetailSourceKeys([]);
      setVerifyingAltSources(false);

      setDetailPluginName(curatedType === "Movie" ? "IMDb Film" : "IMDb Dizi");
      setDetailError("");
      setSelectedEpisodeName("");
      setSelectedSeason("all");
      setPlotExpanded(false);
      setHeroPreviewMuted(true);
      setHeroPreviewPlaying(false);
      setSeriesPreviewLinks([]);
      setTrailerPreviewLink(null);
      setLinks([]);
      setLoadingLinks(false);
      setLoadingDetail(false);
      setCuratedResolvingSource(true);
      setCuratedSourceMessage("Kaynaklarda eşleşen yayın aranıyor…");
      setCuratedCastLine("");

      setDetailVisible(true);
      setDetailData({
        name: item.name,
        url: item.url,
        type: curatedType,
        posterUrl: item.posterUrl,
        backgroundPosterUrl: item.backgroundPosterUrl,
        plot: item.description,
        year: item.year,
        rating: item.rating,
        tags: item.genres
      });

      // Task 1: Enrich rich metadata (plot, backdrop, genres, cast, trailer) from Cinemeta immediately
      void fetchCuratedMeta(curatedType, rawId).then(meta => {
        if (!meta || detailReqIdRef.current !== reqId) return;
        setDetailData(prev => {
          if (!prev) return prev;
          return {
            ...prev,
            posterUrl: prev.posterUrl || meta.posterUrl,
            backgroundPosterUrl: meta.backgroundPosterUrl || prev.backgroundPosterUrl,
            plot: prev.plot && prev.plot.length > (meta.description?.length || 0) ? prev.plot : meta.description || prev.plot,
            tags: prev.tags?.length ? prev.tags : meta.genres,
            rating: meta.rating || prev.rating,
            year: prev.year || meta.year
          };
        });
        if (meta.cast?.length) {
          setCuratedCastLine(`Oyuncular: ${meta.cast.join(", ")}`);
        }
        if (detailPreviewEnabled && meta.trailerYoutubeId) {
          void resolveYoutubeTrailerLink(meta.trailerYoutubeId).then(trailerLink => {
            if (trailerLink && detailReqIdRef.current === reqId) {
              setTrailerPreviewLink(trailerLink);
            }
          });
        }
      });

      // Task 2: Silently match this title across installed & repo CloudStream plugins (no search jump!)
      const desiredBucket = curatedType === "TvSeries" ? "series" : "movie";
      const targetYear = item.year;
      const queryVariants = Array.from(
        new Set([
          ...buildSearchRootQueries(item.name, item.originalTitle),
          ...buildProviderQueryVariants(item.name).slice(0, 1),
          ...(item.originalTitle ? buildProviderQueryVariants(item.originalTitle).slice(0, 1) : [])
        ])
      ).slice(0, 4);

      const matchesBucket = (t?: string) => {
        if (!t || t === "Other") return true;
        if (desiredBucket === "series") return t === "TvSeries" || t === "Anime";
        return t === "Movie";
      };

      const scoreCandidate = (cand: SearchResponseItem): number => {
        if (cand.type === "Live") return -1;
        // Strict type separation: a Movie (e.g. Harry Potter 2001) must NEVER match a TvSeries card (2026)
        if (!matchesBucket(cand.type)) return -1;
        const effYear = cand.year ?? extractYearFromTitle(cand.name);
        if (targetYear && effYear && Math.abs(targetYear - effYear) >= 3) {
          return -1;
        }
        const matchQuality = scoreTitleMatchQuality(
          [item.name, item.originalTitle],
          cand.name,
          {
            targetType: curatedType,
            targetYear,
            candYear: effYear
          }
        );
        if (matchQuality <= 0) return -1;
        let score = 100 + matchQuality * 20;
        if (cand.type && cand.type !== "Other" && matchesBucket(cand.type)) score += 50;
        if (targetYear && effYear) {
          const diff = Math.abs(targetYear - effYear);
          if (diff === 0) score += 25;
          else if (diff === 1) score += 10;
        }
        return score;
      };

      const matchStartedAt = Date.now();
      const isPastMatchDeadline = () => Date.now() - matchStartedAt >= CURATED_MATCH_MAX_MS;
      const matchPriority = (entry: Pick<CloudStreamPluginEntry, "id" | "url" | "name" | "language" | "runtimeType">) => {
        let score = scorePluginVideoLanguage(entry, preferredVideoLangRef.current);
        const baseId = entry.id.split("::")[0];
        if (isDexPluginWarm(entry.id)) score += 60;
        if (providerCacheRef.current.has(`${entry.id}@@${entry.url}`)) score += 45;
        if (loadedTempBundlesRef.current.has(baseId)) score += 38;
        else if (persistedTempBundlesRef.current[baseId]?.kind === "provider") score += 20;
        if (homeCacheRef.current.has(entry.id)) score += 20;
        if (entry.runtimeType === "js-provider") score += 15;
        const linkLat = linkLatencyRef.current.get(entry.id);
        if (typeof linkLat === "number") {
          if (linkLat < 1000) score += 30;
          else if (linkLat < 2200) score += 15;
          else if (linkLat >= 4500) score -= 30;
        }
        const lat = pluginLatencyRef.current.get(entry.id);
        if (typeof lat === "number") {
          if (lat < 900) score += 30;
          else if (lat < 1800) score += 15;
          else if (lat >= SEARCH_PLUGIN_TIMEOUT_MS) score -= 40;
        }
        return score;
      };

      const matchesDesiredCategory = (p: CloudStreamPluginEntry) => {
        if ((pluginFailCountRef.current.get(p.id) || 0) >= 6) return false;
        const cats = classifyPluginCategories(p);
        if (cats.includes("live") && cats.length === 1) return false;
        return (
          cats.includes(desiredBucket) ||
          cats.includes("anime") ||
          cats.includes("asian") ||
          cats.includes("cartoon") ||
          cats.includes("documentary") ||
          cats.includes("other")
        );
      };

      const installedPool = filterPluginsByVideoLang(
        runnablePlugins.filter(p => !isInstallerOrMetaPlugin(p) && matchesDesiredCategory(p)),
        p => p,
        preferredVideoLangRef.current
      ).sort((a, b) => matchPriority(b) - matchPriority(a));

      const filteredUninstalled = filterPluginsByVideoLang(
        uninstalledRepoTargets.filter(
          t =>
            !skippedTempBaseIdsRef.current.has(t.plugin.id.split("::")[0]) &&
            matchesDesiredCategory(t.plugin)
        ),
        t => t.plugin,
        preferredVideoLangRef.current
      ).sort((a, b) => matchPriority(b.plugin) - matchPriority(a.plugin));

      const warmUninstalledPool = filteredUninstalled.filter(
        t => persistedTempBundlesRef.current[t.plugin.id.split("::")[0]]?.kind === "provider"
      );
      const coldUninstalledPool = filteredUninstalled.filter(
        t => persistedTempBundlesRef.current[t.plugin.id.split("::")[0]]?.kind !== "provider"
      );

      type ResolvedCandidate = {
        plugin: InstalledPlugin;
        match: SearchResponseItem;
        score: number;
      };

      const triedKeys = new Set<string>();
      const collectedAltSources: UnifiedAltSourceEntry[] = [];
      const collectedAltKeys = new Set<string>();
      const movieLinksByProvider = new Map<string, ExtractorLink[]>();
      const candidateQueue: ResolvedCandidate[] = [];
      let winnerCandId: string | null = null;
      let bestMatchQuality = 0;
      let bestEpisodeCount = 0;
      let resolvedSuccess = false;
      let activeResolvers = 0;
      let resolverAttempts = 0;
      const isCuratedLowTier = adaptivePerfRef.current.tier === "low";
      const MAX_RESOLVERS = isCuratedLowTier ? 5 : 8;
      const TARGET_RESOLVED_ALTS = Number.MAX_SAFE_INTEGER;
      const MAX_RESOLVER_ATTEMPTS = Number.MAX_SAFE_INTEGER;
      const activeResolverPromises = new Set<Promise<void>>();
      const activeCuratedBatchReqIds = new Set<string>();
      const hasEnoughResolvedSources = () =>
        resolvedSuccess && collectedAltSources.length >= TARGET_RESOLVED_ALTS;
      const cancelCuratedBatches = () => {
        for (const id of activeCuratedBatchReqIds) {
          cancelNativeRequest(id);
        }
        activeCuratedBatchReqIds.clear();
      };
      const emptyVariant1Plugins: InstalledPlugin[] = [];
      const timedOutSeriesFallbacks: Array<{
        candId: string;
        plugin: InstalledPlugin;
        match: SearchResponseItem;
        prov: CloudStreamJsProvider;
        loaded: LoadResponse;
        merged: LoadResponse;
        quality: number;
      }> = [];
      let firstLinkMsgShown = false;

      const pushCuratedAltSource = (
        plugin: InstalledPlugin,
        match: SearchResponseItem,
        loaded?: LoadResponse
      ) => {
        const altKey = `${plugin.id}@@${match.url}`;
        if (collectedAltKeys.has(altKey)) return;
        collectedAltKeys.add(altKey);
        const hasLoadedEps = Boolean(loaded?.episodes && loaded.episodes.length > 0);
        const altEntry: UnifiedAltSourceEntry = {
          pluginId: plugin.id,
          pluginName: plugin.name,
          pluginLanguage: plugin.language,
          repoName: plugin.repoName || "",
          url: match.url,
          type: hasLoadedEps
            ? "TvSeries"
            : match.type && match.type !== "Other"
              ? match.type
              : curatedType,
          name: loaded?.name || match.name,
          pluginTvTypes: plugin.tvTypes,
          posterUrl: match.posterUrl || item.posterUrl,
          posterHeaders: match.posterHeaders,
          quality: match.quality,
          year:
            loaded?.year ??
            extractYearFromTitle(loaded?.name) ??
            match.year ??
            extractYearFromTitle(match.name) ??
            item.year,
          rating: loaded?.rating || match.rating || item.rating
        };
        collectedAltSources.push(altEntry);
        if (detailReqIdRef.current === reqId) {
          setDetailAltSources([...collectedAltSources]);
          if (activeEpisodeStreamRef.current) {
            streamAltEpisodeToPlayerRef.current?.(altEntry);
          }
          if (hasEnoughResolvedSources()) {
            cancelCuratedBatches();
          }
        }
      };

      const publishCuratedMovieLinks = () => {
        if (detailReqIdRef.current !== reqId || curatedType !== "Movie") return;
        const seen = new Set<string>();
        const merged: ExtractorLink[] = [];
        const hasMultiple = movieLinksByProvider.size > 1 || collectedAltSources.length > 1;
        for (const group of movieLinksByProvider.values()) {
          for (const raw of group) {
            if (!raw?.url || seen.has(raw.url)) continue;
            if (isStreamMarkedUnplayable(raw.url) || isUnsupportedProtocolUrl(raw.url)) continue;
            seen.add(raw.url);
            const provLabel = raw.pluginName || "";
            const sourceText =
              hasMultiple &&
              provLabel &&
              !(raw.source || "").toLowerCase().includes(provLabel.toLowerCase())
                ? `${provLabel}${raw.source ? ` • ${raw.source}` : ""}`
                : raw.source;
            merged.push({ ...raw, source: sourceText });
          }
        }
        if (merged.length > 0) {
          const rankedLinks = rankSourcesForPlayback(
            merged.map(l => ({ ...l, serverName: l.name || l.source })),
            preferredVideoLangRef.current
          );
          setLinks(rankedLinks);
          if (
            activeMovieStreamDataRef.current &&
            activeMovieStreamTitleRef.current === activeMovieStreamDataRef.current.name
          ) {
            const liveMapped = rankedLinks.map((l, idx) =>
              mapLinkToSource(
                activeMovieStreamDataRef.current!,
                l,
                idx,
                undefined,
                l.pluginName || detailPluginNameRef.current,
                activeMovieStreamResumeAtRef.current
              )
            );
            if (liveMapped.length > 0) {
              onAppendSourcesRef.current?.(liveMapped);
            }
          }
        }
      };

      const claimOrUpgradeWin = (
        candId: string,
        plugin: InstalledPlugin,
        match: SearchResponseItem,
        prov: CloudStreamJsProvider,
        merged: LoadResponse,
        matchQuality: number,
        initialLinks?: ExtractorLink[]
      ): boolean => {
        if (detailReqIdRef.current !== reqId) return false;
        const epCount = merged.episodes?.length || 0;
        const isFirstWin = winnerCandId === null;
        const isRicherSeries =
          curatedType === "TvSeries" &&
          !userSwitchedDetailProviderRef.current &&
          (matchQuality > bestMatchQuality ||
            (matchQuality === bestMatchQuality && epCount > bestEpisodeCount));

        if (!isFirstWin && !isRicherSeries) {
          return winnerCandId === candId;
        }

        winnerCandId = candId;
        resolvedSuccess = true;
        if (isFirstWin || matchQuality > bestMatchQuality) {
          bestMatchQuality = matchQuality;
          bestEpisodeCount = epCount;
        } else if (epCount > bestEpisodeCount) {
          bestEpisodeCount = epCount;
        }
        detailPluginIdRef.current = plugin.id;
        detailProviderRef.current = prov;
        detailPluginNameRef.current = plugin.name;
        setDetailActiveSourceKey(`${plugin.id}@@${match.url}`);
        setDetailPluginName(plugin.name);
        setDetailData(merged);
        setDetailHasConfirmedSource(true);
        setCuratedResolvingSource(false);
        setCuratedSourceMessage("");
        if (initialLinks && initialLinks.length > 0) {
          movieLinksByProvider.set(`${plugin.id}@@${match.url}`, initialLinks);
          publishCuratedMovieLinks();
        }
        return true;
      };

      const resolveOneCandidate = async (next: ResolvedCandidate) => {
        const altKey = `${next.plugin.id}@@${next.match.url}`;
        const myCandId = `cand-${altKey}`;
        let didWin = false;
        try {
          if (
            detailReqIdRef.current !== reqId ||
            hasEnoughResolvedSources() ||
            collectedAltSources.length > MAX_RESOLVER_ATTEMPTS
          ) {
            return;
          }
          const loadKey = altKey;
          const prov = await withTimeout(getOrLoadProvider(next.plugin, "high"), INSTALL_TEMP_TIMEOUT_MS);
          if (detailReqIdRef.current !== reqId) return;

          const cachedDet = detailCacheRef.current.get(loadKey);
          const loaded = cachedDet || (await withTimeout(prov.load(next.match.url, bridge), 5500));
          if (detailReqIdRef.current !== reqId) return;
          if (!cachedDet) cacheDetail(loadKey, loaded);

          const hasEpisodes = Boolean(loaded.episodes && loaded.episodes.length > 0);
          if (!hasEpisodes && !loaded.dataUrl) {
            removeResolvedSourceForTitle(
              [item.name, item.originalTitle, loaded.name],
              curatedType,
              next.plugin.id,
              next.match.url
            );
            return;
          }

          // Strictly reject wrong media type, movie-pack episodes, year drift, or mismatched loaded title!
          const loadedCheck = isValidLoadedCandidate(
            [item.name, item.originalTitle],
            curatedType,
            targetYear,
            loaded,
            next.match.name
          );
          if (!loadedCheck.ok) return;

          const prev = detailDataRef.current;
          const merged: LoadResponse = {
            ...loaded,
            name: prev?.name || loaded.name,
            type: hasEpisodes ? "TvSeries" : loaded.type || curatedType,
            posterUrl: loaded.posterUrl || prev?.posterUrl,
            backgroundPosterUrl: prev?.backgroundPosterUrl || loaded.backgroundPosterUrl,
            plot: prev?.plot || loaded.plot,
            rating: prev?.rating || loaded.rating,
            year: prev?.year || loaded.year,
            tags: prev?.tags?.length ? prev.tags : loaded.tags
          };

          if (hasEpisodes) {
            // Instant series unlock: show episodes immediately once prov.load() succeeds (1-2s)
            // instead of blocking the user for up to 9.5s on a hidden Episode 1 link probe!
            pushCuratedAltSource(next.plugin, next.match, loaded);
            recordResolvedSourceForTitle([item.name, item.originalTitle, loaded.name], {
              pluginId: next.plugin.id,
              pluginName: next.plugin.name,
              url: next.match.url,
              name: loaded.name || next.match.name || item.name,
              type: "TvSeries",
              year: loaded.year ?? item.year
            });
            didWin = claimOrUpgradeWin(
              myCandId,
              next.plugin,
              next.match,
              prov,
              merged,
              loadedCheck.quality
            );
            if (detailPreviewEnabled) {
              void checkProviderPlayableLinks(next.plugin, prov, loaded, 6000)
                .then(probe => {
                  if (
                    detailReqIdRef.current === reqId &&
                    probe.status === "ok" &&
                    probe.links.length > 0
                  ) {
                    setSeriesPreviewLinks(prev => {
                      const seen = new Set(prev.map(l => l.url));
                      const extras = probe.links.filter(l => l?.url && !seen.has(l.url));
                      if (extras.length === 0) return prev;
                      return [...prev, ...extras].slice(0, 8);
                    });
                  }
                })
                .catch(() => {});
            }
            return;
          }

          // Movie: collect & merge links from ALL matching plugins (unlock Play on first link!)
          const linksKey = `${next.plugin.id}@@${loaded.dataUrl}`;
          const existingLinks = linksCacheRef.current
            .get(linksKey)
            ?.filter(
              l =>
                l?.url &&
                !isStreamMarkedUnplayable(l.url) &&
                !isUnsupportedProtocolUrl(l.url)
            );
          if (existingLinks && existingLinks.length > 0) {
            const tagged = existingLinks.map(l => ({
              ...l,
              pluginId: l.pluginId || next.plugin.id,
              pluginName: l.pluginName || next.plugin.name,
              pluginLanguage: l.pluginLanguage || next.plugin.language
            }));
            pushCuratedAltSource(next.plugin, next.match, loaded);
            movieLinksByProvider.set(altKey, tagged);
            didWin = claimOrUpgradeWin(
              myCandId,
              next.plugin,
              next.match,
              prov,
              merged,
              loadedCheck.quality,
              tagged
            );
            publishCuratedMovieLinks();
            if (didWin) setLoadingLinks(false);
            return;
          }

          if (!firstLinkMsgShown && !resolvedSuccess && detailReqIdRef.current === reqId) {
            firstLinkMsgShown = true;
            setCuratedSourceMessage(`${next.plugin.name} üzerinden bağlantılar alınıyor…`);
          }

          const extracted = await withTimeout(
            loadLinksFast(next.plugin, prov, loaded.dataUrl!, merged, undefined, lReqId, {
              autoPlay: false,
              isCancelled: () => detailReqIdRef.current !== reqId,
              onLinksUpdate: nextList => {
                if (detailReqIdRef.current !== reqId || nextList.length === 0) return;
                const tagged = nextList.map(l => ({
                  ...l,
                  pluginId: l.pluginId || next.plugin.id,
                  pluginName: l.pluginName || next.plugin.name,
                  pluginLanguage: l.pluginLanguage || next.plugin.language
                }));
                pushCuratedAltSource(next.plugin, next.match, loaded);
                recordResolvedSourceForTitle([item.name, item.originalTitle, loaded.name], {
                  pluginId: next.plugin.id,
                  pluginName: next.plugin.name,
                  url: next.match.url,
                  name: loaded.name || next.match.name || item.name,
                  type: "Movie",
                  year: loaded.year ?? item.year
                });
                movieLinksByProvider.set(altKey, tagged);
                if (winnerCandId === null) {
                  didWin = claimOrUpgradeWin(
                    myCandId,
                    next.plugin,
                    next.match,
                    prov,
                    merged,
                    loadedCheck.quality,
                    tagged
                  );
                  if (didWin) setLoadingLinks(true);
                } else {
                  publishCuratedMovieLinks();
                }
              }
            }),
            10000
          );
          if (detailReqIdRef.current !== reqId) return;
          if (extracted.length > 0) {
            const tagged = extracted.map(l => ({
              ...l,
              pluginId: l.pluginId || next.plugin.id,
              pluginName: l.pluginName || next.plugin.name,
              pluginLanguage: l.pluginLanguage || next.plugin.language
            }));
            pushCuratedAltSource(next.plugin, next.match, loaded);
            cacheLinks(linksKey, tagged);
            movieLinksByProvider.set(altKey, tagged);
            if (winnerCandId === null) {
              didWin = claimOrUpgradeWin(
                myCandId,
                next.plugin,
                next.match,
                prov,
                merged,
                loadedCheck.quality,
                tagged
              );
            } else {
              publishCuratedMovieLinks();
            }
          } else {
            removeResolvedSourceForTitle(
              [item.name, item.originalTitle, loaded.name],
              "Movie",
              next.plugin.id,
              next.match.url
            );
          }
        } catch {
          // Try next candidate silently
        } finally {
          if (didWin && winnerCandId === myCandId && detailReqIdRef.current === reqId) {
            setLoadingLinks(false);
          }
        }
      };

      const pumpResolvers = () => {
        while (
          activeResolvers < MAX_RESOLVERS &&
          resolverAttempts < MAX_RESOLVER_ATTEMPTS &&
          candidateQueue.length > 0 &&
          !hasEnoughResolvedSources() &&
          detailReqIdRef.current === reqId
        ) {
          candidateQueue.sort((a, b) => b.score - a.score);
          const next = candidateQueue.shift()!;
          const loadKey = `${next.plugin.id}@@${next.match.url}`;
          if (triedKeys.has(loadKey)) continue;
          triedKeys.add(loadKey);
          resolverAttempts += 1;
          activeResolvers += 1;
          const p = resolveOneCandidate(next).finally(() => {
            activeResolvers -= 1;
            activeResolverPromises.delete(p);
            pumpResolvers();
          });
          activeResolverPromises.add(p);
        }
      };

      const enqueueMatches = (plugin: InstalledPlugin, items: SearchResponseItem[]) => {
        let added = false;
        for (const c of items) {
          const s = scoreCandidate(c);
          if (s >= 100) {
            const loadKey = `${plugin.id}@@${c.url}`;
            if (!triedKeys.has(loadKey)) {
              candidateQueue.push({ plugin, match: c, score: s });
              added = true;
            }
          }
        }
        if (added) {
          pumpResolvers();
        }
      };

      // Stage 0A: Zero-ms persistent resolved-source cache hit (instant repeat detail opens!)
      const knownPluginsById = new Map<string, InstalledPlugin>();
      for (const p of installedPool) knownPluginsById.set(p.id, p);
      for (const [tid, tp] of tempPluginsRef.current.entries()) {
        if (!knownPluginsById.has(tid)) knownPluginsById.set(tid, tp);
      }
      const rememberedSources = getResolvedSourcesForTitle(
        [item.name, item.originalTitle],
        curatedType
      );
      if (rememberedSources.length > 0) {
        let addedRemembered = false;
        for (const rec of rememberedSources) {
          const plugin = knownPluginsById.get(rec.pluginId);
          if (!plugin) continue;
          const loadKey = `${plugin.id}@@${rec.url}`;
          if (triedKeys.has(loadKey)) continue;
          candidateQueue.push({
            plugin,
            match: {
              name: rec.name || item.name,
              url: rec.url,
              type: rec.type,
              posterUrl: item.posterUrl,
              year: rec.year ?? item.year
            },
            score: 1000
          });
          addedRemembered = true;
        }
        if (addedRemembered) {
          pumpResolvers();
        }
      }

      // Stage 0B: Zero-ms scan of persistent disk catalogCache + in-memory home pages
      if (catalogCacheEnabledRef.current && queryVariants[0]) {
        const diskHits = queryCatalogCacheSearch(catalogCacheRef.current, queryVariants[0], {
          preferredVideoLang: preferredVideoLangRef.current,
          maxResults: 24
        });
        for (const hit of diskHits) {
          const plugin = knownPluginsById.get(hit.pluginId);
          if (!plugin) continue;
          enqueueMatches(plugin, [hit]);
        }
      }
      for (const p of installedPool) {
        const cachedPages = homeCacheRef.current.get(p.id);
        if (!cachedPages) continue;
        for (const cat of cachedPages) {
          enqueueMatches(p, cat.list);
        }
      }



      const searchPluginWithVariant = async (
        plugin: InstalledPlugin,
        variant: string,
        recordForVariant2: boolean
      ) => {
        const isCurCancelled = () =>
          detailReqIdRef.current !== reqId ||
          isPastMatchDeadline() ||
          hasEnoughResolvedSources();
        if (isCurCancelled()) return;
        const started = Date.now();
        try {
          const prov = await withTimeout(
            getOrLoadProvider(plugin, "high"),
            INSTALL_TEMP_TIMEOUT_MS
          );
          if (isCurCancelled()) return;
          const nativeReqId =
            plugin.runtimeType === "cs3-dex" && hasNativeCancellableSearch()
              ? `cs-cur-${reqId}-${plugin.id}-${Math.random().toString(36).slice(2, 6)}`
              : "";
          const priorLatency = pluginLatencyRef.current.get(plugin.id);
          const pluginTimeoutMs =
            priorLatency !== undefined && priorLatency >= UNIFIED_SEARCH_PLUGIN_TIMEOUT_MS
              ? 3200
              : UNIFIED_SEARCH_PLUGIN_TIMEOUT_MS;
          const res = nativeReqId
            ? await searchNativeCancellable(plugin.id, variant, nativeReqId, {
                priority: "high",
                tag: `cs-cur-${reqId}`,
                isCancelled: isCurCancelled,
                execTimeoutMs: pluginTimeoutMs,
                onExecTimeout: () => cancelNativeRequest(nativeReqId)
              })
            : await scheduleSearchTask(
                {
                  lane: "network",
                  priority: "high",
                  tag: `cs-cur-${reqId}`,
                  isCancelled: isCurCancelled,
                  execTimeoutMs: pluginTimeoutMs
                },
                () => prov.search(variant, bridge)
              );
          pluginLatencyRef.current.set(plugin.id, Date.now() - started);
          pluginFailCountRef.current.delete(plugin.id);
          if (res && res.length > 0) {
            enqueueMatches(plugin, res);
          } else if (recordForVariant2 && queryVariants.length > 1) {
            emptyVariant1Plugins.push(plugin);
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : "";
          const code = (err as { code?: string })?.code || "";
          if (code === "CS3_SEARCH_CANCELLED" || /iptal edildi/i.test(msg)) {
            return;
          }
          const isTimeoutErr =
            msg === "timeout" || /timeout|zaman aşımı/i.test(msg);
          if (isTimeoutErr) {
            pluginLatencyRef.current.set(plugin.id, UNIFIED_SEARCH_PLUGIN_TIMEOUT_MS + 2000);
          } else {
            pluginFailCountRef.current.set(
              plugin.id,
              (pluginFailCountRef.current.get(plugin.id) || 0) + 1
            );
          }
        }
      };

      // Stage 1: Launch installed + already-in-memory temp plugins at 0ms without blocking on disk bundles!
      const seenWarmIds = new Set<string>();
      const readyQueue: InstalledPlugin[] = [];
      const enqueueReady = (p: InstalledPlugin) => {
        if (seenWarmIds.has(p.id)) return;
        seenWarmIds.add(p.id);
        readyQueue.push(p);
        const cachedPages = homeCacheRef.current.get(p.id);
        if (cachedPages) {
          for (const cat of cachedPages) enqueueMatches(p, cat.list);
        }
      };

      for (const p of installedPool) {
        enqueueReady(p);
      }
      const diskWarmPool: typeof warmUninstalledPool = [];
      for (const entry of warmUninstalledPool) {
        const baseId = entry.plugin.id.split("::")[0];
        const inMemorySubs = loadedTempBundlesRef.current.get(baseId);
        if (inMemorySubs && inMemorySubs.length > 0) {
          for (const sub of inMemorySubs) enqueueReady(sub);
        } else {
          diskWarmPool.push(entry);
        }
      }
      readyQueue.sort((a, b) => matchPriority(b) - matchPriority(a));

      const variant1 = queryVariants[0];
      const useDetailNativeBatch = hasNativeSearchBatch();
      const nativeBatchTargets: InstalledPlugin[] = [];
      if (useDetailNativeBatch) {
        for (let i = readyQueue.length - 1; i >= 0; i -= 1) {
          if (readyQueue[i].runtimeType === "cs3-dex") {
            nativeBatchTargets.unshift(readyQueue.splice(i, 1)[0]);
          }
        }
      }

      const maxReadyWorkers = isCuratedLowTier ? 8 : 14;
      let activeReadyWorkers = 0;
      const readyTasks: Promise<void>[] = [];
      const pumpReadyQueue = () => {
        while (
          activeReadyWorkers < maxReadyWorkers &&
          readyQueue.length > 0 &&
          !isPastMatchDeadline() &&
          !hasEnoughResolvedSources() &&
          detailReqIdRef.current === reqId
        ) {
          const p = readyQueue.shift()!;
          activeReadyWorkers += 1;
          const task = searchPluginWithVariant(p, variant1, true).finally(() => {
            activeReadyWorkers -= 1;
            pumpReadyQueue();
          });
          readyTasks.push(task);
        }
      };

      const runNativeBatchSubset = async (
        targets: InstalledPlugin[],
        batchTag: string,
        concurrency: number,
        perPluginTimeoutMs: number
      ) => {
        if (targets.length === 0 || detailReqIdRef.current !== reqId || isPastMatchDeadline() || hasEnoughResolvedSources()) {
          return;
        }
        const byId = new Map(targets.map(p => [p.id, p]));
        const batchReqId = `cs-cur-${reqId}-${batchTag}`;
        activeCuratedBatchReqIds.add(batchReqId);
        try {
          await searchNativeBatch(
            targets.map(p => p.id),
            variant1,
            batchReqId,
            concurrency,
            perPluginTimeoutMs,
            event => {
              if (detailReqIdRef.current !== reqId || isPastMatchDeadline()) return;
              if (hasEnoughResolvedSources()) {
                cancelCuratedBatches();
                return;
              }
              const plugin = byId.get(event.pluginId);
              if (!plugin) return;
              if (event.ok) {
                pluginLatencyRef.current.set(plugin.id, event.elapsedMs);
                pluginFailCountRef.current.delete(plugin.id);
                if (event.items.length > 0) {
                  enqueueMatches(plugin, event.items);
                } else if (queryVariants.length > 1) {
                  emptyVariant1Plugins.push(plugin);
                }
              } else {
                const isTimeoutErr =
                  Boolean(event.error) && /timeout|zaman aşımı/i.test(event.error!);
                if (isTimeoutErr) {
                  pluginLatencyRef.current.set(plugin.id, UNIFIED_SEARCH_PLUGIN_TIMEOUT_MS + 2000);
                } else {
                  pluginFailCountRef.current.set(
                    plugin.id,
                    (pluginFailCountRef.current.get(plugin.id) || 0) + 1
                  );
                }
              }
            }
          );
        } catch (err) {
          const msg = err instanceof Error ? err.message : "";
          const code = (err as { code?: string })?.code || "";
          if (code === "CS3_SEARCH_CANCELLED" || /iptal edildi/i.test(msg)) return;
          for (const p of targets) {
            readyQueue.push(p);
          }
          pumpReadyQueue();
        } finally {
          activeCuratedBatchReqIds.delete(batchReqId);
        }
      };

      const sprintTargets = nativeBatchTargets.slice(0, 6);
      const restNativeTargets = nativeBatchTargets.slice(6);
      const warmNativeTargets = restNativeTargets.filter(p => isDexPluginWarm(p.id));
      const coldRamNativeTargets = restNativeTargets.filter(p => !isDexPluginWarm(p.id));

      const runDetailNativeBatch = async () => {
        if (nativeBatchTargets.length === 0 || hasEnoughResolvedSources()) return;
        const maxBatch = getSearchSchedulerLimits().maxNativeBatch;
        // Fast-6 Sprint: race the top 6 fastest/warmest plugins first so the CPU
        // isn't saturated and the Play button unlocks as fast as possible.
        const sprintPromise = runNativeBatchSubset(
          sprintTargets,
          "batch-sprint6",
          Math.min(6, maxBatch),
          4500
        );
        if (restNativeTargets.length === 0) {
          await sprintPromise;
          return;
        }
        await Promise.race([
          sprintPromise,
          new Promise<void>(resolve => setTimeout(resolve, 220))
        ]);
        if (detailReqIdRef.current !== reqId || isPastMatchDeadline() || hasEnoughResolvedSources()) {
          await sprintPromise;
          return;
        }
        // Remaining warm-in-RAM .cs3 plugins run immediately without touching loadMutex.
        const wave1Promise = runNativeBatchSubset(
          warmNativeTargets,
          "batch-warm",
          maxBatch,
          4500
        );
        // Remaining cold-in-RAM .cs3 plugins run in controlled chunks so queued plugins never starve.
        const runWave2 = async () => {
          if (coldRamNativeTargets.length === 0) return;
          const chunkSize = 14;
          const wave2Concurrency = Math.min(14, maxBatch);
          const wave2TimeoutMs = 6000;
          for (let i = 0; i < coldRamNativeTargets.length; i += chunkSize) {
            if (detailReqIdRef.current !== reqId || isPastMatchDeadline() || hasEnoughResolvedSources()) {
              return;
            }
            const chunk = coldRamNativeTargets.slice(i, i + chunkSize);
            await runNativeBatchSubset(
              chunk,
              `batch-cold-${i}`,
              wave2Concurrency,
              wave2TimeoutMs
            );
          }
        };

        await Promise.all([sprintPromise, wave1Promise, runWave2()]);
      };

      const warmPassPromise = (async () => {
        // Brief 180ms head start so remembered/cached hits grab the first resolver slot
        // without delaying full-speed parallel discovery of all remaining providers.
        if (activeResolverPromises.size > 0) {
          await Promise.race([
            Promise.allSettled(Array.from(activeResolverPromises)),
            new Promise<void>(resolve => setTimeout(resolve, 180))
          ]);
        }
        if (detailReqIdRef.current !== reqId || isPastMatchDeadline() || hasEnoughResolvedSources()) {
          return;
        }
        pumpReadyQueue();
        await Promise.all([
          runDetailNativeBatch(),
          (async () => {
            while (readyTasks.length > 0) {
              const batch = readyTasks.splice(0, readyTasks.length);
              await Promise.all(batch);
            }
          })()
        ]);
      })();

      // Expand disk-persisted bundles in parallel at full phone speed on every device
      let diskWarmPromise: Promise<void> = Promise.resolve();
      if (diskWarmPool.length > 0) {
        diskWarmPromise = (async () => {
          if (seenWarmIds.size >= 3) {
            await Promise.race([
              warmPassPromise,
              new Promise<void>(resolve => setTimeout(resolve, 250))
            ]);
          }
          if (detailReqIdRef.current !== reqId || isPastMatchDeadline()) {
            return;
          }
          let dIdx = 0;
          const dWorkers = Math.min(6, diskWarmPool.length);
          await Promise.all(
            Array.from({ length: dWorkers }, async () => {
              while (dIdx < diskWarmPool.length && !isPastMatchDeadline()) {
                if (detailReqIdRef.current !== reqId) return;
                const entry = diskWarmPool[dIdx++];
                try {
                  const loadedSubs = await loadTempRepoProviders(entry.plugin, entry.repo, {
                    timeoutMs: 8500,
                    priority: "high",
                    isCancelled: () => detailReqIdRef.current !== reqId || isPastMatchDeadline()
                  });
                  if (detailReqIdRef.current !== reqId || isPastMatchDeadline()) {
                    return;
                  }
                  for (const sub of loadedSubs) {
                    enqueueReady(sub);
                  }
                  pumpReadyQueue();
                } catch {
                  // ignore failed disk bundle
                }
              }
            })
          );
        })();
      }

      // Download & search uninstalled repo bundles at full phone speed on every device
      let coldPromise: Promise<void> = Promise.resolve();
      if (coldUninstalledPool.length > 0) {
        coldPromise = (async () => {
          if (seenWarmIds.size >= 2) {
            await Promise.race([
              warmPassPromise,
              new Promise<void>(resolve => setTimeout(resolve, 600))
            ]);
          }
          if (detailReqIdRef.current !== reqId || isPastMatchDeadline()) {
            return;
          }
          let coldIdx = 0;
          const coldWorkerCount = Math.min(5, coldUninstalledPool.length);
          await Promise.all(
            Array.from({ length: coldWorkerCount }, async () => {
              while (coldIdx < coldUninstalledPool.length && !isPastMatchDeadline()) {
                if (detailReqIdRef.current !== reqId) return;
                const entry = coldUninstalledPool[coldIdx++];
                try {
                  const loadedSubs = await loadTempRepoProviders(entry.plugin, entry.repo, {
                    timeoutMs: 8500,
                    priority: "high",
                    isCancelled: () => detailReqIdRef.current !== reqId || isPastMatchDeadline()
                  });
                  if (detailReqIdRef.current !== reqId || isPastMatchDeadline()) {
                    return;
                  }
                  for (const sub of loadedSubs) {
                    enqueueReady(sub);
                  }
                  pumpReadyQueue();
                } catch {
                  // ignore
                }
              }
            })
          );
        })();
      }

      await Promise.all([warmPassPromise, diskWarmPromise, coldPromise]);
      while (readyTasks.length > 0 || (readyQueue.length > 0 && !isPastMatchDeadline())) {
        pumpReadyQueue();
        if (readyTasks.length === 0) break;
        const batch = readyTasks.splice(0, readyTasks.length);
        await Promise.all(batch);
      }

      // Stage 2: Try Variant 2 on ALL plugins that returned empty on Variant 1 (batching native .cs3!)
      if (
        queryVariants.length > 1 &&
        emptyVariant1Plugins.length > 0 &&
        detailReqIdRef.current === reqId &&
        !isPastMatchDeadline()
      ) {
        const variant2 = queryVariants[1];
        const v2Native = useDetailNativeBatch
          ? emptyVariant1Plugins.filter(p => p.runtimeType === "cs3-dex")
          : [];
        const v2Js = useDetailNativeBatch
          ? emptyVariant1Plugins.filter(p => p.runtimeType !== "cs3-dex")
          : emptyVariant1Plugins;

        const runV2Native = async () => {
          if (v2Native.length === 0) return;
          const byId = new Map(v2Native.map(p => [p.id, p]));
          const batchReqId = `cs-cur-${reqId}-batch-v2`;
          activeCuratedBatchReqIds.add(batchReqId);
          try {
            await searchNativeBatch(
              v2Native.map(p => p.id),
              variant2,
              batchReqId,
              getSearchSchedulerLimits().maxNativeBatch,
              3400,
              event => {
                if (detailReqIdRef.current !== reqId || isPastMatchDeadline()) return;
                const plugin = byId.get(event.pluginId);
                if (!plugin) return;
                if (event.ok && event.items.length > 0) {
                  enqueueMatches(plugin, event.items);
                }
              }
            );
          } catch {
            // Best-effort variant 2 batch
          } finally {
            activeCuratedBatchReqIds.delete(batchReqId);
          }
        };

        const runV2Js = async () => {
          if (v2Js.length === 0) return;
          let v2Idx = 0;
          const v2Workers = Math.min(isCuratedLowTier ? 5 : 10, v2Js.length);
          await Promise.all(
            Array.from({ length: v2Workers }, async () => {
              while (v2Idx < v2Js.length && !isPastMatchDeadline()) {
                if (detailReqIdRef.current !== reqId) return;
                const p = v2Js[v2Idx++];
                await searchPluginWithVariant(p, variant2, false);
              }
            })
          );
        };

        await Promise.all([runV2Native(), runV2Js()]);
      }

      pumpResolvers();
      while (activeResolverPromises.size > 0) {
        await Promise.all(Array.from(activeResolverPromises));
      }

      if (detailReqIdRef.current === reqId) {
        if (!resolvedSuccess && timedOutSeriesFallbacks.length > 0) {
          timedOutSeriesFallbacks.sort(
            (a, b) =>
              b.quality - a.quality ||
              (b.loaded.episodes?.length || 0) - (a.loaded.episodes?.length || 0)
          );
          for (const fb of timedOutSeriesFallbacks) {
            pushCuratedAltSource(fb.plugin, fb.match, fb.loaded);
            claimOrUpgradeWin(
              fb.candId,
              fb.plugin,
              fb.match,
              fb.prov,
              fb.merged,
              fb.quality
            );
          }
        }
        setLoadingLinks(false);
        setVerifyingAltSources(false);
        if (!resolvedSuccess) {
          setCuratedResolvingSource(false);
          setCuratedSourceMessage("Bu içerik mevcut kaynaklarda otomatik eşleştirilemedi.");
        }
      }
    },
    [
      cacheDetail,
      cacheLinks,
      cancelBackgroundSearch,
      checkProviderPlayableLinks,
      closeSearchHistory,
      detailPreviewEnabled,
      getOrLoadProvider,
      isTvLayout,
      loadLinksFast,
      loadTempRepoProviders,
      runnablePlugins,
      uninstalledRepoTargets
    ]
  );

  const handleRetryDetailLinks = useCallback(async () => {
    const activeData = detailDataRef.current;
    const prov = detailProviderRef.current;
    if (!activeData?.dataUrl || !prov || loadingLinks) return;

    const lReqId = ++linksReqIdRef.current;
    const targetPlugin =
      findPluginById(detailPluginIdRef.current) || activePlugin;
    if (!targetPlugin) return;

    clearStreamProbeCache();
    setDetailError("");
    setLinks([]);
    setLoadingLinks(true);
    try {
      let extracted: ExtractorLink[] = [];
      try {
        extracted = await loadLinksFast(
          targetPlugin,
          prov,
          activeData.dataUrl,
          activeData,
          undefined,
          lReqId,
          { autoPlay: true, skipCache: true }
        );
      } catch {
        extracted = [];
      }

      if (extracted.length > 0) {
        cacheLinks(`${targetPlugin.id}@@${activeData.dataUrl}`, extracted);
      }

      // Automatically fail over across ALL matched movie providers before giving up
      if (extracted.length === 0 && linksReqIdRef.current === lReqId) {
        const seenKeys = new Set<string>();
        const altMovieCandidates: UnifiedAltSourceEntry[] = [];
        for (const alt of [...detailAltSourcesRef.current, ...bundledCompatAltSourcesRef.current]) {
          if (!alt?.pluginId || !alt?.url || alt.pluginId === targetPlugin.id) continue;
          const k = `${alt.pluginId}@@${alt.url}`;
          if (seenKeys.has(k) || failedDetailSourceKeysRef.current.includes(k)) continue;
          seenKeys.add(k);
          altMovieCandidates.push(alt);
          if (altMovieCandidates.length >= 10) break;
        }

        let altIdx = 0;
        const workerCount = Math.min(3, altMovieCandidates.length);
        await Promise.all(
          Array.from({ length: workerCount }, async () => {
            while (
              altIdx < altMovieCandidates.length &&
              extracted.length === 0 &&
              linksReqIdRef.current === lReqId
            ) {
              const alt = altMovieCandidates[altIdx++];
              try {
                let altPlugin = findPluginById(alt.pluginId);
                if (!altPlugin) {
                  const baseId = alt.pluginId.split("::")[0];
                  for (const repo of repos) {
                    const match = (repo.plugins || []).find(p => p.id.split("::")[0] === baseId);
                    if (match) {
                      const loadedSubs = await withTimeout(
                        loadTempRepoProviders(match, repo, { timeoutMs: 4000 }),
                        4800
                      );
                      altPlugin = loadedSubs.find(p => p.id === alt.pluginId) || loadedSubs[0];
                      break;
                    }
                  }
                }
                if (!altPlugin || linksReqIdRef.current !== lReqId || extracted.length > 0) continue;
                const altProv = await withTimeout(getOrLoadProvider(altPlugin), 5000);
                const altDetailKey = `${altPlugin.id}@@${alt.url}`;
                const altLoaded =
                  detailCacheRef.current.get(altDetailKey) ||
                  (await withTimeout(altProv.load(alt.url, bridge), 5500));
                cacheDetail(altDetailKey, altLoaded);
                const altDataUrl = altLoaded.dataUrl || altLoaded.episodes?.[0]?.data;
                if (!altDataUrl || linksReqIdRef.current !== lReqId || extracted.length > 0) continue;
                const altLinks = await loadLinksFast(
                  altPlugin,
                  altProv,
                  altDataUrl,
                  altLoaded,
                  altLoaded.episodes?.[0],
                  lReqId,
                  { autoPlay: true, skipCache: true }
                );
                if (altLinks.length > 0 && extracted.length === 0) {
                  cacheLinks(`${altPlugin.id}@@${altDataUrl}`, altLinks);
                  extracted = altLinks;
                  detailPluginIdRef.current = altPlugin.id;
                  detailProviderRef.current = altProv;
                  detailPluginNameRef.current = altPlugin.name;
                  setDetailPluginName(altPlugin.name);
                  setDetailActiveSourceKey(`${altPlugin.id}@@${alt.url}`);
                  return;
                }
              } catch {
                // Try next matched movie provider silently
              }
            }
          })
        );
      }

      if (linksReqIdRef.current === lReqId) {
        setLinks(extracted);
        if (extracted.length === 0) {
          setDetailError("Bu içerik için uygun kaynak bulunamadı.");
        }
      }
    } catch (err) {
      if (linksReqIdRef.current === lReqId) {
        const msg = err instanceof Error ? err.message : "Akış bağlantıları alınamadı.";
        setDetailError(msg);
      }
    } finally {
      if (linksReqIdRef.current === lReqId) {
        setLoadingLinks(false);
      }
    }
  }, [
    activePlugin,
    bridge,
    cacheDetail,
    cacheLinks,
    findPluginById,
    getOrLoadProvider,
    loadLinksFast,
    loadTempRepoProviders,
    loadingLinks,
    repos
  ]);

  const handleSelectEpisode = useCallback(async (
    episode: EpisodeItem,
    resumeAtOverride?: number,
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
  ) => {
    const reqId = ++linksReqIdRef.current;
    const requestedPluginId =
      opts?.preferredPluginId && opts.preferredPluginId !== opts.skipPluginId
        ? opts.preferredPluginId
        : "";
    const requestedPluginUrl = opts?.preferredPluginUrl || "";
    const requestedRepoId = opts?.preferredRepoId || "";
    const requestedRepoUrl = opts?.preferredRepoUrl || "";
    const requestedRepoName = (opts?.preferredRepoName || "").trim().toLocaleLowerCase("tr-TR");
    const isStrictPin = Boolean(opts?.strictPin);

    let activePluginIdForCall = requestedPluginId || (isStrictPin ? "" : detailPluginIdRef.current);
    let activePluginNameForCall =
      (requestedPluginId && opts?.preferredPluginName) || (isStrictPin ? "" : detailPluginNameRef.current);
    let prov: CloudStreamJsProvider | null =
      !isStrictPin && (!requestedPluginId || requestedPluginId === detailPluginIdRef.current)
        ? detailProviderRef.current
        : requestedPluginId && requestedPluginId === detailPluginIdRef.current
          ? detailProviderRef.current
          : null;
    let resolvedPreferredPlugin: InstalledPlugin | undefined =
      findPluginById(activePluginIdForCall);

    if (!prov && (requestedPluginId || requestedPluginUrl)) {
      if (!resolvedPreferredPlugin) {
        const baseId = requestedPluginId ? requestedPluginId.split("::")[0] : "";
        const repoMatches = (r: CloudStreamRepo) =>
          (Boolean(requestedRepoId) && r.id === requestedRepoId) ||
          (Boolean(requestedRepoUrl) && r.url === requestedRepoUrl) ||
          (Boolean(requestedRepoName) && r.name.trim().toLocaleLowerCase("tr-TR") === requestedRepoName);
        const orderedRepos = [
          ...repos.filter(repoMatches),
          ...repos.filter(r => !repoMatches(r))
        ];
        for (const repo of orderedRepos) {
          const list = repo.plugins || [];
          const match =
            (requestedPluginUrl ? list.find(p => p.url === requestedPluginUrl) : undefined) ||
            (requestedPluginId ? list.find(p => p.id === requestedPluginId) : undefined) ||
            (baseId ? list.find(p => p.id.split("::")[0] === baseId) : undefined);
          if (match) {
            try {
              const loadedSubs = await withTimeout(
                loadTempRepoProviders(match, repo, { timeoutMs: 4500 }),
                5500
              );
              resolvedPreferredPlugin =
                (requestedPluginId ? loadedSubs.find(p => p.id === requestedPluginId) : undefined) ||
                (opts?.preferredPluginName
                  ? loadedSubs.find(
                      p =>
                        p.name.trim().toLocaleLowerCase("tr-TR") ===
                        opts.preferredPluginName!.trim().toLocaleLowerCase("tr-TR")
                    )
                  : undefined) ||
                loadedSubs[0];
            } catch {
              // Ignore temp load failure
            }
            if (resolvedPreferredPlugin) break;
          }
        }
      }
      if (linksReqIdRef.current !== reqId) return;
      if (resolvedPreferredPlugin) {
        try {
          prov = await withTimeout(getOrLoadProvider(resolvedPreferredPlugin), 6000);
          activePluginIdForCall = resolvedPreferredPlugin.id;
          activePluginNameForCall = resolvedPreferredPlugin.name;
        } catch {
          prov = null;
        }
      }
    }
    if (!prov && !isStrictPin) {
      prov = detailProviderRef.current;
      activePluginIdForCall = detailPluginIdRef.current;
      activePluginNameForCall = detailPluginNameRef.current;
      if (!prov && activePluginIdForCall) {
        const fallbackPlugin = findPluginById(activePluginIdForCall);
        if (fallbackPlugin) {
          try {
            prov = await withTimeout(getOrLoadProvider(fallbackPlugin), 6000);
            detailProviderRef.current = prov;
          } catch {
            prov = null;
          }
        }
      }
    }
    if (!prov) {
      const msg = `${opts?.preferredPluginName || activePluginNameForCall || "İzlenen eklenti"} bulunamadı veya yanıt vermedi.`;
      if (isStrictPin) {
        onResolveStreamFailed(msg);
      } else {
        setDetailError(msg);
      }
      return;
    }
    if (linksReqIdRef.current !== reqId) return;
    cancelBackgroundSearch();
    const linksKey = `${activePluginIdForCall || activePluginNameForCall}@@${episode.data}`;

    const rawActiveData = detailDataRef.current;
    const activeData: LoadResponse | undefined =
      rawActiveData && (!opts?.showTitle || rawActiveData.name === opts.showTitle) && (!isStrictPin || !opts?.seriesUrl || rawActiveData.url === opts.seriesUrl)
        ? rawActiveData
        : opts?.showTitle
          ? {
              name: opts.showTitle,
              url: opts.seriesUrl || episode.data,
              type: "TvSeries",
              posterUrl: opts.posterUrl,
              episodes: opts.episodes || [episode]
            }
          : rawActiveData || undefined;
    const epProg = activeData
      ? findEpisodeProgress(episodeProgress, activeData.name, episode)
      : null;
    const resumeAtSeconds =
      typeof opts?.resumeAtSeconds === "number"
        ? opts.resumeAtSeconds
        : typeof resumeAtOverride === "number"
          ? resumeAtOverride
          : epProg && !epProg.completed && epProg.positionSeconds > 5
            ? epProg.positionSeconds
            : 0;
    const preferredSourceRef =
      activePluginIdForCall || opts?.preferredServerName
        ? {
            pluginId: activePluginIdForCall || undefined,
            pluginName: activePluginNameForCall || undefined,
            serverName: opts?.preferredServerName
          }
        : undefined;

    setSelectedEpisodeName(episode.name);
    setDetailError("");

    const rawCached = linksCacheRef.current.get(linksKey);
    const appendAltEpisodeSourcesInBg = () => {
      if (isStrictPin || !activeData || !onAppendSources) return;
      const currentPluginId = detailPluginIdRef.current || "";
      const seenKeys = new Set<string>();
      activeEpisodeStreamRef.current = {
        reqId,
        currentPluginId,
        activeUrl: activeData.url,
        seenKeys
      };
      const isSingleEp = (activeData.episodes?.length || 0) === 1;
      const maxWorkers = adaptivePerfRef.current.tier === "low" ? 3 : 6;
      const pendingQueue: UnifiedAltSourceEntry[] = [];
      let activeWorkers = 0;

      const processSingleAlt = async (alt: UnifiedAltSourceEntry) => {
        try {
          let altPlugin = findPluginById(alt.pluginId);
          if (!altPlugin) {
            const baseId = alt.pluginId.split("::")[0];
            for (const repo of repos) {
              const match = (repo.plugins || []).find(p => p.id.split("::")[0] === baseId);
              if (match) {
                const loadedSubs = await withTimeout(
                  loadTempRepoProviders(match, repo, { timeoutMs: 4500, priority: "high" }),
                  5200
                );
                altPlugin = loadedSubs.find(p => p.id === alt.pluginId) || loadedSubs[0];
                break;
              }
            }
          }
          if (!altPlugin || linksReqIdRef.current !== reqId) return;
          const altProv = await withTimeout(getOrLoadProvider(altPlugin, "high"), 4200);
          const altDetailKey = `${altPlugin.id}@@${alt.url}`;
          const altLoaded =
            detailCacheRef.current.get(altDetailKey) ||
            (await withTimeout(altProv.load(alt.url, bridge), 4800));
          cacheDetail(altDetailKey, altLoaded);
          if (linksReqIdRef.current !== reqId) return;

          const epTargetType: ContentType | undefined =
            activeData.type === "Movie"
              ? "Movie"
              : activeData.type === "TvSeries" || activeData.type === "Anime"
                ? "TvSeries"
                : (activeData.episodes?.length || 0) > 1
                  ? "TvSeries"
                  : activeData.type;
          const epTargetYear = activeData.year ?? extractYearFromTitle(activeData.name);
          const epTargetTitles = [activeData.name, curatedTargetRef.current?.originalTitle];
          if (
            !isValidLoadedCandidate(
              epTargetTitles,
              epTargetType,
              epTargetYear,
              altLoaded,
              alt.name
            ).ok
          ) {
            return;
          }

          const eps = altLoaded.episodes || [];
          let matchedEp: EpisodeItem | undefined;
          if (typeof episode.season === "number" && typeof episode.episode === "number") {
            matchedEp = eps.find(
              e => e.season === episode.season && e.episode === episode.episode
            );
          }
          if (!matchedEp && typeof episode.episode === "number") {
            const tOk = episode.season === undefined || episode.season === 1;
            matchedEp = eps.find(
              e => e.episode === episode.episode && tOk && (e.season === undefined || e.season === 1)
            );
          }
          if (!matchedEp && episode.name.trim()) {
            const tn = episode.name.trim().toLowerCase();
            matchedEp = eps.find(e => e.name.trim().toLowerCase() === tn);
          }
          if (!matchedEp && isSingleEp && eps.length === 1) matchedEp = eps[0];
          const targetDataUrl = matchedEp?.data
            ? matchedEp.data
            : isSingleEp && altLoaded.dataUrl
              ? altLoaded.dataUrl
              : "";
          if (!targetDataUrl || linksReqIdRef.current !== reqId) return;

          const emitLinks = (rawList: ExtractorLink[]) => {
            if (linksReqIdRef.current !== reqId || rawList.length === 0) return;
            const eligible = rawList.filter(
              l => l?.url && !isStreamMarkedUnplayable(l.url) && !isUnsupportedProtocolUrl(l.url)
            );
            if (eligible.length === 0) return;
            const mapped = eligible.map((l, idx) => ({
              ...mapLinkToSource(
                { ...altLoaded, name: activeData.name },
                {
                  ...l,
                  pluginId: l.pluginId || altPlugin!.id,
                  pluginName: l.pluginName || altPlugin!.name,
                  pluginLanguage: l.pluginLanguage || altPlugin!.language
                },
                idx,
                matchedEp || episode,
                altPlugin!.name,
                resumeAtSeconds
              ),
              showTitle: activeData.name,
              season: episode.season ?? matchedEp?.season,
              episode: episode.episode ?? matchedEp?.episode,
              episodeName: episode.name || matchedEp?.name
            }));
            onAppendSourcesRef.current?.(mapped);
          };

          const altLinksKey = `${altPlugin.id}@@${targetDataUrl}`;
          const cachedAltLinks = linksCacheRef.current.get(altLinksKey);
          if (cachedAltLinks && cachedAltLinks.length > 0) {
            emitLinks(cachedAltLinks);
            return;
          }

          if (altPlugin.runtimeType === "cs3-dex" && hasNativeLinkStreaming()) {
            const streamed = await loadNativeLinksStream(
              altPlugin.id,
              targetDataUrl,
              link => emitLinks([link]),
              {
                priority: "high",
                isCancelled: () => linksReqIdRef.current !== reqId,
                execTimeoutMs: 6500
              }
            );
            if (streamed.length > 0) {
              const ranked = rankSourcesForPlayback(
                streamed.map(l => ({
                  ...l,
                  pluginId: l.pluginId || altPlugin!.id,
                  pluginName: l.pluginName || altPlugin!.name,
                  pluginLanguage: l.pluginLanguage || altPlugin!.language,
                  serverName: l.name || l.source
                })),
                preferredVideoLangRef.current
              );
              cacheLinks(altLinksKey, ranked);
              emitLinks(ranked);
            }
          } else {
            const raw = await withTimeout(altProv.loadLinks(targetDataUrl, bridge), 5500);
            if (raw.length > 0) {
              const ranked = rankSourcesForPlayback(
                raw.map(l => ({
                  ...l,
                  pluginId: l.pluginId || altPlugin!.id,
                  pluginName: l.pluginName || altPlugin!.name,
                  pluginLanguage: l.pluginLanguage || altPlugin!.language,
                  serverName: l.name || l.source
                })),
                preferredVideoLangRef.current
              );
              cacheLinks(altLinksKey, ranked);
              emitLinks(ranked);
            }
          }
        } catch {
          // Alternate source enrichment is strictly best-effort
        }
      };

      const pumpQueue = () => {
        while (
          activeWorkers < maxWorkers &&
          pendingQueue.length > 0 &&
          linksReqIdRef.current === reqId
        ) {
          const next = pendingQueue.shift()!;
          activeWorkers += 1;
          void processSingleAlt(next).finally(() => {
            activeWorkers -= 1;
            pumpQueue();
          });
        }
      };

      const enqueueAlt = (alt: UnifiedAltSourceEntry) => {
        if (linksReqIdRef.current !== reqId) return;
        if (!alt?.pluginId || !alt?.url) return;
        if (alt.pluginId === currentPluginId && alt.url === activeData.url) return;
        if (alt.type === "Live") return;
        const k = `${alt.pluginId}@@${alt.url}`;
        if (seenKeys.has(k) || failedDetailSourceKeysRef.current.includes(k)) return;
        seenKeys.add(k);
        pendingQueue.push(alt);
        pumpQueue();
      };

      streamAltEpisodeToPlayerRef.current = enqueueAlt;

      for (const alt of detailAltSourcesRef.current) enqueueAlt(alt);
      for (const alt of bundledCompatAltSourcesRef.current) enqueueAlt(alt);
      for (const rec of getResolvedSourcesForTitle(
        [activeData.name, curatedTargetRef.current?.originalTitle],
        "TvSeries"
      )) {
        enqueueAlt({
          pluginId: rec.pluginId,
          pluginName: rec.pluginName,
          repoName: "",
          url: rec.url,
          type: rec.type,
          name: rec.name,
          year: rec.year
        });
      }
    };

    const cached = rawCached?.filter(
      l => !isStreamMarkedUnplayable(l.url) && !isUnsupportedProtocolUrl(l.url)
    );
    if (cached && cached.length > 0) {
      setLinks(cached);
      setLoadingLinks(false);
      if (activeData) {
        buildAndPlayRankedLinks(
          activeData,
          cached,
          episode,
          activePluginNameForCall,
          resumeAtSeconds,
          preferredSourceRef
        );
        appendAltEpisodeSourcesInBg();
      }
      return;
    }

    // Open player immediately with "Kaynak aranıyor…" status!
    if (detailVisibleRef.current) reopenDetailAfterPlayerRef.current = true;
    setDetailVisible(false);
    const badge =
      typeof episode.season === "number" || typeof episode.episode === "number"
        ? `${typeof episode.season === "number" ? `S${episode.season} ` : ""}${typeof episode.episode === "number" ? `B${episode.episode}` : ""}`.trim()
        : "";
    const pinnedPluginMeta =
      resolvedPreferredPlugin || findPluginById(activePluginIdForCall);
    onStartResolvingStream({
      id: `${linksKey}`,
      title: activeData
        ? `${activeData.name} • ${badge ? `${badge} ` : ""}${episode.name}`
        : episode.name,
      subtitle: activePluginNameForCall,
      isLive: activeData?.type === "Live",
      posterUrl: activeData?.posterUrl,
      statusHint: activePluginNameForCall
        ? `${activePluginNameForCall} üzerinden bölüm yükleniyor…`
        : "Bölüm için kaynak aranıyor…",
      showTitle: activeData?.name,
      season: episode.season,
      episode: episode.episode,
      episodeName: episode.name,
      episodeData: episode.data,
      pluginId: activePluginIdForCall || pinnedPluginMeta?.id || undefined,
      pluginName: activePluginNameForCall || pinnedPluginMeta?.name || undefined,
      pluginLanguage: pinnedPluginMeta?.language,
      pluginUrl: pinnedPluginMeta?.url || opts?.preferredPluginUrl || undefined,
      repoId: pinnedPluginMeta?.repoId || opts?.preferredRepoId || undefined,
      repoName: pinnedPluginMeta?.repoName || opts?.preferredRepoName || undefined,
      repoUrl: pinnedPluginMeta?.repoUrl || opts?.preferredRepoUrl || undefined,
      seriesUrl: opts?.seriesUrl || activeData?.url || undefined,
      episodes: activeData?.episodes,
      resumeAtSeconds: resumeAtSeconds > 5 ? resumeAtSeconds : undefined
    });
    appendAltEpisodeSourcesInBg();

    setLinks([]);
    setLoadingLinks(true);
    try {
      const targetPlugin =
        resolvedPreferredPlugin || findPluginById(activePluginIdForCall) || null;
      let extracted: ExtractorLink[] = [];
      try {
        extracted = activeData
          ? await loadLinksFast(
              targetPlugin,
              prov,
              episode.data,
              activeData,
              episode,
              reqId,
              { autoPlay: true, resumeAtSeconds, skipCache: true }
            )
          : await prov.loadLinks(episode.data, bridge);
      } catch {
        // Primary provider failed/threw — fall through cleanly to all matched alternate providers!
        extracted = [];
      }

      if (extracted.length > 0) {
        cacheLinks(linksKey, extracted);
      }

      // If the active provider threw or returned 0 playable links, automatically fail over
      // across ALL matched detail providers (detailAltSources + bundledCompatAltSources) in parallel,
      // then search up to 8 fast healthy installed plugins.
      if (!isStrictPin && extracted.length === 0 && linksReqIdRef.current === reqId && activeData) {
        const currentPluginId = activePluginIdForCall;
        const triedAltPluginIds = new Set<string>(
          [currentPluginId, opts?.skipPluginId].filter((v): v is string => Boolean(v))
        );

        const isSingleEpWrapper = (activeData.episodes?.length || 0) === 1;
        const parseEpNumbers = (ep: EpisodeItem): { season?: number; episode?: number } => {
          let sNum = typeof ep.season === "number" && ep.season > 0 ? ep.season : undefined;
          let eNum = typeof ep.episode === "number" && ep.episode > 0 ? ep.episode : undefined;
          const n = String(ep.name || "");
          if (sNum === undefined || eNum === undefined) {
            const se = n.match(/\bS0*(\d{1,2})\s*[.\-_xX ]?\s*E0*(\d{1,3})\b/i);
            if (se) {
              if (sNum === undefined) sNum = Number(se[1]);
              if (eNum === undefined) eNum = Number(se[2]);
            }
          }
          if (sNum === undefined) {
            const sm = n.match(/\b0*(\d{1,2})\s*\.?\s*(?:sezon|season)\b/i);
            if (sm) sNum = Number(sm[1]);
          }
          if (eNum === undefined) {
            const em =
              n.match(/\b0*(\d{1,3})\s*\.?\s*(?:b[öo]l[üu]m|episode|ep\.?)\b/i) ||
              n.match(/\b(?:b[öo]l[üu]m|episode|ep\.?)\s*#?\s*0*(\d{1,3})\b/i) ||
              n.match(/^\s*0*(\d{1,3})\s*[.\-)\]]/);
            if (em) eNum = Number(em[1]);
          }
          return { season: sNum, episode: eNum };
        };
        const targetNums = parseEpNumbers(episode);
        const targetEpIndex = (activeData.episodes || []).findIndex(
          e => e.data === episode.data || (e.season === episode.season && e.episode === episode.episode && e.name === episode.name)
        );

        const matchEpisodeInLoaded = (altLoaded: LoadResponse): EpisodeItem | undefined => {
          const eps = altLoaded.episodes;
          if (!eps || eps.length === 0) return undefined;
          // 1. Exact season + episode match (including parsed from title)
          if (typeof targetNums.season === "number" && typeof targetNums.episode === "number") {
            const exact = eps.find(e => {
              const p = parseEpNumbers(e);
              return p.season === targetNums.season && p.episode === targetNums.episode;
            });
            if (exact) return exact;
          }
          // 2. Match episode number when either side omits season (or S1 default)
          if (typeof targetNums.episode === "number") {
            const targetSeasonMissingOrOne =
              targetNums.season === undefined || targetNums.season === 1;
            const loose = eps.find(e => {
              const p = parseEpNumbers(e);
              if (p.episode !== targetNums.episode) return false;
              const altSeasonMissingOrOne = p.season === undefined || p.season === 1;
              return targetSeasonMissingOrOne && altSeasonMissingOrOne;
            });
            if (loose) return loose;
          }
          // 3. Normalized episode name match
          const targetName = episode.name.trim().toLowerCase();
          if (targetName) {
            const byName = eps.find(e => e.name.trim().toLowerCase() === targetName);
            if (byName) return byName;
          }
          // 4. Fallback to matching ordinal index when episode numbers weren't provided
          if (targetEpIndex >= 0 && targetEpIndex < eps.length && targetNums.season === undefined) {
            return eps[targetEpIndex];
          }
          // 5. Single-episode movie wrapper fallback
          if (isSingleEpWrapper && eps.length === 1) return eps[0];
          return undefined;
        };

        const tryAltEpisodeFromUrl = async (
          altPlugin: InstalledPlugin,
          altUrl: string,
          fallbackName?: string,
          alreadyMatchedInDetail = false
        ): Promise<boolean> => {
          if (linksReqIdRef.current !== reqId || extracted.length > 0) return false;
          try {
            const altProv = await withTimeout(getOrLoadProvider(altPlugin), 5000);
            const altDetailKey = `${altPlugin.id}@@${altUrl}`;
            const altLoaded =
              detailCacheRef.current.get(altDetailKey) ||
              (await withTimeout(altProv.load(altUrl, bridge), 5500));
            cacheDetail(altDetailKey, altLoaded);
            if (linksReqIdRef.current !== reqId || extracted.length > 0) return false;

            if (!alreadyMatchedInDetail) {
              const epTargetType: ContentType | undefined =
                activeData.type === "Movie"
                  ? "Movie"
                  : activeData.type === "TvSeries" || activeData.type === "Anime"
                    ? "TvSeries"
                    : !isSingleEpWrapper
                      ? "TvSeries"
                      : activeData.type;
              const epTargetYear = activeData.year ?? extractYearFromTitle(activeData.name);
              const epTargetTitles = [activeData.name, curatedTargetRef.current?.originalTitle];
              if (
                !isValidLoadedCandidate(
                  epTargetTitles,
                  epTargetType,
                  epTargetYear,
                  altLoaded,
                  fallbackName
                ).ok
              ) {
                return false;
              }
            }

            const matchedEp = matchEpisodeInLoaded(altLoaded);
            const targetDataUrl = matchedEp?.data
              ? matchedEp.data
              : isSingleEpWrapper && altLoaded.dataUrl
                ? altLoaded.dataUrl
                : !altLoaded.episodes?.length && altLoaded.dataUrl
                  ? altLoaded.dataUrl
                  : "";
            if (!targetDataUrl) return false;

            const altExtracted = await loadLinksFast(
              altPlugin,
              altProv,
              targetDataUrl,
              altLoaded,
              matchedEp,
              reqId,
              { autoPlay: true, resumeAtSeconds, skipCache: true }
            );
            if (altExtracted.length > 0 && extracted.length === 0) {
              cacheLinks(`${altPlugin.id}@@${targetDataUrl}`, altExtracted);
              extracted = altExtracted;
              // Promote the working provider so subsequent episodes open from it directly!
              detailPluginIdRef.current = altPlugin.id;
              detailProviderRef.current = altProv;
              detailPluginNameRef.current = altPlugin.name;
              setDetailPluginName(altPlugin.name);
              setDetailActiveSourceKey(`${altPlugin.id}@@${altUrl}`);
              cancelNativeRequestsByPrefix(`cs-ep-${reqId}-`);
              return true;
            }
          } catch {
            // Try next backup provider silently
          }
          return false;
        };

        // Merge ALL matched providers visible on the detail screen (detailAltSources + bundledCompatAltSources)
        const seenAltCandKeys = new Set<string>();
        const altCandidates: UnifiedAltSourceEntry[] = [];
        for (const alt of [...detailAltSourcesRef.current, ...bundledCompatAltSourcesRef.current]) {
          if (!alt?.pluginId || !alt?.url) continue;
          if (alt.pluginId === currentPluginId || triedAltPluginIds.has(alt.pluginId)) continue;
          const k = `${alt.pluginId}@@${alt.url}`;
          if (seenAltCandKeys.has(k) || failedDetailSourceKeysRef.current.includes(k)) continue;
          seenAltCandKeys.add(k);
          altCandidates.push(alt);
          if (altCandidates.length >= 12) break;
        }

        if (altCandidates.length > 0) {
          onStartResolvingStream({
            id: `${linksKey}`,
            title: activeData
              ? `${activeData.name} • ${badge ? `${badge} ` : ""}${episode.name}`
              : episode.name,
            subtitle: `${altCandidates.length} alternatif sağlayıcı deneniyor…`,
            isLive: false,
            posterUrl: episode.posterUrl || activeData.posterUrl,
            statusHint: `Diğer sağlayıcılarda bölüm aranıyor (${altCandidates.length})…`,
            showTitle: activeData.name,
            season: episode.season,
            episode: episode.episode,
            episodeName: episode.name,
            episodeData: episode.data,
            episodes: activeData.episodes,
            resumeAtSeconds: resumeAtSeconds > 5 ? resumeAtSeconds : undefined
          });
        }

        // Try matched providers in parallel waves of 3 so working sources start in 1-2s!
        let altIdx = 0;
        const altWorkerCount = Math.min(3, altCandidates.length);
        await Promise.all(
          Array.from({ length: altWorkerCount }, async () => {
            while (
              altIdx < altCandidates.length &&
              extracted.length === 0 &&
              linksReqIdRef.current === reqId
            ) {
              const alt = altCandidates[altIdx++];
              try {
                let altPlugin = findPluginById(alt.pluginId);
                if (!altPlugin) {
                  const baseId = alt.pluginId.split("::")[0];
                  for (const repo of repos) {
                    const match = (repo.plugins || []).find(p => p.id.split("::")[0] === baseId);
                    if (match) {
                      const loadedSubs = await withTimeout(
                        loadTempRepoProviders(match, repo, { timeoutMs: 4000 }),
                        4800
                      );
                      altPlugin = loadedSubs.find(p => p.id === alt.pluginId) || loadedSubs[0];
                      break;
                    }
                  }
                }
                if (!altPlugin || linksReqIdRef.current !== reqId || extracted.length > 0) continue;
                triedAltPluginIds.add(altPlugin.id);
                const ok = await tryAltEpisodeFromUrl(altPlugin, alt.url, alt.name, true);
                if (ok) return;
              } catch {
                // Try next matched provider silently
              }
            }
          })
        );

        // Parallel live backup fallback across up to 8 fastest healthy VOD plugins
        if (extracted.length === 0 && linksReqIdRef.current === reqId) {
          const rootQueries = buildSearchRootQueries(
            activeData.name,
            curatedTargetRef.current?.originalTitle
          );
          const backupPool = filterPluginsByVideoLang(
            runnablePlugins.filter(p => {
              if (triedAltPluginIds.has(p.id) || isInstallerOrMetaPlugin(p)) return false;
              if ((pluginFailCountRef.current.get(p.id) || 0) >= 6) return false;
              const cats = classifyPluginCategories(p);
              if (cats.includes("live") && cats.length === 1) return false;
              if (cats.includes("sports") && cats.length === 1) return false;
              return true;
            }),
            p => p,
            preferredVideoLangRef.current
          )
            .sort((a, b) => {
              const score = (x: InstalledPlugin) => {
                let sc = scorePluginVideoLanguage(x, preferredVideoLangRef.current);
                if (providerCacheRef.current.has(`${x.id}@@${x.url}`)) sc += 45;
                if (x.runtimeType === "js-provider") sc += 15;
                const lat = pluginLatencyRef.current.get(x.id);
                if (typeof lat === "number") {
                  if (lat < 900) sc += 25;
                  else if (lat >= 3200) sc -= 35;
                }
                return sc;
              };
              return score(b) - score(a);
            })
            .slice(0, 8);

          if (backupPool.length > 0 && rootQueries.length > 0) {
            onStartResolvingStream({
              id: `${currentPluginId}-${episode.data}`,
              title: activeData.name,
              subtitle: "Alternatif kaynak aranıyor…",
              isLive: false,
              posterUrl: episode.posterUrl || activeData.posterUrl,
              statusHint: "Bu bölüm için alternatif kaynak deneniyor…",
              showTitle: activeData.name,
              season: episode.season,
              episode: episode.episode,
              episodeName: episode.name,
              episodeData: episode.data,
              episodes: activeData.episodes,
              resumeAtSeconds: resumeAtSeconds > 5 ? resumeAtSeconds : undefined
            });
            await Promise.all(
              backupPool.map(async bp => {
                if (linksReqIdRef.current !== reqId || extracted.length > 0) return;
                triedAltPluginIds.add(bp.id);
                try {
                  const prov = await withTimeout(getOrLoadProvider(bp), 2600);
                  for (const q of rootQueries) {
                    if (linksReqIdRef.current !== reqId || extracted.length > 0) return;
                    const nativeReqId =
                      bp.runtimeType === "cs3-dex" && hasNativeCancellableSearch()
                        ? `cs-ep-${reqId}-${bp.id}-${Math.random().toString(36).slice(2, 6)}`
                        : "";
                    const res = await withTimeout(
                      nativeReqId
                        ? searchNativeCancellable(bp.id, q, nativeReqId)
                        : prov.search(q, bridge),
                      2800
                    );
                    if (linksReqIdRef.current !== reqId || extracted.length > 0) return;
                    const targetYearForBackup =
                      activeData.year ?? extractYearFromTitle(activeData.name);
                    const targetTypeForBackup =
                      activeData.type === "Movie"
                        ? "Movie"
                        : activeData.type === "TvSeries" || activeData.type === "Anime"
                          ? "TvSeries"
                          : !isSingleEpWrapper
                            ? "TvSeries"
                            : activeData.type;
                    const hit = (res || []).find(c => {
                      if (!c?.url || !c?.name || c.type === "Live") return false;
                      if (targetTypeForBackup === "TvSeries" && c.type === "Movie") return false;
                      if (
                        targetTypeForBackup === "Movie" &&
                        (c.type === "TvSeries" || c.type === "Anime")
                      ) {
                        return false;
                      }
                      const cEffYear = c.year ?? extractYearFromTitle(c.name);
                      if (
                        targetYearForBackup &&
                        cEffYear &&
                        Math.abs(targetYearForBackup - cEffYear) >= 3
                      ) {
                        return false;
                      }
                      return matchesFlexibleTitle(
                        [activeData.name, curatedTargetRef.current?.originalTitle],
                        c.name,
                        {
                          targetType: targetTypeForBackup,
                          targetYear: targetYearForBackup,
                          candYear: cEffYear
                        }
                      );
                    });
                    if (!hit) continue;
                    const ok = await tryAltEpisodeFromUrl(bp, hit.url, hit.name);
                    if (ok) return;
                  }
                } catch {
                  // Continue to other backup plugins silently
                }
              })
            );
            cancelNativeRequestsByPrefix(`cs-ep-${reqId}-`);
          }
        }
      }

      if (linksReqIdRef.current !== reqId) return;
      setLinks(extracted);
      if (extracted.length === 0) {
        onResolveStreamFailed("Bu bölüm için oynatılabilir kaynak bulunamadı.");
      } else if (activeEpisodeStreamRef.current?.reqId !== reqId) {
        appendAltEpisodeSourcesInBg();
      }
    } catch (err) {
      if (linksReqIdRef.current === reqId) {
        const msg = err instanceof Error ? err.message : "Akış bağlantıları alınamadı.";
        setDetailError(msg);
        onResolveStreamFailed(msg);
      }
    } finally {
      if (linksReqIdRef.current === reqId) {
        setLoadingLinks(false);
      }
    }
  }, [
    buildAndPlayRankedLinks,
    cacheDetail,
    cacheLinks,
    cancelBackgroundSearch,
    episodeProgress,
    findPluginById,
    getOrLoadProvider,
    loadLinksFast,
    loadTempRepoProviders,
    mapLinkToSource,
    onAppendSources,
    onResolveStreamFailed,
    onStartResolvingStream,
    repos,
    runnablePlugins
  ]);

  useEffect(() => {
    onRegisterEpisodeLoader?.((ep, opts) => {
      void handleSelectEpisode(ep, opts?.resumeAtSeconds ?? 0, opts);
    });
  }, [handleSelectEpisode, onRegisterEpisodeLoader]);

  const searchHistoryOpenRef = useRef(searchHistoryOpen);
  searchHistoryOpenRef.current = searchHistoryOpen;
  const searchResultsRef = useRef(searchResults);
  searchResultsRef.current = searchResults;
  const clearSearchRef = useRef(clearSearch);
  clearSearchRef.current = clearSearch;

  useEffect(() => {
    if (!onRegisterBackHandler) return;
    onRegisterBackHandler(() => {
      if (searchHistoryOpenRef.current) {
        closeSearchHistory();
        return true;
      }
      if (searchResultsRef.current !== null) {
        clearSearchRef.current();
        return true;
      }
      return false;
    });
    return () => {
      onRegisterBackHandler(null);
    };
  }, [closeSearchHistory, onRegisterBackHandler]);

  const streamRemainingMovieAltsToPlayer = useCallback(
    (movieData: LoadResponse, resumeAt: number, alreadyLoadedPluginIds?: Set<string>) => {
      if (!onAppendSources || movieData.type === "Live") return;
      if (movieData.episodes && movieData.episodes.length > 0) return;

      const streamReqId = ++movieStreamReqIdRef.current;
      activeMovieStreamTitleRef.current = movieData.name;
      activeMovieStreamResumeAtRef.current = resumeAt;
      activeMovieStreamDataRef.current = movieData;
      streamedMovieAltKeysRef.current = new Set<string>();

      const primaryPluginId = detailPluginIdRef.current || "";
      const failedPluginIds = new Set(
        failedDetailSourceKeysRef.current
          .map(k => k.split("@@")[0])
          .filter(Boolean)
      );
      const candidatesMap = new Map<string, UnifiedAltSourceEntry>();
      for (const entry of [
        ...detailAltSourcesRef.current,
        ...bundledCompatAltSourcesRef.current
      ]) {
        if (!entry?.pluginId || !entry?.url) continue;
        if (entry.pluginId === primaryPluginId && entry.url === movieData.url) continue;
        if (alreadyLoadedPluginIds?.has(entry.pluginId)) continue;
        if (failedPluginIds.has(entry.pluginId)) continue;
        if (entry.type === "TvSeries" || entry.type === "Anime" || entry.type === "Live") continue;
        const k = `${entry.pluginId}@@${entry.url}`;
        if (candidatesMap.has(k) || failedDetailSourceKeysRef.current.includes(k)) continue;
        candidatesMap.set(k, entry);
      }
      for (const rec of getResolvedSourcesForTitle(
        [movieData.name, curatedTargetRef.current?.originalTitle],
        "Movie"
      )) {
        if (!rec?.pluginId || !rec?.url) continue;
        if (rec.pluginId === primaryPluginId && rec.url === movieData.url) continue;
        if (alreadyLoadedPluginIds?.has(rec.pluginId)) continue;
        if (failedPluginIds.has(rec.pluginId)) continue;
        const k = `${rec.pluginId}@@${rec.url}`;
        if (candidatesMap.has(k) || failedDetailSourceKeysRef.current.includes(k)) continue;
        candidatesMap.set(k, {
          pluginId: rec.pluginId,
          pluginName: rec.pluginName,
          repoName: "",
          url: rec.url,
          type: rec.type,
          name: rec.name,
          year: rec.year
        });
      }

      const candidates = Array.from(candidatesMap.values());
      if (candidates.length === 0) return;

      const targetYear = movieData.year ?? extractYearFromTitle(movieData.name);
      const maxWorkers = adaptivePerfRef.current.tier === "low" ? 3 : 6;
      let cursor = 0;

      void Promise.all(
        Array.from({ length: Math.min(maxWorkers, candidates.length) }, async () => {
          while (cursor < candidates.length && movieStreamReqIdRef.current === streamReqId) {
            const alt = candidates[cursor++];
            const altKey = `${alt.pluginId}@@${alt.url}`;
            if (streamedMovieAltKeysRef.current.has(altKey)) continue;
            streamedMovieAltKeysRef.current.add(altKey);

            try {
              let altPlugin = findPluginById(alt.pluginId);
              if (!altPlugin) {
                const baseId = alt.pluginId.split("::")[0];
                for (const repo of repos) {
                  const match = (repo.plugins || []).find(p => p.id.split("::")[0] === baseId);
                  if (match) {
                    const loadedSubs = await withTimeout(
                      loadTempRepoProviders(match, repo, { timeoutMs: 4500, priority: "high" }),
                      5200
                    );
                    altPlugin =
                      loadedSubs.find(p => p.id === alt.pluginId) || loadedSubs[0];
                    break;
                  }
                }
              }
              if (!altPlugin || movieStreamReqIdRef.current !== streamReqId) continue;

              const altProv = await withTimeout(getOrLoadProvider(altPlugin, "high"), 4200);
              const altDetailKey = `${altPlugin.id}@@${alt.url}`;
              const altLoaded =
                detailCacheRef.current.get(altDetailKey) ||
                (await withTimeout(altProv.load(alt.url, bridge), 4800));
              cacheDetail(altDetailKey, altLoaded);
              if (movieStreamReqIdRef.current !== streamReqId) return;

              if (
                (altLoaded.episodes && altLoaded.episodes.length > 0) ||
                altLoaded.type === "TvSeries" ||
                altLoaded.type === "Anime" ||
                !altLoaded.dataUrl
              ) {
                continue;
              }
              const altEffYear =
                altLoaded.year ?? extractYearFromTitle(altLoaded.name) ?? extractYearFromTitle(alt.name);
              if (targetYear && altEffYear && Math.abs(targetYear - altEffYear) >= 3) {
                continue;
              }

              const altLinksKey = `${altPlugin.id}@@${altLoaded.dataUrl}`;
              const cached = linksCacheRef.current.get(altLinksKey)?.filter(
                l => !isStreamMarkedUnplayable(l.url) && !isUnsupportedProtocolUrl(l.url)
              );
              const emitLinks = (found: ExtractorLink[]) => {
                if (movieStreamReqIdRef.current !== streamReqId || found.length === 0) return;
                const mapped = found
                  .filter(l => l?.url && !isStreamMarkedUnplayable(l.url) && !isUnsupportedProtocolUrl(l.url))
                  .map((l, idx) =>
                    mapLinkToSource(
                      movieData,
                      {
                        ...l,
                        pluginId: l.pluginId || altPlugin!.id,
                        pluginName: l.pluginName || altPlugin!.name,
                        pluginLanguage: l.pluginLanguage || altPlugin!.language
                      },
                      idx,
                      undefined,
                      altPlugin!.name,
                      resumeAt
                    )
                  );
                if (mapped.length > 0) {
                  onAppendSourcesRef.current?.(mapped);
                }
              };

              if (cached && cached.length > 0) {
                emitLinks(cached);
                continue;
              }

              if (altPlugin.runtimeType === "cs3-dex" && hasNativeLinkStreaming()) {
                const streamed = await loadNativeLinksStream(
                  altPlugin.id,
                  altLoaded.dataUrl,
                  link => emitLinks([link]),
                  {
                    priority: "high",
                    isCancelled: () => movieStreamReqIdRef.current !== streamReqId,
                    execTimeoutMs: 6500
                  }
                );
                if (streamed.length > 0) {
                  cacheLinks(altLinksKey, streamed);
                  emitLinks(streamed);
                }
              } else {
                const raw = await withTimeout(altProv.loadLinks(altLoaded.dataUrl, bridge), 6500);
                if (raw.length > 0) {
                  cacheLinks(altLinksKey, raw);
                  emitLinks(raw);
                }
              }
            } catch {
              // Best-effort background movie source enrichment
            }
          }
        })
      );
    },
    [
      cacheDetail,
      cacheLinks,
      findPluginById,
      getOrLoadProvider,
      isTvLayout,
      loadTempRepoProviders,
      mapLinkToSource,
      onAppendSources,
      repos
    ]
  );

  function playExtractorLink(link: ExtractorLink) {
    if (!detailData) return;
    cancelBackgroundSearch();
    const matchedEp =
      selectedEpisodeName && detailData.episodes
        ? detailData.episodes.find(e => e.name === selectedEpisodeName)
        : undefined;
    const movieResume = !matchedEp
      ? findMovieResumeEntry(watchHistory, detailData.name)
      : null;
    const epResume = matchedEp
      ? findEpisodeProgress(episodeProgress, detailData.name, matchedEp)
      : null;
    const resumeAt = movieResume
      ? movieResume.positionSeconds
      : epResume && !epResume.completed && epResume.positionSeconds > 5
        ? epResume.positionSeconds
        : 0;
    const failedPluginIds = new Set(
      failedDetailSourceKeysRef.current.map(k => k.split("@@")[0]).filter(Boolean)
    );
    const playableLinks = links.filter(
      l =>
        !isStreamMarkedUnplayable(l.url) &&
        !isUnsupportedProtocolUrl(l.url) &&
        !(l.pluginId && failedPluginIds.has(l.pluginId))
    );
    if (playableLinks.length === 0) return;
    const mappedSources = playableLinks.map((l, idx) =>
      mapLinkToSource(detailData, l, idx, matchedEp, detailPluginName, resumeAt)
    );
    const chosen = mappedSources.find(s => s.url === link.url) || mappedSources[0];
    if (!chosen) return;
    const orderedFallbacks = rankSourcesForPlayback(
      mappedSources.filter(s => s.url !== chosen.url),
      preferredVideoLangRef.current
    );
    const alreadyLoadedPluginIds = new Set(
      playableLinks.map(l => l.pluginId).filter((id): id is string => Boolean(id))
    );
    if (detailPluginIdRef.current) {
      alreadyLoadedPluginIds.add(detailPluginIdRef.current);
    }
    if (detailVisibleRef.current) reopenDetailAfterPlayerRef.current = true;
    setDetailVisible(false);
    onPlayStream(chosen, [chosen, ...orderedFallbacks], detailData.episodes);
    if (!matchedEp && detailData.type !== "Live") {
      streamRemainingMovieAltsToPlayer(detailData, resumeAt, alreadyLoadedPluginIds);
    }
  }

  function handlePlayDetailPrimary(smartTarget?: {
    episode?: EpisodeItem;
    resumeAtSeconds?: number;
  }) {
    if (!detailData) return;
    cancelBackgroundSearch();
    if (detailData.episodes && detailData.episodes.length > 0) {
      const targetEp =
        smartTarget?.episode || filteredEpisodes[0] || detailData.episodes[0];
      if (targetEp) {
        void handleSelectEpisode(targetEp, smartTarget?.resumeAtSeconds);
      }
      return;
    }
    const failedPluginIds = new Set(
      failedDetailSourceKeysRef.current.map(k => k.split("@@")[0]).filter(Boolean)
    );
    const playableLinks = links.filter(
      l =>
        !isStreamMarkedUnplayable(l.url) &&
        !isUnsupportedProtocolUrl(l.url) &&
        !(l.pluginId && failedPluginIds.has(l.pluginId))
    );
    if (playableLinks.length > 0) {
      const movieResume = findMovieResumeEntry(watchHistory, detailData.name);
      const resumeAt =
        typeof smartTarget?.resumeAtSeconds === "number"
          ? smartTarget.resumeAtSeconds
          : movieResume?.positionSeconds ?? 0;
      const mapped = playableLinks.map((l, idx) =>
        mapLinkToSource(detailData, l, idx, undefined, detailPluginName, resumeAt)
      );
      const ranked = rankSourcesForPlayback(mapped, preferredVideoLangRef.current);
      if (ranked.length > 0) {
        const alreadyLoadedPluginIds = new Set(
          playableLinks.map(l => l.pluginId).filter((id): id is string => Boolean(id))
        );
        if (detailPluginIdRef.current) {
          alreadyLoadedPluginIds.add(detailPluginIdRef.current);
        }
        if (detailVisibleRef.current) reopenDetailAfterPlayerRef.current = true;
        setDetailVisible(false);
        onPlayStream(ranked[0], ranked, undefined);
        streamRemainingMovieAltsToPlayer(detailData, resumeAt, alreadyLoadedPluginIds);
      }
      return;
    }
    if (!loadingLinks && !loadingDetail && detailData.dataUrl) {
      void handleRetryDetailLinks();
      return;
    }
    if (loadingLinks || loadingDetail) {
      setDetailError("Kaynak bağlantısı hazırlanıyor, lütfen birkaç saniye bekleyin…");
      return;
    }
    if (!curatedResolvingSource && curatedTargetRef.current) {
      void openCuratedDetail(curatedTargetRef.current);
    }
  }

  function handleToggleDetailWatchlist() {
    if (!detailData || !onToggleWatchlist) return;
    const pid = detailPluginIdRef.current || activePlugin?.id;
    if (!pid) return;
    onToggleWatchlist({
      url: detailData.url,
      name: detailData.name,
      type: detailData.type,
      pluginId: pid,
      pluginName: detailPluginName || activePlugin?.name || "",
      posterUrl: detailData.posterUrl,
      posterHeaders: detailData.posterHeaders,
      year: detailData.year,
      rating: detailData.rating
    });
  }

  function handleSwitchDetailProvider(entry: UnifiedAltSourceEntry) {
    if (!detailData) return;
    const key = `${entry.pluginId}@@${entry.url}`;
    if (key === detailActiveSourceKey && !failedDetailSourceKeys.includes(key)) return;
    userSwitchedDetailProviderRef.current = true;
    void openItemDetail(
      {
        name: detailData.name,
        url: entry.url,
        type: entry.type || detailData.type,
        posterUrl: entry.posterUrl || detailData.posterUrl,
        posterHeaders: entry.posterHeaders || detailData.posterHeaders,
        year: entry.year || detailData.year,
        rating: entry.rating || detailData.rating,
        quality: entry.quality,
        pluginId: entry.pluginId,
        pluginName: entry.pluginName,
        pluginLanguage: entry.pluginLanguage,
        repoName: entry.repoName,
        pluginTvTypes: entry.pluginTvTypes,
        altSources: (() => {
          const seen = new Set<string>();
          const merged: UnifiedAltSourceEntry[] = [];
          for (const e of [...detailAltSourcesRef.current, ...bundledCompatAltSourcesRef.current]) {
            const k = `${e.pluginId}@@${e.url}`;
            if (!e.pluginId || !e.url || seen.has(k)) continue;
            if (failedDetailSourceKeysRef.current.includes(k)) continue;
            seen.add(k);
            merged.push(e);
          }
          return merged;
        })()
      },
      true
    );
  }

  function closeDetailModal() {
    detailReqIdRef.current += 1;
    linksReqIdRef.current += 1;
    userSwitchedDetailProviderRef.current = false;
    bundledCompatAltSourcesRef.current = [];
    cancelNativeRequestsByPrefix("cs-cur-");
    cancelNativeRequestsByPrefix("cs-enr-");
    cancelScheduledTasksByTag("cs-probe-");
    setHeroPreviewPlaying(false);
    setSeriesPreviewLinks([]);
    setTrailerPreviewLink(null);
    setDetailAltSources([]);
    setDetailActiveSourceKey("");
    failedDetailSourceKeysRef.current = [];
    setFailedDetailSourceKeys([]);
    setVerifyingAltSources(false);
    setDetailHasConfirmedSource(false);
    setCuratedResolvingSource(false);
    setCuratedSourceMessage("");
    setCuratedCastLine("");
    curatedTargetRef.current = null;
    pendingHeroAutoPlayUrlRef.current = null;
    reopenDetailAfterPlayerRef.current = false;
    setDetailVisible(false);
  }

  useEffect(() => {
    if (!pendingDetailItem) return;
    onConsumePendingDetail?.();
    if (pendingDetailItem.pluginId === "__curated__") {
      void openCuratedDetail({
        name: pendingDetailItem.name,
        url: pendingDetailItem.url,
        type: pendingDetailItem.type,
        posterUrl: pendingDetailItem.posterUrl,
        posterHeaders: pendingDetailItem.posterHeaders,
        year: pendingDetailItem.year,
        rating: pendingDetailItem.rating,
        pluginId: "__curated__",
        pluginName: pendingDetailItem.pluginName || (pendingDetailItem.type === "TvSeries" ? "IMDb Dizi" : "IMDb Film"),
        repoName: ""
      });
      return;
    }
    const matchedPlugin = findPluginById(pendingDetailItem.pluginId);
    void openItemDetail({
      name: pendingDetailItem.name,
      url: pendingDetailItem.url,
      type: pendingDetailItem.type,
      posterUrl: pendingDetailItem.posterUrl,
      posterHeaders: pendingDetailItem.posterHeaders,
      year: pendingDetailItem.year,
      rating: pendingDetailItem.rating,
      pluginId: pendingDetailItem.pluginId,
      pluginName: matchedPlugin?.name || pendingDetailItem.pluginName,
      repoName: matchedPlugin?.repoName || ""
    });
  }, [findPluginById, onConsumePendingDetail, openCuratedDetail, openItemDetail, pendingDetailItem]);

  const categoryRows = useMemo<CategoryRowData[]>(() => {
    if (!activePlugin) return [];
    return homeLists
      .filter(cat => cat.list && cat.list.length > 0)
      .map((cat, idx) => ({
        id: `${activePlugin.id}-cat-${idx}-${cat.name}`,
        name: cat.name,
        items: cat.list.map(item => ({
          ...item,
          pluginId: activePlugin.id,
          pluginName: activePlugin.name,
          repoName: activePlugin.repoName,
          pluginTvTypes: activePlugin.tvTypes
        }))
      }));
  }, [activePlugin, homeLists]);

  const availableSeasons = useMemo(() => {
    if (!detailData?.episodes?.length) return [];
    const set = new Set<number>();
    for (const ep of detailData.episodes) {
      if (typeof ep.season === "number") set.add(ep.season);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [detailData?.episodes]);

  const filteredEpisodes = useMemo(() => {
    const eps = detailData?.episodes || [];
    if (selectedSeason === "all" || availableSeasons.length <= 1) return eps;
    return eps.filter(ep => ep.season === selectedSeason);
  }, [availableSeasons.length, detailData?.episodes, selectedSeason]);

  // Starts playback immediately once a Hero "Hemen İzle" target finishes resolving
  useEffect(() => {
    if (!detailVisible) return;
    const targetUrl = pendingHeroAutoPlayUrlRef.current;
    if (!targetUrl || !detailData) return;
    const matchesTarget =
      curatedTargetRef.current?.url === targetUrl || detailData.url === targetUrl;
    if (!matchesTarget) return;

    if (detailData.episodes && detailData.episodes.length > 0) {
      if (loadingDetail || curatedResolvingSource) return;
      pendingHeroAutoPlayUrlRef.current = null;
      const smart = resolveSmartSeriesResume(
        detailData.name,
        detailData.episodes,
        filteredEpisodes,
        episodeProgress,
        watchHistory,
        availableSeasons.length > 1
      );
      handlePlayDetailPrimary(
        smart
          ? { episode: smart.episode, resumeAtSeconds: smart.resumeAtSeconds }
          : { episode: detailData.episodes[0] }
      );
      return;
    }

    const hasPlayableLink = links.some(
      l => !isStreamMarkedUnplayable(l.url) && !isUnsupportedProtocolUrl(l.url)
    );
    if (hasPlayableLink && !curatedResolvingSource) {
      pendingHeroAutoPlayUrlRef.current = null;
      handlePlayDetailPrimary();
      return;
    }

    if (
      !loadingDetail &&
      !curatedResolvingSource &&
      !loadingLinks &&
      links.length === 0 &&
      (Boolean(detailError) || !detailData.dataUrl)
    ) {
      pendingHeroAutoPlayUrlRef.current = null;
    }
  }, [
    availableSeasons.length,
    curatedResolvingSource,
    detailData,
    detailError,
    detailVisible,
    episodeProgress,
    filteredEpisodes,
    links,
    loadingDetail,
    loadingLinks,
    watchHistory
  ]);

  const gridHPad = isTvLayout ? tv.pad(14, 34) : 12;
  const gridGap = isTvLayout ? 10 : 8;
  const gridMetrics = useMemo(() => {
    const availW = Math.max(240, screenWidth - gridHPad * 2);
    const targetW = isTvLayout
      ? Math.round(130 * tv.k)
      : screenWidth < 520
        ? 106
        : screenWidth < 900
          ? 116
          : 130;
    const columns = Math.max(
      screenWidth < 330 ? 2 : 3,
      Math.floor((availW + gridGap) / (targetW + gridGap))
    );
    const cardWidth = Math.floor((availW - gridGap * (columns - 1)) / columns);
    const imgW = Math.max(60, cardWidth - 6);
    const cardHeight = Math.round(imgW * 1.46);
    return { columns, cardWidth, cardHeight };
  }, [gridGap, gridHPad, isTvLayout, screenWidth, tv]);
  const gridColumns = gridMetrics.columns;

  const searchRepoRows = useMemo<SearchRepoSectionData[]>(() => {
    if (unifiedSearchEnabled || !searchResults || searchResults.length === 0) return [];
    const normQuery = normalizeSearchText(submittedSearchQuery);
    const tokens = tokenizeSearchQuery(submittedSearchQuery);
    const posterByTitle = new Map<
      string,
      { posterUrl: string; posterHeaders?: Record<string, string> }
    >();
    const registerPoster = (
      rawName: string,
      rawPoster?: string,
      rawPageUrl?: string,
      rawHeaders?: Record<string, string>
    ) => {
      const cleaned = cleanTitleForPosterLookup(rawName) || rawName;
      const key = normalizeSearchText(cleaned);
      if (!key || posterByTitle.has(key)) return;
      const valid = normalizePosterUrl(rawPoster, rawPageUrl);
      if (valid && !isKnownFailedPosterUrl(valid)) {
        posterByTitle.set(key, { posterUrl: valid, posterHeaders: rawHeaders });
      }
    };
    for (const item of searchResults) {
      registerPoster(item.name, item.posterUrl, item.url, item.posterHeaders);
    }
    for (const [key, val] of homePosterIndexRef.current.entries()) {
      if (!posterByTitle.has(key)) {
        posterByTitle.set(key, val);
      }
    }

    const scoreByName = new Map<string, number>();
    const getScore = (name: string) => {
      let s = scoreByName.get(name);
      if (s === undefined) {
        s = scoreSearchRelevance(name, submittedSearchQuery, normQuery, tokens);
        scoreByName.set(name, s);
      }
      return s;
    };

    const repoMap = new Map<string, Map<string, { pluginName: string; items: DiscoverCardItem[] }>>();

    for (const rawItem of searchResults) {
      const titleKey = normalizeSearchText(cleanTitleForPosterLookup(rawItem.name) || rawItem.name);
      const siblingPoster = titleKey ? posterByTitle.get(titleKey) : undefined;
      const ownPoster = normalizePosterUrl(rawItem.posterUrl, rawItem.url);
      const validOwn = ownPoster && !isKnownFailedPosterUrl(ownPoster);
      const item: DiscoverCardItem = validOwn
        ? siblingPoster && siblingPoster.posterUrl !== ownPoster
          ? {
              ...rawItem,
              altPosterUrl: siblingPoster.posterUrl,
              altPosterHeaders: siblingPoster.posterHeaders
            }
          : rawItem
        : siblingPoster
          ? {
              ...rawItem,
              posterUrl: siblingPoster.posterUrl,
              posterHeaders: siblingPoster.posterHeaders
            }
          : rawItem;

      const repoKey = item.repoName || "Diğer";
      let pluginMap = repoMap.get(repoKey);
      if (!pluginMap) {
        pluginMap = new Map();
        repoMap.set(repoKey, pluginMap);
      }
      const pluginKey = item.pluginId || item.pluginName || "unknown";
      let pluginBucket = pluginMap.get(pluginKey);
      if (!pluginBucket) {
        pluginBucket = { pluginName: item.pluginName || "Eklenti", items: [] };
        pluginMap.set(pluginKey, pluginBucket);
      }
      pluginBucket.items.push(item);
    }

    const lockOrder = userInteractedWithResultsRef.current;
    const orderByLocked = <T,>(items: T[], getKey: (x: T) => string, locked: string[], fallbackSort: (a: T, b: T) => number): T[] => {
      if (!lockOrder || locked.length === 0) {
        return items.sort(fallbackSort);
      }
      const pos = new Map<string, number>();
      locked.forEach((k, i) => pos.set(k, i));
      return items.sort((a, b) => {
        const pa = pos.get(getKey(a));
        const pb = pos.get(getKey(b));
        if (pa !== undefined && pb !== undefined) return pa - pb;
        if (pa !== undefined) return -1;
        if (pb !== undefined) return 1;
        return fallbackSort(a, b);
      });
    };

    const sections = orderByLocked(
      Array.from(repoMap.entries()).map(([repoName, pluginMap]) => {
        const lockedPlugins = lockedPluginOrderRef.current.get(repoName) || [];
        const plugins: SearchPluginGroup[] = orderByLocked(
          Array.from(pluginMap.entries()).map(([pluginId, bucket]) => {
            const lockedItems = lockedItemOrderRef.current.get(pluginId) || [];
            const items = orderByLocked(
              [...bucket.items],
              it => it.url,
              lockedItems,
              (a, b) => {
                const scoreDiff = getScore(b.name) - getScore(a.name);
                if (scoreDiff !== 0) return scoreDiff;
                return (b.year ?? 0) - (a.year ?? 0);
              }
            );
            lockedItemOrderRef.current.set(
              pluginId,
              items.map(it => it.url)
            );
            const bestScore = items.length > 0 ? Math.max(...items.map(it => getScore(it.name))) : 0;
            return {
              pluginId,
              pluginName: bucket.pluginName,
              items,
              bestScore
            };
          }),
          p => p.pluginId,
          lockedPlugins,
          (a, b) => b.bestScore - a.bestScore
        );
        lockedPluginOrderRef.current.set(
          repoName,
          plugins.map(p => p.pluginId)
        );

        const totalCount = plugins.reduce((sum, p) => sum + p.items.length, 0);
        const bestScore = plugins.length > 0 ? Math.max(...plugins.map(p => p.bestScore)) : 0;

        return {
          id: `search-repo-${repoName}`,
          repoName,
          totalCount,
          bestScore,
          plugins
        };
      }),
      s => s.repoName,
      lockedRepoOrderRef.current,
      (a, b) => b.bestScore - a.bestScore
    );
    lockedRepoOrderRef.current = sections.map(s => s.repoName);
    return sections;
  }, [submittedSearchQuery, searchResults, unifiedSearchEnabled]);

  // Satırlar, açma işlevi her yenilendiğinde baştan çizilmesin diye sabit işleyici.
  const openItemDetailRef = useRef(openItemDetail);
  openItemDetailRef.current = openItemDetail;
  const openRowItem = useCallback((item: DiscoverCardItem) => {
    void openItemDetailRef.current(item);
  }, []);

  const renderCategoryRow = useCallback(
    ({ item }: { item: CategoryRowData }) => (
      <CategoryCarouselRow
        category={item}
        isTvLayout={isTvLayout}
        tv={tv}
        onPressItem={openRowItem}
      />
    ),
    [isTvLayout, tv, openRowItem]
  );

  const unifiedSearchItems = useMemo<DiscoverCardItem[]>(() => {
    if (!unifiedSearchEnabled || !searchResults || searchResults.length === 0) return [];
    return searchResults;
  }, [searchResults, unifiedSearchEnabled]);

  const resultFilterChips = useMemo(
    () => (unifiedSearchEnabled ? buildResultFilterChips(unifiedSearchItems) : []),
    [unifiedSearchEnabled, unifiedSearchItems]
  );

  const filteredUnifiedSearchItems = useMemo<DiscoverCardItem[]>(() => {
    if (!unifiedSearchEnabled) return [];
    if (unifiedCategoryFilter === "all") return unifiedSearchItems;
    return unifiedSearchItems.filter(it =>
      classifyUnifiedItemCategories(it).includes(unifiedCategoryFilter)
    );
  }, [unifiedCategoryFilter, unifiedSearchEnabled, unifiedSearchItems]);

  const unifiedSlotPadHalf = gridColumns > 1 ? Math.round(gridGap / 2) : 0;

  const renderUnifiedPosterCard = useCallback(
    ({ item, index }: { item: DiscoverCardItem; index: number }) => (
      <View
        style={{
          paddingHorizontal: unifiedSlotPadHalf,
          marginBottom: 10
        }}
      >
        <PosterCard
          item={item}
          showPluginBadge={false}
          showSourceCount={true}
          isTvLayout={isTvLayout}
          tv={tv}
          cardWidth={gridMetrics.cardWidth}
          cardHeight={gridMetrics.cardHeight}
          onPress={openItemDetail}
          onCardFocus={markSearchInteracted}
          deferImage={index >= posterRevealCount}
        />
      </View>
    ),
    [
      gridMetrics.cardHeight,
      gridMetrics.cardWidth,
      isTvLayout,
      markSearchInteracted,
      posterRevealCount,
      tv,
      unifiedSlotPadHalf,
      openItemDetail
    ]
  );

  const handleSearchRef = useRef(handleSearch);
  handleSearchRef.current = handleSearch;

  const curatedCategoryRows = useMemo<CategoryRowData[]>(() => {
    if (!unifiedSearchEnabled || !curatedCatalog?.sections?.length) return [];
    const mapped: CategoryRowData[] = curatedCatalog.sections.map(sec => ({
      id: sec.id,
      name: sec.name,
      subtitle: sec.subtitle,
      layout: sec.layout,
      items: sec.items.map((it: CuratedCatalogItem) => ({
        name: it.name,
        url: it.id,
        type: it.type,
        posterUrl: it.posterUrl,
        backgroundPosterUrl: it.backgroundPosterUrl,
        year: it.year,
        rating: it.rating,
        genres: it.genres,
        description: it.description,
        curatedRawId: it.rawId,
        pluginId: "__curated__",
        pluginName: it.type === "Movie" ? "IMDb Film" : "IMDb Dizi",
        repoName: ""
      }))
    }));
    if (unifiedCategoryFilter === "all") return mapped;
    return mapped
      .map(row => ({
        ...row,
        items: row.items.filter(it =>
          classifyUnifiedItemCategories(it).includes(unifiedCategoryFilter)
        )
      }))
      .filter(row => row.items.length > 0);
  }, [curatedCatalog, unifiedCategoryFilter, unifiedSearchEnabled]);

  const liveVodShowcaseRows = useMemo(() => {
    if (!unifiedSearchEnabled) return [];
    if (
      unifiedCategoryFilter !== "all" &&
      unifiedCategoryFilter !== "movie" &&
      unifiedCategoryFilter !== "series"
    ) {
      return [];
    }
    const raw = vodShowcaseSectionsRef.current;
    if (raw.length === 0) return [];
    return buildSourceShowcaseRows<DiscoverCardItem>(
      raw,
      it => {
        const norm = normalizePosterUrl(it.posterUrl, it.url);
        return Boolean(norm && !isKnownFailedPosterUrl(norm));
      },
      { typeFilter: unifiedCategoryFilter, maxItemsPerRow: isTvLayout ? 18 : 30, maxUncategorizedRows: isTvLayout ? 3 : 4 }
    );
  }, [isTvLayout, unifiedCategoryFilter, unifiedSearchEnabled, vodShowcaseVersion]);

  const liveVodAliasIndex = useMemo(() => {
    const map = new Map<string, DiscoverCardItem[]>();
    for (const sec of vodShowcaseSectionsRef.current) {
      for (const rawIt of sec.items) {
        const it = rawIt as DiscoverCardItem;
        if (!it?.pluginId || it.pluginId === "__curated__" || !it.url || it.type === "Live") {
          continue;
        }
        const aliases = extractCompactTitleAliases(it.name);
        for (const a of aliases) {
          if (a.length < 2) continue;
          const bucket = map.get(a);
          if (bucket) {
            if (bucket.length < 6) bucket.push(it);
          } else {
            map.set(a, [it]);
          }
        }
      }
    }
    return map;
  }, [vodShowcaseVersion]);

  const attachLivePluginSource = useCallback(
    (card: DiscoverCardItem): DiscoverCardItem => {
      if (liveVodAliasIndex.size === 0) return card;
      const candidates = [
        ...extractCompactTitleAliases(card.name),
        ...(card.originalTitle ? extractCompactTitleAliases(card.originalTitle) : [])
      ];
      const cardIsSeries = card.type === "TvSeries" || card.type === "Anime";
      const cardIsMovie = card.type === "Movie";
      for (const alias of candidates) {
        const hits = liveVodAliasIndex.get(alias);
        if (!hits) continue;
        const hit = hits.find(h => {
          const hitIsSeries = h.type === "TvSeries" || h.type === "Anime";
          const hitIsMovie = h.type === "Movie";
          if ((cardIsMovie && hitIsSeries) || (cardIsSeries && hitIsMovie)) return false;
          const hitYear =
            h.year ||
            (() => {
              const m = (h.name || "").match(/\b(19\d{2}|20\d{2})\b/);
              return m ? Number.parseInt(m[1], 10) : undefined;
            })();
          if (card.year && hitYear && Math.abs(card.year - hitYear) >= 3) return false;
          return true;
        });
        if (!hit) continue;
        return {
          ...card,
          url: hit.url,
          type: cardIsSeries || cardIsMovie ? card.type : hit.type && hit.type !== "Other" ? hit.type : card.type,
          pluginId: hit.pluginId,
          pluginName: hit.pluginName,
          repoName: hit.repoName,
          pluginTvTypes: hit.pluginTvTypes,
          altSources: hit.altSources,
          posterUrl: card.posterUrl || hit.posterUrl,
          posterHeaders: card.posterUrl ? undefined : hit.posterHeaders
        };
      }
      return card;
    },
    [liveVodAliasIndex]
  );

  const mergedVodHomeRows = useMemo<CategoryRowData[]>(() => {
    if (
      unifiedCategoryFilter !== "all" &&
      unifiedCategoryFilter !== "movie" &&
      unifiedCategoryFilter !== "series"
    ) {
      return [];
    }
    if (liveVodShowcaseRows.length === 0 && platformHomePreviews.size === 0) {
      return curatedCategoryRows;
    }

    const curatedById = new Map<string, CategoryRowData>();
    for (const r of curatedCategoryRows) curatedById.set(r.id, r);
    const liveByBucket = new Map<string, (typeof liveVodShowcaseRows)[number]>();
    for (const r of liveVodShowcaseRows) liveByBucket.set(r.bucketKey, r);
    const consumedCuratedIds = new Set<string>();
    const consumedLiveKeys = new Set<string>();
    const ordered: CategoryRowData[] = [];

    const pushCurated = (id: string) => {
      const r = curatedById.get(id);
      if (r && !consumedCuratedIds.has(id)) {
        consumedCuratedIds.add(id);
        ordered.push(r);
      }
    };
    const pushLive = (bucketKey: string, curatedMatchId?: string) => {
      const lr = liveByBucket.get(bucketKey);
      const cr = curatedMatchId ? curatedById.get(curatedMatchId) : undefined;
      if (lr && cr) {
        consumedLiveKeys.add(bucketKey);
        consumedCuratedIds.add(cr.id);
        ordered.push({
          id: lr.id,
          name: lr.name,
          subtitle: lr.subtitle,
          layout: lr.layout,
          items: mergeShowcaseAndCuratedItems(lr.items, cr.items, 32)
        });
      } else if (lr) {
        consumedLiveKeys.add(bucketKey);
        ordered.push({
          id: lr.id,
          name: lr.name,
          subtitle: lr.subtitle,
          layout: lr.layout,
          items: lr.items
        });
      } else if (cr) {
        consumedCuratedIds.add(cr.id);
        ordered.push(cr);
      }
    };

    // 1. Top 10 trending hero shelf
    pushCurated("curated-top10");
    pushCurated("curated-tvmaze-top10");

    // 2. Fresh & trending live releases guaranteed playable in sources
    pushLive("source-new-releases");
    pushLive("source-trending");

    // 3. Streaming platforms (live source items first, enriched with TVMaze platform rows if present)
    const mapPlatformItemToCard = (it: PlatformCatalogItem): DiscoverCardItem => {
      const pDef = PLATFORM_HUB_MAP.get(it.platformKey);
      return attachLivePluginSource({
        name: it.name,
        originalTitle: it.originalTitle,
        url: it.id,
        type: it.type,
        posterUrl: it.posterUrl,
        backgroundPosterUrl: it.backgroundPosterUrl,
        year: it.year,
        rating: it.rating,
        genres: it.genres,
        description: it.description,
        curatedRawId: it.rawId,
        pluginId: "__curated__",
        pluginName: pDef?.label || (it.type === "Movie" ? "Film" : "Dizi"),
        repoName: ""
      });
    };

    const platformKeys = [
      "platform-netflix",
      "platform-prime",
      "platform-disney",
      "platform-blutv",
      "platform-exxen",
      "platform-tabii",
      "platform-gain",
      "platform-apple",
      "platform-mubi",
      "platform-tod",
      "platform-puhutv",
      "platform-tvplus",
      "platform-crunchyroll",
      "platform-paramount"
    ];
    for (const pk of platformKeys) {
      const lr = liveByBucket.get(pk);
      const cr = curatedById.get(`curated-${pk}`);
      const jwRaw = platformHomePreviews.get(pk) || [];
      const jwFiltered = jwRaw
        .map(mapPlatformItemToCard)
        .filter(it =>
          unifiedCategoryFilter === "all"
            ? true
            : classifyUnifiedItemCategories(it).includes(unifiedCategoryFilter)
        );
      const pDef = PLATFORM_HUB_MAP.get(pk);
      const combined = mergeShowcaseAndCuratedItems(
        lr?.items || [],
        mergeShowcaseAndCuratedItems(jwFiltered, cr?.items || [], 30),
        32
      );
      if (combined.length >= 2) {
        if (lr) consumedLiveKeys.add(pk);
        if (cr) consumedCuratedIds.add(cr.id);
        ordered.push({
          id: lr?.id || `jw-home-${pk}`,
          name: lr?.name || (pDef ? `${pDef.label} İçerikleri` : cr?.name || pk),
          subtitle: lr?.subtitle || "Türkiye kataloğunda öne çıkanlar",
          layout: lr?.layout,
          items: combined
        });
      }
    }

    // 4. Regional Turkish, IMDb-tagged, dub/sub, and special live collections (Marvel, Oscar, etc.)
    pushLive("source-turkish");
    pushLive("source-imdb");
    pushLive("source-dub");
    for (const lr of liveVodShowcaseRows) {
      if (lr.group === "collection" && !consumedLiveKeys.has(lr.bucketKey)) {
        consumedLiveKeys.add(lr.bucketKey);
        ordered.push({
          id: lr.id,
          name: lr.name,
          subtitle: lr.subtitle,
          layout: lr.layout,
          items: lr.items
        });
      }
    }

    // 5. Curated trending & high-IMDb spotlight shelves
    for (const cid of [
      "curated-pop-movies",
      "curated-pop-series",
      "curated-new-releases",
      "curated-high-movies",
      "curated-high-series",
      "curated-tvmaze-series"
    ]) {
      pushCurated(cid);
    }

    // 6. All genre rows (live playable items first, curated picks appended without duplicates)
    const genrePairs: Array<[string, string[]]> = [
      ["genre-action", ["curated-action"]],
      ["genre-scifi", ["curated-scifi", "curated-tvmaze-scifi"]],
      ["genre-thriller", ["curated-thriller", "curated-tvmaze-thriller"]],
      ["genre-crime-drama", ["curated-crime-drama", "curated-tvmaze-drama"]],
      ["genre-comedy", ["curated-comedy", "curated-tvmaze-comedy"]],
      ["genre-horror", ["curated-horror"]],
      ["genre-romance", ["curated-romance", "curated-tvmaze-romance"]],
      ["genre-animation", ["curated-animation"]],
      ["genre-anime", []],
      ["genre-asian", []],
      ["genre-history", ["curated-history", "curated-tvmaze-history"]],
      ["genre-documentary", ["curated-documentary"]]
    ];
    for (const [gk, cids] of genrePairs) {
      const matchId = cids.find(id => curatedById.has(id));
      pushLive(gk, matchId);
      for (const extraId of cids) {
        if (extraId !== matchId) pushCurated(extraId);
      }
    }

    // Append any remaining rows cleanly
    for (const lr of liveVodShowcaseRows) {
      if (!consumedLiveKeys.has(lr.bucketKey)) {
        ordered.push({
          id: lr.id,
          name: lr.name,
          subtitle: lr.subtitle,
          layout: lr.layout,
          items: lr.items
        });
      }
    }
    for (const cr of curatedCategoryRows) {
      if (!consumedCuratedIds.has(cr.id)) {
        ordered.push(cr);
      }
    }
    return ordered;
  }, [attachLivePluginSource, curatedCategoryRows, liveVodShowcaseRows, platformHomePreviews, unifiedCategoryFilter]);

  const dedicatedPlatformRows = useMemo<CategoryRowData[]>(() => {
    if (unifiedPlatformFilter === "all") return [];
    const pDef = PLATFORM_HUB_MAP.get(unifiedPlatformFilter);
    const out: CategoryRowData[] = [];

    const liveMatch = liveVodShowcaseRows.find(r => r.bucketKey === unifiedPlatformFilter);
    if (liveMatch && liveMatch.items.length > 0) {
      out.push({
        id: liveMatch.id,
        name: `${pDef?.label || liveMatch.name} · Kaynaklarda Mevcut`,
        subtitle: liveMatch.subtitle,
        layout: liveMatch.layout,
        items: liveMatch.items
      });
    }

    const hydratedSections =
      selectedPlatformCatalog && selectedPlatformCatalog.platformKey === unifiedPlatformFilter
        ? selectedPlatformCatalog.sections
        : [];
    const mergedSections = mergePlatformSections(
      hydratedSections,
      buildPlatformSeedSections(unifiedPlatformFilter)
    );

    for (const sec of mergedSections) {
      const seenCardKeys = new Set<string>();
      const mapped: DiscoverCardItem[] = [];
      for (const it of sec.items) {
        const ck = canonicalPlatformKey(it);
        const verified = selectedPlatformVerifiedMap.get(ck);
        const card: DiscoverCardItem = verified
          ? {
              ...verified,
              posterUrl: it.posterUrl || verified.posterUrl,
              posterHeaders: it.posterUrl ? undefined : verified.posterHeaders,
              backgroundPosterUrl: it.backgroundPosterUrl || verified.backgroundPosterUrl,
              rating: it.rating || verified.rating,
              year: it.year || verified.year,
              description: it.description || verified.description,
              genres: it.genres?.length ? it.genres : verified.genres,
              curatedRawId: it.rawId || verified.curatedRawId
            }
          : {
              name: it.name,
              originalTitle: it.originalTitle,
              url: `curated://platform/${unifiedPlatformFilter}/${it.rawId || ck}`,
              type: it.type,
              posterUrl: it.posterUrl,
              backgroundPosterUrl: it.backgroundPosterUrl,
              year: it.year,
              rating: it.rating,
              genres: it.genres,
              description: it.description,
              curatedRawId: it.rawId,
              pluginId: "__curated__",
              pluginName: pDef?.label || "Platform",
              repoName: ""
            };
        const cardKey = verified ? `${verified.pluginId}@@${verified.url}` : `plat::${ck}`;
        if (seenCardKeys.has(cardKey)) continue;
        seenCardKeys.add(cardKey);
        if (
          unifiedCategoryFilter === "all" ||
          classifyUnifiedItemCategories(card).includes(unifiedCategoryFilter)
        ) {
          mapped.push(card);
        }
      }
      if (mapped.length > 0) {
        // Hybrid platform ordering: always surface repo-matched / ready titles first!
        mapped.sort((a, b) => {
          const aReady = a.pluginId !== "__curated__" ? 1 : 0;
          const bReady = b.pluginId !== "__curated__" ? 1 : 0;
          return bReady - aReady;
        });
        const readyCount = mapped.filter(m => m.pluginId !== "__curated__").length;
        out.push({
          id: sec.id,
          name: sec.name,
          subtitle:
            readyCount > 0
              ? `${readyCount} içerik repolarda hazır • diğerleri tıklandığında bulunur`
              : sec.subtitle || `${pDef?.label || "Platform"} · Kaynak detaya girince bulunur`,
          layout: sec.layout,
          items: mapped
        });
      }
    }

    return out;
  }, [
    liveVodShowcaseRows,
    selectedPlatformCatalog,
    selectedPlatformVerifiedMap,
    unifiedCategoryFilter,
    unifiedPlatformFilter
  ]);

  const activeUnifiedHomeRows = useMemo<CategoryRowData[]>(() => {
    if (
      unifiedCategoryFilter === "all" ||
      unifiedCategoryFilter === "movie" ||
      unifiedCategoryFilter === "series"
    ) {
      if (unifiedPlatformFilter !== "all") {
        return dedicatedPlatformRows;
      }
      return mergedVodHomeRows;
    }
    return sourceCategoryRows;
  }, [
    dedicatedPlatformRows,
    mergedVodHomeRows,
    sourceCategoryRows,
    unifiedCategoryFilter,
    unifiedPlatformFilter
  ]);

  const handlePressCuratedItem = useCallback(
    (item: DiscoverCardItem) => {
      if (item.pluginId === "__curated__") {
        void openCuratedDetail(item);
      } else {
        void openItemDetail(item);
      }
    },
    [openCuratedDetail, openItemDetail]
  );

  const curatedHomeListRef = useRef<FlatList<CategoryRowData>>(null);
  const tvVScroller = useRef(new SmoothScroller("y")).current;
  const tvPlatformScroller = useRef(new SmoothScroller("x")).current;
  const curatedRowLayoutsRef = useRef<Record<number, { y: number; h: number }>>({});
  const curatedViewHRef = useRef(0);
  const onCuratedListLayout = useCallback((e: LayoutChangeEvent) => {
    curatedViewHRef.current = e.nativeEvent.layout.height;
  }, []);
  const CuratedCellRenderer = useMemo(
    () =>
      function CuratedCell({
        index,
        onLayout,
        children,
        ...rest
      }: {
        index: number;
        onLayout?: (e: LayoutChangeEvent) => void;
        children?: React.ReactNode;
        style?: StyleProp<ViewStyle>;
      }) {
        return (
          <View
            {...rest}
            onLayout={e => {
              const { y, height } = e.nativeEvent.layout;
              curatedRowLayoutsRef.current[index] = { y, h: height };
              onLayout?.(e);
            }}
          >
            {children}
          </View>
        );
      },
    []
  );
  useEffect(
    () => () => {
      tvVScroller.cancel();
      tvPlatformScroller.cancel();
    },
    [tvPlatformScroller, tvVScroller]
  );
  const tvPlatformScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const tvPlatformFirstRef = useRef<React.ComponentRef<typeof Pressable> | null>(null);
  const tvHeroFirstRef = useRef<React.ComponentRef<typeof Pressable> | null>(null);
  const [tvPlatformFirstNode, setTvPlatformFirstNode] = useState<number | null>(null);
  const [tvHeroFirstNode, setTvHeroFirstNode] = useState<number | null>(null);
  const registerTvPlatformFirstRef = useCallback((node: React.ComponentRef<typeof Pressable> | null) => {
    tvPlatformFirstRef.current = node;
    let handle: number | null = null;
    if (node) {
      try {
        handle = findNodeHandle(node) ?? null;
      } catch {
        handle = null;
      }
    }
    setTvPlatformFirstNode(prev => (prev === handle ? prev : handle));
  }, []);
  const registerTvHeroFirstRef = useCallback((node: React.ComponentRef<typeof Pressable> | null) => {
    tvHeroFirstRef.current = node;
    let handle: number | null = null;
    if (node) {
      try {
        handle = findNodeHandle(node) ?? null;
      } catch {
        handle = null;
      }
    }
    setTvHeroFirstNode(prev => (prev === handle ? prev : handle));
  }, []);
  const lastFocusedHomeRowRef = useRef<number>(-1);
  const handleCuratedRowFocus = useCallback(
    (rowIdx: number) => {
      if (!isTvLayout || rowIdx < 0 || rowIdx === lastFocusedHomeRowRef.current) return;
      lastFocusedHomeRowRef.current = rowIdx;
      // Rely on Android TV's native focus scrolling so vertical D-pad moves never ping-pong or jump.
    },
    [isTvLayout]
  );

  const pressCuratedRef = useRef(handlePressCuratedItem);
  pressCuratedRef.current = handlePressCuratedItem;
  const pressCuratedRowItem = useCallback((item: DiscoverCardItem) => {
    pressCuratedRef.current(item);
  }, []);

  const renderCuratedRow = useCallback(
    ({ item, index }: { item: CategoryRowData; index: number }) => (
      <CategoryCarouselRow
        category={item}
        rowIndex={index}
        isTvLayout={isTvLayout}
        tv={tv}
        onPressItem={pressCuratedRowItem}
        onRowFocus={handleCuratedRowFocus}
      />
    ),
    [handleCuratedRowFocus, pressCuratedRowItem, isTvLayout, tv]
  );

  const deferAllSearchImages = posterRevealCount === 0;
  const renderSearchRepoRow = useCallback(
    ({ item }: { item: SearchRepoSectionData }) => (
      <SearchRepoSection
        section={item}
        sideBySide
        isTvLayout={isTvLayout}
        isLandscape={isLandscape}
        tv={tv}
        theme={theme}
        onPressItem={openItemDetail}
        onCardFocus={markSearchInteracted}
        deferImages={deferAllSearchImages}
      />
    ),
    [isTvLayout, isLandscape, deferAllSearchImages, tv, theme, openItemDetail, markSearchInteracted]
  );

  const renderEpisodeItem = useCallback(
    ({ item, index }: { item: EpisodeItem; index: number }) => {
      const hPad = isTvLayout ? tv.pad(24, 48) : screenWidth >= 680 ? 32 : 18;
      const epProgress = detailData
        ? findEpisodeProgress(episodeProgress, detailData.name, item)
        : null;
      return (
        <View
          style={{
            width: "100%",
            maxWidth: 1080,
            alignSelf: "center",
            paddingHorizontal: hPad
          }}
        >
          <EpisodeRowItem
            episode={item}
            index={index}
            active={selectedEpisodeName === item.name}
            progress={epProgress}
            showSeasonBadge={availableSeasons.length > 1 && selectedSeason === "all"}
            fallbackBackdropUrl={detailData?.backgroundPosterUrl || detailData?.posterUrl}
            pageUrl={detailData?.url}
            posterHeaders={detailData?.posterHeaders}
            theme={theme}
            tv={tv}
            onSelect={handleSelectEpisode}
            onToggleWatched={
              onToggleEpisodeWatched && detailData
                ? ep => onToggleEpisodeWatched(detailData.name, ep)
                : undefined
            }
          />
        </View>
      );
    },
    [
      availableSeasons.length,
      detailData,
      episodeProgress,
      handleSelectEpisode,
      isTvLayout,
      onToggleEpisodeWatched,
      screenWidth,
      selectedEpisodeName,
      selectedSeason,
      theme,
      tv
    ]
  );

  if (runnablePlugins.length === 0 && !unifiedSearchEnabled) {
    return (
      <View style={styles.emptyState}>
        <View
          style={[
            styles.emptyBadge,
            isTvLayout && { width: 76, height: 76, borderRadius: 20 },
            { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
          ]}
        >
          <Text style={[styles.emptyBadgeText, isTvLayout && { fontSize: tv.font(18, 24) }, { color: theme.accent }]}>
            CS
          </Text>
        </View>
        <Text style={[styles.emptyTitle, isTvLayout && { fontSize: tv.font(18, 26) }]}>
          Yüklü içerik eklentisi yok
        </Text>
        <Text style={[styles.emptyDesc, isTvLayout && { fontSize: tv.font(12, 17), maxWidth: 520, lineHeight: Math.round(tv.font(12, 17) * 1.42) }]}>
          CloudStream repo ve eklentilerini (.cs3 veya JS/JSON) yükleyerek film, dizi ve canlı yayınları doğrudan buradan izleyebilirsin.
        </Text>
        <FocusablePressable
          onPress={onGoToPlugins}
          style={[
            styles.ctaBtn,
            isTvLayout && { paddingHorizontal: tv.pad(18, 28), height: tv.dim(44, 56) },
            { backgroundColor: theme.accent }
          ]}
        >
          <Text style={[styles.ctaBtnText, { color: theme.onAccent }, isTvLayout && { fontSize: tv.font(13, 18) }]}>
            Eklentilere Git
          </Text>
        </FocusablePressable>
      </View>
    );
  }

  const activeCategoryChips = searchResults !== null ? resultFilterChips : homeFilterChips;
  const activeCategoryChipObj =
    unifiedCategoryFilter !== "all"
      ? activeCategoryChips.find(c => c.key === unifiedCategoryFilter)
      : undefined;
  const hasActiveFilter = Boolean(selectedFilterPlugin) || (unifiedSearchEnabled && unifiedCategoryFilter !== "all");
  const activeFilterLabel = selectedFilterPlugin
    ? selectedFilterPlugin.name
    : activeCategoryChipObj
      ? activeCategoryChipObj.label
      : "Filtre";
  const openFilterModal = () => {
    closeSearchHistory();
    setSourceFilterQuery("");
    setSourceFilterRepo("all");
    setFilterModalTab(selectedFilterPlugin ? "source" : "category");
    setSearchFilterVisible(true);
  };
  const lastTvSearchTriggerRef = useRef(tvSearchTrigger);
  const lastTvFilterTriggerRef = useRef(tvFilterTrigger);
  useEffect(() => {
    if (!isTvLayout || tvSearchTrigger === lastTvSearchTriggerRef.current) return;
    lastTvSearchTriggerRef.current = tvSearchTrigger;
    setTvSearchExpanded(prev => {
      if (prev && !searchQuery.trim()) {
        Keyboard.dismiss();
        closeSearchHistory();
        return false;
      }
      return true;
    });
  }, [closeSearchHistory, isTvLayout, searchQuery, tvSearchTrigger]);
  useEffect(() => {
    if (!isTvLayout || tvFilterTrigger === lastTvFilterTriggerRef.current) return;
    lastTvFilterTriggerRef.current = tvFilterTrigger;
    closeSearchHistory();
    setSourceFilterQuery("");
    setSourceFilterRepo("all");
    setFilterModalTab(selectedFilterPlugin ? "source" : "category");
    setSearchFilterVisible(true);
  }, [closeSearchHistory, isTvLayout, selectedFilterPlugin, tvFilterTrigger]);
  useEffect(() => {
    if (!isTvLayout || !onTvFilterMetaChange) return;
    onTvFilterMetaChange({ label: activeFilterLabel, active: hasActiveFilter });
  }, [activeFilterLabel, hasActiveFilter, isTvLayout, onTvFilterMetaChange]);

  const isSearchPageMode = mode === "search";
  const prevModeRef = useRef(mode);
  useEffect(() => {
    if (prevModeRef.current === "search" && mode === "browse") {
      if (searchResults !== null || searchQuery.trim()) {
        clearSearch();
      }
      setTvSearchExpanded(false);
    }
    prevModeRef.current = mode;
  }, [clearSearch, mode, searchQuery, searchResults]);
  const showTvSearchBar = isSearchPageMode || !isTvLayout || tvSearchExpanded || searchResults !== null;
  const showTvInlinePlatforms =
    isTvLayout &&
    !showTvSearchBar &&
    unifiedSearchEnabled &&
    (unifiedCategoryFilter === "all" ||
      unifiedCategoryFilter === "movie" ||
      unifiedCategoryFilter === "series");

  const topControlsHeader = (
    <View
      style={[
        styles.topControlsPinned,
        useCompactBar && styles.topControlsPinnedCompact,
        isTvLayout && {
          paddingHorizontal: tv.pad(18, 32),
          paddingTop: tv.pad(6, 8),
          paddingBottom: tv.pad(6, 8),
          gap: 4
        },
        { borderBottomColor: theme.borderTint }
      ]}
    >
      {isTvLayout && !showTvSearchBar ? (
        <View style={styles.compactSingleRow}>
          <View style={{ flex: 1, minWidth: 0 }}>
            {showTvInlinePlatforms ? (
              <ScrollView
                ref={tvPlatformScrollRef}
                onScroll={tvPlatformScroller.onScroll}
                scrollEventThrottle={16}
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ flexGrow: 0 }}
                contentContainerStyle={{ gap: 10, paddingLeft: 10, paddingRight: 20, paddingVertical: 8, alignItems: "center" }}
              >
                <FocusablePressable
                  key="platform-hub-all"
                  pressableRef={registerTvPlatformFirstRef}
                  focusScale={1.15}
                  noFocusWash
                  focusRadius={10}
                  accessibilityLabel="Tüm Platformlar"
                  onFocus={() => {
                    lastFocusedHomeRowRef.current = -1;
                  }}
                  onPress={() => setUnifiedPlatformFilter("all")}
                  style={[
                    styles.platformHubIconTile,
                    {
                      width: tv.dim(50, 60),
                      height: tv.dim(34, 40),
                      backgroundColor: getPlatformTileBg(
                        "all",
                        unifiedPlatformFilter === "all",
                        theme.accent
                      ),
                      borderWidth: unifiedPlatformFilter === "all" ? 2 : 1,
                      borderColor:
                        unifiedPlatformFilter === "all" ? theme.accent : "rgba(255, 255, 255, 0.16)"
                    }
                  ]}
                >
                  <View style={styles.platformHubIconInner}>
                    <PlatformLogoMark
                      platformKey="all"
                      active={unifiedPlatformFilter === "all"}
                      accentColor={theme.accent}
                      onAccentColor={theme.onAccent}
                    />
                  </View>
                </FocusablePressable>

                {PLATFORM_HUB_DEFS.map((def, pIdx) => {
                  const active = unifiedPlatformFilter === def.key;
                  return (
                    <FocusablePressable
                      key={`platform-hub-${def.key}`}
                      focusScale={1.15}
                      noFocusWash
                      focusRadius={10}
                      accessibilityLabel={def.label}
                      onFocus={() => {
                        // Let Android TV ScrollView natively scroll the focused platform into view.
                      }}
                      onPress={() =>
                        setUnifiedPlatformFilter(prev => (prev === def.key ? "all" : def.key))
                      }
                      style={[
                        styles.platformHubIconTile,
                        {
                          width: tv.dim(54, 64),
                          height: tv.dim(34, 40),
                          backgroundColor: getPlatformTileBg(def.key, active, theme.accent),
                          borderWidth: active ? 2 : 1,
                          borderColor: active ? def.brandColor : "rgba(255, 255, 255, 0.16)",
                          opacity: unifiedPlatformFilter === "all" || active ? 1 : 0.72
                        }
                      ]}
                    >
                      <View style={styles.platformHubIconInner}>
                        <PlatformLogoMark platformKey={def.key} active={active} />
                      </View>
                    </FocusablePressable>
                  );
                })}
              </ScrollView>
            ) : (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    paddingHorizontal: 12,
                    height: tv.dim(34, 40),
                    borderRadius: RADII.pill,
                    backgroundColor: theme.active,
                    borderWidth: 1,
                    borderColor: theme.accentBorder
                  }}
                >
                  <Text
                    numberOfLines={1}
                    style={{
                      color: theme.accent,
                      fontSize: tv.font(12, 14),
                      fontWeight: "800"
                    }}
                  >
                    {selectedFilterPlugin
                      ? `${selectedFilterPlugin.name}${selectedFilterPlugin.repoName ? ` • ${selectedFilterPlugin.repoName}` : ""}`
                      : activeCategoryChipObj?.label || "Tüm İçerikler"}
                  </Text>
                </View>
                <FocusablePressable
                  disableFocusScale
                  focusRadius={RADII.pill}
                  accessibilityLabel="Filtreyi sıfırla"
                  onPress={() => {
                    setSelectedSourceFilterId("all");
                    setUnifiedCategoryFilter("all");
                    setUnifiedPlatformFilter("all");
                  }}
                  style={{
                    height: tv.dim(34, 40),
                    paddingHorizontal: 12,
                    borderRadius: RADII.pill,
                    borderWidth: 1,
                    borderColor: theme.borderTint,
                    backgroundColor: theme.surfaceElevated,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 4
                  }}
                >
                  <CloseIcon size={13} color={COLORS.textSecondary} />
                  <Text style={{ color: COLORS.textSecondary, fontSize: tv.font(11, 13), fontWeight: "700" }}>
                    Tümü
                  </Text>
                </FocusablePressable>
              </View>
            )}
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 0 }}>
            <FocusablePressable
              accessibilityLabel={`Filtre: ${activeFilterLabel}`}
              onPress={openFilterModal}
              style={[
                styles.filterPillBtn,
                styles.filterPillBtnCompact,
                {
                  height: tv.dim(34, 40),
                  paddingHorizontal: tv.pad(11, 15),
                  borderRadius: RADII.pill,
                  gap: 6,
                  backgroundColor: hasActiveFilter ? theme.accent : theme.surfaceElevated,
                  borderColor: hasActiveFilter ? theme.accent : theme.borderTint
                }
              ]}
            >
              <SlidersIcon
                size={tv.dim(14, 17)}
                color={hasActiveFilter ? theme.onAccent : theme.accent}
              />
              <Text
                numberOfLines={1}
                style={[
                  styles.filterPillText,
                  {
                    fontSize: tv.font(12, 14),
                    maxWidth: 140,
                    color: hasActiveFilter ? theme.onAccent : COLORS.text
                  }
                ]}
              >
                {activeFilterLabel}
              </Text>
            </FocusablePressable>
          </View>
        </View>
      ) : (
      <View style={useCompactBar ? styles.compactSingleRow : styles.portraitStack}>
        {/* Search + Filter */}
        <View style={useCompactBar ? styles.searchRowCompact : styles.searchRow}>
          <View
            style={[
              styles.searchBox,
              useCompactBar && styles.searchBoxCompact,
              isTvLayout && { height: tv.dim(38, 44), paddingHorizontal: tv.pad(10, 14) },
              {
                backgroundColor: theme.surfaceElevated,
                borderColor: searchHistoryOpen ? theme.accentBorder : theme.borderTint
              }
            ]}
          >
            <View style={styles.searchIconWrap}>
              <SearchIcon size={isTvLayout ? tv.dim(15, 19) : 15} color={searchHistoryOpen ? theme.accent : COLORS.muted} />
            </View>
            <TvTextInput
              isTvLayout={isTvLayout}
              autoFocus={isTvLayout && tvSearchExpanded && searchResults === null}
              accessibilityLabel="Film veya dizi ara"
              onFocus={handleSearchAreaFocus}
              onBlur={handleSearchAreaBlur}
              onChangeText={text => {
                setSearchQuery(text);
                if (!text.trim()) {
                  clearSearch();
                }
              }}
              onSubmitEditing={() => void handleSearch(unifiedSearchEnabled)}
              placeholder={
                selectedFilterPlugin
                  ? `${selectedFilterPlugin.name} içinde ara…`
                  : `Tüm kaynaklarda ara (${runnablePlugins.length + uninstalledRepoTargets.length})…`
              }
              placeholderTextColor={COLORS.muted}
              returnKeyType="search"
              style={[styles.searchInput, isTvLayout && { fontSize: tv.font(13, 16) }]}
              value={searchQuery}
            />
            {(!!searchQuery || isTvLayout) && (
              <FocusablePressable
                disableFocusScale
                focusRadius={8}
                accessibilityLabel={searchQuery ? "Aramayı temizle" : "Aramayı kapat"}
                onPress={() => {
                  if (searchQuery) {
                    clearSearch();
                  } else if (isTvLayout) {
                    Keyboard.dismiss();
                    closeSearchHistory();
                    setTvSearchExpanded(false);
                  }
                }}
                style={[
                  styles.clearTouch,
                  isTvLayout && { width: 32, height: 32, alignItems: "center", justifyContent: "center" }
                ]}
              >
                <CloseIcon size={isTvLayout ? 18 : 14} color={COLORS.muted} />
              </FocusablePressable>
            )}
          </View>

          {(isTvLayout || searchQuery.trim().length > 0) && (
            <FocusablePressable
              accessibilityLabel="Ara"
              onPress={() => void handleSearch(unifiedSearchEnabled)}
              style={[
                styles.filterPillBtn,
                useCompactBar && styles.filterPillBtnCompact,
                isTvLayout && { height: tv.dim(38, 44), paddingHorizontal: tv.pad(12, 18), gap: 6, borderRadius: RADII.pill },
                {
                  backgroundColor: theme.accent,
                  borderColor: theme.accent
                }
              ]}
            >
              <SearchIcon size={isTvLayout ? tv.dim(14, 17) : 14} color={theme.onAccent} />
              <Text
                numberOfLines={1}
                style={[
                  styles.filterPillText,
                  isTvLayout && { fontSize: tv.font(12, 14) },
                  { color: theme.onAccent, fontWeight: "800" }
                ]}
              >
                Ara
              </Text>
            </FocusablePressable>
          )}

          <FocusablePressable
            accessibilityLabel={`Filtre: ${activeFilterLabel}`}
            onPress={openFilterModal}
            style={[
              styles.filterPillBtn,
              useCompactBar && styles.filterPillBtnCompact,
              isTvLayout && { height: tv.dim(38, 44), paddingHorizontal: tv.pad(11, 16), gap: 7, borderRadius: RADII.pill },
              {
                backgroundColor: hasActiveFilter
                  ? theme.accent
                  : theme.surfaceElevated,
                borderColor: hasActiveFilter
                  ? theme.accent
                  : theme.borderTint
              }
            ]}
          >
            <SlidersIcon
              size={isTvLayout ? tv.dim(14, 18) : 14}
              color={hasActiveFilter ? theme.onAccent : theme.accent}
            />
            <Text
              numberOfLines={1}
              style={[
                styles.filterPillText,
                isTvLayout && { fontSize: tv.font(12, 14), maxWidth: 160 },
                !isTvLayout && { maxWidth: 108 },
                {
                  color: hasActiveFilter ? theme.onAccent : COLORS.text
                }
              ]}
            >
              {activeFilterLabel}
            </Text>
          </FocusablePressable>
        </View>

        {/* Unified Clean Repo / Plugin / Refresh Picker Row (hidden when unified search is ON) */}
        {!unifiedSearchEnabled && (
          <View style={useCompactBar ? styles.pickerControlsInline : styles.tvFilterBarCompact}>
          <FocusablePressable
            accessibilityLabel={`Repo seç, seçili: ${selectedRepoName || "Seçilmedi"}`}
            containerStyle={styles.pickerPillWrap}
            onPress={() => {
              closeSearchHistory();
              setTvPickerMode("repo");
            }}
            style={[
              styles.pickerPillBtn,
              useCompactBar && styles.pickerPillBtnCompact,
              isTvLayout && { height: tv.dim(40, 46), paddingHorizontal: tv.pad(9, 13) },
              { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
            ]}
          >
            <FolderIcon size={isTvLayout ? tv.dim(14, 18) : 14} color={theme.accent} />
            <View style={styles.pickerPillMeta}>
              <Text
                numberOfLines={1}
                style={[
                  styles.pickerPillLabel,
                  isTvLayout && { fontSize: tv.font(10, 12), lineHeight: Math.round(tv.font(10, 12) * 1.25) }
                ]}
              >
                Repo
              </Text>
              <Text
                numberOfLines={1}
                style={[
                  styles.pickerPillText,
                  isTvLayout && { fontSize: tv.font(12, 15), lineHeight: Math.round(tv.font(12, 15) * 1.28) }
                ]}
              >
                {selectedRepoName || "Seçilmedi"}
              </Text>
            </View>
            <ChevronDownIcon size={isTvLayout ? 16 : 13} color={COLORS.textSecondary} />
          </FocusablePressable>

          <FocusablePressable
            accessibilityLabel={`Eklenti seç, seçili: ${activePlugin?.name || "Seçilmedi"}`}
            containerStyle={styles.pickerPillWrap}
            onPress={() => {
              closeSearchHistory();
              setTvPickerMode("plugin");
            }}
            style={[
              styles.pickerPillBtn,
              useCompactBar && styles.pickerPillBtnCompact,
              isTvLayout && { height: tv.dim(40, 46), paddingHorizontal: tv.pad(9, 13) },
              { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
            ]}
          >
            <EpisodesIcon size={isTvLayout ? tv.dim(14, 18) : 14} color={theme.accent} />
            <View style={styles.pickerPillMeta}>
              <Text
                numberOfLines={1}
                style={[
                  styles.pickerPillLabel,
                  isTvLayout && { fontSize: tv.font(10, 12), lineHeight: Math.round(tv.font(10, 12) * 1.25) }
                ]}
              >
                Eklenti
              </Text>
              <Text
                numberOfLines={1}
                style={[
                  styles.pickerPillText,
                  isTvLayout && { fontSize: tv.font(12, 15), lineHeight: Math.round(tv.font(12, 15) * 1.28) }
                ]}
              >
                {activePlugin?.name || "Seçilmedi"}
              </Text>
            </View>
            <ChevronDownIcon size={isTvLayout ? 16 : 13} color={COLORS.textSecondary} />
          </FocusablePressable>

          {activePlugin && searchResults === null && (
            <FocusablePressable
              accessibilityLabel="Kataloğu yenile"
              onPress={() => {
                closeSearchHistory();
                homeCacheRef.current.delete(activePlugin.id);
                setRefreshNonce(n => n + 1);
              }}
              style={[
                styles.refreshIconBtn,
                useCompactBar && styles.refreshIconBtnCompact,
                isTvLayout && { width: tv.dim(40, 46), height: tv.dim(40, 46) },
                { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
              ]}
            >
              <RefreshIcon size={isTvLayout ? tv.dim(14, 18) : 14} color={COLORS.text} />
            </FocusablePressable>
          )}
          </View>
        )}
      </View>
      )}

      {searchQuery.trim().length >= 2 &&
        searchSuggestions.length > 0 &&
        (searchHistoryOpen || searchResults === null) && (
          <View
            style={[
              styles.recentListCard,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.accentBorder }
            ]}
          >
            <View
              style={[
                styles.recentListHeader,
                isTvLayout && { paddingHorizontal: tv.pad(12, 18), paddingVertical: tv.pad(7, 10) },
                { borderBottomColor: theme.borderTint }
              ]}
            >
              <Text
                style={[
                  styles.recentListTitle,
                  { color: theme.accent },
                  isTvLayout && { fontSize: tv.font(12, 16) }
                ]}
              >
                Öneriler
              </Text>
              <FocusablePressable
                accessibilityLabel="Önerileri kapat"
                disableFocusScale
                focusRadius={8}
                onFocus={handleSearchAreaFocus}
                onBlur={handleSearchAreaBlur}
                onPress={() => {
                  Keyboard.dismiss();
                  closeSearchHistory();
                }}
                style={[
                  styles.recentRowDeleteBtn,
                  isTvLayout && { width: tv.dim(28, 34), height: tv.dim(28, 34) }
                ]}
              >
                <CloseIcon size={isTvLayout ? tv.dim(15, 19) : 15} color={COLORS.muted} />
              </FocusablePressable>
            </View>
            {searchSuggestions.map((sug, idx) => (
              <View
                key={`sug-${sug.key}`}
                style={[
                  styles.recentListRow,
                  isTvLayout && { paddingHorizontal: tv.pad(12, 18), minHeight: tv.dim(44, 52) },
                  idx > 0 && { borderTopWidth: 1, borderTopColor: theme.borderTint }
                ]}
              >
                <FocusablePressable
                  containerStyle={styles.recentRowWrap}
                  disableFocusScale
                  focusRadius={8}
                  onFocus={handleSearchAreaFocus}
                  onBlur={handleSearchAreaBlur}
                  onPress={() => {
                    Keyboard.dismiss();
                    closeSearchHistory();
                    setSearchQuery(sug.title);
                    void handleSearch(unifiedSearchEnabled, sug.title);
                  }}
                  style={[
                    styles.recentRowTouch,
                    isTvLayout && { paddingVertical: tv.pad(9, 12), gap: tv.pad(8, 12) }
                  ]}
                >
                  <SearchIcon size={isTvLayout ? tv.dim(15, 19) : 15} color={theme.accent} />
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.recentRowText,
                      isTvLayout && { fontSize: tv.font(14, 18) }
                    ]}
                  >
                    {sug.title}
                  </Text>
                  {!!sug.badge && (
                    <Text
                      style={{
                        color: sug.badge === "Son" ? COLORS.muted : "#93C5FD",
                        fontSize: isTvLayout ? tv.font(11, 13) : 11,
                        fontWeight: "700",
                        marginLeft: "auto"
                      }}
                    >
                      {sug.badge}
                    </Text>
                  )}
                </FocusablePressable>
              </View>
            ))}
          </View>
        )}

      {searchHistoryOpen &&
        searchQuery.trim().length < 2 &&
        searchResults === null &&
        recentSearches.length > 0 && (
        <View
          style={[
            styles.recentListCard,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
          ]}
        >
          <View
            style={[
              styles.recentListHeader,
              isTvLayout && { paddingHorizontal: tv.pad(12, 18), paddingVertical: tv.pad(7, 10) },
              { borderBottomColor: theme.borderTint }
            ]}
          >
            <Text
              style={[
                styles.recentListTitle,
                isTvLayout && { fontSize: tv.font(12, 16) }
              ]}
            >
              Son Aramalar
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <FocusablePressable
                disableFocusScale
                focusRadius={8}
                onFocus={handleSearchAreaFocus}
                onBlur={handleSearchAreaBlur}
                onPress={() => {
                  setRecentSearches([]);
                  void saveSearchHistory([]);
                  closeSearchHistory();
                }}
                style={styles.recentClearAllBtn}
              >
                <Text
                  style={[
                    styles.recentClearAllText,
                    isTvLayout && { fontSize: tv.font(12, 15) }
                  ]}
                >
                  Tümünü Temizle
                </Text>
              </FocusablePressable>
              <FocusablePressable
                accessibilityLabel="Son aramaları kapat"
                disableFocusScale
                focusRadius={8}
                onFocus={handleSearchAreaFocus}
                onBlur={handleSearchAreaBlur}
                onPress={() => {
                  Keyboard.dismiss();
                  closeSearchHistory();
                }}
                style={[
                  styles.recentRowDeleteBtn,
                  isTvLayout && { width: tv.dim(28, 34), height: tv.dim(28, 34) }
                ]}
              >
                <CloseIcon size={isTvLayout ? tv.dim(15, 19) : 15} color={COLORS.muted} />
              </FocusablePressable>
            </View>
          </View>
          {recentSearches.slice(0, 5).map((term, idx) => (
            <View
              key={`recent-${term}`}
              style={[
                styles.recentListRow,
                isTvLayout && { paddingHorizontal: tv.pad(12, 18), minHeight: tv.dim(46, 54) },
                idx > 0 && { borderTopWidth: 1, borderTopColor: theme.borderTint }
              ]}
            >
              <FocusablePressable
                containerStyle={styles.recentRowWrap}
                disableFocusScale
                focusRadius={8}
                onFocus={handleSearchAreaFocus}
                onBlur={handleSearchAreaBlur}
                onPress={() => void handleSearch(unifiedSearchEnabled, term)}
                style={[
                  styles.recentRowTouch,
                  isTvLayout && { paddingVertical: tv.pad(10, 12), gap: tv.pad(8, 12) }
                ]}
              >
                <SearchIcon size={isTvLayout ? tv.dim(16, 20) : 16} color={theme.accent} />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.recentRowText,
                    isTvLayout && { fontSize: tv.font(14, 19) }
                  ]}
                >
                  {term}
                </Text>
              </FocusablePressable>
              <FocusablePressable
                accessibilityLabel={`${term} aramasını sil`}
                disableFocusScale
                focusRadius={8}
                onFocus={handleSearchAreaFocus}
                onBlur={handleSearchAreaBlur}
                onPress={() => {
                  const next = recentSearches.filter(t => t !== term);
                  setRecentSearches(next);
                  void saveSearchHistory(next);
                  if (next.length === 0) {
                    closeSearchHistory();
                  } else {
                    cancelSearchClose();
                  }
                }}
                style={[
                  styles.recentRowDeleteBtn,
                  isTvLayout && { width: tv.dim(32, 40), height: tv.dim(32, 40) }
                ]}
              >
                <CloseIcon size={isTvLayout ? tv.dim(16, 20) : 16} color={COLORS.muted} />
              </FocusablePressable>
            </View>
          ))}
        </View>
      )}

      {!!homeError && searchResults === null && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>{homeError}</Text>
        </View>
      )}

      {searchResults !== null && (
        <View style={styles.searchResultsHeaderCompact}>
          <View style={styles.searchStatusWrap}>
            <Text style={styles.sectionTitleInline}>
              {unifiedSearchEnabled && unifiedCategoryFilter !== "all"
                ? `Sonuçlar (${filteredUnifiedSearchItems.length} / ${unifiedSearchItems.length})`
                : `Sonuçlar (${unifiedSearchEnabled ? unifiedSearchItems.length : searchResults.length})`}
            </Text>
            {!!searchProgress && (
              <View style={styles.progressRow}>
                {searching && (
                  <ActivityIndicator
                    size="small"
                    color={theme.accent}
                    style={{ marginRight: 6 }}
                  />
                )}
                <Text style={styles.progressText}>{searchProgress}</Text>
              </View>
            )}
          </View>
          <FocusablePressable
            disableFocusScale
            focusRadius={8}
            onPress={() => {
              closeSearchHistory();
              clearSearch();
              if (isTvLayout) setTvSearchExpanded(false);
            }}
          >
            <Text style={[styles.linkText, { color: theme.accent }]}>
              Kataloğa Dön
            </Text>
          </FocusablePressable>
        </View>
      )}

      {!isTvLayout && unifiedSearchEnabled && (() => {
        const chips = searchResults !== null ? resultFilterChips : homeFilterChips;
        if (chips.length <= 1) return null;
        return (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ flexGrow: 0, marginTop: 8 }}
            contentContainerStyle={{ gap: 7, paddingRight: 12, alignItems: "center" }}
          >
            {chips.map(chip => {
              const active = unifiedCategoryFilter === chip.key;
              return (
                <FocusablePressable
                  key={`unified-cat-${chip.key}`}
                  disableFocusScale
                  focusRadius={RADII.pill}
                  onPress={() => setUnifiedCategoryFilter(chip.key)}
                  style={[
                    styles.seasonChip,
                    {
                      height: isTvLayout ? tv.dim(32, 38) : 31,
                      paddingHorizontal: isTvLayout ? tv.pad(12, 16) : 12,
                      paddingVertical: 0,
                      justifyContent: "center",
                      backgroundColor: active ? theme.accent : theme.surfaceElevated,
                      borderColor: active ? theme.accent : theme.borderTint
                    }
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.seasonChipText,
                      isTvLayout && { fontSize: tv.font(11, 14) },
                      {
                        color: active ? theme.onAccent : COLORS.textSecondary,
                        fontWeight: active ? "800" : "600"
                      }
                    ]}
                  >
                    {typeof chip.count === "number" ? `${chip.label} (${chip.count})` : chip.label}
                  </Text>
                </FocusablePressable>
              );
            })}
          </ScrollView>
        );
      })()}

      {!isTvLayout &&
        unifiedSearchEnabled &&
        searchResults === null &&
        (unifiedCategoryFilter === "all" ||
          unifiedCategoryFilter === "movie" ||
          unifiedCategoryFilter === "series") && (
          <View style={styles.platformHubWrap}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ flexGrow: 0 }}
              contentContainerStyle={{ gap: isTvLayout ? 10 : 8, paddingLeft: isTvLayout ? 10 : 2, paddingRight: isTvLayout ? 20 : 16, paddingVertical: isTvLayout ? 8 : 2, alignItems: "center" }}
            >
              <FocusablePressable
                key="platform-hub-all"
                focusScale={isTvLayout ? 1.15 : 1.04}
                noFocusWash
                focusRadius={12}
                accessibilityLabel="Tüm Platformlar"
                onPress={() => setUnifiedPlatformFilter("all")}
                style={[
                  styles.platformHubIconTile,
                  {
                    width: isTvLayout ? tv.dim(58, 70) : 54,
                    height: isTvLayout ? tv.dim(38, 46) : 38,
                    backgroundColor: getPlatformTileBg(
                      "all",
                      unifiedPlatformFilter === "all",
                      theme.accent
                    ),
                    borderWidth: unifiedPlatformFilter === "all" ? 2 : 1,
                    borderColor:
                      unifiedPlatformFilter === "all" ? theme.accent : "rgba(255, 255, 255, 0.16)"
                  }
                ]}
              >
                <View style={styles.platformHubIconInner}>
                  <PlatformLogoMark
                    platformKey="all"
                    active={unifiedPlatformFilter === "all"}
                    accentColor={theme.accent}
                    onAccentColor={theme.onAccent}
                  />
                </View>
              </FocusablePressable>

              {PLATFORM_HUB_DEFS.map(def => {
                const active = unifiedPlatformFilter === def.key;
                return (
                  <FocusablePressable
                    key={`platform-hub-${def.key}`}
                    focusScale={isTvLayout ? 1.15 : 1.04}
                    noFocusWash
                    focusRadius={12}
                    accessibilityLabel={def.label}
                    onPress={() =>
                      setUnifiedPlatformFilter(prev => (prev === def.key ? "all" : def.key))
                    }
                    style={[
                      styles.platformHubIconTile,
                      {
                        width: isTvLayout ? tv.dim(62, 74) : 56,
                        height: isTvLayout ? tv.dim(38, 46) : 38,
                        backgroundColor: getPlatformTileBg(def.key, active, theme.accent),
                        borderWidth: active ? 2 : 1,
                        borderColor: active ? def.brandColor : "rgba(255, 255, 255, 0.16)",
                        opacity: unifiedPlatformFilter === "all" || active ? 1 : 0.72
                      }
                    ]}
                  >
                    <View style={styles.platformHubIconInner}>
                      <PlatformLogoMark platformKey={def.key} active={active} />
                    </View>
                  </FocusablePressable>
                );
              })}
            </ScrollView>
          </View>
        )}
    </View>
  );

  // Mobilde slayt sırası yalnızca noktaları günceller; TV tek slayt çizdiği için ekranı yeniler.
  const [heroSlideStore] = useState(() => createValueStore(0));
  const heroSlideIdx = useSyncExternalStore(heroSlideStore.subscribe, () =>
    isTvLayout ? heroSlideStore.get() : 0
  );
  const setHeroSlideIdx = heroSlideStore.set;
  const [heroTimerKey, setHeroTimerKey] = useState(0);
  const [heroCardWidth, setHeroCardWidth] = useState(0);
  const heroScrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const heroDraggingRef = useRef(false);

  const featuredHeroItems = useMemo<DiscoverCardItem[]>(() => {
    if (searchResults !== null) return [];
    if (unifiedSearchEnabled) {
      if (
        unifiedPlatformFilter === "all" &&
        (unifiedCategoryFilter === "all" ||
          unifiedCategoryFilter === "movie" ||
          unifiedCategoryFilter === "series") &&
        curatedCatalog
      ) {
        const rawList =
          curatedCatalog.featuredItems && curatedCatalog.featuredItems.length > 0
            ? curatedCatalog.featuredItems
            : curatedCatalog.featured
              ? [curatedCatalog.featured]
              : [];
        const mapped: DiscoverCardItem[] = rawList.map(f => ({
          name: f.name,
          url: f.id,
          type: f.type,
          posterUrl: f.posterUrl,
          backgroundPosterUrl: f.backgroundPosterUrl,
          year: f.year,
          rating: f.rating,
          genres: f.genres,
          description: f.description,
          curatedRawId: f.rawId,
          pluginId: "__curated__",
          pluginName: f.type === "Movie" ? "IMDb Film" : "IMDb Dizi",
          repoName: ""
        }));
        if (unifiedCategoryFilter === "all") return mapped.slice(0, 6);
        const filtered = mapped.filter(it =>
          classifyUnifiedItemCategories(it).includes(unifiedCategoryFilter)
        );
        if (filtered.length > 0) return filtered.slice(0, 6);
      }

      const slides: DiscoverCardItem[] = [];
      const seen = new Set<string>();
      const pushSlide = (it: DiscoverCardItem): boolean => {
        if (!it?.name || !it?.url) return false;
        const normKey = `${it.type || ""}::${it.name.trim().toLowerCase()}`;
        if (seen.has(it.url) || seen.has(normKey)) return false;
        seen.add(it.url);
        seen.add(normKey);
        slides.push(it);
        return slides.length >= 6;
      };

      // Platform-specific spotlight slides (Netflix, Prime, Disney+, BluTV, Exxen, Tabii, Gain, Apple TV+, MUBI)
      if (
        unifiedPlatformFilter !== "all" &&
        selectedPlatformCatalog &&
        selectedPlatformCatalog.platformKey === unifiedPlatformFilter &&
        selectedPlatformCatalog.featuredItems.length > 0
      ) {
        const pDef = PLATFORM_HUB_MAP.get(unifiedPlatformFilter);
        for (const f of selectedPlatformCatalog.featuredItems) {
          const ck = canonicalPlatformKey(f);
          const verified = selectedPlatformVerifiedMap.get(ck);
          const card: DiscoverCardItem = verified
            ? {
                ...verified,
                posterUrl: f.posterUrl || verified.posterUrl,
                posterHeaders: f.posterUrl ? undefined : verified.posterHeaders,
                backgroundPosterUrl: f.backgroundPosterUrl || verified.backgroundPosterUrl,
                rating: f.rating || verified.rating,
                year: f.year || verified.year,
                description: f.description || verified.description,
                genres: f.genres?.length ? f.genres : verified.genres,
                curatedRawId: f.rawId || verified.curatedRawId
              }
            : {
                name: f.name,
                originalTitle: f.originalTitle,
                url: `curated://platform/${unifiedPlatformFilter}/${f.rawId || ck}`,
                type: f.type,
                posterUrl: f.posterUrl,
                backgroundPosterUrl: f.backgroundPosterUrl,
                year: f.year,
                rating: f.rating,
                genres: f.genres,
                description: f.description,
                curatedRawId: f.rawId,
                pluginId: "__curated__",
                pluginName: pDef?.label || "Platform",
                repoName: ""
              };
          if (
            unifiedCategoryFilter === "all" ||
            classifyUnifiedItemCategories(card).includes(unifiedCategoryFilter)
          ) {
            if (pushSlide(card)) return slides;
          }
        }
      }

      // Pass 1: Prefer items with wide backdrop or ready poster URL
      for (const row of activeUnifiedHomeRows) {
        for (const it of row.items) {
          if (it.backgroundPosterUrl || it.posterUrl) {
            if (pushSlide(it)) return slides;
          }
        }
      }
      // Pass 2: Include top platform seed items even before hydration completes
      // (SmartPosterImage inside the hero banner resolves their HD artwork automatically)
      for (const row of activeUnifiedHomeRows) {
        for (const it of row.items) {
          if (pushSlide(it)) return slides;
        }
      }
      return slides;
    }
    if (loadingHome) return [];
    for (const row of categoryRows) {
      const candidate = row.items.find(it => Boolean(it.posterUrl));
      if (candidate) return [candidate];
    }
    return categoryRows[0]?.items[0] ? [categoryRows[0].items[0]] : [];
  }, [
    activeUnifiedHomeRows,
    categoryRows,
    curatedCatalog,
    loadingHome,
    searchResults,
    selectedPlatformCatalog,
    selectedPlatformVerifiedMap,
    unifiedCategoryFilter,
    unifiedPlatformFilter,
    unifiedSearchEnabled
  ]);

  const heroHPadding = isTvLayout ? tv.pad(14, 34) : 14;
  const heroSlideWidth =
    heroCardWidth > 0 ? heroCardWidth : Math.max(240, screenWidth - heroHPadding * 2);

  const safeHeroSlideIdx =
    featuredHeroItems.length > 0 ? heroSlideIdx % featuredHeroItems.length : 0;

  // Reset carousel to Trend #1 when category or platform changes
  useEffect(() => {
    setHeroSlideIdx(0);
    setHeroTimerKey(k => k + 1);
    heroScrollRef.current?.scrollTo({ x: 0, animated: false });
  }, [unifiedCategoryFilter, unifiedPlatformFilter]);

  // Keep current slide aligned on screen rotation / resize
  useEffect(() => {
    if (featuredHeroItems.length <= 1) return;
    heroScrollRef.current?.scrollTo({
      x: (heroSlideStore.get() % featuredHeroItems.length) * heroSlideWidth,
      animated: false
    });
  }, [featuredHeroItems.length, heroSlideWidth]);

  // Auto-slide horizontally every 5 seconds unless on TV, hidden, searching, inspecting details, or dragging
  useEffect(() => {
    if (
      isTvLayout ||
      featuredHeroItems.length <= 1 ||
      isHidden ||
      detailVisible ||
      searchResults !== null
    ) {
      return;
    }
    const timer = setInterval(() => {
      if (heroDraggingRef.current) return;
      setHeroSlideIdx(prev => {
        const next = (prev + 1) % featuredHeroItems.length;
        heroScrollRef.current?.scrollTo({
          x: next * heroSlideWidth,
          animated: true
        });
        return next;
      });
    }, 5000);
    return () => clearInterval(timer);
  }, [
    detailVisible,
    featuredHeroItems.length,
    heroSlideWidth,
    heroTimerKey,
    isHidden,
    isTvLayout,
    searchResults
  ]);

  const goToHeroSlide = useCallback(
    (idx: number) => {
      if (featuredHeroItems.length === 0) return;
      const clamped = Math.max(0, Math.min(featuredHeroItems.length - 1, idx));
      heroDraggingRef.current = false;
      setHeroSlideIdx(clamped);
      if (!isTvLayout) {
        heroScrollRef.current?.scrollTo({
          x: clamped * heroSlideWidth,
          animated: true
        });
      }
      setHeroTimerKey(k => k + 1);
    },
    [featuredHeroItems.length, heroSlideWidth, isTvLayout]
  );

  const handleHeroDetails = useCallback(
    (slide: DiscoverCardItem) => {
      pendingHeroAutoPlayUrlRef.current = null;
      if (slide.pluginId === "__curated__") {
        handlePressCuratedItem(slide);
      } else {
        void openItemDetail(slide);
      }
    },
    [handlePressCuratedItem, openItemDetail]
  );

  const handleHeroPlayNow = useCallback(
    (slide: DiscoverCardItem) => {
      pendingHeroAutoPlayUrlRef.current = slide.url;
      if (slide.pluginId === "__curated__") {
        handlePressCuratedItem(slide);
      } else {
        void openItemDetail(slide);
      }
    },
    [handlePressCuratedItem, openItemDetail]
  );

  const heroBannerHeight = isTvLayout
    ? tv.dim(186, 246)
    : isLandscape && screenHeight < 520
      ? 156
      : screenWidth >= 680
        ? 258
        : 228;

  const catalogHeroHeader =
    featuredHeroItems.length > 0 ? (
      <View
        style={[
          styles.heroBillboardWrap,
          isTvLayout && { paddingHorizontal: tv.pad(14, 28), paddingTop: 6, paddingBottom: 4 }
        ]}
      >
        <View
          onLayout={e => {
            const w = Math.round(e.nativeEvent.layout.width);
            if (w > 0 && w !== heroCardWidth) {
              setHeroCardWidth(w);
            }
          }}
          style={[
            styles.heroBillboardCard,
            {
              height: heroBannerHeight,
              borderColor: theme.borderTint,
              backgroundColor: theme.surfaceElevated,
              overflow: "hidden"
            }
          ]}
        >
          <ScrollView
            ref={heroScrollRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            decelerationRate="fast"
            scrollEventThrottle={32}
            nestedScrollEnabled
            onScrollBeginDrag={() => {
              heroDraggingRef.current = true;
            }}
            onScrollEndDrag={e => {
              const vx = e.nativeEvent.velocity?.x ?? 0;
              if (Math.abs(vx) < 0.05 && heroSlideWidth > 0) {
                const idx = Math.max(
                  0,
                  Math.min(
                    featuredHeroItems.length - 1,
                    Math.round(e.nativeEvent.contentOffset.x / heroSlideWidth)
                  )
                );
                heroDraggingRef.current = false;
                setHeroSlideIdx(idx);
                setHeroTimerKey(k => k + 1);
              }
            }}
            onMomentumScrollEnd={e => {
              heroDraggingRef.current = false;
              if (heroSlideWidth > 0) {
                const idx = Math.max(
                  0,
                  Math.min(
                    featuredHeroItems.length - 1,
                    Math.round(e.nativeEvent.contentOffset.x / heroSlideWidth)
                  )
                );
                setHeroSlideIdx(idx);
                setHeroTimerKey(k => k + 1);
              }
            }}
          >
            {(isTvLayout ? [featuredHeroItems[safeHeroSlideIdx]].filter(Boolean) : featuredHeroItems).map((slide, idx) => {
              const isCuratedSlide = slide.pluginId === "__curated__";
              return (
                <View
                  key={`hero-slide-${slide.url}-${idx}`}
                  style={[
                    styles.heroBillboardClip,
                    { width: heroSlideWidth, height: heroBannerHeight }
                  ]}
                >
                  {slide.backgroundPosterUrl ? (
                    <SmartPosterImage
                      uri={slide.backgroundPosterUrl}
                      pageUrl={isCuratedSlide ? undefined : slide.url}
                      headers={slide.posterHeaders}
                      title={slide.name}
                      contentType={slide.type}
                      resizeMode="cover"
                      style={StyleSheet.absoluteFill}
                      fallbackStyle={[StyleSheet.absoluteFill, { backgroundColor: theme.surfaceElevated }]}
                    />
                  ) : (
                    <>
                      <SmartPosterImage
                        uri={slide.posterUrl}
                        pageUrl={isCuratedSlide ? undefined : slide.url}
                        headers={slide.posterHeaders}
                        title={slide.name}
                        contentType={slide.type}
                        resizeMode="cover"
                        style={[StyleSheet.absoluteFill, { opacity: 0.34 }]}
                        fallbackStyle={[StyleSheet.absoluteFill, { backgroundColor: theme.surfaceElevated }]}
                      />
                      <View
                        pointerEvents="none"
                        style={{
                          position: "absolute",
                          top: 10,
                          bottom: 10,
                          right: isTvLayout ? 24 : 14,
                          width: isTvLayout ? Math.round(heroBannerHeight * 0.68) : Math.round(heroBannerHeight * 0.62),
                          borderRadius: 12,
                          overflow: "hidden",
                          backgroundColor: "rgba(0,0,0,0.4)",
                          borderWidth: 1,
                          borderColor: "rgba(255,255,255,0.12)"
                        }}
                      >
                        <SmartPosterImage
                          uri={slide.posterUrl}
                          pageUrl={isCuratedSlide ? undefined : slide.url}
                          headers={slide.posterHeaders}
                          title={slide.name}
                          contentType={slide.type}
                          resizeMode="contain"
                          style={StyleSheet.absoluteFill}
                          fallbackStyle={[StyleSheet.absoluteFill, { backgroundColor: theme.card }]}
                        />
                      </View>
                    </>
                  )}

                  <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                    {isTvLayout || Platform.isTV ? (
                      <>
                        <View
                          style={{
                            position: "absolute",
                            top: 0,
                            bottom: 0,
                            left: 0,
                            width: "54%",
                            backgroundColor: theme.background,
                            opacity: 0.86
                          }}
                        />
                        <View
                          style={{
                            position: "absolute",
                            top: 0,
                            bottom: 0,
                            left: "54%",
                            width: "24%",
                            backgroundColor: theme.background,
                            opacity: 0.36
                          }}
                        />
                        <View
                          style={{
                            position: "absolute",
                            left: 0,
                            right: 0,
                            bottom: 0,
                            height: "38%",
                            backgroundColor: theme.background,
                            opacity: 0.72
                          }}
                        />
                      </>
                    ) : (
                      <Svg width="100%" height="100%" viewBox="0 0 400 220" preserveAspectRatio="none">
                        <Defs>
                          <LinearGradient id={`discHeroScrimX-${idx}`} x1="0" y1="0" x2="1" y2="0">
                            <Stop offset="0%" stopColor={theme.background} stopOpacity="0.96" />
                            <Stop offset="48%" stopColor={theme.background} stopOpacity="0.68" />
                            <Stop offset="100%" stopColor={theme.background} stopOpacity="0.14" />
                          </LinearGradient>
                          <LinearGradient id={`discHeroScrimY-${idx}`} x1="0" y1="0" x2="0" y2="1">
                            <Stop offset="0%" stopColor={theme.background} stopOpacity="0.06" />
                            <Stop offset="62%" stopColor={theme.background} stopOpacity="0.34" />
                            <Stop offset="100%" stopColor={theme.background} stopOpacity="0.95" />
                          </LinearGradient>
                        </Defs>
                        <Rect x="0" y="0" width="400" height="220" fill={`url(#discHeroScrimX-${idx})`} />
                        <Rect x="0" y="0" width="400" height="220" fill={`url(#discHeroScrimY-${idx})`} />
                      </Svg>
                    )}
                  </View>

                  <Pressable
                    accessible={false}
                    focusable={false}
                    onPress={() => handleHeroDetails(slide)}
                    style={StyleSheet.absoluteFill}
                  />

                  <View
                    pointerEvents="box-none"
                    style={[
                      styles.heroBillboardContent,
                      isTvLayout && { padding: tv.pad(16, 26), maxWidth: "66%" }
                    ]}
                  >
                    <View pointerEvents="none" style={styles.heroBillboardMetaRow}>
                      <View
                        style={[
                          styles.heroFeaturedPill,
                          {
                            backgroundColor: theme.accentSoft,
                            borderColor: theme.accentBorder
                          }
                        ]}
                      >
                        <Text style={[styles.heroFeaturedPillText, { color: theme.accent }]}>
                          {isCuratedSlide
                            ? featuredHeroItems.length > 1
                              ? `TREND #${idx + 1}`
                              : "YÜKSEK IMDb"
                            : "ÖNE ÇIKAN"}
                        </Text>
                      </View>
                      {!!slide.quality && (
                        <View style={styles.heroMetaChip}>
                          <Text style={styles.heroMetaChipText}>{slide.quality}</Text>
                        </View>
                      )}
                      {!!slide.rating && (
                        <View style={styles.heroMetaChip}>
                          <Text style={[styles.heroMetaChipText, { color: COLORS.amber }]}>
                            ★ {slide.rating}
                          </Text>
                        </View>
                      )}
                    </View>

                    <Text
                      pointerEvents="none"
                      numberOfLines={2}
                      style={[
                        styles.heroBillboardTitle,
                        isTvLayout && { fontSize: tv.font(20, 32) }
                      ]}
                    >
                      {slide.name}
                    </Text>

                    <Text
                      pointerEvents="none"
                      numberOfLines={1}
                      style={[
                        styles.heroBillboardSub,
                        isTvLayout && { fontSize: tv.font(12, 16) }
                      ]}
                    >
                      {[
                        formatContentTypeLabel(slide.type),
                        slide.year ? String(slide.year) : "",
                        slide.genres?.slice(0, 2).join(" • ") || "",
                        isCuratedSlide ? "" : slide.pluginName
                      ]
                        .filter(Boolean)
                        .join("  •  ")}
                    </Text>

                    {!!slide.description && (
                      <Text
                        pointerEvents="none"
                        numberOfLines={2}
                        style={[
                          styles.heroBillboardDesc,
                          isTvLayout && {
                            fontSize: tv.font(11, 14),
                            lineHeight: Math.round(tv.font(11, 14) * 1.35)
                          }
                        ]}
                      >
                        {slide.description}
                      </Text>
                    )}

                    <View style={styles.heroBillboardActions}>
                      <FocusablePressable
                        pressableRef={isTvLayout && idx === 0 ? registerTvHeroFirstRef : undefined}
                        disableFocusScale
                        focusRadius={RADII.pill}
                        accessibilityLabel={`${slide.name} hemen izle`}
                        onPress={() => handleHeroPlayNow(slide)}
                        style={[styles.heroPlayBtn, { backgroundColor: theme.accent }]}
                      >
                        <PlayIcon size={isTvLayout ? 15 : 13} color={theme.onAccent} />
                        <Text
                          style={[
                            styles.heroPlayBtnText,
                            { color: theme.onAccent },
                            isTvLayout && { fontSize: tv.font(13, 17) }
                          ]}
                        >
                          Hemen İzle
                        </Text>
                      </FocusablePressable>
                      <FocusablePressable
                        disableFocusScale
                        focusRadius={RADII.pill}
                        accessibilityLabel={`${slide.name} detaylar`}
                        onPress={() => handleHeroDetails(slide)}
                        style={[
                          styles.heroInfoBtn,
                          { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
                        ]}
                      >
                        <Text
                          style={[
                            styles.heroInfoBtnText,
                            isTvLayout && { fontSize: tv.font(12, 16) }
                          ]}
                        >
                          Detaylar
                        </Text>
                      </FocusablePressable>
                    </View>
                  </View>
                </View>
              );
            })}
          </ScrollView>

          {featuredHeroItems.length > 1 && (
            <HeroDots
              store={heroSlideStore}
              items={featuredHeroItems}
              isTvLayout={isTvLayout}
              tv={tv}
              accent={theme.accent}
              onSelect={goToHeroSlide}
            />
          )}
        </View>
      </View>
    ) : null;

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <ScreenBackdrop />
      {topControlsHeader}

      {isSearchPageMode && searchResults === null ? (
        <ScrollView
          style={{ flex: 1 }}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingHorizontal: isTvLayout ? tv.pad(24, 44) : 18,
            paddingTop: isTvLayout ? tv.pad(14, 24) : 16,
            paddingBottom: isTvLayout ? 36 : 112,
            gap: isTvLayout ? 22 : 18
          }}
        >
          <View style={{ gap: 4 }}>
            <Text
              style={{
                color: COLORS.text,
                fontSize: isTvLayout ? tv.font(22, 30) : 22,
                fontWeight: "800"
              }}
            >
              Film & Dizi Ara
            </Text>
            <Text
              style={{
                color: COLORS.textSecondary,
                fontSize: isTvLayout ? tv.font(12, 16) : 13
              }}
            >
              {`${runnablePlugins.length + uninstalledRepoTargets.length} kaynakta tek seferde ara`}
            </Text>
          </View>

          {recentSearches.length > 0 && (
            <View style={{ gap: 10 }}>
              <Text
                style={{
                  color: COLORS.textSecondary,
                  fontSize: isTvLayout ? tv.font(12, 15) : 12,
                  fontWeight: "700",
                  letterSpacing: 0.6,
                  textTransform: "uppercase"
                }}
              >
                Son Aramalar
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {recentSearches.slice(0, 10).map(term => (
                  <FocusablePressable
                    key={`srch-hist-${term}`}
                    disableFocusScale
                    focusRadius={RADII.pill}
                    onPress={() => {
                      setSearchQuery(term);
                      void handleSearch(unifiedSearchEnabled, term);
                    }}
                    style={{
                      paddingHorizontal: isTvLayout ? 16 : 13,
                      paddingVertical: isTvLayout ? 10 : 8,
                      borderRadius: RADII.pill,
                      borderWidth: 1,
                      backgroundColor: theme.surfaceElevated,
                      borderColor: theme.borderTint,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6
                    }}
                  >
                    <SearchIcon size={isTvLayout ? 15 : 13} color={theme.accent} />
                    <Text
                      style={{
                        color: COLORS.text,
                        fontSize: isTvLayout ? tv.font(13, 16) : 13,
                        fontWeight: "600"
                      }}
                    >
                      {term}
                    </Text>
                  </FocusablePressable>
                ))}
              </View>
            </View>
          )}

          <View style={{ gap: 10 }}>
            <Text
              style={{
                color: COLORS.textSecondary,
                fontSize: isTvLayout ? tv.font(12, 15) : 12,
                fontWeight: "700",
                letterSpacing: 0.6,
                textTransform: "uppercase"
              }}
            >
              Popüler Aramalar
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {[
                "Gibi",
                "Prens",
                "Kurtlar Vadisi",
                "Breaking Bad",
                "Stranger Things",
                "Behzat Ç",
                "Game of Thrones",
                "Interstellar",
                "Oppenheimer",
                "Recep İvedik",
                "Shogun",
                "The Last of Us"
              ].map(term => (
                <FocusablePressable
                  key={`srch-pop-${term}`}
                  disableFocusScale
                  focusRadius={RADII.pill}
                  onPress={() => {
                    setSearchQuery(term);
                    void handleSearch(unifiedSearchEnabled, term);
                  }}
                  style={{
                    paddingHorizontal: isTvLayout ? 16 : 13,
                    paddingVertical: isTvLayout ? 10 : 8,
                    borderRadius: RADII.pill,
                    borderWidth: 1,
                    backgroundColor: theme.accentSoft,
                    borderColor: theme.accentBorder
                  }}
                >
                  <Text
                    style={{
                      color: theme.accent,
                      fontSize: isTvLayout ? tv.font(13, 16) : 13,
                      fontWeight: "700"
                    }}
                  >
                    {term}
                  </Text>
                </FocusablePressable>
              ))}
            </View>
          </View>
        </ScrollView>
      ) : searchResults !== null ? (
        unifiedSearchEnabled ? (
          <FlashList
            key={`unified-grid-${gridColumns}-${gridMetrics.cardWidth}`}
            data={filteredUnifiedSearchItems}
            extraData={`${posterRevealCount}|${gridMetrics.cardWidth}`}
            numColumns={gridColumns}
            keyExtractor={item => `${item.pluginId}-${item.url}`}
            renderItem={renderUnifiedPosterCard}
            drawDistance={isTvLayout ? 300 : 450}
            maxItemsInRecyclePool={isTvLayout ? 16 : 24}
            onScrollBeginDrag={() => {
              markSearchInteracted();
              Keyboard.dismiss();
              closeSearchHistory();
            }}
            onScroll={e => {
              if (!userInteractedWithResultsRef.current && e.nativeEvent.contentOffset.y > 24) {
                userInteractedWithResultsRef.current = true;
              }
            }}
            scrollEventThrottle={120}
            ListEmptyComponent={
              searching ? (
                <View style={styles.loadingBox}>
                  <ActivityIndicator color={theme.accent} size="large" />
                  <Text style={styles.loadingText}>
                    {searchProgress || "Tüm repolar ve eklentiler taranıyor…"}
                  </Text>
                </View>
              ) : unifiedSearchItems.length > 0 && unifiedCategoryFilter !== "all" ? (
                <View style={styles.loadingBox}>
                  <Text style={styles.emptySearchText}>
                    Bu kategoride eşleşen sonuç bulunamadı.
                  </Text>
                  <FocusablePressable
                    disableFocusScale
                    onPress={() => setUnifiedCategoryFilter("all")}
                    style={[
                      styles.ctaBtn,
                      { backgroundColor: theme.accent, marginTop: 10 }
                    ]}
                  >
                    <Text style={[styles.ctaBtnText, { color: theme.onAccent }]}>
                      Tümünü Göster ({unifiedSearchItems.length})
                    </Text>
                  </FocusablePressable>
                </View>
              ) : (
                <Text style={styles.emptySearchText}>
                  "{submittedSearchQuery}" için eşleşen içerik bulunamadı.
                </Text>
              )
            }
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              paddingTop: 8,
              paddingBottom: isTvLayout ? 24 : 96,
              paddingHorizontal: Math.max(0, gridHPad - unifiedSlotPadHalf)
            }}
          />
        ) : (
          <FlatList
            key={`search-repos-${searchGlobal ? "all" : "one"}`}
            data={searchRepoRows}
            extraData={posterRevealCount === 0}
            keyExtractor={item => item.id}
            renderItem={renderSearchRepoRow}
            onScrollBeginDrag={() => {
              markSearchInteracted();
              Keyboard.dismiss();
              closeSearchHistory();
            }}
            onScroll={e => {
              if (!userInteractedWithResultsRef.current && e.nativeEvent.contentOffset.y > 24) {
                userInteractedWithResultsRef.current = true;
              }
              if (searchHistoryOpenRef.current && e.nativeEvent.contentOffset.y > 10) {
                closeSearchHistory();
              }
            }}
            scrollEventThrottle={120}
            ListEmptyComponent={
              searching ? (
                <View style={styles.loadingBox}>
                  <ActivityIndicator color={theme.accent} size="large" />
                  <Text style={styles.loadingText}>
                    {searchProgress || "Eklentiler taranıyor…"}
                  </Text>
                </View>
              ) : (
                <Text style={styles.emptySearchText}>
                  "{submittedSearchQuery}" için eşleşen içerik bulunamadı.
                </Text>
              )
            }
            initialNumToRender={4}
            maxToRenderPerBatch={4}
            windowSize={isTvLayout ? 3 : 4}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              styles.scrollContent,
              isTvLayout && { paddingTop: 2, paddingBottom: 16 }
            ]}
          />
        )
      ) : unifiedSearchEnabled ? (
        <FlatList
          ref={curatedHomeListRef}
          onLayout={isTvLayout ? onCuratedListLayout : undefined}
          CellRendererComponent={isTvLayout ? CuratedCellRenderer : undefined}
          key="curated-home-list"
          data={
            (unifiedCategoryFilter === "all" ||
              unifiedCategoryFilter === "movie" ||
              unifiedCategoryFilter === "series") &&
            (loadingCurated || (unifiedPlatformFilter !== "all" && loadingPlatformCatalog)) &&
            activeUnifiedHomeRows.length === 0
              ? []
              : activeUnifiedHomeRows
          }
          keyExtractor={item => item.id}
          renderItem={renderCuratedRow}
          removeClippedSubviews={false}
          onScrollToIndexFailed={info => {
            curatedHomeListRef.current?.scrollToOffset({
              offset: Math.max(0, info.averageItemLength * info.index - 40),
              animated: true
            });
          }}
          ListHeaderComponent={catalogHeroHeader ?? undefined}
          ListFooterComponent={
            (loadingSourceCategory ||
              loadingVodShowcase ||
              loadingPlatformCatalog ||
              (unifiedPlatformFilter !== "all" && platformMatchProgress.active)) &&
            activeUnifiedHomeRows.length > 0 ? (
              <View style={[styles.loadingBox, { paddingVertical: 18 }]}>
                <ActivityIndicator color={theme.accent} size="small" />
                <Text style={styles.loadingText}>
                  {unifiedPlatformFilter !== "all" && platformMatchProgress.active
                    ? `Repo ve eklentilerinde eşleştiriliyor… (${platformMatchProgress.done}/${platformMatchProgress.total} · ${platformMatchProgress.matched} bulundu)`
                    : loadingPlatformCatalog
                      ? `${PLATFORM_HUB_MAP.get(unifiedPlatformFilter)?.label || "Platform"} listesi hazırlanıyor…`
                      : loadingVodShowcase
                        ? "Kaynaklardan platform ve yeni içerikler ekleniyor…"
                        : "Diğer kaynaklar yükleniyor…"}
                </Text>
              </View>
            ) : undefined
          }
          onScrollBeginDrag={() => {
            Keyboard.dismiss();
            closeSearchHistory();
          }}
          onScroll={e => {
            if (isTvLayout) tvVScroller.onScroll(e);
            if (searchHistoryOpenRef.current && e.nativeEvent.contentOffset.y > 10) {
              closeSearchHistory();
            }
          }}
          scrollEventThrottle={isTvLayout ? 16 : 120}
          ListEmptyComponent={
            loadingCurated ||
            loadingSourceCategory ||
            loadingVodShowcase ||
            (unifiedPlatformFilter !== "all" &&
              (loadingPlatformCatalog || platformMatchProgress.active)) ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator color={theme.accent} size="large" />
                <Text style={styles.loadingText}>
                  {unifiedPlatformFilter !== "all" && platformMatchProgress.active
                    ? `${PLATFORM_HUB_MAP.get(unifiedPlatformFilter)?.label || "Platform"} yapımları repo ve eklentilerinde aranıyor… (${platformMatchProgress.done}/${platformMatchProgress.total})`
                    : unifiedPlatformFilter !== "all" && loadingPlatformCatalog
                      ? `${PLATFORM_HUB_MAP.get(unifiedPlatformFilter)?.label || "Platform"} trend listesi alınıyor…`
                      : loadingSourceCategory
                        ? "Seçili kategoriye ait kaynaklar yükleniyor…"
                        : loadingVodShowcase
                          ? "Platformlar ve kaynaklardaki yeni içerikler yükleniyor…"
                          : "IMDb'si yüksek güncel filmler ve diziler yükleniyor…"}
                </Text>
              </View>
            ) : unifiedPlatformFilter !== "all" ? (
              <View style={[styles.loadingBox, { gap: 12 }]}>
                <Text style={styles.emptySearchText}>
                  {`${PLATFORM_HUB_MAP.get(unifiedPlatformFilter)?.label || "Bu platform"} için ekli repo ve eklentilerinde eşleşen yapım bulunamadı.`}
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, justifyContent: "center" }}>
                  <FocusablePressable
                    disableFocusScale
                    focusRadius={RADII.pill}
                    onPress={() => {
                      const label = PLATFORM_HUB_MAP.get(unifiedPlatformFilter)?.label || "";
                      if (label) {
                        setSearchQuery(label);
                        void handleSearch(true, label);
                      }
                    }}
                    style={[
                      styles.heroPlayBtn,
                      { backgroundColor: theme.accent }
                    ]}
                  >
                    <Text style={[styles.heroPlayBtnText, { color: theme.onAccent }]}>
                      {`Kaynaklarda "${PLATFORM_HUB_MAP.get(unifiedPlatformFilter)?.label || ""}" Ara`}
                    </Text>
                  </FocusablePressable>
                  <FocusablePressable
                    disableFocusScale
                    focusRadius={RADII.pill}
                    onPress={() => setUnifiedPlatformFilter("all")}
                    style={[
                      styles.heroInfoBtn,
                      {
                        backgroundColor: theme.surfaceElevated,
                        borderColor: theme.borderTint
                      }
                    ]}
                  >
                    <Text style={styles.heroInfoBtnText}>Tüm Platformlara Dön</Text>
                  </FocusablePressable>
                </View>
              </View>
            ) : (
              <View style={styles.loadingBox}>
                <Text style={styles.emptySearchText}>
                  {unifiedCategoryFilter === "all"
                    ? "Vitrin şu an yüklenemedi. Yukarıdan tüm kaynaklarda arama yapabilirsin."
                    : "Bu kategori için vitrin içeriği bulunamadı. Yukarıdan arama yapabilirsin."}
                </Text>
              </View>
            )
          }
          initialNumToRender={isTvLayout ? 1 : 3}
          maxToRenderPerBatch={isTvLayout ? 1 : 3}
          windowSize={isTvLayout ? 3 : 5}
          updateCellsBatchingPeriod={isTvLayout ? 90 : 50}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.scrollContent,
            isTvLayout && { paddingTop: 2, paddingBottom: 16 }
          ]}
        />
      ) : (
        <FlatList
          key={`home-list-${activePlugin?.id || "none"}`}
          data={loadingHome ? [] : categoryRows}
          keyExtractor={item => item.id}
          renderItem={renderCategoryRow}
          removeClippedSubviews={false}
          ListHeaderComponent={catalogHeroHeader ?? undefined}
          onScrollBeginDrag={() => {
            Keyboard.dismiss();
            closeSearchHistory();
          }}
          onScroll={e => {
            if (searchHistoryOpenRef.current && e.nativeEvent.contentOffset.y > 10) {
              closeSearchHistory();
            }
          }}
          scrollEventThrottle={120}
          ListEmptyComponent={
            loadingHome ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator color={theme.accent} size="large" />
                <Text style={styles.loadingText}>
                  {activePlugin?.name} kataloğu yükleniyor…
                </Text>
              </View>
            ) : !homeError ? (
              <Text style={styles.emptySearchText}>
                Bu eklentide ana sayfa vitrini yok. Yukarıdan arama yapabilirsin.
              </Text>
            ) : undefined
          }
          initialNumToRender={isTvLayout ? 1 : 3}
          maxToRenderPerBatch={isTvLayout ? 1 : 3}
          windowSize={isTvLayout ? 3 : 5}
          updateCellsBatchingPeriod={isTvLayout ? 90 : 50}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.scrollContent,
            isTvLayout && { paddingTop: 2, paddingBottom: 16 }
          ]}
        />
      )}

      {/* Full-Screen Netflix-Style Content Detail Modal */}
      <Modal
        animationType={isTvLayout ? "none" : "fade"}
        transparent={false}
        visible={detailVisible}
        onRequestClose={closeDetailModal}
      >
        {detailVisible && (() => {
          const isSeries = Boolean(detailData?.episodes && detailData.episodes.length > 0);
          const hasWideBackdrop = Boolean(detailData?.backgroundPosterUrl);
          const heroBackdropUri = detailData?.backgroundPosterUrl || detailData?.posterUrl;
          const previewCandidates = isSeries ? seriesPreviewLinks : links;
          const isCompactH = isLandscape && screenHeight < 520;
          const heroHeight = isTvLayout
            ? tv.dim(280, 390)
            : isCompactH
              ? 220
              : screenWidth >= 680
                ? 360
                : 300;
          const topPad = isTvLayout
            ? tv.pad(18, 28)
            : Platform.OS === "android"
              ? Math.max(StatusBar.currentHeight ?? 24, 24) + 10
              : 18;
          const hPad = isTvLayout
            ? tv.pad(24, 48)
            : screenWidth >= 680
              ? 32
              : 18;
          const smartSeries = isSeries && detailData?.episodes
            ? resolveSmartSeriesResume(
                detailData.name,
                detailData.episodes,
                filteredEpisodes,
                episodeProgress,
                watchHistory,
                availableSeasons.length > 1
              )
            : null;
          const movieResume = !isSeries && detailData
            ? findMovieResumeEntry(watchHistory, detailData.name)
            : null;
          const savedInWatchlist = detailData
            ? isInWatchlist(
                watchlist,
                detailPluginIdRef.current || activePlugin?.id,
                detailData.url
              )
            : false;
          const resumeRatio = smartSeries?.isResume
            ? smartSeries.progressRatio
            : movieResume && movieResume.durationSeconds > 0
              ? Math.min(1, movieResume.positionSeconds / movieResume.durationSeconds)
              : 0;
          const activeProviderFailed =
            Boolean(detailError) ||
            (Boolean(detailActiveSourceKey) &&
              failedDetailSourceKeys.includes(detailActiveSourceKey));
          const isScanningDetail =
            loadingDetail ||
            curatedResolvingSource ||
            loadingLinks ||
            verifyingAltSources;
          const hasConfirmedOrUsableSeries =
            isSeries &&
            !isScanningDetail &&
            !activeProviderFailed &&
            Boolean(detailData?.episodes?.length);
          const hasPlayableConfirmed = isSeries
            ? (detailHasConfirmedSource && !activeProviderFailed) || hasConfirmedOrUsableSeries
            : links.length > 0 && (detailHasConfirmedSource || !activeProviderFailed);
          const primaryBusy =
            loadingDetail ||
            curatedResolvingSource ||
            (!hasPlayableConfirmed && (loadingLinks || verifyingAltSources));
          const primaryBtnLabel = primaryBusy
            ? "Kaynak aranıyor…"
            : !hasPlayableConfirmed
              ? "Çalışan kaynak yok"
              : isSeries
                ? smartSeries?.label || "İzle"
                : movieResume
                  ? "Kaldığın Yerden Devam Et"
                  : detailData?.type === "Live"
                    ? "Canlı İzle"
                    : "Oynat";
          const primaryDisabled =
            !detailData ||
            primaryBusy ||
            !hasPlayableConfirmed;
          const plotText = (detailData?.plot || "").trim();
          const showPlotToggle = plotText.length > 210;
          const showSourcesBlock =
            Boolean(detailData) &&
            (!isSeries || Boolean(selectedEpisodeName) || loadingLinks || curatedResolvingSource || Boolean(curatedSourceMessage));
          const visibleAltSources = detailAltSources.filter(
            e => !failedDetailSourceKeys.includes(`${e.pluginId}@@${e.url}`)
          );
          const providerBarSources = (() => {
            const seenUrls = new Set<string>();
            const seenNames = new Set<string>();
            const merged: UnifiedAltSourceEntry[] = [];
            const rawList = [...visibleAltSources, ...bundledCompatAltSourcesRef.current];
            // Prioritize active source so its pill always stays visible when deduplicating by provider name
            rawList.sort((a, b) => {
              const aAct = `${a.pluginId}@@${a.url}` === detailActiveSourceKey ? 0 : 1;
              const bAct = `${b.pluginId}@@${b.url}` === detailActiveSourceKey ? 0 : 1;
              return aAct - bAct;
            });
            for (const e of rawList) {
              const k = `${e.pluginId}@@${e.url}`;
              if (!e.pluginId || !e.url || seenUrls.has(k)) continue;
              if (failedDetailSourceKeys.includes(k)) continue;
              const normName = (e.pluginName || e.pluginId || "")
                .replace(/^0+\s+/, "")
                .trim()
                .toLowerCase();
              if (normName && seenNames.has(normName)) continue;
              seenUrls.add(k);
              if (normName) seenNames.add(normName);
              merged.push(e);
            }
            return merged;
          })();
          const otherSwitchableSources = providerBarSources.filter(
            e => `${e.pluginId}@@${e.url}` !== detailActiveSourceKey
          );
          const showProviderBar =
            providerBarSources.length > 1 ||
            (activeProviderFailed && otherSwitchableSources.length > 0);
          const maxInnerW = 1080;

          return (
            <View style={[styles.detailFullScreen, { backgroundColor: theme.background }]}>
              {/* Floating Circular Back Button */}
              <FocusablePressable
                disableFocusScale
                accessibilityLabel="Geri dön"
                onPress={closeDetailModal}
                style={[
                  styles.detailBackBtn,
                  {
                    top: topPad,
                    left: hPad,
                    backgroundColor: "rgba(10, 14, 22, 0.68)",
                    borderColor: "rgba(255, 255, 255, 0.16)"
                  },
                  isTvLayout && {
                    width: tv.dim(40, 48),
                    height: tv.dim(40, 48),
                    borderRadius: 24
                  }
                ]}
              >
                <ArrowLeftIcon size={isTvLayout ? 22 : 19} color="#FFFFFF" />
              </FocusablePressable>

              {/* Subtle Preview Badge + Mute Toggle (kept mounted stably to prevent TV focus jump) */}
              {detailPreviewEnabled && (
                <View
                  pointerEvents={heroPreviewPlaying ? "auto" : "none"}
                  importantForAccessibility={heroPreviewPlaying ? "auto" : "no-hide-descendants"}
                  style={[
                    styles.detailTopRightControls,
                    { top: topPad, right: hPad, opacity: heroPreviewPlaying ? 1 : 0 }
                  ]}
                >
                  <View
                    style={[
                      styles.detailPreviewBadge,
                      {
                        backgroundColor: "rgba(10, 14, 22, 0.68)",
                        borderColor: "rgba(255, 255, 255, 0.16)"
                      }
                    ]}
                  >
                    <View style={[styles.detailPreviewDot, { backgroundColor: theme.accent }]} />
                    <Text style={styles.detailPreviewBadgeText}>
                      {detailData?.type === "Live" ? "CANLI" : "ÖNİZLEME"}
                    </Text>
                  </View>
                  <FocusablePressable
                    disableFocusScale
                    focusable={heroPreviewPlaying}
                    accessible={heroPreviewPlaying}
                    accessibilityLabel={heroPreviewMuted ? "Sesi aç" : "Sesi kapat"}
                    onPress={() => setHeroPreviewMuted(prev => !prev)}
                    style={[
                      styles.detailMuteBtn,
                      {
                        backgroundColor: "rgba(10, 14, 22, 0.68)",
                        borderColor: "rgba(255, 255, 255, 0.16)"
                      },
                      isTvLayout && {
                        width: tv.dim(40, 48),
                        height: tv.dim(40, 48),
                        borderRadius: 24
                      }
                    ]}
                  >
                    {heroPreviewMuted ? (
                      <VolumeOffIcon size={isTvLayout ? 20 : 17} color="#FFFFFF" />
                    ) : (
                      <VolumeOnIcon size={isTvLayout ? 20 : 17} color={theme.accent} />
                    )}
                  </FocusablePressable>
                </View>
              )}

              {!detailData ? (
                <View style={styles.loadingBox}>
                  <ActivityIndicator color={theme.accent} size="large" />
                  <Text style={styles.loadingText}>
                    {detailError || "Detaylar getiriliyor…"}
                  </Text>
                </View>
              ) : (
                <FlatList
                  data={isSeries ? filteredEpisodes : []}
                  keyExtractor={(ep, idx) => `${ep.data}-${idx}`}
                  renderItem={renderEpisodeItem}
                  initialNumToRender={isTvLayout ? 8 : 10}
                  maxToRenderPerBatch={isTvLayout ? 6 : 8}
                  windowSize={isTvLayout ? 3 : 5}
                  removeClippedSubviews={Platform.OS === "android" && !isTvLayout}
                  contentContainerStyle={[
                    styles.detailFullScroll,
                    { paddingBottom: Platform.OS === "android" ? 48 : 36 }
                  ]}
                  ListHeaderComponent={
                    <View>
                      {/* Atmospheric Full-Bleed Netflix Hero Header with Highlight Video Preview */}
                      <View
                        style={[
                          styles.detailHeroSection,
                          {
                            backgroundColor: theme.background,
                            minHeight: heroHeight,
                            paddingTop: topPad + (isTvLayout ? 48 : 42)
                          }
                        ]}
                      >
                        <HeroPreviewPlayer
                          backdropUri={heroBackdropUri}
                          backdropHeaders={detailData.posterHeaders}
                          hasWideBackdrop={hasWideBackdrop}
                          links={
                            detailPreviewEnabled
                              ? lockedPreview?.links ?? previewCandidates
                              : EMPTY_PREVIEW_LINKS
                          }
                          isLive={detailData.type === "Live"}
                          active={detailVisible && detailPreviewEnabled}
                          muted={heroPreviewMuted}
                          isTvLayout={isTvLayout}
                          sessionKey={lockedPreview?.sessionKey ?? detailData.url}
                          onVideoActiveChange={setHeroPreviewPlaying}
                          onAllCandidatesFailed={() => {
                            if (trailerPreviewLink) {
                              setTrailerPreviewLink(null);
                            }
                            setLockedPreview(null);
                          }}
                        />

                        {/* Smooth Top + Left + Bottom Fade into theme.background (single static SVG across TV/WSA/mobile) */}
                        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                          <Svg width="100%" height="100%" viewBox="0 0 400 320" preserveAspectRatio="none">
                            <Defs>
                              <LinearGradient id="nfDetailTop" x1="0" y1="0" x2="0" y2="1">
                                <Stop offset="0%" stopColor={theme.background} stopOpacity="0.62" />
                                <Stop offset="28%" stopColor={theme.background} stopOpacity="0" />
                              </LinearGradient>
                              <LinearGradient id="nfDetailSide" x1="0" y1="0" x2="1" y2="0">
                                <Stop offset="0%" stopColor={theme.background} stopOpacity="0.88" />
                                <Stop offset="58%" stopColor={theme.background} stopOpacity="0.34" />
                                <Stop offset="100%" stopColor={theme.background} stopOpacity="0.06" />
                              </LinearGradient>
                              <LinearGradient id="nfDetailBottom" x1="0" y1="0" x2="0" y2="1">
                                <Stop offset="0%" stopColor={theme.background} stopOpacity="0" />
                                <Stop offset="52%" stopColor={theme.background} stopOpacity="0.46" />
                                <Stop offset="86%" stopColor={theme.background} stopOpacity="0.90" />
                                <Stop offset="100%" stopColor={theme.background} stopOpacity="1" />
                              </LinearGradient>
                            </Defs>
                            <Rect x="0" y="0" width="400" height="320" fill="url(#nfDetailTop)" />
                            <Rect x="0" y="0" width="400" height="320" fill="url(#nfDetailSide)" />
                            <Rect x="0" y="0" width="400" height="320" fill="url(#nfDetailBottom)" />
                          </Svg>
                        </View>

                        <View
                          style={[
                            styles.detailHeroInner,
                            {
                              maxWidth: maxInnerW,
                              paddingHorizontal: hPad
                            }
                          ]}
                        >
                          {detailData.posterUrl && (!hasWideBackdrop || isTvLayout || screenWidth >= 680) ? (
                            <SmartPosterImage
                              uri={detailData.posterUrl}
                              pageUrl={detailData.url}
                              headers={detailData.posterHeaders}
                              title={detailData.name}
                              contentType={detailData.type}
                              style={[
                                styles.detailHeroPoster,
                                isTvLayout && {
                                  width: tv.dim(104, 142),
                                  height: tv.dim(154, 210)
                                },
                                {
                                  backgroundColor: theme.card,
                                  borderColor: "rgba(255, 255, 255, 0.14)"
                                }
                              ]}
                              fallbackStyle={[
                                styles.detailHeroPoster,
                                isTvLayout && {
                                  width: tv.dim(104, 142),
                                  height: tv.dim(154, 210)
                                },
                                {
                                  backgroundColor: theme.card,
                                  borderColor: "rgba(255, 255, 255, 0.14)"
                                }
                              ]}
                              fallbackLabel={detailData.name}
                              resizeMode="cover"
                            />
                          ) : null}

                          <View style={styles.detailHeroCopy}>
                            <View style={styles.badgesRow}>
                              {!!detailPluginName && (
                                <View
                                  style={[
                                    styles.typeBadge,
                                    {
                                      backgroundColor: theme.accentSoft,
                                      borderWidth: 1,
                                      borderColor: theme.accentBorder
                                    }
                                  ]}
                                >
                                  <Text
                                    style={[
                                      styles.typeBadgeText,
                                      isTvLayout && { fontSize: tv.font(10, 13) },
                                      { color: theme.accent }
                                    ]}
                                  >
                                    {detailPluginName}
                                  </Text>
                                </View>
                              )}
                              <View
                                style={[
                                  styles.typeBadge,
                                  {
                                    backgroundColor: "rgba(16, 23, 34, 0.72)",
                                    borderWidth: 1,
                                    borderColor: "rgba(255, 255, 255, 0.14)"
                                  }
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.typeBadgeText,
                                    isTvLayout && { fontSize: tv.font(10, 13) }
                                  ]}
                                >
                                  {formatContentTypeLabel(detailData.type)}
                                </Text>
                              </View>
                              {providerBarSources.length > 1 && (
                                <View
                                  style={[
                                    styles.typeBadge,
                                    {
                                      backgroundColor: "rgba(16, 23, 34, 0.72)",
                                      borderWidth: 1,
                                      borderColor: theme.accentBorder
                                    }
                                  ]}
                                >
                                  <Text
                                    style={[
                                      styles.typeBadgeText,
                                      isTvLayout && { fontSize: tv.font(10, 13) },
                                      { color: theme.accent }
                                    ]}
                                  >
                                    {providerBarSources.length} sağlayıcı
                                  </Text>
                                </View>
                              )}
                            </View>

                            <Text
                              numberOfLines={3}
                              style={[
                                styles.detailHeroTitle,
                                isTvLayout && { fontSize: tv.font(24, 36), lineHeight: Math.round(tv.font(24, 36) * 1.24) }
                              ]}
                            >
                              {detailData.name}
                            </Text>

                            <View style={styles.detailHeroMetaRow}>
                              {!!detailData.year && (
                                <Text
                                  style={[
                                    styles.detailHeroMetaText,
                                    isTvLayout && { fontSize: tv.font(13, 17) }
                                  ]}
                                >
                                  {detailData.year}
                                </Text>
                              )}
                              {!!detailData.rating && (
                                <Text
                                  style={[
                                    styles.ratingText,
                                    isTvLayout && { fontSize: tv.font(13, 17) }
                                  ]}
                                >
                                  ★ {detailData.rating}
                                </Text>
                              )}
                              {isSeries && detailData.episodes ? (
                                <Text
                                  style={[
                                    styles.detailHeroMetaText,
                                    isTvLayout && { fontSize: tv.font(13, 17) }
                                  ]}
                                >
                                  {availableSeasons.length > 1
                                    ? `${availableSeasons.length} Sezon • ${detailData.episodes.length} Bölüm`
                                    : `${detailData.episodes.length} Bölüm`}
                                </Text>
                              ) : null}
                            </View>

                            {!!detailData.tags?.length && (
                              <Text
                                style={[
                                  styles.tagsText,
                                  isTvLayout && { fontSize: tv.font(12, 15) }
                                ]}
                                numberOfLines={2}
                              >
                                {detailData.tags.join("  •  ")}
                              </Text>
                            )}
                          </View>
                        </View>
                      </View>

                      {/* Main Content Body */}
                      <View
                        style={[
                          styles.detailBody,
                          { maxWidth: maxInnerW, paddingHorizontal: hPad }
                        ]}
                      >
                        {/* Netflix-Style Primary Action Bar */}
                        <View
                          style={[
                            styles.detailActionBar,
                            (isTvLayout || screenWidth >= 680) && { flexDirection: "row", alignItems: "center", flexWrap: "wrap" }
                          ]}
                        >
                          <View
                            style={
                              isTvLayout || screenWidth >= 680
                                ? { minWidth: isTvLayout ? 240 : 220 }
                                : { width: "100%" }
                            }
                          >
                            <FocusablePressable
                              disableFocusScale
                              hasTVPreferredFocus={isTvLayout}
                              disabled={primaryDisabled}
                              onPress={() =>
                                handlePlayDetailPrimary(
                                  smartSeries
                                    ? {
                                        episode: smartSeries.episode,
                                        resumeAtSeconds: smartSeries.resumeAtSeconds
                                      }
                                    : movieResume
                                      ? { resumeAtSeconds: movieResume.positionSeconds }
                                      : undefined
                                )
                              }
                              style={[
                                styles.detailPrimaryPlayBtn,
                                (isTvLayout || screenWidth >= 680) && { paddingHorizontal: 28 },
                                isTvLayout && { height: tv.dim(48, 56) },
                                { backgroundColor: theme.accent },
                                primaryDisabled && { opacity: 0.72 }
                              ]}
                            >
                              {primaryBusy ? (
                                <ActivityIndicator size="small" color={theme.onAccent} />
                              ) : (
                                <PlayIcon size={isTvLayout ? 18 : 16} color={theme.onAccent} />
                              )}
                              <Text
                                style={[
                                  styles.detailPrimaryPlayText,
                                  { color: theme.onAccent },
                                  isTvLayout && { fontSize: tv.font(15, 18) }
                                ]}
                              >
                                {primaryBtnLabel}
                              </Text>
                            </FocusablePressable>

                            {resumeRatio > 0 && (
                              <View style={[styles.detailResumeProgressTrack, { backgroundColor: theme.card }]}>
                                <View
                                  style={[
                                    styles.detailResumeProgressFill,
                                    {
                                      width: `${Math.round(resumeRatio * 100)}%`,
                                      backgroundColor: theme.accent
                                    }
                                  ]}
                                />
                              </View>
                            )}
                          </View>

                          {onToggleWatchlist && (
                            <FocusablePressable
                              disableFocusScale
                              onPress={handleToggleDetailWatchlist}
                              style={[
                                styles.detailWatchlistBtn,
                                !(isTvLayout || screenWidth >= 680) && { width: "100%" },
                                isTvLayout && { height: tv.dim(48, 56), paddingHorizontal: 22 },
                                {
                                  backgroundColor: savedInWatchlist ? theme.active : theme.surfaceElevated,
                                  borderColor: savedInWatchlist ? theme.accentBorder : theme.borderTint
                                }
                              ]}
                            >
                              {savedInWatchlist ? (
                                <BookmarkFilledIcon size={isTvLayout ? 18 : 16} color={theme.accent} />
                              ) : (
                                <BookmarkIcon size={isTvLayout ? 18 : 16} color={COLORS.text} />
                              )}
                              <Text
                                style={[
                                  styles.detailWatchlistBtnText,
                                  isTvLayout && { fontSize: tv.font(14, 17) },
                                  { color: savedInWatchlist ? theme.accent : COLORS.text }
                                ]}
                              >
                                {savedInWatchlist ? "Listemde" : "Listeme Ekle"}
                              </Text>
                            </FocusablePressable>
                          )}

                          {!isSeries && links.length > 0 && (
                            <View
                              style={[
                                styles.detailSourceCountPill,
                                {
                                  backgroundColor: theme.surfaceElevated,
                                  borderColor: theme.borderTint
                                }
                              ]}
                            >
                              <Text style={styles.detailSourceCountText}>
                                {links.length} kaynak hazır
                              </Text>
                            </View>
                          )}
                        </View>

                        {showProviderBar && (
                          <View style={styles.altProvidersWrap}>
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                              <Text style={styles.altProvidersLabel}>
                                {activeProviderFailed ? "Diğer Sağlayıcılar:" : "Sağlayıcılar:"}
                              </Text>
                              {verifyingAltSources && (
                                <ActivityIndicator size="small" color={theme.accent} />
                              )}
                            </View>
                            <ScrollView
                              horizontal
                              showsHorizontalScrollIndicator={false}
                              contentContainerStyle={styles.altProvidersRow}
                            >
                              {providerBarSources.map((entry, idx) => {
                                const key = `${entry.pluginId}@@${entry.url}`;
                                const isActive = key === detailActiveSourceKey;
                                return (
                                  <FocusablePressable
                                    key={`${key}-${idx}`}
                                    disableFocusScale
                                    onPress={() => handleSwitchDetailProvider(entry)}
                                    style={[
                                      styles.altProviderChip,
                                      {
                                        backgroundColor: isActive
                                          ? theme.accentSoft
                                          : theme.surfaceElevated,
                                        borderColor: isActive
                                          ? theme.accentBorder
                                          : theme.borderTint
                                      }
                                    ]}
                                  >
                                    <Text
                                      numberOfLines={1}
                                      style={[
                                        styles.altProviderChipText,
                                        isTvLayout && { fontSize: tv.font(11, 14) },
                                        {
                                          color: isActive ? theme.accent : COLORS.text
                                        }
                                      ]}
                                    >
                                      {entry.pluginName || `Kaynak ${idx + 1}`}
                                      {entry.quality ? ` • ${entry.quality}` : ""}
                                    </Text>
                                  </FocusablePressable>
                                );
                              })}
                            </ScrollView>
                          </View>
                        )}

                        {Boolean(detailError) && !loadingDetail && !showSourcesBlock && (
                          <View
                            style={{
                              padding: 12,
                              borderRadius: RADII.md,
                              backgroundColor: theme.surfaceElevated,
                              borderWidth: 1,
                              borderColor: theme.borderTint,
                              gap: 10
                            }}
                          >
                            <Text style={styles.hintText}>
                              {detailError}
                              {otherSwitchableSources.length > 0
                                ? " Yukarıdaki diğer sağlayıcılardan birine geçebilirsin."
                                : ""}
                            </Text>
                            {otherSwitchableSources.length === 0 && !verifyingAltSources && detailData && (
                              <FocusablePressable
                                disableFocusScale
                                onPress={() => {
                                  const title = detailData.name;
                                  closeDetailModal();
                                  setSelectedSourceFilterId("all");
                                  setUnifiedCategoryFilter("all");
                                  void handleSearchRef.current(true, title);
                                }}
                                style={[
                                  styles.seasonChip,
                                  {
                                    alignSelf: "flex-start",
                                    flexDirection: "row",
                                    alignItems: "center",
                                    gap: 7,
                                    backgroundColor: theme.card,
                                    borderColor: theme.borderTint
                                  }
                                ]}
                              >
                                <SearchIcon size={13} color={theme.accent} />
                                <Text style={[styles.seasonChipText, { color: COLORS.text }]}>
                                  Tüm Kaynaklarda Ara
                                </Text>
                              </FocusablePressable>
                            )}
                          </View>
                        )}

                        {/* Synopsis */}
                        {plotText ? (
                          <FocusablePressable
                            disableFocusScale
                            focusable={showPlotToggle}
                            focusRadius={8}
                            onPress={
                              showPlotToggle ? () => setPlotExpanded(prev => !prev) : undefined
                            }
                            style={styles.detailPlotWrap}
                          >
                            <Text
                              numberOfLines={plotExpanded || !showPlotToggle ? undefined : 4}
                              style={[
                                styles.plotText,
                                isTvLayout && { fontSize: tv.font(14, 18), lineHeight: Math.round(tv.font(14, 18) * 1.42) }
                              ]}
                            >
                              {plotText}
                            </Text>
                            {showPlotToggle && (
                              <Text
                                style={[
                                  styles.plotToggleText,
                                  { color: theme.accent }
                                ]}
                              >
                                {plotExpanded ? "Daha az göster" : "Devamını oku"}
                              </Text>
                            )}
                          </FocusablePressable>
                        ) : loadingDetail ? (
                          <View style={styles.shimmerPlotWrap}>
                            <ShimmerPlaceholder height={13} width="96%" borderRadius={6} />
                            <ShimmerPlaceholder height={13} width="84%" borderRadius={6} />
                            <ShimmerPlaceholder height={13} width="60%" borderRadius={6} />
                          </View>
                        ) : null}

                        {!!curatedCastLine && (
                          <Text
                            numberOfLines={2}
                            style={[
                              styles.tagsText,
                              { marginTop: -4, marginBottom: 4 },
                              isTvLayout && { fontSize: tv.font(12, 15) }
                            ]}
                          >
                            {curatedCastLine}
                          </Text>
                        )}

                        {/* Sources (shown for Movies/Live, or after selecting an episode, or while resolving curated source) */}
                        {showSourcesBlock && (
                          <View style={styles.subSection}>
                            <View style={styles.subSectionHeaderRow}>
                              <Text
                                style={[
                                  styles.subSectionTitle,
                                  isTvLayout && { fontSize: tv.font(16, 22) }
                                ]}
                              >
                                {selectedEpisodeName
                                  ? `${selectedEpisodeName} • Kaynaklar`
                                  : "Oynatma Kaynakları"}
                              </Text>
                              {(loadingLinks || curatedResolvingSource) && links.length > 0 && (
                                <ActivityIndicator size="small" color={theme.accent} />
                              )}
                            </View>

                            {(loadingLinks || loadingDetail || curatedResolvingSource) && links.length === 0 ? (
                              <View style={styles.shimmerLinksWrap}>
                                {!!curatedSourceMessage && (
                                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 }}>
                                    <ActivityIndicator size="small" color={theme.accent} />
                                    <Text style={styles.hintText}>{curatedSourceMessage}</Text>
                                  </View>
                                )}
                                <ShimmerPlaceholder height={58} borderRadius={12} />
                                <ShimmerPlaceholder height={58} borderRadius={12} />
                              </View>
                            ) : links.length > 0 ? (
                              links.map((link, idx) => (
                                <FocusablePressable
                                  key={`${link.url}-${idx}`}
                                  disableFocusScale
                                  onPress={() => playExtractorLink(link)}
                                  style={[
                                    styles.linkCard,
                                    isTvLayout && { padding: tv.pad(12, 16) },
                                    {
                                      backgroundColor: theme.surfaceElevated,
                                      borderColor: theme.borderTint
                                    }
                                  ]}
                                >
                                  <View style={styles.linkInfo}>
                                    <Text
                                      numberOfLines={1}
                                      style={[
                                        styles.linkName,
                                        isTvLayout && { fontSize: tv.font(14, 18) }
                                      ]}
                                    >
                                      {link.name || link.source}
                                    </Text>
                                    <View style={styles.linkMetaRow}>
                                      <Text
                                        numberOfLines={1}
                                        style={[
                                          styles.linkMeta,
                                          isTvLayout && { fontSize: tv.font(11, 15) }
                                        ]}
                                      >
                                        {link.source}
                                      </Text>
                                      {!!link.quality && (
                                        <View
                                          style={[
                                            styles.linkTagChip,
                                            { backgroundColor: theme.card }
                                          ]}
                                        >
                                          <Text style={styles.linkTagChipText}>
                                            {link.quality}
                                          </Text>
                                        </View>
                                      )}
                                      {(() => {
                                        const fmt =
                                          getCachedStreamContentType(link.url) ||
                                          inferInitialContentType(link.url, link.isM3u8);
                                        if (fmt === "auto") return null;
                                        const label =
                                          fmt === "hls"
                                            ? "HLS"
                                            : fmt === "dash"
                                              ? "DASH"
                                              : fmt === "smoothStreaming"
                                                ? "Smooth"
                                                : "Video";
                                        return (
                                          <View
                                            style={[
                                              styles.linkTagChip,
                                              { backgroundColor: theme.accentSoft }
                                            ]}
                                          >
                                            <Text
                                              style={[
                                                styles.linkTagChipText,
                                                { color: theme.accent }
                                              ]}
                                            >
                                              {label}
                                            </Text>
                                          </View>
                                        );
                                      })()}
                                    </View>
                                  </View>
                                  <View
                                    style={[
                                      styles.linkPlayCircle,
                                      isTvLayout && { width: 42, height: 42, borderRadius: 21 },
                                      { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }
                                    ]}
                                  >
                                    <View style={{ marginLeft: 1.5 }}>
                                      <PlayIcon size={isTvLayout ? 15 : 13} color={theme.accent} />
                                    </View>
                                  </View>
                                </FocusablePressable>
                              ))
                            ) : (
                              <View style={{ gap: 10 }}>
                                <Text style={styles.hintText}>
                                  {curatedSourceMessage || detailError || "Henüz oynatılabilir kaynak bulunamadı."}
                                </Text>
                                {curatedTargetRef.current && detailData && (
                                  <FocusablePressable
                                    disableFocusScale
                                    onPress={() => {
                                      const title = detailData.name;
                                      closeDetailModal();
                                      setUnifiedCategoryFilter("all");
                                      void handleSearchRef.current(true, title);
                                    }}
                                    style={[
                                      styles.seasonChip,
                                      {
                                        alignSelf: "flex-start",
                                        flexDirection: "row",
                                        alignItems: "center",
                                        gap: 7,
                                        backgroundColor: theme.surfaceElevated,
                                        borderColor: theme.borderTint
                                      }
                                    ]}
                                  >
                                    <SearchIcon size={13} color={theme.accent} />
                                    <Text style={[styles.seasonChipText, { color: COLORS.text }]}>
                                      Tüm Kaynaklarda Manuel Ara
                                    </Text>
                                  </FocusablePressable>
                                )}
                              </View>
                            )}
                          </View>
                        )}

                        {/* Season Filter & Episodes Header */}
                        {isSeries && (
                          <View style={styles.subSection}>
                            <Text
                              style={[
                                styles.subSectionTitle,
                                isTvLayout && { fontSize: tv.font(16, 22) }
                              ]}
                            >
                              Bölümler ({filteredEpisodes.length})
                            </Text>
                            {availableSeasons.length > 1 && (
                              <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentContainerStyle={styles.seasonRow}
                              >
                                <FocusablePressable
                                  disableFocusScale
                                  onPress={() => setSelectedSeason("all")}
                                  style={[
                                    styles.seasonChip,
                                    {
                                      backgroundColor: theme.surfaceElevated,
                                      borderColor: theme.borderTint
                                    },
                                    selectedSeason === "all" && {
                                      borderColor: theme.accentBorder,
                                      backgroundColor: theme.active
                                    }
                                  ]}
                                >
                                  <Text
                                    style={[
                                      styles.seasonChipText,
                                      isTvLayout && { fontSize: tv.font(12, 15) },
                                      selectedSeason === "all" && {
                                        color: theme.accent,
                                        fontWeight: "800"
                                      }
                                    ]}
                                  >
                                    Tümü
                                  </Text>
                                </FocusablePressable>
                                {availableSeasons.map(s => (
                                  <FocusablePressable
                                    key={`season-${s}`}
                                    disableFocusScale
                                    onPress={() => setSelectedSeason(s)}
                                    style={[
                                      styles.seasonChip,
                                      {
                                        backgroundColor: theme.surfaceElevated,
                                        borderColor: theme.borderTint
                                      },
                                      selectedSeason === s && {
                                        borderColor: theme.accentBorder,
                                        backgroundColor: theme.active
                                      }
                                    ]}
                                  >
                                    <Text
                                      style={[
                                        styles.seasonChipText,
                                        isTvLayout && { fontSize: tv.font(12, 15) },
                                        selectedSeason === s && {
                                          color: theme.accent,
                                          fontWeight: "800"
                                        }
                                      ]}
                                    >
                                      Sezon {s}
                                    </Text>
                                  </FocusablePressable>
                                ))}
                              </ScrollView>
                            )}
                          </View>
                        )}
                      </View>
                    </View>
                  }
                />
              )}
            </View>
          );
        })()}
      </Modal>
      {/* Source / Plugin Filter Popup Modal ("Tümü" = Unified Home, or pick a specific plugin page) */}
      <Modal
        visible={searchFilterVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setSearchFilterVisible(false)}
      >
        <View style={styles.tvPickerBackdrop}>
          <Pressable
            focusable={false}
            accessible={false}
            style={StyleSheet.absoluteFill}
            onPress={() => setSearchFilterVisible(false)}
          />
          <AnimatedModalCard
            visible={searchFilterVisible}
            style={[
              styles.tvPickerCard,
              isTvLayout && { maxWidth: 680, padding: tv.pad(18, 26), gap: tv.pad(12, 16) },
              { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
            ]}
          >
            <View style={styles.tvPickerHeader}>
              <Text style={[styles.tvPickerTitle, isTvLayout && { fontSize: tv.font(17, 22) }]}>
                Filtrele
              </Text>
              <FocusablePressable
                disableFocusScale
                accessibilityLabel="Kapat"
                onPress={() => setSearchFilterVisible(false)}
                style={[
                  styles.tvPickerClose,
                  isTvLayout && { width: tv.dim(38, 46), height: tv.dim(38, 46) },
                  { backgroundColor: theme.card }
                ]}
              >
                <CloseIcon size={isTvLayout ? tv.dim(18, 22) : 16} color={COLORS.text} />
              </FocusablePressable>
            </View>

            {/* Segmented tabs: Kategoriler | Eklenti & Repo */}
            <View
              style={{
                flexDirection: "row",
                gap: 8,
                padding: 4,
                borderRadius: RADII.md,
                backgroundColor: theme.card,
                borderWidth: 1,
                borderColor: theme.borderTint
              }}
            >
              <FocusablePressable
                disableFocusScale
                containerStyle={{ flex: 1 }}
                focusRadius={RADII.sm}
                onPress={() => setFilterModalTab("category")}
                style={{
                  width: "100%",
                  height: isTvLayout ? tv.dim(36, 42) : 36,
                  borderRadius: RADII.sm,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: filterModalTab === "category" ? theme.accent : "transparent"
                }}
              >
                <Text
                  numberOfLines={1}
                  style={{
                    fontSize: isTvLayout ? tv.font(13, 15) : 13,
                    fontWeight: "800",
                    color: filterModalTab === "category" ? theme.onAccent : COLORS.textSecondary
                  }}
                >
                  Kategoriler
                </Text>
              </FocusablePressable>
              <FocusablePressable
                disableFocusScale
                containerStyle={{ flex: 1 }}
                focusRadius={RADII.sm}
                onPress={() => setFilterModalTab("source")}
                style={{
                  width: "100%",
                  height: isTvLayout ? tv.dim(36, 42) : 36,
                  borderRadius: RADII.sm,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: filterModalTab === "source" ? theme.accent : "transparent"
                }}
              >
                <Text
                  numberOfLines={1}
                  style={{
                    fontSize: isTvLayout ? tv.font(13, 15) : 13,
                    fontWeight: "800",
                    color: filterModalTab === "source" ? theme.onAccent : COLORS.textSecondary
                  }}
                >
                  {`Eklenti & Repo (${runnablePlugins.length})`}
                </Text>
              </FocusablePressable>
            </View>

            {filterModalTab === "category" ? (
              <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ paddingBottom: 6 }}>
                <View
                  style={{
                    flexDirection: "row",
                    flexWrap: "wrap",
                    gap: isTvLayout ? 10 : 8
                  }}
                >
                  {activeCategoryChips.map(chip => {
                    const active = unifiedSearchEnabled && unifiedCategoryFilter === chip.key;
                    return (
                      <FocusablePressable
                        key={`modal-cat-${chip.key}`}
                        disableFocusScale
                        hasTVPreferredFocus={isTvLayout && active}
                        focusRadius={RADII.md}
                        onPress={() => {
                          if (!unifiedSearchEnabled) {
                            setSelectedSourceFilterId("all");
                          }
                          setUnifiedCategoryFilter(chip.key);
                          setSearchFilterVisible(false);
                        }}
                        style={{
                          minWidth: isTvLayout ? 176 : "46%",
                          flexGrow: 1,
                          height: isTvLayout ? tv.dim(44, 52) : 44,
                          paddingHorizontal: 14,
                          borderRadius: RADII.md,
                          borderWidth: 1,
                          flexDirection: "row",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 8,
                          backgroundColor: active ? theme.accent : theme.card,
                          borderColor: active ? theme.accent : theme.borderTint
                        }}
                      >
                        <Text
                          numberOfLines={1}
                          style={{
                            fontSize: isTvLayout ? tv.font(13, 16) : 13,
                            fontWeight: active ? "800" : "700",
                            color: active ? theme.onAccent : COLORS.text
                          }}
                        >
                          {chip.label}
                        </Text>
                        {typeof chip.count === "number" ? (
                          <Text
                            style={{
                              fontSize: isTvLayout ? tv.font(11, 13) : 11,
                              fontWeight: "700",
                              color: active ? theme.onAccent : COLORS.muted
                            }}
                          >
                            {chip.count}
                          </Text>
                        ) : active ? (
                          <CheckIcon size={isTvLayout ? 15 : 13} color={theme.onAccent} />
                        ) : null}
                      </FocusablePressable>
                    );
                  })}
                </View>
              </ScrollView>
            ) : (
            <>
            {runnablePlugins.length > 6 && (
              <View
                style={[
                  styles.searchBox,
                  {
                    backgroundColor: theme.card,
                    borderColor: theme.borderTint,
                    flex: 0,
                    height: isTvLayout ? tv.dim(40, 46) : 38
                  }
                ]}
              >
                <View style={styles.searchIconWrap}>
                  <SearchIcon size={isTvLayout ? 16 : 14} color={COLORS.muted} />
                </View>
                <TvTextInput
                  isTvLayout={isTvLayout}
                  accessibilityLabel="Eklenti ara"
                  placeholder="Eklenti veya repo ara…"
                  placeholderTextColor={COLORS.muted}
                  value={sourceFilterQuery}
                  onChangeText={setSourceFilterQuery}
                  style={[styles.searchInput, isTvLayout && { fontSize: tv.font(13, 15) }]}
                />
                {!!sourceFilterQuery && (
                  <FocusablePressable
                    disableFocusScale
                    focusRadius={8}
                    accessibilityLabel="Temizle"
                    onPress={() => setSourceFilterQuery("")}
                    style={styles.clearTouch}
                  >
                    <CloseIcon size={14} color={COLORS.muted} />
                  </FocusablePressable>
                )}
              </View>
            )}

            {repoGroups.length > 1 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ flexGrow: 0 }}
                contentContainerStyle={{ gap: 6, paddingRight: 8, alignItems: "center" }}
              >
                {[
                  { repoName: "all", label: "Tüm Repolar" },
                  ...repoGroups.map(g => ({
                    repoName: g.repoName,
                    label: `${g.repoName} (${g.plugins.length})`
                  }))
                ].map(rc => {
                  const active = sourceFilterRepo === rc.repoName;
                  return (
                    <FocusablePressable
                      key={`repo-chip-${rc.repoName}`}
                      disableFocusScale
                      focusRadius={RADII.pill}
                      onPress={() => setSourceFilterRepo(rc.repoName)}
                      style={{
                        height: isTvLayout ? tv.dim(30, 36) : 30,
                        paddingHorizontal: 12,
                        borderRadius: RADII.pill,
                        borderWidth: 1,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: active ? theme.accent : theme.card,
                        borderColor: active ? theme.accent : theme.borderTint
                      }}
                    >
                      <Text
                        numberOfLines={1}
                        style={{
                          fontSize: isTvLayout ? tv.font(11, 13) : 11,
                          fontWeight: active ? "800" : "600",
                          color: active ? theme.onAccent : COLORS.textSecondary
                        }}
                      >
                        {rc.label}
                      </Text>
                    </FocusablePressable>
                  );
                })}
              </ScrollView>
            )}

            <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={styles.tvPickerList}>
              <FocusablePressable
                disableFocusScale
                hasTVPreferredFocus={isTvLayout && !selectedFilterPlugin}
                onPress={() => {
                  setSelectedSourceFilterId("all");
                  setSearchFilterVisible(false);
                  clearSearch();
                }}
                style={[
                  styles.tvPickerRow,
                  {
                    backgroundColor: !selectedFilterPlugin ? theme.active : theme.card,
                    borderColor: !selectedFilterPlugin ? theme.accentBorder : theme.borderTint,
                    marginBottom: 8
                  }
                ]}
              >
                <View style={styles.tvPickerRowLeft}>
                  <View
                    style={[
                      styles.filterCheckBox,
                      !selectedFilterPlugin && {
                        backgroundColor: theme.accent,
                        borderColor: theme.accent
                      }
                    ]}
                  >
                    {!selectedFilterPlugin && (
                      <CheckIcon size={isTvLayout ? 13 : 11} color={theme.onAccent} />
                    )}
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text
                      style={[
                        styles.tvPickerRowText,
                        isTvLayout && { fontSize: tv.font(14, 17) },
                        !selectedFilterPlugin && { color: theme.accent, fontWeight: "800" }
                      ]}
                    >
                      Tümü
                    </Text>
                    <Text style={{ fontSize: isTvLayout ? tv.font(11, 13) : 11, color: COLORS.muted }}>
                      Tüm kaynaklar • Birleşik vitrin ve toplu arama
                    </Text>
                  </View>
                </View>
              </FocusablePressable>

              {(() => {
                const fq = normalizeSearchText(sourceFilterQuery);
                const repoFiltered =
                  sourceFilterRepo === "all"
                    ? repoGroups
                    : repoGroups.filter(g => g.repoName === sourceFilterRepo);
                const visibleGroups = fq
                  ? repoFiltered
                      .map(g => ({
                        ...g,
                        plugins: g.plugins.filter(
                          p =>
                            normalizeSearchText(p.name).includes(fq) ||
                            normalizeSearchText(g.repoName).includes(fq)
                        )
                      }))
                      .filter(g => g.plugins.length > 0)
                  : repoFiltered;

                if (visibleGroups.length === 0) {
                  return (
                    <Text
                      style={{
                        color: COLORS.muted,
                        fontSize: isTvLayout ? tv.font(13, 15) : 13,
                        textAlign: "center",
                        paddingVertical: 18
                      }}
                    >
                      {runnablePlugins.length === 0
                        ? "Henüz kurulu bir eklenti yok. Eklentiler sekmesinden ekleyebilirsin."
                        : "Aramana uyan eklenti bulunamadı."}
                    </Text>
                  );
                }

                return visibleGroups.map(group => (
                  <View key={`src-grp-${group.repoName}`} style={{ gap: 6, marginBottom: 10 }}>
                    <Text
                      style={{
                        fontSize: isTvLayout ? tv.font(11, 13) : 11,
                        fontWeight: "700",
                        color: COLORS.muted,
                        paddingHorizontal: 4,
                        textTransform: "uppercase",
                        letterSpacing: 0.4
                      }}
                    >
                      {group.repoName} ({group.plugins.length})
                    </Text>

                    {group.plugins.map(plugin => {
                      const active = selectedFilterPlugin?.id === plugin.id;
                      return (
                        <FocusablePressable
                          key={`src-plg-${plugin.id}`}
                          disableFocusScale
                          hasTVPreferredFocus={isTvLayout && active}
                          onPress={() => {
                            onSelectPlugin(plugin.id);
                            setSelectedSourceFilterId(plugin.id);
                            setSearchFilterVisible(false);
                            clearSearch();
                          }}
                          style={[
                            styles.tvPickerRow,
                            {
                              paddingVertical: isTvLayout ? tv.pad(10, 12) : 10,
                              backgroundColor: active ? theme.active : theme.surface,
                              borderColor: active ? theme.accentBorder : theme.borderTint
                            }
                          ]}
                        >
                          <View style={styles.tvPickerRowLeft}>
                            <View
                              style={[
                                styles.filterCheckBox,
                                active && {
                                  backgroundColor: theme.accent,
                                  borderColor: theme.accent
                                }
                              ]}
                            >
                              {active && (
                                <CheckIcon size={isTvLayout ? 13 : 11} color={theme.onAccent} />
                              )}
                            </View>
                            {!!plugin.language && <LanguageFlag language={plugin.language} />}
                            <Text
                              numberOfLines={1}
                              style={[
                                styles.tvPickerRowText,
                                isTvLayout && { fontSize: tv.font(13, 16) },
                                active && { color: theme.accent, fontWeight: "800" }
                              ]}
                            >
                              {plugin.name}
                            </Text>
                          </View>
                        </FocusablePressable>
                      );
                    })}
                  </View>
                ));
              })()}
            </ScrollView>
            </>
            )}
          </AnimatedModalCard>
        </View>
      </Modal>

      {/* TV-Friendly Repo / Plugin Selector Popup */}
      <Modal
        visible={tvPickerMode !== "none"}
        transparent
        animationType="fade"
        onRequestClose={() => setTvPickerMode("none")}
      >
        <View style={styles.tvPickerBackdrop}>
          <Pressable
            focusable={false}
            accessible={false}
            style={StyleSheet.absoluteFill}
            onPress={() => setTvPickerMode("none")}
          />
          <AnimatedModalCard
            visible={tvPickerMode !== "none"}
            style={[
              styles.tvPickerCard,
              isTvLayout && { maxWidth: 640, padding: tv.pad(18, 26), gap: tv.pad(12, 16) },
              { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
            ]}
          >
            <View style={styles.tvPickerHeader}>
              <Text style={[styles.tvPickerTitle, isTvLayout && { fontSize: tv.font(17, 22) }]}>
                {tvPickerMode === "repo"
                  ? "Repo Seç"
                  : `${selectedRepoName} Eklentileri`}
              </Text>
              <FocusablePressable
                disableFocusScale
                accessibilityLabel="Kapat"
                onPress={() => setTvPickerMode("none")}
                style={[
                  styles.tvPickerClose,
                  isTvLayout && { width: tv.dim(38, 46), height: tv.dim(38, 46) },
                  { backgroundColor: theme.card }
                ]}
              >
                <CloseIcon size={isTvLayout ? tv.dim(18, 22) : 16} color={COLORS.text} />
              </FocusablePressable>
            </View>
            <ScrollView contentContainerStyle={[styles.tvPickerList, { paddingHorizontal: 4, paddingTop: 4 }]}>
              {tvPickerMode === "repo"
                ? repoGroups.map((group, idx) => {
                    const hasActive = repoGroups.some(g => g.repoName === selectedRepoName);
                    const active = group.repoName === selectedRepoName;
                    return (
                      <FocusablePressable
                        key={group.repoName}
                        disableFocusScale
                        hasTVPreferredFocus={isTvLayout && (active || (!hasActive && idx === 0))}
                        onPress={() => {
                          handleSelectRepo(group.repoName);
                          setTvPickerMode("none");
                        }}
                        style={[
                          styles.tvPickerRow,
                          { backgroundColor: theme.card },
                          active && {
                            backgroundColor: theme.active,
                            borderColor: theme.accentBorder
                          }
                        ]}
                      >
                        <Text
                          style={[
                            styles.tvPickerRowText,
                            active && { color: theme.accent, fontWeight: "800" }
                          ]}
                        >
                          {group.repoName}
                        </Text>
                        <Text style={styles.tvPickerCount}>
                          {group.plugins.length} eklenti
                        </Text>
                      </FocusablePressable>
                    );
                  })
                : pluginsInSelectedRepo.map((plugin, idx) => {
                    const hasActive = pluginsInSelectedRepo.some(p => p.id === activePlugin?.id);
                    const active = activePlugin?.id === plugin.id;
                    return (
                      <FocusablePressable
                        key={plugin.id}
                        disableFocusScale
                        hasTVPreferredFocus={isTvLayout && (active || (!hasActive && idx === 0))}
                        onPress={() => {
                          handleSelectProviderChip(plugin.id);
                          setTvPickerMode("none");
                        }}
                        style={[
                          styles.tvPickerRow,
                          { backgroundColor: theme.card },
                          active && {
                            backgroundColor: theme.active,
                            borderColor: theme.accentBorder
                          }
                        ]}
                      >
                        <View style={styles.tvPickerRowLeft}>
                          {!!plugin.language && <LanguageFlag language={plugin.language} />}
                          <Text
                            style={[
                              styles.tvPickerRowText,
                              active && { color: theme.accent, fontWeight: "800" }
                            ]}
                          >
                            {plugin.name}
                          </Text>
                        </View>
                        {active && <CheckIcon size={14} color={theme.accent} />}
                      </FocusablePressable>
                    );
                  })}
            </ScrollView>
          </AnimatedModalCard>
        </View>
      </Modal>
    </View>
  );
});

const styles = StyleSheet.create({
  tvFilterBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    gap: 10
  },
  tvFilterBtn: {
    flex: 1,
    height: 46,
    paddingHorizontal: 14,
    borderRadius: RADII.md,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8
  },
  tvFilterText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "800"
  },
  tvFilterArrow: {
    fontSize: 16,
    fontWeight: "800"
  },
  tvRefreshBtn: {
    height: 46,
    paddingHorizontal: 16,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  tvPickerBackdrop: {
    flex: 1,
    backgroundColor: "rgba(3, 4, 7, 0.82)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20
  },
  tvPickerCard: {
    width: "100%",
    maxWidth: 520,
    maxHeight: "80%",
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 16,
    gap: 12
  },
  tvPickerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  tvPickerTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: "800"
  },
  tvPickerClose: {
    width: 36,
    height: 36,
    borderRadius: RADII.sm,
    alignItems: "center",
    justifyContent: "center"
  },
  tvPickerCloseText: {
    color: COLORS.text,
    fontSize: 22,
    lineHeight: 24
  },
  tvPickerList: {
    gap: 8
  },
  tvPickerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  tvPickerRowLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  tvPickerRowText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700"
  },
  tvPickerCount: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "700"
  },
  filterCheckBox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: COLORS.muted,
    alignItems: "center",
    justifyContent: "center"
  },
  container: {
    flex: 1
  },
  scrollContent: {
    paddingBottom: 28
  },
  topControls: {
    paddingTop: 10,
    gap: 10
  },
  selectorGroup: {
    gap: 5
  },
  selectorTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16
  },
  selectorLabel: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "800",
    paddingHorizontal: 16,
    letterSpacing: 0.3
  },
  refreshMiniBtn: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  refreshMiniText: {
    fontSize: 10,
    fontWeight: "800"
  },
  chipRow: {
    paddingHorizontal: 16,
    gap: 8
  },
  repoChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  repoChipText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700"
  },
  countPill: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: RADII.pill
  },
  countPillText: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: "800"
  },
  providerChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  providerChipText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "600"
  },
  searchBlock: {
    paddingHorizontal: 16,
    gap: 8,
    marginTop: 2
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  searchBox: {
    flex: 1,
    height: 42,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.md
  },
  searchGlyph: {
    color: COLORS.muted,
    fontSize: 18,
    marginRight: 6
  },
  searchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 12
  },
  clearTouch: {
    paddingHorizontal: 5,
    paddingVertical: 2
  },
  clearText: {
    color: COLORS.muted,
    fontSize: 20
  },
  searchBtn: {
    height: 42,
    paddingHorizontal: 16,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center"
  },
  searchBtnText: {
    color: COLORS.background,
    fontSize: 12,
    fontWeight: "800"
  },
  scopeSwitchRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  scopeChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  scopeChipText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "700"
  },
  searchResultsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    marginTop: 6,
    marginBottom: 8
  },
  searchStatusWrap: {
    flex: 1,
    gap: 3
  },
  sectionTitleInline: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800"
  },
  progressRow: {
    flexDirection: "row",
    alignItems: "center"
  },
  progressText: {
    color: COLORS.muted,
    fontSize: 11
  },
  searchGridRow: {
    paddingHorizontal: 16,
    gap: 12,
    marginBottom: 14
  },
  section: {
    marginTop: 16
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
    paddingHorizontal: 16,
    marginBottom: 9
  },
  sectionSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "600",
    paddingHorizontal: 16,
    marginBottom: 7
  },
  searchRepoCard: {
    marginHorizontal: 14,
    marginTop: 10,
    borderRadius: RADII.lg,
    borderWidth: 1,
    paddingTop: 10,
    paddingBottom: 8,
    overflow: "hidden"
  },
  searchRepoHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingBottom: 8
  },
  searchRepoDot: {
    width: 6,
    height: 16,
    borderRadius: 3
  },
  searchRepoTitle: {
    flex: 1,
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800"
  },
  searchRepoCount: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "700"
  },
  searchPluginDivider: {
    borderTopWidth: 1,
    marginTop: 6,
    paddingTop: 6
  },
  searchPluginSideRow: {
    flexDirection: "row",
    alignItems: "center"
  },
  searchPluginStackRow: {
    gap: 4
  },
  searchPluginLabelCol: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    justifyContent: "center",
    borderRightWidth: 1,
    gap: 2
  },
  searchPluginLabelTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingTop: 2
  },
  searchPluginName: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700"
  },
  searchPluginCount: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "600"
  },
  searchPluginListFlex: {
    flex: 1,
    minWidth: 0
  },
  searchPluginCarouselSide: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    gap: CARD_GAP
  },
  linkText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: "800"
  },
  carousel: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    gap: CARD_GAP
  },
  posterCard: {
    width: CARD_WIDTH + 6,
    padding: 3,
    borderRadius: RADII.md
  },
  posterImageWrap: {
    width: CARD_WIDTH,
    height: 174,
    borderRadius: RADII.md,
    overflow: "hidden",
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  posterImage: {
    width: "100%",
    height: "100%"
  },
  posterFallback: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.card
  },
  posterFallbackText: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "800"
  },
  qualityBadge: {
    position: "absolute",
    top: 6,
    left: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    backgroundColor: COLORS.overlay
  },
  qualityBadgeText: {
    color: COLORS.accent,
    fontSize: 9,
    fontWeight: "800"
  },
  ratingBadge: {
    position: "absolute",
    bottom: 6,
    right: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    backgroundColor: COLORS.overlay
  },
  ratingBadgeText: {
    color: COLORS.amber,
    fontSize: 10,
    fontWeight: "800"
  },
  sourceCountBadge: {
    position: "absolute",
    top: 6,
    right: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    backgroundColor: COLORS.overlay
  },
  sourceCountBadgeText: {
    color: COLORS.text,
    fontSize: 9,
    fontWeight: "800"
  },
  altProvidersWrap: {
    marginTop: 4,
    marginBottom: 8,
    gap: 6
  },
  altProvidersLabel: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "700"
  },
  altProvidersRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 2
  },
  altProviderChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    borderWidth: 1
  },
  altProviderChipText: {
    fontSize: 12,
    fontWeight: "700"
  },
  posterTitle: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700",
    marginTop: 6
  },
  posterMeta: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 2
  },
  loadingBox: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 44,
    gap: 10
  },
  loadingText: {
    color: COLORS.textSecondary,
    fontSize: 12
  },
  errorBanner: {
    marginHorizontal: 16,
    marginTop: 4,
    padding: 12,
    borderRadius: RADII.md,
    backgroundColor: COLORS.errorSoft,
    borderWidth: 1,
    borderColor: "rgba(255,107,132,0.3)"
  },
  errorBannerText: {
    color: COLORS.error,
    fontSize: 12
  },
  emptySearchText: {
    color: COLORS.muted,
    fontSize: 12,
    paddingHorizontal: 16,
    paddingTop: 18,
    textAlign: "center"
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28
  },
  emptyBadge: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    marginBottom: 16
  },
  emptyBadgeText: {
    fontSize: 18,
    fontWeight: "900"
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: "800",
    textAlign: "center"
  },
  emptyDesc: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 8
  },
  ctaBtn: {
    marginTop: 18,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: RADII.md
  },
  ctaBtnText: {
    color: COLORS.background,
    fontSize: 13,
    fontWeight: "800"
  },
  detailFullScreen: {
    flex: 1
  },
  detailBackBtn: {
    position: "absolute",
    zIndex: 30,
    elevation: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  detailTopRightControls: {
    position: "absolute",
    zIndex: 30,
    elevation: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  detailPreviewBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    borderWidth: 1
  },
  detailPreviewDot: {
    width: 6,
    height: 6,
    borderRadius: 3
  },
  detailPreviewBadgeText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.7
  },
  detailMuteBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  detailFullScroll: {
    paddingBottom: 40
  },
  detailHeroSection: {
    width: "100%",
    justifyContent: "flex-end",
    paddingBottom: 18,
    overflow: "hidden"
  },
  detailHeroInner: {
    width: "100%",
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 16
  },
  detailHeroPoster: {
    width: 96,
    height: 142,
    borderRadius: RADII.md,
    borderWidth: 1
  },
  detailHeroCopy: {
    flex: 1,
    minWidth: 0,
    gap: 8
  },
  detailHeroTitle: {
    color: "#FFFFFF",
    fontSize: 25,
    fontWeight: "900",
    letterSpacing: -0.45,
    lineHeight: 30
  },
  detailHeroMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10
  },
  detailHeroMetaText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: "700"
  },
  detailBody: {
    width: "100%",
    alignSelf: "center",
    paddingTop: 4
  },
  detailActionBar: {
    gap: 10,
    marginTop: 6,
    marginBottom: 14
  },
  detailPrimaryPlayBtn: {
    height: 48,
    borderRadius: RADII.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9
  },
  detailPrimaryPlayText: {
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 0.1
  },
  detailResumeProgressTrack: {
    height: 3.5,
    borderRadius: 2,
    overflow: "hidden",
    marginTop: 5
  },
  detailResumeProgressFill: {
    height: "100%",
    borderRadius: 2
  },
  detailWatchlistBtn: {
    height: 48,
    paddingHorizontal: 18,
    borderRadius: RADII.md,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8
  },
  detailWatchlistBtnText: {
    fontSize: 14,
    fontWeight: "700"
  },
  detailSourceCountPill: {
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1
  },
  detailSourceCountText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "700"
  },
  badgesRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 7
  },
  typeBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 6
  },
  typeBadgeText: {
    color: COLORS.text,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.3
  },
  ratingText: {
    color: COLORS.amber,
    fontSize: 13,
    fontWeight: "800"
  },
  tagsText: {
    color: COLORS.muted,
    fontSize: 11.5,
    fontWeight: "600"
  },
  detailPlotWrap: {
    marginTop: 2,
    marginBottom: 6,
    paddingHorizontal: 6,
    paddingVertical: 4
  },
  plotText: {
    color: COLORS.textSecondary,
    fontSize: 13.5,
    lineHeight: 21
  },
  plotToggleText: {
    fontSize: 12.5,
    fontWeight: "700",
    marginTop: 6
  },
  subSection: {
    marginTop: 20,
    marginBottom: 8
  },
  subSectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10
  },
  subSectionTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: -0.2,
    marginBottom: 8
  },
  seasonRow: {
    gap: 8,
    paddingBottom: 6
  },
  seasonChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  seasonChipText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "700"
  },
  episodeCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 9,
    marginBottom: 8,
    borderRadius: RADII.md,
    borderWidth: 1,
    gap: 12
  },
  episodeThumbWrap: {
    width: 112,
    height: 63,
    borderRadius: 9,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center"
  },
  episodeThumbFallbackNum: {
    fontSize: 18,
    fontWeight: "900"
  },
  episodeThumbScrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(10, 14, 22, 0.28)",
    alignItems: "center",
    justifyContent: "center"
  },
  episodePlayCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(10, 14, 22, 0.68)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.65)",
    alignItems: "center",
    justifyContent: "center"
  },
  episodeCopy: {
    flex: 1,
    minWidth: 0,
    gap: 3
  },
  episodeTitleRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8
  },
  episodeMainTouch: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    padding: 9,
    gap: 12
  },
  episodeWatchToggleBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10
  },
  episodeWatchedInlineText: {
    fontSize: 10.5,
    fontWeight: "800",
    marginTop: 2
  },
  episodeWatchedBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 1
  },
  episodeWatchedBadgeText: {
    fontSize: 9.5,
    fontWeight: "800"
  },
  episodeProgressTrack: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 3.5,
    backgroundColor: "rgba(255, 255, 255, 0.24)"
  },
  episodeProgressFill: {
    height: "100%"
  },
  episodeTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 18
  },
  episodeDesc: {
    color: COLORS.muted,
    fontSize: 11.5,
    lineHeight: 16
  },
  linkCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 13,
    marginBottom: 8,
    borderRadius: RADII.md,
    borderWidth: 1
  },
  linkInfo: {
    flex: 1,
    minWidth: 0,
    paddingRight: 12,
    gap: 4
  },
  linkName: {
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: "700"
  },
  linkMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6
  },
  linkMeta: {
    color: COLORS.textSecondary,
    fontSize: 11.5,
    fontWeight: "600"
  },
  linkTagChip: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5
  },
  linkTagChipText: {
    color: COLORS.text,
    fontSize: 9.5,
    fontWeight: "800"
  },
  linkPlayCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  hintText: {
    color: COLORS.muted,
    fontSize: 12.5,
    marginTop: 2
  },
  shimmerPlotWrap: {
    marginTop: 8,
    marginBottom: 8,
    gap: 8
  },
  shimmerLinksWrap: {
    gap: 8,
    marginTop: 4
  },
  topControlsPinned: {
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 10,
    gap: 8,
    borderBottomWidth: 1
  },
  topControlsPinnedCompact: {
    paddingHorizontal: 12,
    paddingTop: 6,
    paddingBottom: 8,
    gap: 6
  },
  portraitStack: {
    gap: 8
  },
  compactSingleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  searchRowCompact: {
    flex: 1.4,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minWidth: 0
  },
  searchBoxCompact: {
    height: 38
  },
  searchIconWrap: {
    width: 24,
    alignItems: "center",
    justifyContent: "center"
  },
  filterPillBtn: {
    height: 44,
    paddingHorizontal: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5
  },
  filterPillBtnCompact: {
    height: 38,
    paddingHorizontal: 10
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: "800"
  },
  pickerControlsInline: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minWidth: 0
  },
  tvFilterBarCompact: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  pickerPillWrap: {
    flex: 1,
    minWidth: 0
  },
  pickerPillBtn: {
    height: 44,
    paddingHorizontal: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 7,
    width: "100%",
    minWidth: 0
  },
  pickerPillBtnCompact: {
    height: 40,
    paddingHorizontal: 9
  },
  pickerPillMeta: {
    flex: 1,
    minWidth: 0,
    justifyContent: "center"
  },
  pickerPillLabel: {
    color: COLORS.muted,
    fontSize: 9,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.4,
    lineHeight: 11
  },
  pickerPillText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 15
  },
  refreshIconBtn: {
    width: 44,
    height: 44,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  refreshIconBtnCompact: {
    width: 40,
    height: 40
  },
  recentScroll: {
    flexGrow: 0,
    flexShrink: 0
  },
  recentScrollContent: {
    gap: 6,
    paddingVertical: 1
  },
  recentChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    borderWidth: 1
  },
  recentChipText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "700"
  },
  searchResultsHeaderCompact: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 2
  },
  seasonWrapGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 8,
    marginBottom: 4
  },
  recentListCard: {
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    overflow: "hidden"
  },
  recentListHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  recentListTitle: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.6
  },
  recentClearAllBtn: {
    paddingHorizontal: 6,
    paddingVertical: 2
  },
  recentClearAllText: {
    color: COLORS.error,
    fontSize: 12,
    fontWeight: "700"
  },
  recentListRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    minHeight: 46
  },
  recentRowWrap: {
    flex: 1,
    minWidth: 0
  },
  recentRowTouch: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 2,
    minWidth: 0
  },
  recentRowText: {
    flex: 1,
    minWidth: 0,
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "600"
  },
  recentRowDeleteBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center"
  },
  heroBillboardWrap: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 4
  },
  heroBillboardCard: {
    width: "100%",
    borderRadius: RADII.xl,
    borderWidth: 1
  },
  heroBillboardClip: {
    flex: 1,
    borderRadius: RADII.xl,
    overflow: "hidden",
    justifyContent: "flex-end"
  },
  heroBillboardContent: {
    padding: 16,
    gap: 6,
    maxWidth: "88%"
  },
  heroBillboardMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6
  },
  heroFeaturedPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    borderWidth: 1
  },
  heroFeaturedPillText: {
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.9
  },
  heroMetaChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    backgroundColor: "rgba(16, 23, 34, 0.72)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.14)"
  },
  heroMetaChipText: {
    color: "#FFFFFF",
    fontSize: 9.5,
    fontWeight: "800"
  },
  heroBillboardTitle: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: -0.4
  },
  heroBillboardSub: {
    color: "rgba(255, 255, 255, 0.78)",
    fontSize: 11.5,
    fontWeight: "600"
  },
  heroBillboardActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 4
  },
  heroPlayBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 7.5,
    borderRadius: RADII.pill
  },
  heroPlayBtnText: {
    fontSize: 12,
    fontWeight: "800"
  },
  heroInfoBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7.5,
    borderRadius: RADII.pill,
    borderWidth: 1
  },
  heroInfoBtnText: {
    color: "#FFFFFF",
    fontSize: 11.5,
    fontWeight: "700"
  },
  heroBillboardDesc: {
    color: "rgba(255, 255, 255, 0.82)",
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: "500",
    maxWidth: "92%"
  },
  heroDotsRow: {
    position: "absolute",
    right: 10,
    bottom: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 1,
    zIndex: 20,
    elevation: 20
  },
  heroDotTouch: {
    paddingHorizontal: 2,
    paddingVertical: 6,
    borderRadius: 99,
    alignItems: "center",
    justifyContent: "center"
  },
  heroDot: {
    width: 6,
    height: 6,
    borderRadius: 99,
    backgroundColor: "rgba(255, 255, 255, 0.42)"
  },
  heroDotActive: {
    width: 18,
    backgroundColor: COLORS.accent
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
    paddingHorizontal: 2
  },
  sectionAccentBar: {
    width: 3,
    height: 14,
    borderRadius: 2,
    backgroundColor: COLORS.accent
  },
  top10ItemWrap: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingLeft: 2
  },
  top10RankText: {
    color: "rgba(255, 255, 255, 0.34)",
    fontWeight: "900",
    textAlign: "right",
    includeFontPadding: false,
    letterSpacing: -3,
    paddingBottom: 16,
    textShadowColor: "rgba(0, 0, 0, 0.88)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6
  },
  wideCard: {
    borderRadius: RADII.md,
    overflow: "hidden",
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)"
  },
  wideCardScrim: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 10,
    paddingTop: 22,
    paddingBottom: 8,
    backgroundColor: "rgba(8, 12, 20, 0.72)",
    gap: 2
  },
  wideCardMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7
  },
  wideCardRating: {
    color: "#FBBF24",
    fontSize: 10.5,
    fontWeight: "800"
  },
  wideCardYear: {
    color: "rgba(255, 255, 255, 0.76)",
    fontSize: 10.5,
    fontWeight: "600"
  },
  wideCardTitle: {
    color: "#FFFFFF",
    fontSize: 12.5,
    fontWeight: "800"
  },
  platformHubWrap: {
    marginTop: 7
  },
  platformHubIconTile: {
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center"
  },
  platformHubIconInner: {
    width: "100%",
    height: "100%",
    borderRadius: 10,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center"
  }
});
