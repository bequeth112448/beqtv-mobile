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

const CHAR_FOLD_MAP: Record<string, string> = {
  İ: "i",
  I: "i",
  ı: "i",
  Î: "i",
  î: "i",
  Ş: "s",
  ş: "s",
  Ğ: "g",
  ğ: "g",
  Ü: "u",
  ü: "u",
  Û: "u",
  û: "u",
  Ö: "o",
  ö: "o",
  Ç: "c",
  ç: "c",
  Â: "a",
  â: "a",
  Ä: "a",
  ä: "a",
  É: "e",
  é: "e",
  È: "e",
  è: "e",
  Ê: "e",
  ê: "e",
  Ñ: "n",
  ñ: "n",
  ß: "ss"
};

const NOISE_TOKENS_RE =
  /(?:^|[\s|•:–—\-/()[\]]+)(?:türkçe\s*dublaj|turkce\s*dublaj|türkçe\s*altyaz[ıi]l[ıi]?|turkce\s*altyaz[ıi]l[ıi]?|türkçe|turkce|dublajl[ıi]|dublaj|altyazılı|altyazili|altyazı|altyazi|sansürsüz|sansursuz|tek\s*parça|tek\s*parca|full\s*hd|full\s*izle|hd\s*izle|film\s*izle|dizi\s*izle|yabancı\s*dizi|yabanci\s*dizi|yerli\s*dizi|yerli\s*film|yabancı\s*film|yabanci\s*film|son\s*bölüm|son\s*bolum|yeni\s*bölüm|yeni\s*bolum|tüm\s*bölümler|tum\s*bolumler|tüm\s*sezonlar|tum\s*sezonlar|özel\s*bölüm|ozel\s*bolum|orijinal|orjinal|fragman|trailer|boxset|koleksiyon|serisi|s\d{1,2}\s*e\d{1,2}|fhd|uhd|hdr10?|hdr|hd|4k|2160p|1080p|720p|480p|360p|bluray|bdrip|brrip|web[\s-]*dl|webdl|webrip|hdrip|dvdrip|camrip|remastered|extended|unrated|director'?s?\s*cut|x264|x265|h264|h265|hevc|10bit|imax|multi|trdub|trsub|engsub|hardsub|softsub|sinema|yerli|yabancı|yabanci|dual|sub|dub|tr|eng|izle|full|film|dizi|\d+\.?\s*sezon|\d+\.?\s*bölüm|\d+\.?\s*bolum|sezon\s*\d+|bölüm\s*\d+|bolum\s*\d+|season\s*\d+)(?=$|[\s|•:–—\-/()[\]]+)/gi;

const TRAILING_RELEASE_YEAR_RE = /^(.{2,}?)\s+(19\d{2}|20[0-3]\d)$/;
const PAREN_YEAR_RE = /[([](19\d{2}|20[0-3]\d)[)\]]/;
const TRAILING_YEAR_EXTRACT_RE = /\s+(19\d{2}|20[0-3]\d)$/;
const ROMAN_SUFFIX_MAP: Record<string, string> = {
  ii: "2",
  iii: "3",
  iv: "4",
  vi: "6",
  vii: "7",
  viii: "8",
  ix: "9"
};
const TRAILING_ROMAN_RE = /^(.*\S)\s+(ii|iii|iv|vi|vii|viii|ix)$/;
const LEADING_ARTICLE_RE = /^(?:the|a|an)\s+(.{2,})$/;

function foldForTitleKey(input: string): string {
  let out = "";
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    out += CHAR_FOLD_MAP[ch] ?? ch;
  }
  return out.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function extractEffectiveYear(item: { name?: string; year?: number }): number | undefined {
  if (item.year && item.year > 1900 && item.year <= 2040) {
    return item.year;
  }
  const name = item.name || "";
  const paren = PAREN_YEAR_RE.exec(name);
  if (paren) return Number(paren[1]);
  const cleaned = foldForTitleKey(name)
    .replace(/\([^)]*\)/g, " ")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/[|•:–—\-/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const stripped = cleaned.replace(NOISE_TOKENS_RE, " ").replace(/\s+/g, " ").trim();
  const trailing = TRAILING_YEAR_EXTRACT_RE.exec(stripped);
  if (trailing) {
    const beforeLen = stripped.slice(0, trailing.index).trim().length;
    if (beforeLen >= 2) return Number(trailing[1]);
  }
  return undefined;
}

const titleKeyCache = new Map<string, string>();
const titleAliasesCache = new Map<string, string[]>();
const MAX_TITLE_KEY_CACHE = 1800;

export function normalizeTitleKey(raw?: string): string {
  if (!raw) return "";
  const cached = titleKeyCache.get(raw);
  if (cached !== undefined) return cached;
  const baseCleaned = foldForTitleKey(raw)
    .replace(/\([^)]*\)/g, " ")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/&/g, " ")
    .replace(/[|•:–—\-/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  let out = baseCleaned;
  for (let i = 0; i < 4; i++) {
    const next = out.replace(NOISE_TOKENS_RE, " ").replace(/\s+/g, " ").trim();
    if (!next || next === out) break;
    out = next;
  }
  let result = out
    .replace(/\s+/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  const trailingMatch = TRAILING_RELEASE_YEAR_RE.exec(result);
  if (trailingMatch) {
    result = trailingMatch[1].trim();
  }
  const articleMatch = LEADING_ARTICLE_RE.exec(result);
  if (articleMatch) {
    result = articleMatch[1].trim();
  }
  result = result.replace(/\s+(?:and|ve)\s+/g, " ").replace(/\s+/g, " ").trim();
  const romanMatch = TRAILING_ROMAN_RE.exec(result);
  if (romanMatch) {
    result = `${romanMatch[1]} ${ROMAN_SUFFIX_MAP[romanMatch[2]]}`;
  }
  if (!result && baseCleaned) {
    result = baseCleaned
      .replace(/[^\p{L}\p{N}\s]/gu, "")
      .replace(/\s+/g, " ")
      .trim();
  }
  if (titleKeyCache.size >= MAX_TITLE_KEY_CACHE) {
    titleKeyCache.clear();
  }
  titleKeyCache.set(raw, result);
  return result;
}

function toCompactKey(normalized: string): string {
  return normalized.replace(/\s+/g, "");
}

/**
 * Produces compact alphanumeric match keys for a title, including bilingual
 * slash/pipe aliases (e.g. "Esaretin Bedeli / The Shawshank Redemption" yields
 * both "esaretinbedeli" and "shawshankredemption").
 */
export function extractCompactTitleAliases(raw?: string): string[] {
  if (!raw) return [];
  const cached = titleAliasesCache.get(raw);
  if (cached) return cached;

  const set = new Set<string>();
  const parts = raw
    .split(/\s*(?:\/|\|)\s*/)
    .map(p => p.trim())
    .filter(Boolean);

  if (parts.length > 1) {
    for (const part of parts) {
      const norm = normalizeTitleKey(part);
      const compact = toCompactKey(norm);
      if (compact.length >= 2) {
        set.add(compact);
      }
    }
  }

  const fullCompact = toCompactKey(normalizeTitleKey(raw));
  if (fullCompact) {
    set.add(fullCompact);
  }

  const result = Array.from(set);
  if (titleAliasesCache.size >= MAX_TITLE_KEY_CACHE) {
    titleAliasesCache.clear();
  }
  titleAliasesCache.set(raw, result);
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

export type UnifiedAltSourceEntry = {
  pluginId: string;
  pluginName: string;
  repoName: string;
  url: string;
  type: ContentType;
  name?: string;
  pluginLanguage?: string;
  pluginTvTypes?: string[];
  posterUrl?: string;
  posterHeaders?: Record<string, string>;
  quality?: string;
  year?: number;
  rating?: string;
};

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
  pluginId?: string;
  pluginName?: string;
  pluginLanguage?: string;
  repoName?: string;
  pluginTvTypes?: string[];
  genres?: string[];
  altSources?: UnifiedAltSourceEntry[];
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

type UnifiedBucketKind = "live" | "series" | "movie" | "other";

function getUnifiedBucketName(
  item: Pick<UnifiedSearchLikeItem, "name" | "type" | "pluginName" | "pluginTvTypes">
): UnifiedBucketKind {
  if (item.type === "Live" || isDirectLiveItem(item)) return "live";
  if (item.type === "TvSeries" || item.type === "Anime") return "series";
  if (item.type === "Movie") return "movie";
  return "other";
}

function areUnifiedBucketsCompatible(
  aBucket: UnifiedBucketKind,
  bBucket: UnifiedBucketKind,
  aYear?: number,
  bYear?: number
): boolean {
  if (aBucket === "live" || bBucket === "live") {
    return aBucket === bBucket;
  }
  // Strict separation: Movies and TV Series/Anime must NEVER merge together!
  if (
    (aBucket === "movie" && bBucket === "series") ||
    (aBucket === "series" && bBucket === "movie")
  ) {
    return false;
  }
  if (aYear && bYear && Math.abs(aYear - bYear) >= 3) {
    return false;
  }
  return true;
}

export function unifiedItemBucketKey(
  item: Pick<UnifiedSearchLikeItem, "name" | "type" | "pluginName" | "pluginTvTypes">
): string {
  const aliases = extractCompactTitleAliases(item.name);
  if (aliases.length === 0) return "";
  return `${getUnifiedBucketName(item)}::${aliases[0]}`;
}

function toAltSourceEntry(item: UnifiedSearchLikeItem): UnifiedAltSourceEntry | null {
  if (!item.pluginId || !item.url) return null;
  return {
    pluginId: item.pluginId,
    pluginName: item.pluginName || "",
    repoName: item.repoName || "",
    url: item.url,
    type: item.type,
    ...(item.name ? { name: item.name } : {}),
    ...(item.pluginLanguage ? { pluginLanguage: item.pluginLanguage } : {}),
    ...(item.pluginTvTypes ? { pluginTvTypes: item.pluginTvTypes } : {}),
    ...(item.posterUrl ? { posterUrl: item.posterUrl } : {}),
    ...(item.posterHeaders ? { posterHeaders: item.posterHeaders } : {}),
    ...(item.quality ? { quality: item.quality } : {}),
    ...(item.year ? { year: item.year } : {}),
    ...(item.rating ? { rating: item.rating } : {})
  };
}

function collectAltSources(
  primary: UnifiedSearchLikeItem,
  incoming: UnifiedSearchLikeItem
): UnifiedAltSourceEntry[] | undefined {
  const primaryKey = primary.pluginId ? `${primary.pluginId}@@${primary.url}` : "";
  const seen = new Set<string>();
  if (primaryKey) seen.add(primaryKey);
  const out: UnifiedAltSourceEntry[] = [];

  const pushEntry = (entry: UnifiedAltSourceEntry | null) => {
    if (!entry?.pluginId || !entry.url) return;
    const key = `${entry.pluginId}@@${entry.url}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(entry);
  };

  for (const existingAlt of primary.altSources || []) pushEntry(existingAlt);
  pushEntry(toAltSourceEntry(incoming));
  for (const incAlt of incoming.altSources || []) pushEntry(incAlt);
  return out.length > 0 ? out : undefined;
}

function getAllItemAliases(item: UnifiedSearchLikeItem): string[] {
  const set = new Set<string>();
  for (const a of extractCompactTitleAliases(item.name)) {
    set.add(a);
  }
  for (const alt of item.altSources || []) {
    if (alt.name) {
      for (const a of extractCompactTitleAliases(alt.name)) {
        set.add(a);
      }
    }
  }
  return Array.from(set);
}

function isCleanDisplayTitle(name: string): boolean {
  const folded = foldForTitleKey(name || "");
  return !/\s(?:\/|\|)\s|\b(?:dublaj|altyaz|izle)\b/.test(folded);
}

export type UnifiedMergeIndex = {
  byTitle: Map<string, number[]>;
};

export function createUnifiedMergeIndex(): UnifiedMergeIndex {
  return { byTitle: new Map() };
}

function addIndexAliases(
  index: UnifiedMergeIndex,
  aliases: string[],
  itemIdx: number
): void {
  for (const alias of aliases) {
    const arr = index.byTitle.get(alias);
    if (!arr) {
      index.byTitle.set(alias, [itemIdx]);
    } else if (!arr.includes(itemIdx)) {
      arr.push(itemIdx);
    }
  }
}

export function rebuildUnifiedMergeIndex(
  list: UnifiedSearchLikeItem[],
  index: UnifiedMergeIndex
): void {
  index.byTitle.clear();
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    if (!item) continue;
    addIndexAliases(index, getAllItemAliases(item), i);
  }
}

/**
 * Merges search results from all plugins into a deduplicated list while strictly
 * keeping Live, Movies, and TvSeries/Anime separate (and blocking >=3yr remakes
 * from collapsing into the same card or altSources).
 */
function scoreUnifiedItemVideoLang(
  item: Pick<UnifiedSearchLikeItem, "name" | "pluginLanguage" | "pluginName">,
  pref: "all" | "tr" | "en" = "all"
): number {
  if (pref === "all") return 0;
  const rawLang = (item.pluginLanguage || "").toLowerCase().trim();
  const codes = new Set<string>();
  if (rawLang) {
    for (const part of rawLang.split(/[,;|]+/)) {
      const base = part.trim().split(/[-_\s/]/)[0];
      if (base) codes.add(base);
    }
  }
  const titleLower = `${item.name || ""} ${item.pluginName || ""}`.toLowerCase();
  const hasTrPlugName =
    /(?:turkish|t[üu]rk[çc]e|\btr\b|dizipal|dizibox|dizigom|sezonlukdizi|yabancidizi|hdfilm|filmcehennem|fullhdfilm|filmmodu|webteizle|sinemacx|selcuk|rectv|inattv|exxen|tabii|gain|blutv)/i.test(
      item.pluginName || ""
    );
  const hasTrCue = /t[üu]rk[çc]e|dublaj|altyaz[iİıI]|turkish|\btr\b/i.test(titleLower);
  const hasEnCue = /english|ingilizce|\beng\b|original|orijinal/i.test(titleLower);
  const hasTrCode = codes.has("tr") || codes.has("tur") || (codes.size === 0 && hasTrPlugName);
  const hasEnCode = codes.has("en") || codes.has("eng");
  const isMulti =
    codes.has("multi") || codes.has("all") || codes.has("intl") || codes.has("und");

  let score = 0;
  if (pref === "tr") {
    if (hasTrCode) score += 120;
    else if (isMulti) score += 20;
    else if (hasEnCode) score -= 80;
    else if (codes.size > 0) score -= 140;
    if (hasTrCue) score += 35;
    else if (hasEnCue && !hasTrCode) score -= 25;
  } else {
    if (hasEnCode) score += 120;
    else if (isMulti) score += 20;
    else if (hasTrCode) score -= 80;
    else if (codes.size > 0) score -= 140;
    if (hasEnCue) score += 35;
    else if (/dublaj/i.test(titleLower) && !hasEnCue) score -= 25;
  }
  return score;
}

export function buildUnifiedSearchList<T extends UnifiedSearchLikeItem>(
  items: T[],
  scoreRelevance: (name: string) => number,
  hasValidPoster: (item: T) => boolean,
  options?: { includeLive?: boolean; preferredVideoLang?: "all" | "tr" | "en" }
): T[] {
  const includeLive = Boolean(options?.includeLive);
  const preferredVideoLang = options?.preferredVideoLang ?? "all";
  const posterValidCache = new Map<T, boolean>();
  const isValid = (it: T): boolean => {
    let v = posterValidCache.get(it);
    if (v === undefined) {
      v = hasValidPoster(it);
      posterValidCache.set(it, v);
    }
    return v;
  };

  type DedupGroup = {
    item: T;
    richness: number;
    bucket: UnifiedBucketKind;
    year?: number;
    aliases: Set<string>;
    alive: boolean;
  };
  const groupsByAlias = new Map<string, DedupGroup[]>();
  const allGroups: DedupGroup[] = [];

  const registerGroupAliases = (group: DedupGroup, aliases: Iterable<string>) => {
    for (const alias of aliases) {
      let arr = groupsByAlias.get(alias);
      if (!arr) {
        arr = [];
        groupsByAlias.set(alias, arr);
      }
      if (!arr.includes(group)) {
        arr.push(group);
      }
    }
  };

  const mergeIntoGroup = (
    target: DedupGroup,
    candItem: T,
    candScore: number,
    candBucket: UnifiedBucketKind,
    candYear?: number
  ) => {
    const existing = target.item;
    const existingValid = isValid(existing);
    const candValid = isValid(candItem);
    const promotedBucket: UnifiedBucketKind =
      target.bucket === "other" && candBucket !== "other" ? candBucket : target.bucket;

    if (candScore > target.richness) {
      const altUrl =
        existingValid && existing.posterUrl !== candItem.posterUrl
          ? existing.posterUrl
          : candItem.altPosterUrl;
      const altHeaders =
        altUrl === existing.posterUrl ? existing.posterHeaders : candItem.altPosterHeaders;
      const mergedAlts = collectAltSources(candItem, existing);
      const nextItem: T = {
        ...candItem,
        ...(altUrl ? { altPosterUrl: altUrl, altPosterHeaders: altHeaders } : {}),
        ...(mergedAlts ? { altSources: mergedAlts } : {}),
        ...(candYear || target.year
          ? { year: candItem.year ?? existing.year ?? candYear ?? target.year }
          : {})
      };
      posterValidCache.set(nextItem, candValid);
      target.item = nextItem;
      target.richness = candScore;
      target.bucket = promotedBucket;
      target.year = target.year ?? candYear;
    } else {
      const mergedAlts = collectAltSources(existing, candItem);
      const shouldAddAltPoster =
        !existing.altPosterUrl && candValid && candItem.posterUrl !== existing.posterUrl;
      const shouldUpdateType = existing.type === "Other" && candItem.type !== "Other";
      const shouldFillYear = !existing.year && Boolean(candYear);
      const shouldFillRating = !existing.rating && Boolean(itemRatingSafe(candItem));
      if (
        mergedAlts !== existing.altSources ||
        shouldAddAltPoster ||
        shouldUpdateType ||
        shouldFillYear ||
        shouldFillRating
      ) {
        const nextItem: T = {
          ...existing,
          ...(shouldAddAltPoster
            ? { altPosterUrl: candItem.posterUrl, altPosterHeaders: candItem.posterHeaders }
            : {}),
          ...(shouldUpdateType ? { type: candItem.type } : {}),
          ...(shouldFillYear ? { year: candYear } : {}),
          ...(shouldFillRating ? { rating: candItem.rating } : {}),
          ...(mergedAlts ? { altSources: mergedAlts } : {})
        };
        posterValidCache.set(nextItem, existingValid);
        target.item = nextItem;
        target.bucket = promotedBucket;
        target.year = target.year ?? candYear;
      }
    }
  };

  function itemRatingSafe(it: T): string | undefined {
    return it.rating;
  }

  for (const item of items) {
    if (!item?.name || !item?.url) continue;
    if (!includeLive && item.type === "Live") continue;

    const aliases = getAllItemAliases(item);
    if (aliases.length === 0) continue;
    const bucket = getUnifiedBucketName(item);
    const candYear = extractEffectiveYear(item);

    const validPoster = isValid(item);
    const langScore = scoreUnifiedItemVideoLang(item, preferredVideoLang);
    const candidateScore =
      langScore +
      (validPoster ? 100 : 0) +
      (item.type !== "Other" ? 40 : 0) +
      (candYear ? 20 : 0) +
      (item.rating ? 10 : 0) +
      (item.quality ? 5 : 0) +
      (isCleanDisplayTitle(item.name) ? 8 : 0);

    const matchedGroups = new Set<DedupGroup>();
    for (const alias of aliases) {
      const candidates = groupsByAlias.get(alias);
      if (!candidates) continue;
      for (const g of candidates) {
        if (!g.alive) continue;
        if (areUnifiedBucketsCompatible(g.bucket, bucket, g.year, candYear)) {
          matchedGroups.add(g);
        }
      }
    }

    if (matchedGroups.size === 0) {
      const created: DedupGroup = {
        item,
        richness: candidateScore,
        bucket,
        year: candYear,
        aliases: new Set(aliases),
        alive: true
      };
      registerGroupAliases(created, aliases);
      allGroups.push(created);
      continue;
    }

    const matchedArr = Array.from(matchedGroups);
    const primaryGroup = matchedArr[0];
    mergeIntoGroup(primaryGroup, item, candidateScore, bucket, candYear);

    // Union compatible alias-linked groups (never merging Movie with TvSeries!)
    for (let i = 1; i < matchedArr.length; i++) {
      const other = matchedArr[i];
      if (!other.alive || other === primaryGroup) continue;
      if (!areUnifiedBucketsCompatible(primaryGroup.bucket, other.bucket, primaryGroup.year, other.year)) {
        continue;
      }
      mergeIntoGroup(primaryGroup, other.item, other.richness, other.bucket, other.year);
      for (const alias of other.aliases) {
        primaryGroup.aliases.add(alias);
      }
      registerGroupAliases(primaryGroup, other.aliases);
      other.alive = false;
    }

    for (const alias of aliases) {
      primaryGroup.aliases.add(alias);
    }
    registerGroupAliases(primaryGroup, aliases);
  }

  const decorated = allGroups
    .filter(g => g.alive)
    .map(entry => ({
      item: entry.item,
      rel: scoreRelevance(entry.item.name),
      hasPoster: isValid(entry.item) ? 1 : 0,
      lang: scoreUnifiedItemVideoLang(entry.item, preferredVideoLang),
      year: entry.item.year ?? entry.year ?? 0,
      sourceCount: entry.item.altSources?.length ?? 0
    }));

  const hasPreferredLangGroup =
    preferredVideoLang !== "all" && decorated.some(d => d.lang > 0);
  const finalDecorated = hasPreferredLangGroup
    ? decorated.filter(d => d.lang >= 0)
    : decorated;

  finalDecorated.sort((a, b) => {
    const relDiff = b.rel - a.rel;
    if (relDiff !== 0) return relDiff;
    const posterDiff = b.hasPoster - a.hasPoster;
    if (posterDiff !== 0) return posterDiff;
    const langDiff = b.lang - a.lang;
    if (langDiff !== 0) return langDiff;
    const srcDiff = b.sourceCount - a.sourceCount;
    if (srcDiff !== 0) return srcDiff;
    return b.year - a.year;
  });

  return finalDecorated.map(d => d.item);
}

/**
 * Appends newly discovered unique items to the end while keeping every
 * already-displayed item at its exact index and primary pluginId/url
 * (prevents TV/scroll focus jumps). Late duplicate matches attach as `altSources`
 * only when type bucket (live vs series vs movie) and year are compatible.
 */
export function appendNewUnifiedItems<T extends UnifiedSearchLikeItem>(
  existing: T[],
  incoming: T[],
  scoreRelevance: (name: string) => number,
  hasValidPoster: (item: T) => boolean,
  options?: {
    includeLive?: boolean;
    seenBuckets?: Set<string>;
    mergeIndex?: UnifiedMergeIndex;
    preferredVideoLang?: "all" | "tr" | "en";
  }
): T[] {
  const mergeIndex = options?.mergeIndex ?? createUnifiedMergeIndex();
  if (!options?.mergeIndex) {
    rebuildUnifiedMergeIndex(existing, mergeIndex);
  }
  const seenBuckets = options?.seenBuckets;

  let nextExisting: T[] | null = null;
  const fresh: T[] = [];

  for (const item of incoming) {
    if (!item?.name || !item?.url) continue;
    if (!options?.includeLive && item.type === "Live") continue;

    const aliases = getAllItemAliases(item);
    if (aliases.length === 0) continue;
    const bucket = getUnifiedBucketName(item);
    const candYear = extractEffectiveYear(item);

    let matchedIdx = -1;
    for (const alias of aliases) {
      const candidateIndices = mergeIndex.byTitle.get(alias);
      if (!candidateIndices) continue;
      for (const idx of candidateIndices) {
        const current = (nextExisting ?? existing)[idx];
        if (!current) continue;
        const curBucket = getUnifiedBucketName(current);
        const curYear = extractEffectiveYear(current);
        if (areUnifiedBucketsCompatible(curBucket, bucket, curYear, candYear)) {
          matchedIdx = idx;
          break;
        }
      }
      if (matchedIdx >= 0) break;
    }

    if (matchedIdx >= 0) {
      const target = (nextExisting ?? existing)[matchedIdx];
      const mergedAlts = collectAltSources(target, item);
      const validIncomingPoster = hasValidPoster(item);
      const shouldAddAltPoster =
        !target.altPosterUrl && validIncomingPoster && item.posterUrl !== target.posterUrl;
      const shouldPromoteType = target.type === "Other" && item.type !== "Other";
      const shouldFillYear = !target.year && Boolean(candYear);
      const shouldFillRating = !target.rating && Boolean(item.rating);
      const altCountChanged =
        (mergedAlts?.length ?? 0) !== (target.altSources?.length ?? 0);

      if (
        altCountChanged ||
        shouldAddAltPoster ||
        shouldPromoteType ||
        shouldFillYear ||
        shouldFillRating
      ) {
        if (!nextExisting) nextExisting = [...existing];
        nextExisting[matchedIdx] = {
          ...target,
          ...(shouldAddAltPoster
            ? { altPosterUrl: item.posterUrl, altPosterHeaders: item.posterHeaders }
            : {}),
          ...(shouldPromoteType ? { type: item.type } : {}),
          ...(shouldFillYear ? { year: candYear } : {}),
          ...(shouldFillRating ? { rating: item.rating } : {}),
          ...(mergedAlts ? { altSources: mergedAlts } : {})
        };
      }
      addIndexAliases(mergeIndex, aliases, matchedIdx);
      continue;
    }

    fresh.push(item);
  }

  const baseList = nextExisting ?? existing;
  if (fresh.length === 0) return baseList;

  const dedupedFresh = buildUnifiedSearchList(fresh, scoreRelevance, hasValidPoster, options);
  if (dedupedFresh.length === 0) return baseList;

  const startIdx = baseList.length;
  const result = [...baseList, ...dedupedFresh];
  for (let i = 0; i < dedupedFresh.length; i++) {
    const it = dedupedFresh[i];
    addIndexAliases(mergeIndex, getAllItemAliases(it), startIdx + i);
    if (seenBuckets) {
      const key = unifiedItemBucketKey(it);
      if (key) seenBuckets.add(key);
    }
  }
  return result;
}

export type ShowcaseGroupKind = "fresh" | "platform" | "regional" | "genre" | "collection";

export type ShowcaseBucketDef = {
  key: string;
  label: string;
  chipLabel?: string;
  group: ShowcaseGroupKind;
  layout?: "standard" | "wide";
  priority: number;
};

export const SHOWCASE_PLATFORM_KEYS = [
  "platform-netflix",
  "platform-tabii",
  "platform-exxen",
  "platform-blutv",
  "platform-disney",
  "platform-prime",
  "platform-gain",
  "platform-apple",
  "platform-mubi",
  "platform-tod",
  "platform-paramount"
] as const;

export const SHOWCASE_BUCKET_DEFS: ShowcaseBucketDef[] = [
  { key: "source-new-releases", label: "Kaynaklarda Yeni Çıkanlar", chipLabel: "Yeni Çıkanlar", group: "fresh", layout: "wide", priority: 10 },
  { key: "source-trending", label: "Kaynaklarda Popüler & Trend", group: "fresh", priority: 20 },
  { key: "platform-netflix", label: "Netflix İçerikleri", chipLabel: "Netflix", group: "platform", priority: 30 },
  { key: "platform-tabii", label: "Tabii İçerikleri", chipLabel: "Tabii", group: "platform", priority: 31 },
  { key: "platform-exxen", label: "Exxen İçerikleri", chipLabel: "Exxen", group: "platform", priority: 32 },
  { key: "platform-blutv", label: "BluTV & Max İçerikleri", chipLabel: "BluTV & Max", group: "platform", priority: 33 },
  { key: "platform-disney", label: "Disney+ İçerikleri", chipLabel: "Disney+", group: "platform", priority: 34 },
  { key: "platform-prime", label: "Prime Video İçerikleri", chipLabel: "Prime Video", group: "platform", priority: 35 },
  { key: "platform-gain", label: "Gain İçerikleri", chipLabel: "Gain", group: "platform", priority: 36 },
  { key: "platform-apple", label: "Apple TV+ İçerikleri", chipLabel: "Apple TV+", group: "platform", priority: 37 },
  { key: "platform-mubi", label: "MUBI & Sanat Sineması", chipLabel: "MUBI", group: "platform", priority: 38 },
  { key: "platform-tod", label: "TOD & TV+ İçerikleri", chipLabel: "TOD & TV+", group: "platform", priority: 39 },
  { key: "platform-paramount", label: "Paramount+ & Hulu İçerikleri", chipLabel: "Paramount+", group: "platform", priority: 40 },
  { key: "source-turkish", label: "Yerli Filmler & Diziler", chipLabel: "Yerli", group: "regional", priority: 50 },
  { key: "source-imdb", label: "Kaynaklarda Yüksek IMDb", group: "regional", priority: 52 },
  { key: "source-dub", label: "Türkçe Dublaj & Altyazılı", group: "regional", priority: 54 },
  { key: "genre-action", label: "Aksiyon & Macera", group: "genre", priority: 60 },
  { key: "genre-scifi", label: "Bilim Kurgu & Fantastik", group: "genre", priority: 61 },
  { key: "genre-thriller", label: "Gerilim & Gizem", group: "genre", priority: 62 },
  { key: "genre-crime-drama", label: "Suç & Dram", group: "genre", priority: 63 },
  { key: "genre-comedy", label: "Komedi", group: "genre", priority: 64 },
  { key: "genre-horror", label: "Korku", group: "genre", priority: 65 },
  { key: "genre-romance", label: "Romantik", group: "genre", priority: 66 },
  { key: "genre-animation", label: "Animasyon & Aile", group: "genre", priority: 67 },
  { key: "genre-anime", label: "Anime", group: "genre", priority: 68 },
  { key: "genre-asian", label: "Kore & Asya İçerikleri", group: "genre", priority: 69 },
  { key: "genre-history", label: "Tarih, Savaş & Biyografi", group: "genre", priority: 70 },
  { key: "genre-documentary", label: "Belgesel", group: "genre", priority: 71 }
];

const SHOWCASE_BUCKET_MAP = new Map<string, ShowcaseBucketDef>(
  SHOWCASE_BUCKET_DEFS.map(d => [d.key, d])
);

const LIVE_SECTION_SKIP_RE =
  /(?:^|[\s|/•:\-–—])(?:canli\s*(?:tv|yayin|mac|kanal|spor)|live\s*(?:tv|stream|channel|sport)|iptv|exxenspor|bein\s*sport|selcukspor|taraftarium|ssport|trgoals|super\s*lig|mac\s*izle|macizle|futbol|basketbol|voleybol|formula\s*1|spor\s*kanal|ulke\s*kanal|haber\s*kanal)(?:$|[\s|/•:\-–—])/;

const PLATFORM_MATCHERS: Array<{ key: string; re: RegExp }> = [
  { key: "platform-netflix", re: /\bnetflix\b/ },
  { key: "platform-tabii", re: /\btabii\b|\btrt\s*tabii?\b|\btabi\s*(?:dizi|film|orijinal|icerik|yapim|platform)/ },
  { key: "platform-exxen", re: /\bexxen\b(?!\s*spor)/ },
  { key: "platform-blutv", re: /\bblutv\b|\bblu\s*tv\b|\bhbo\s*max\b|\bhbo\b|\bmax\s*(?:dizi|film|orijinal|icerik|platform|turkiye)\b|^max$/ },
  { key: "platform-disney", re: /\bdisney\s*\+|\bdisney\s*plus\b|\bdisney\b/ },
  { key: "platform-prime", re: /\bprime\s*video\b|\bamazon\s*prime\b|\bamazon\b|\bprime\s*(?:dizi|film|orijinal|icerik)\b/ },
  { key: "platform-gain", re: /\bgain\b/ },
  { key: "platform-apple", re: /\bapple\s*tv\b|\bappletv\b/ },
  { key: "platform-mubi", re: /\bmubi\b/ },
  { key: "platform-tod", re: /\btod\b|\bbein\s*connect\b|\bturkcell\s*tv\b|(?<!apple\s)\btv\s*\+/ },
  { key: "platform-paramount", re: /\bparamount\b|\bpeacock\b|\bhulu\b|\bshowtime\b|\bstarz\b/ }
];

const SHOWCASE_GENRE_MATCHERS: Array<{ key: string; re: RegExp }> = [
  { key: "genre-anime", re: /\banime\b|\bova\b|\bdonghua\b|\bfansub\b/ },
  { key: "genre-asian", re: /\bkore\b|\bkorea\b|\basya\b|\basian\b|\bk-?\s*drama\b|\bj-?\s*drama\b|\bc-?\s*drama\b/ },
  { key: "genre-documentary", re: /\bbelgesel\b|\bdocumentary\b|\bnatgeo\b|\bdiscovery\b/ },
  { key: "genre-animation", re: /\banimasyon\b|\banimation\b|\baile\b|\bfamily\b|\bcizgi\b|\bcocuk\b|\bkids\b|\bcartoon\b/ },
  { key: "genre-horror", re: /\bkorku\b|\bhorror\b/ },
  { key: "genre-romance", re: /\bromantik\b|\bromance\b|\bask\s*film|\bask\s*dizi/ },
  { key: "genre-comedy", re: /\bkomedi\b|\bcomedy\b|\bsitcom\b/ },
  { key: "genre-scifi", re: /\bbilim\s*kurgu\b|\bsci-?\s*fi\b|\bscience\s*fiction\b|\bfantastik\b|\bfantasy\b/ },
  { key: "genre-thriller", re: /\bgerilim\b|\bthriller\b|\bgizem\b|\bmystery\b/ },
  { key: "genre-history", re: /\btarih\b|\bhistory\b|\bsavas\b|\bwar\b|\bwestern\b|\bbiyografi\b|\bbiography\b/ },
  { key: "genre-crime-drama", re: /\bsuc\b|\bcrime\b|\bdram\b|\bdrama\b|\bpolisiye\b/ },
  { key: "genre-action", re: /\baksiyon\b|\baction\b|\bmacera\b|\badventure\b/ }
];

const FRESHNESS_RE =
  /\b(?:yeni\s*(?:eklenen|cikan|yayinlanan|yuklenen|bolum|dizi|film)|son\s*(?:eklenen|cikan|bolum|yuklenen|yayinlanan)|vizyon|guncel|recently\s*added|latest|new\s*releases?|2025|2026)/;
const TRENDING_RE =
  /\b(?:populer|trend|one\s*cikan|en\s*cok\s*izlenen|tavsiye|editor|haftanin|popular|trending|top\s*10|featured|hit\b)/;
const TURKISH_REGIONAL_RE =
  /\b(?:yerli|turk\s*(?:film|dizi|yapim|sinema)|yesilcam|turkiye)\b/;
const IMDB_SECTION_RE = /\bimdb\b|\byuksek\s*puan|\btop\s*rated\b|\ben\s*iyi\b/;
const DUB_SECTION_RE = /\bdublaj\b|\baltyazi\b|\baltyazili\b/;
const GENERIC_COLLECTION_SKIP_RE =
  /^(?:tumu|hepsi|all|home|ana\s*sayfa|anasayfa|genel|film|filmler|dizi|diziler|movies?|series|tv\s*series|diger|other|others|icerikler|kesfet|arama|search)$/;

export function isSportsOrLiveSectionName(sectionName?: string): boolean {
  if (!sectionName) return false;
  const folded = foldForTitleKey(sectionName).trim();
  if (!folded) return false;
  return LIVE_SECTION_SKIP_RE.test(folded);
}

/**
 * Classifies a live CloudStream HomePageList section into zero or more showcase
 * bucket keys (streaming platforms, fresh releases, Turkish regional, genres).
 */
export function classifyShowcaseSectionKeys(
  sectionName?: string,
  pluginName?: string
): string[] {
  const secFolded = foldForTitleKey(sectionName || "").replace(/\s+/g, " ").trim();
  const plugFolded = foldForTitleKey(pluginName || "").replace(/\s+/g, " ").trim();
  if (secFolded && LIVE_SECTION_SKIP_RE.test(secFolded)) return [];

  const keys: string[] = [];
  const add = (k: string) => {
    if (!keys.includes(k)) keys.push(k);
  };

  for (const m of PLATFORM_MATCHERS) {
    if (secFolded && m.re.test(secFolded)) {
      add(m.key);
    }
  }
  if (keys.length === 0 && plugFolded) {
    for (const m of PLATFORM_MATCHERS) {
      if (m.re.test(plugFolded)) {
        add(m.key);
      }
    }
  }

  if (secFolded && FRESHNESS_RE.test(secFolded)) add("source-new-releases");
  if (secFolded && TRENDING_RE.test(secFolded)) add("source-trending");
  if (secFolded && TURKISH_REGIONAL_RE.test(secFolded)) add("source-turkish");
  if (secFolded && IMDB_SECTION_RE.test(secFolded)) add("source-imdb");
  if (secFolded && DUB_SECTION_RE.test(secFolded)) add("source-dub");

  for (const m of SHOWCASE_GENRE_MATCHERS) {
    if (secFolded && m.re.test(secFolded)) {
      add(m.key);
    }
  }
  return keys;
}

export type SourceShowcaseInputSection = {
  pluginId: string;
  pluginName: string;
  repoName: string;
  pluginTvTypes?: string[];
  sectionName: string;
  items: UnifiedSearchLikeItem[];
};

export type BuiltShowcaseRow<T extends UnifiedSearchLikeItem = UnifiedSearchLikeItem> = {
  id: string;
  bucketKey: string;
  name: string;
  subtitle?: string;
  group: ShowcaseGroupKind;
  layout?: "standard" | "wide";
  priority: number;
  items: T[];
};

function matchesShowcaseTypeFilter(
  item: UnifiedSearchLikeItem,
  sectionName: string,
  filter: UnifiedCategoryKey
): boolean {
  if (item.type === "Live" || isDirectLiveItem(item)) return false;
  const cats = classifyUnifiedItemCategories(item);
  if (cats.includes("sports") && !cats.includes("movie") && !cats.includes("series")) {
    return false;
  }
  if (filter === "all") return true;
  if (cats.includes(filter)) return true;

  // Some plugins label movie/series section items as "Other"; infer from unambiguous section header
  if (item.type === "Other" && (filter === "movie" || filter === "series")) {
    const secFolded = foldForTitleKey(sectionName);
    const mentionsFilm = /\b(?:film|filmler|movie|movies|sinema)\b/.test(secFolded);
    const mentionsSeries = /\b(?:dizi|diziler|series|sezon|bolum|season|episode)\b/.test(secFolded);
    if (filter === "movie" && mentionsFilm && !mentionsSeries) return true;
    if (filter === "series" && mentionsSeries && !mentionsFilm) return true;
  }
  return false;
}

/**
 * Aggregates live CloudStream getMainPage() sections from multiple plugins into
 * deduplicated Netflix-style platform, freshness, regional, and genre showcase rows.
 */
export function buildSourceShowcaseRows<T extends UnifiedSearchLikeItem>(
  rawSections: SourceShowcaseInputSection[],
  hasValidPoster: (item: UnifiedSearchLikeItem) => boolean,
  options?: {
    typeFilter?: UnifiedCategoryKey;
    maxItemsPerRow?: number;
    maxUncategorizedRows?: number;
  }
): BuiltShowcaseRow<T>[] {
  const typeFilter = options?.typeFilter ?? "all";
  const maxItemsPerRow = options?.maxItemsPerRow ?? 30;
  const maxUncategorizedRows = options?.maxUncategorizedRows ?? 4;

  const bucketItems = new Map<string, T[]>();
  const bucketPlugins = new Map<string, Set<string>>();
  const uncategorized: Array<{ name: string; pluginName: string; items: T[] }> = [];

  const pushToBucket = (key: string, pluginName: string, items: T[]) => {
    if (items.length === 0) return;
    let list = bucketItems.get(key);
    if (!list) {
      list = [];
      bucketItems.set(key, list);
    }
    list.push(...items);
    let pSet = bucketPlugins.get(key);
    if (!pSet) {
      pSet = new Set();
      bucketPlugins.set(key, pSet);
    }
    if (pluginName) pSet.add(pluginName);
  };

  for (const sec of rawSections) {
    if (!sec.items?.length) continue;
    if (isSportsOrLiveSectionName(sec.sectionName)) continue;

    const validItems = sec.items.filter(it =>
      matchesShowcaseTypeFilter(it, sec.sectionName, typeFilter)
    ) as T[];
    if (validItems.length === 0) continue;

    const keys = classifyShowcaseSectionKeys(sec.sectionName, sec.pluginName);
    if (keys.length > 0) {
      for (const k of keys) {
        pushToBucket(k, sec.pluginName, validItems);
      }
      continue;
    }

    const secFolded = foldForTitleKey(sec.sectionName).replace(/\s+/g, " ").trim();
    if (
      secFolded.length >= 3 &&
      !GENERIC_COLLECTION_SKIP_RE.test(secFolded) &&
      validItems.length >= 3
    ) {
      uncategorized.push({
        name: sec.sectionName.trim(),
        pluginName: sec.pluginName,
        items: validItems
      });
    }
  }

  const out: BuiltShowcaseRow<T>[] = [];
  const scoreNeutral = () => 10;

  for (const [key, rawList] of bucketItems.entries()) {
    const def = SHOWCASE_BUCKET_MAP.get(key);
    if (!def) continue;
    const deduped = buildUnifiedSearchList(rawList, scoreNeutral, hasValidPoster, {
      includeLive: false
    }).slice(0, maxItemsPerRow) as T[];
    if (deduped.length < 2) continue;
    const pCount = bucketPlugins.get(key)?.size ?? 0;
    out.push({
      id: `live-showcase-${key}`,
      bucketKey: key,
      name: def.label,
      subtitle: pCount > 1 ? `Kaynaklarda mevcut • ${pCount} eklenti` : "Kaynaklarda mevcut",
      group: def.group,
      layout: def.layout,
      priority: def.priority,
      items: deduped
    });
  }

  // Keep up to N unique non-generic plugin collections (e.g. Marvel, Oscar, 4K)
  const seenCollectionTitles = new Set<string>();
  let keptCollections = 0;
  for (const col of uncategorized) {
    if (keptCollections >= maxUncategorizedRows) break;
    const colKey = foldForTitleKey(col.name).replace(/\s+/g, " ").trim();
    if (!colKey || seenCollectionTitles.has(colKey)) continue;
    const deduped = buildUnifiedSearchList(col.items, scoreNeutral, hasValidPoster, {
      includeLive: false
    }).slice(0, maxItemsPerRow) as T[];
    if (deduped.length < 3) continue;
    seenCollectionTitles.add(colKey);
    keptCollections += 1;
    out.push({
      id: `live-showcase-col-${colKey.replace(/[^a-z0-9]+/g, "-")}`,
      bucketKey: `col-${colKey}`,
      name: col.name,
      subtitle: col.pluginName ? `Kaynaklarda mevcut • ${col.pluginName}` : "Kaynaklarda mevcut",
      group: "collection",
      priority: 58 + keptCollections * 0.1,
      items: deduped
    });
  }

  return out.sort((a, b) => a.priority - b.priority);
}

export type ShowcasePlatformChip = {
  key: string;
  label: string;
  count: number;
};

/**
 * Builds compact filter chips for the Movies & Series showcase bar showing only
 * platforms / fresh / regional rows that actually have available content.
 */
export function buildShowcasePlatformChips(
  rows: Array<Pick<BuiltShowcaseRow, "bucketKey" | "items">>
): ShowcasePlatformChip[] {
  const counts = new Map<string, number>();
  for (const r of rows) {
    if (r.items.length === 0) continue;
    counts.set(r.bucketKey, (counts.get(r.bucketKey) ?? 0) + r.items.length);
  }
  const chips: ShowcasePlatformChip[] = [];
  for (const def of SHOWCASE_BUCKET_DEFS) {
    if (!def.chipLabel) continue;
    const count = counts.get(def.key);
    if (!count) continue;
    chips.push({ key: def.key, label: def.chipLabel, count });
  }
  if (chips.length === 0) return [];
  return [{ key: "all", label: "Tüm Platformlar", count: 0 }, ...chips];
}

/**
 * Merges live playable source items ahead of curated catalog items inside a
 * shared genre row, removing duplicate titles by compact alias.
 */
export function mergeShowcaseAndCuratedItems<T extends UnifiedSearchLikeItem>(
  liveItems: T[],
  curatedItems: T[],
  maxItems = 32
): T[] {
  const out: T[] = [];
  const seenYearsByBucketAlias = new Map<string, Array<number | undefined>>();
  const pushUnique = (item: T) => {
    if (out.length >= maxItems) return;
    const bucket = getUnifiedBucketName(item);
    const aliases = extractCompactTitleAliases(item.name);
    const year = extractEffectiveYear(item);
    const isDuplicate = aliases.some(a => {
      const seenYears = seenYearsByBucketAlias.get(`${bucket}::${a}`);
      if (!seenYears) return false;
      return seenYears.some(sy => !sy || !year || Math.abs(sy - year) < 3);
    });
    if (isDuplicate) return;
    for (const a of aliases) {
      const key = `${bucket}::${a}`;
      const arr = seenYearsByBucketAlias.get(key);
      if (arr) arr.push(year);
      else seenYearsByBucketAlias.set(key, [year]);
    }
    out.push(item);
  };
  for (const it of liveItems) pushUnique(it);
  for (const it of curatedItems) pushUnique(it);
  return out;
}



