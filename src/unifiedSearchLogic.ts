import type {
  CloudStreamPluginEntry,
  CloudStreamRepo,
  ContentType,
  InstalledPlugin
} from "./cloudstream/types";

const MEDIA_TV_TYPES = new Set([
  "movie",
  "tvseries",
  "anime",
  "animemovie",
  "asiandrama",
  "cartoon",
  "documentary",
  "ova"
]);

const NON_MEDIA_ONLY_TYPES = new Set([
  "live",
  "others",
  "other",
  "nsfw",
  "podcast",
  "audiobook",
  "torrent"
]);

const NOISE_TOKENS_RE =
  /(?:^|[\s|•:–—\-/()[\]]+)(?:türkçe|turkce|dublaj|altyazılı|altyazili|altyazı|altyazi|full\s*hd|hd|4k|uhd|1080p|720p|480p|izle|film|dizi|\d+\.\s*sezon|\d+\.\s*bölüm|\d+\.\s*bolum|sezon\s*\d+|bölüm\s*\d+|bolum\s*\d+|season\s*\d+)(?=$|[\s|•:–—\-/()[\]]+)/gi;

const titleKeyCache = new Map<string, string>();
const MAX_TITLE_KEY_CACHE = 1800;

function normalizeTitleKey(raw?: string): string {
  if (!raw) return "";
  const cached = titleKeyCache.get(raw);
  if (cached !== undefined) return cached;
  let out = raw
    .replace(/\([^)]*\)/g, " ")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/[|•:–—-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  for (let i = 0; i < 4; i++) {
    const next = out.replace(NOISE_TOKENS_RE, " ").replace(/\s+/g, " ").trim();
    if (next === out) break;
    out = next;
  }
  const result = out
    .toLocaleLowerCase("tr-TR")
    .replace(/\s+/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .trim();
  if (titleKeyCache.size >= MAX_TITLE_KEY_CACHE) {
    titleKeyCache.clear();
  }
  titleKeyCache.set(raw, result);
  return result;
}

export type UnifiedCategoryKey =
  | "all"
  | "movie"
  | "series"
  | "sports"
  | "live"
  | "anime"
  | "cartoon"
  | "asian"
  | "documentary"
  | "other";

export const UNIFIED_CATEGORY_ORDER: UnifiedCategoryKey[] = [
  "all",
  "movie",
  "series",
  "sports",
  "live",
  "anime",
  "cartoon",
  "asian",
  "documentary",
  "other"
];

export const UNIFIED_CATEGORY_LABELS: Record<UnifiedCategoryKey, string> = {
  all: "Tümü",
  movie: "Filmler",
  series: "Diziler",
  sports: "Spor",
  live: "Canlı",
  anime: "Anime",
  cartoon: "Çizgi Film",
  asian: "Asya",
  documentary: "Belgesel",
  other: "Diğer"
};

const SPORTS_PLUGIN_RE =
  /(?:(?<![a-z])sport|spor|futbol|bein|taraftarium|selcukspor|trgoals|inattv|ssport|exxenspor|macizle|maçizle|canlimac|canlı\s*maç|süper\s*lig|super\s*lig|uefa|champions\s*league|nba|formula\s*1|\bf1\b)/i;
const SPORTS_ITEM_RE =
  /(?:(?<![a-zçğıöşü])(?:sport|sports|spor|sporlar|futbol|basketball|basketbol|voleybol|tenis|bein|taraftarium|selcukspor|trgoals|inattv|ssport|exxenspor|macizle|maç\s*izle|canlı\s*maç|canlimac|süper\s*lig|super\s*lig|uefa|champions\s*league|şampiyonlar\s*ligi|europa\s*league|premier\s*league|la\s*liga|serie\s*a|bundesliga|nba|euroleague|formula\s*1|f1)(?![a-zçğıöşü]))/i;
const ANIME_RE = /(?:(?<![a-zçğıöşü])(?:anime|ova|fansub|turkanime|anizm|crunchyroll)(?![a-zçğıöşü]))/i;
const CARTOON_RE = /(?:kids|cocuk|çocuk|cartoon|cizgi|çizgi|animasyon|animation)/i;
const ASIAN_RE = /(?:asya|asian|kore|korea|k-?drama|kdrama|j-?drama|cdrama|donghua)/i;
const DOC_RE = /(?:belgesel|documentary|natgeo|national\s*geographic|discovery)/i;
const LIVE_NAME_RE = /(?:canlı|canli|live\s*hub|iptv|tv\s*hub|canlitv)/i;

export function isInstallerOrMetaPlugin(
  entry: Pick<CloudStreamPluginEntry, "internalName" | "name">
): boolean {
  const nameLower = `${entry.internalName || ""} ${entry.name || ""}`.toLowerCase();
  return (
    nameLower.includes("megawio") ||
    nameLower.includes("repo-installer") ||
    nameLower.includes("repomanager")
  );
}

const pluginCatsCache = new Map<string, UnifiedCategoryKey[]>();
const MAX_PLUGIN_CATS_CACHE = 400;

export function classifyPluginCategories(
  entry: Pick<CloudStreamPluginEntry, "internalName" | "name" | "description" | "tvTypes">
): UnifiedCategoryKey[] {
  const typesKey = (entry.tvTypes || []).join(",");
  const cacheKey = `${entry.name || ""}|${entry.internalName || ""}|${entry.description || ""}|${typesKey}`;
  const cached = pluginCatsCache.get(cacheKey);
  if (cached) return cached;

  if (isInstallerOrMetaPlugin(entry)) return [];
  const rawText = `${entry.name || ""} ${entry.internalName || ""} ${entry.description || ""}`;
  const types = (entry.tvTypes || []).map(t => t.trim().toLowerCase()).filter(Boolean);
  const cats = new Set<UnifiedCategoryKey>();

  if (types.includes("movie") || types.includes("animemovie")) cats.add("movie");
  if (types.includes("tvseries")) cats.add("series");
  if (types.includes("anime") || types.includes("animemovie") || types.includes("ova")) cats.add("anime");
  if (types.includes("cartoon")) cats.add("cartoon");
  if (types.includes("asiandrama")) cats.add("asian");
  if (types.includes("documentary")) cats.add("documentary");
  if (types.includes("live")) cats.add("live");

  if (SPORTS_PLUGIN_RE.test(rawText)) cats.add("sports");
  if (ANIME_RE.test(rawText)) cats.add("anime");
  if (CARTOON_RE.test(rawText)) cats.add("cartoon");
  if (ASIAN_RE.test(rawText)) cats.add("asian");
  if (DOC_RE.test(rawText)) cats.add("documentary");
  if (LIVE_NAME_RE.test(rawText) && (cats.size === 0 || types.includes("live") || types.includes("others"))) {
    cats.add("live");
  }

  if (cats.size === 0) cats.add("other");
  const result = UNIFIED_CATEGORY_ORDER.filter(k => k !== "all" && cats.has(k));
  if (pluginCatsCache.size >= MAX_PLUGIN_CATS_CACHE) {
    pluginCatsCache.clear();
  }
  pluginCatsCache.set(cacheKey, result);
  return result;
}

export function isMovieOrSeriesPlugin(entry: Pick<CloudStreamPluginEntry, "internalName" | "name" | "tvTypes">): boolean {
  const types = (entry.tvTypes || []).map(t => t.trim().toLowerCase()).filter(Boolean);

  if (types.some(t => MEDIA_TV_TYPES.has(t))) {
    return true;
  }
  if (isInstallerOrMetaPlugin(entry)) {
    return false;
  }
  if (types.length > 0 && types.every(t => NON_MEDIA_ONLY_TYPES.has(t))) {
    return false;
  }
  return true;
}

export type UninstalledRepoPluginTarget = {
  plugin: CloudStreamPluginEntry;
  repo: CloudStreamRepo;
};

/**
 * Collects unique, runnable repo plugins that are not yet installed.
 * By default filters to movie/series-capable plugins; pass { includeAllCategories: true }
 * to include Live, Sports, Documentary, Kids, Asian, etc.
 */
export function collectUninstalledRepoPlugins(
  repos: CloudStreamRepo[],
  installedPlugins: InstalledPlugin[],
  nativeCs3Available: boolean,
  options?: { includeAllCategories?: boolean }
): UninstalledRepoPluginTarget[] {
  const includeAll = Boolean(options?.includeAllCategories);
  const installedBaseIds = new Set<string>();
  const installedUrls = new Set<string>();
  const installedInternalNames = new Set<string>();

  for (const p of installedPlugins) {
    installedBaseIds.add(p.id.split("::")[0]);
    if (p.url) installedUrls.add(p.url.trim());
    if (p.internalName) installedInternalNames.add(p.internalName.trim().toLowerCase());
  }

  const seenUrls = new Set<string>();
  const seenBaseIds = new Set<string>();
  const out: UninstalledRepoPluginTarget[] = [];

  for (const repo of repos) {
    for (const plugin of repo.plugins || []) {
      if (!plugin?.url) continue;
      if (plugin.runtimeType === "cs3-dex" && !nativeCs3Available) continue;
      if (isInstallerOrMetaPlugin(plugin)) continue;
      if (!includeAll && !isMovieOrSeriesPlugin(plugin)) continue;
      if (includeAll) {
        const types = (plugin.tvTypes || []).map(t => t.trim().toLowerCase()).filter(Boolean);
        if (types.length > 0 && types.every(t => t === "nsfw" || t === "podcast" || t === "audiobook")) {
          continue;
        }
      }

      const baseId = plugin.id.split("::")[0];
      const urlKey = plugin.url.trim();
      const internalKey = (plugin.internalName || "").trim().toLowerCase();

      if (
        installedBaseIds.has(baseId) ||
        installedUrls.has(urlKey) ||
        (internalKey && installedInternalNames.has(internalKey))
      ) {
        continue;
      }
      if (seenBaseIds.has(baseId) || seenUrls.has(urlKey)) continue;

      seenBaseIds.add(baseId);
      seenUrls.add(urlKey);
      out.push({ plugin, repo });
    }
  }

  return out;
}

export type UnifiedSearchLikeItem = {
  name: string;
  url: string;
  type: ContentType;
  posterUrl?: string;
  posterHeaders?: Record<string, string>;
  altPosterUrl?: string;
  altPosterHeaders?: Record<string, string>;
  quality?: string;
  year?: number;
  rating?: string;
  pluginName?: string;
  pluginTvTypes?: string[];
  genres?: string[];
};

export function classifyUnifiedItemCategories(item: {
  name: string;
  type: ContentType | string;
  pluginName?: string;
  pluginTvTypes?: string[];
  genres?: string[];
}): UnifiedCategoryKey[] {
  const cats = new Set<UnifiedCategoryKey>();
  const t = String(item.type || "");
  const isVod = t === "Movie" || t === "TvSeries" || t === "Anime";

  if (t === "Movie") cats.add("movie");
  else if (t === "TvSeries") cats.add("series");
  else if (t === "Anime") cats.add("anime");
  else if (t === "Live") cats.add("live");

  const pluginCats = classifyPluginCategories({
    name: item.pluginName || "",
    internalName: item.pluginName || "",
    tvTypes: item.pluginTvTypes || []
  });

  const pluginIsDedicatedSports =
    pluginCats.includes("sports") &&
    !pluginCats.includes("movie") &&
    !pluginCats.includes("series");

  // Keep Sports strictly for live/other broadcasts or dedicated sports plugins;
  // NEVER classify regular Hollywood movies/series into Spor via genre="Sport" or title substrings.
  if (
    (!isVod && (pluginCats.includes("sports") || SPORTS_ITEM_RE.test(item.name || ""))) ||
    pluginIsDedicatedSports
  ) {
    cats.add("sports");
  }

  const hasOnlyCartoon = pluginCats.length === 1 && pluginCats[0] === "cartoon";
  const hasOnlyAsian = pluginCats.length === 1 && pluginCats[0] === "asian";
  const hasOnlyDoc = pluginCats.length === 1 && pluginCats[0] === "documentary";
  const hasOnlyAnime = pluginCats.length === 1 && pluginCats[0] === "anime";
  if (pluginCats.includes("cartoon") && (hasOnlyCartoon || CARTOON_RE.test(item.name || ""))) {
    cats.add("cartoon");
  }
  if (pluginCats.includes("asian") && (hasOnlyAsian || ASIAN_RE.test(item.name || ""))) {
    cats.add("asian");
  }
  if (pluginCats.includes("documentary") && (hasOnlyDoc || DOC_RE.test(item.name || ""))) {
    cats.add("documentary");
  }
  if (pluginCats.includes("anime") && (hasOnlyAnime || ANIME_RE.test(item.name || ""))) {
    cats.add("anime");
  }
  if (!isVod && pluginCats.includes("live") && t === "Other") {
    cats.add("live");
  }

  for (const g of item.genres || []) {
    const gl = g.toLowerCase();
    if (gl.includes("documentary")) cats.add("documentary");
    else if (gl.includes("animation")) cats.add("cartoon");
  }

  if (cats.size === 0) cats.add("other");
  return UNIFIED_CATEGORY_ORDER.filter(k => k !== "all" && cats.has(k));
}

export function isDirectLiveItem(item: {
  name?: string;
  type?: ContentType | string;
  pluginName?: string;
  pluginTvTypes?: string[];
}): boolean {
  const t = String(item.type || "").trim();
  if (t === "Live") return true;
  if (t === "Movie" || t === "TvSeries" || t === "Anime") return false;
  if (t === "Other" || !t) {
    const pluginCats = classifyPluginCategories({
      name: item.pluginName || "",
      internalName: item.pluginName || "",
      tvTypes: item.pluginTvTypes || []
    });
    if (pluginCats.includes("live")) return true;
  }
  return false;
}

export type UnifiedFilterChip = {
  key: UnifiedCategoryKey;
  label: string;
  count?: number;
};

export function buildResultFilterChips(
  items: Array<{
    name: string;
    type: ContentType | string;
    pluginName?: string;
    pluginTvTypes?: string[];
    genres?: string[];
  }>
): UnifiedFilterChip[] {
  const counts = new Map<UnifiedCategoryKey, number>();
  for (const it of items) {
    for (const cat of classifyUnifiedItemCategories(it)) {
      counts.set(cat, (counts.get(cat) || 0) + 1);
    }
  }
  const chips: UnifiedFilterChip[] = [
    { key: "all", label: UNIFIED_CATEGORY_LABELS.all, count: items.length }
  ];
  for (const key of UNIFIED_CATEGORY_ORDER) {
    if (key === "all") continue;
    const count = counts.get(key) || 0;
    if (count > 0) {
      chips.push({ key, label: UNIFIED_CATEGORY_LABELS[key], count });
    }
  }
  return chips;
}

export function buildHomeFilterChips(
  plugins: Array<Pick<CloudStreamPluginEntry, "internalName" | "name" | "description" | "tvTypes">>
): UnifiedFilterChip[] {
  const present = new Set<UnifiedCategoryKey>(["movie", "series"]);
  for (const p of plugins) {
    for (const cat of classifyPluginCategories(p)) {
      present.add(cat);
    }
  }
  return UNIFIED_CATEGORY_ORDER
    .filter(key => key === "all" || present.has(key))
    .map(key => ({ key, label: UNIFIED_CATEGORY_LABELS[key] }));
}

function itemRichnessScore<T extends UnifiedSearchLikeItem>(
  item: T,
  hasValidPoster: (item: T) => boolean
): number {
  let score = 0;
  if (hasValidPoster(item)) score += 100;
  if (item.year && item.year > 1900) score += 20;
  if (item.rating) score += 10;
  if (item.quality) score += 5;
  return score;
}

export function unifiedItemBucketKey(item: Pick<UnifiedSearchLikeItem, "name" | "type">): string {
  const titleKey = normalizeTitleKey(item.name);
  if (!titleKey) return "";
  const bucket =
    item.type === "Live"
      ? "live"
      : item.type === "TvSeries" || item.type === "Anime"
        ? "series"
        : item.type === "Other"
          ? "other"
          : "movie";
  return `${bucket}::${titleKey}`;
}

/**
 * Merges search results from all plugins into a single deduplicated list
 * without repo/plugin grouping. Pass { includeLive: true } to keep Live & Sports streams.
 */
export function buildUnifiedSearchList<T extends UnifiedSearchLikeItem>(
  items: T[],
  scoreRelevance: (name: string) => number,
  hasValidPoster: (item: T) => boolean,
  options?: { includeLive?: boolean }
): T[] {
  const includeLive = Boolean(options?.includeLive);
  const posterValidCache = new Map<T, boolean>();
  const isValid = (it: T): boolean => {
    let v = posterValidCache.get(it);
    if (v === undefined) {
      v = hasValidPoster(it);
      posterValidCache.set(it, v);
    }
    return v;
  };
  const dedupMap = new Map<string, { item: T; richness: number }>();

  for (const item of items) {
    if (!item?.name || !item?.url) continue;
    if (!includeLive && item.type === "Live") continue;

    const key = unifiedItemBucketKey(item);
    if (!key) continue;

    const validPoster = isValid(item);
    const candidateScore =
      (validPoster ? 100 : 0) +
      (item.year && item.year > 1900 ? 20 : 0) +
      (item.rating ? 10 : 0) +
      (item.quality ? 5 : 0);

    const existingEntry = dedupMap.get(key);
    if (!existingEntry) {
      dedupMap.set(key, { item, richness: candidateScore });
      continue;
    }

    const existing = existingEntry.item;
    const existingValid = isValid(existing);
    if (candidateScore > existingEntry.richness) {
      const altUrl =
        existingValid && existing.posterUrl !== item.posterUrl
          ? existing.posterUrl
          : item.altPosterUrl;
      const altHeaders =
        altUrl === existing.posterUrl ? existing.posterHeaders : item.altPosterHeaders;
      const nextItem = {
        ...item,
        ...(altUrl ? { altPosterUrl: altUrl, altPosterHeaders: altHeaders } : {})
      };
      posterValidCache.set(nextItem, validPoster);
      dedupMap.set(key, { item: nextItem, richness: candidateScore });
    } else if (!existing.altPosterUrl && validPoster && item.posterUrl !== existing.posterUrl) {
      const nextItem = {
        ...existing,
        altPosterUrl: item.posterUrl,
        altPosterHeaders: item.posterHeaders
      };
      posterValidCache.set(nextItem, existingValid);
      dedupMap.set(key, { item: nextItem, richness: existingEntry.richness });
    }
  }

  const decorated = Array.from(dedupMap.values(), entry => ({
    item: entry.item,
    rel: scoreRelevance(entry.item.name),
    hasPoster: isValid(entry.item) ? 1 : 0,
    year: entry.item.year ?? 0
  }));

  decorated.sort((a, b) => {
    const relDiff = b.rel - a.rel;
    if (relDiff !== 0) return relDiff;
    const posterDiff = b.hasPoster - a.hasPoster;
    if (posterDiff !== 0) return posterDiff;
    return b.year - a.year;
  });

  return decorated.map(d => d.item);
}

/**
 * Appends newly discovered unique items to the end while keeping every
 * already-displayed item at its exact index (prevents TV/scroll focus jumps).
 * Pass a persistent `seenBuckets` Set and only the newly arrived slice of `incoming`
 * for O(delta) flushes during streaming search.
 */
export function appendNewUnifiedItems<T extends UnifiedSearchLikeItem>(
  existing: T[],
  incoming: T[],
  scoreRelevance: (name: string) => number,
  hasValidPoster: (item: T) => boolean,
  options?: { includeLive?: boolean; seenBuckets?: Set<string> }
): T[] {
  const seenBuckets = options?.seenBuckets ?? new Set<string>();
  if (!options?.seenBuckets) {
    for (const item of existing) {
      const key = unifiedItemBucketKey(item);
      if (key) seenBuckets.add(key);
    }
  }
  const fresh: T[] = [];
  for (const item of incoming) {
    if (!item?.name || !item?.url) continue;
    if (!options?.includeLive && item.type === "Live") continue;
    const key = unifiedItemBucketKey(item);
    if (!key || seenBuckets.has(key)) continue;
    fresh.push(item);
  }
  if (fresh.length === 0) return existing;
  const dedupedFresh = buildUnifiedSearchList(fresh, scoreRelevance, hasValidPoster, options);
  if (dedupedFresh.length === 0) return existing;
  if (options?.seenBuckets) {
    for (const item of dedupedFresh) {
      const key = unifiedItemBucketKey(item);
      if (key) seenBuckets.add(key);
    }
  }
  return [...existing, ...dedupedFresh];
}
