import type { HomePageList, SearchResponseItem } from "./cloudstream/types";
import type { VideoLangPref } from "./streamHelper";

export const CATALOG_CACHE_VERSION = 1;
export const CATALOG_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
let MAX_CACHED_PLUGINS = 250;
export const MAX_HOME_SECTIONS_PER_PLUGIN = 20;
export const MAX_ITEMS_PER_HOME_SECTION = 60;
let MAX_SEARCH_INDEX_ITEMS = 5000;

/** Lets low-RAM Android TVs keep the on-disk/in-memory catalog small (big JSON freezes the JS thread). */
export function setCatalogCacheLimits(limits: { maxPlugins: number; maxIndexItems: number }): void {
  if (Number.isFinite(limits.maxPlugins) && limits.maxPlugins > 0) {
    MAX_CACHED_PLUGINS = Math.floor(limits.maxPlugins);
  }
  if (Number.isFinite(limits.maxIndexItems) && limits.maxIndexItems > 0) {
    MAX_SEARCH_INDEX_ITEMS = Math.floor(limits.maxIndexItems);
  }
}

export type CatalogPluginMeta = {
  id: string;
  name: string;
  language?: string;
  repoName?: string;
  tvTypes?: string[];
};

export type CachedCatalogHomeEntry = {
  pluginId: string;
  pluginName: string;
  pluginLanguage?: string;
  repoName?: string;
  pluginTvTypes?: string[];
  updatedAt: number;
  pages: HomePageList[];
};

export type CachedSearchIndexItem = SearchResponseItem & {
  pluginId: string;
  pluginName: string;
  pluginLanguage?: string;
  repoName?: string;
  pluginTvTypes?: string[];
  updatedAt: number;
};

export type CatalogCacheSnapshot = {
  version: number;
  updatedAt: number;
  homes: Record<string, CachedCatalogHomeEntry>;
  searchIndex: CachedSearchIndexItem[];
};

export function createEmptyCatalogCache(): CatalogCacheSnapshot {
  return {
    version: CATALOG_CACHE_VERSION,
    updatedAt: 0,
    homes: {},
    searchIndex: []
  };
}

function sanitizeSearchItem(raw: unknown): SearchResponseItem | null {
  if (!raw || typeof raw !== "object") return null;
  const item = raw as Record<string, unknown>;
  const name = typeof item.name === "string" ? item.name.trim() : "";
  const url = typeof item.url === "string" ? item.url.trim() : "";
  if (!name || !url) return null;
  const out: SearchResponseItem = {
    name,
    url,
    type: typeof item.type === "string" ? (item.type as SearchResponseItem["type"]) : "Other"
  };
  if (typeof item.posterUrl === "string" && item.posterUrl.trim()) {
    out.posterUrl = item.posterUrl.trim();
  }
  if (item.posterHeaders && typeof item.posterHeaders === "object") {
    out.posterHeaders = item.posterHeaders as Record<string, string>;
  }
  if (typeof item.quality === "string" && item.quality.trim()) {
    out.quality = item.quality.trim();
  }
  if (typeof item.year === "number" && Number.isFinite(item.year)) {
    out.year = item.year;
  }
  if (typeof item.rating === "string" && item.rating.trim()) {
    out.rating = item.rating.trim();
  }
  return out;
}

function sanitizePages(pages: HomePageList[]): HomePageList[] {
  const out: HomePageList[] = [];
  for (const cat of pages || []) {
    if (!cat || !Array.isArray(cat.list)) continue;
    const cleanedList: SearchResponseItem[] = [];
    for (const raw of cat.list) {
      const item = sanitizeSearchItem(raw);
      if (!item) continue;
      cleanedList.push(item);
      if (cleanedList.length >= MAX_ITEMS_PER_HOME_SECTION) break;
    }
    if (cleanedList.length === 0) continue;
    out.push({
      name: typeof cat.name === "string" && cat.name.trim() ? cat.name.trim() : "Katalog",
      list: cleanedList
    });
    if (out.length >= MAX_HOME_SECTIONS_PER_PLUGIN) break;
  }
  return out;
}

function sanitizeIndexedItem(raw: unknown): CachedSearchIndexItem | null {
  const base = sanitizeSearchItem(raw);
  if (!base) return null;
  const rec = raw as Record<string, unknown>;
  const pluginId = typeof rec.pluginId === "string" ? rec.pluginId.trim() : "";
  const pluginName = typeof rec.pluginName === "string" ? rec.pluginName.trim() : "";
  if (!pluginId || !pluginName) return null;
  const updatedAt =
    typeof rec.updatedAt === "number" && Number.isFinite(rec.updatedAt)
      ? rec.updatedAt
      : 0;
  return {
    ...base,
    pluginId,
    pluginName,
    pluginLanguage: typeof rec.pluginLanguage === "string" ? rec.pluginLanguage : undefined,
    repoName: typeof rec.repoName === "string" ? rec.repoName : undefined,
    pluginTvTypes: Array.isArray(rec.pluginTvTypes)
      ? rec.pluginTvTypes.filter((v): v is string => typeof v === "string")
      : undefined,
    updatedAt
  };
}

export function sanitizeCatalogCache(raw: unknown): CatalogCacheSnapshot {
  if (!raw || typeof raw !== "object") return createEmptyCatalogCache();
  const obj = raw as Record<string, unknown>;
  if (obj.version !== CATALOG_CACHE_VERSION) return createEmptyCatalogCache();

  const homes: Record<string, CachedCatalogHomeEntry> = {};
  if (obj.homes && typeof obj.homes === "object") {
    const entries = Object.values(obj.homes as Record<string, unknown>)
      .map(val => {
        if (!val || typeof val !== "object") return null;
        const e = val as Record<string, unknown>;
        const pluginId = typeof e.pluginId === "string" ? e.pluginId.trim() : "";
        const pluginName = typeof e.pluginName === "string" ? e.pluginName.trim() : "";
        if (!pluginId || !pluginName || !Array.isArray(e.pages)) return null;
        const pages = sanitizePages(e.pages as HomePageList[]);
        if (pages.length === 0) return null;
        return {
          pluginId,
          pluginName,
          pluginLanguage: typeof e.pluginLanguage === "string" ? e.pluginLanguage : undefined,
          repoName: typeof e.repoName === "string" ? e.repoName : undefined,
          pluginTvTypes: Array.isArray(e.pluginTvTypes)
            ? e.pluginTvTypes.filter((v): v is string => typeof v === "string")
            : undefined,
          updatedAt:
            typeof e.updatedAt === "number" && Number.isFinite(e.updatedAt) ? e.updatedAt : 0,
          pages
        } as CachedCatalogHomeEntry;
      })
      .filter((v): v is CachedCatalogHomeEntry => v !== null)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, MAX_CACHED_PLUGINS);
    for (const entry of entries) {
      homes[entry.pluginId] = entry;
    }
  }

  const seen = new Set<string>();
  const searchIndex: CachedSearchIndexItem[] = [];
  if (Array.isArray(obj.searchIndex)) {
    const sorted = obj.searchIndex
      .map(sanitizeIndexedItem)
      .filter((v): v is CachedSearchIndexItem => v !== null)
      .sort((a, b) => b.updatedAt - a.updatedAt);
    for (const item of sorted) {
      const key = `${item.pluginId}@@${item.url}`;
      if (seen.has(key)) continue;
      seen.add(key);
      searchIndex.push(item);
      if (searchIndex.length >= MAX_SEARCH_INDEX_ITEMS) break;
    }
  }

  return {
    version: CATALOG_CACHE_VERSION,
    updatedAt:
      typeof obj.updatedAt === "number" && Number.isFinite(obj.updatedAt) ? obj.updatedAt : 0,
    homes,
    searchIndex
  };
}

export function isCachedPluginStale(
  entry: CachedCatalogHomeEntry | undefined,
  now = Date.now(),
  ttlMs = CATALOG_CACHE_TTL_MS
): boolean {
  if (!entry || !entry.pages.length || entry.updatedAt <= 0) return true;
  return now - entry.updatedAt >= ttlMs;
}

export function upsertCachedPluginHome(
  snapshot: CatalogCacheSnapshot,
  plugin: CatalogPluginMeta,
  pages: HomePageList[],
  now = Date.now()
): CatalogCacheSnapshot {
  const cleanedPages = sanitizePages(pages);
  if (cleanedPages.length === 0 || !plugin.id || !plugin.name) return snapshot;

  const nextHomes: Record<string, CachedCatalogHomeEntry> = {
    ...snapshot.homes,
    [plugin.id]: {
      pluginId: plugin.id,
      pluginName: plugin.name,
      pluginLanguage: plugin.language,
      repoName: plugin.repoName,
      pluginTvTypes: plugin.tvTypes,
      updatedAt: now,
      pages: cleanedPages
    }
  };

  const homeKeys = Object.keys(nextHomes);
  if (homeKeys.length > MAX_CACHED_PLUGINS) {
    homeKeys.sort((a, b) => nextHomes[b].updatedAt - nextHomes[a].updatedAt);
    const trimmedHomes: Record<string, CachedCatalogHomeEntry> = {};
    for (const k of homeKeys.slice(0, MAX_CACHED_PLUGINS)) {
      trimmedHomes[k] = nextHomes[k];
    }
    return upsertCachedSearchItems(
      { ...snapshot, updatedAt: now, homes: trimmedHomes },
      flattenHomePagesToIndexItems(plugin, cleanedPages, now),
      now
    );
  }

  return upsertCachedSearchItems(
    { ...snapshot, updatedAt: now, homes: nextHomes },
    flattenHomePagesToIndexItems(plugin, cleanedPages, now),
    now
  );
}

function flattenHomePagesToIndexItems(
  plugin: CatalogPluginMeta,
  pages: HomePageList[],
  now: number
): CachedSearchIndexItem[] {
  const out: CachedSearchIndexItem[] = [];
  for (const cat of pages) {
    for (const item of cat.list) {
      if (item.type === "Live") continue;
      out.push({
        ...item,
        pluginId: plugin.id,
        pluginName: plugin.name,
        pluginLanguage: plugin.language,
        repoName: plugin.repoName,
        pluginTvTypes: plugin.tvTypes,
        updatedAt: now
      });
    }
  }
  return out;
}

export function upsertCachedSearchItems(
  snapshot: CatalogCacheSnapshot,
  additions: CachedSearchIndexItem[],
  now = Date.now()
): CatalogCacheSnapshot {
  if (!additions.length) return snapshot;
  const byKey = new Map<string, CachedSearchIndexItem>();

  for (const raw of additions) {
    if (!raw?.name || !raw?.url || !raw.pluginId || raw.type === "Live") continue;
    const key = `${raw.pluginId}@@${raw.url}`;
    const prev = byKey.get(key);
    byKey.set(key, {
      ...raw,
      posterUrl: raw.posterUrl || prev?.posterUrl,
      posterHeaders: raw.posterHeaders || prev?.posterHeaders,
      year: raw.year ?? prev?.year,
      rating: raw.rating || prev?.rating,
      quality: raw.quality || prev?.quality,
      updatedAt: now
    });
  }

  for (const existing of snapshot.searchIndex) {
    const key = `${existing.pluginId}@@${existing.url}`;
    if (byKey.has(key)) continue;
    byKey.set(key, existing);
  }

  const nextIndex = Array.from(byKey.values())
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_SEARCH_INDEX_ITEMS);

  return {
    ...snapshot,
    updatedAt: now,
    searchIndex: nextIndex
  };
}

const CACHE_CHAR_FOLD_MAP: Record<string, string> = {
  İ: "i",
  I: "i",
  ı: "i",
  i: "i",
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

const CACHE_TR_PLUGIN_NAME_RE =
  /(?:turkish|t[üu]rk[çc]e|\btr\b|dizipal|dizibox|dizigom|sezonlukdizi|yabancidizi|hdfilm|filmcehennem|fullhdfilm|filmmodu|webteizle|sinemacx|selcuk|rectv|inattv|exxen|tabii|gain|blutv)/i;

function normalizeCacheText(input: string | null | undefined): string {
  if (!input) return "";
  let folded = "";
  for (let idx = 0; idx < input.length; idx++) {
    const ch = input[idx];
    folded += CACHE_CHAR_FOLD_MAP[ch] ?? ch;
  }
  return folded
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\u0400-\u04ff\u0600-\u06ff]+/g, " ")
    .trim();
}

function tokenizeCacheQuery(rawQuery: string): string[] {
  const norm = normalizeCacheText(rawQuery);
  return norm ? norm.split(/\s+/).filter(Boolean) : [];
}

function matchesCacheQuery(
  haystack: string | null | undefined,
  tokens: string[]
): boolean {
  if (tokens.length === 0) return true;
  const normHaystack = normalizeCacheText(haystack);
  if (!normHaystack) return false;
  for (let i = 0; i < tokens.length; i++) {
    if (!normHaystack.includes(tokens[i])) return false;
  }
  return true;
}

function scoreCacheRelevance(
  title: string | null | undefined,
  normQuery: string,
  tokens: string[]
): number {
  if (!normQuery) return 0;
  const normTitle = normalizeCacheText(title);
  if (!normTitle) return 0;

  let base = 0;
  const paddedTitle = ` ${normTitle} `;
  const paddedQuery = ` ${normQuery} `;

  if (normTitle === normQuery) {
    base = 1000;
  } else if (normTitle.startsWith(`${normQuery} `)) {
    base = 820;
  } else if (paddedTitle.includes(paddedQuery)) {
    base = 660;
  } else if (normTitle.startsWith(normQuery)) {
    base = 540;
  } else if (normTitle.includes(normQuery)) {
    base = 400;
  } else if (tokens.length > 0) {
    let wordHits = 0;
    let partialHits = 0;
    const titleWords = normTitle.split(/\s+/);
    for (const tok of tokens) {
      if (titleWords.includes(tok)) wordHits += 1;
      else if (normTitle.includes(tok)) partialHits += 1;
    }
    if (wordHits === tokens.length) base = 300;
    else if (wordHits + partialHits > 0) base = wordHits * 80 + partialHits * 40;
  }

  if (base === 0) return 0;
  const lengthDelta = Math.max(0, normTitle.length - normQuery.length);
  return base + Math.max(0, 40 - lengthDelta);
}

function matchesCachePluginVideoLang(
  entry: { language?: string; name?: string },
  pref: VideoLangPref
): boolean {
  if (pref === "all") return true;
  const raw = (entry.language || "").toLowerCase().trim();
  const codes = new Set<string>();
  if (raw) {
    for (const part of raw.split(/[,;|]+/)) {
      const cleaned = part.trim();
      if (!cleaned) continue;
      const base = cleaned.split(/[-_\s/]/)[0];
      if (base) codes.add(base);
    }
  }
  if (codes.size === 0) {
    const name = (entry.name || "").toLowerCase();
    if (CACHE_TR_PLUGIN_NAME_RE.test(name)) codes.add("tr");
    else if (/\b(?:english|ingilizce|eng)\b/i.test(name)) codes.add("en");
  }
  if (codes.size === 0) return true;
  for (const c of codes) {
    if (c === "multi" || c === "all" || c === "intl" || c === "und") return true;
  }
  if (pref === "tr") return codes.has("tr") || codes.has("tur");
  return codes.has("en") || codes.has("eng");
}

type SnapshotTokenIndex = {
  items: CachedSearchIndexItem[];
  byPrefix: Map<string, Set<number>>;
};

const snapshotIndexCache = new WeakMap<CatalogCacheSnapshot, SnapshotTokenIndex>();

function getOrBuildTokenIndex(snapshot: CatalogCacheSnapshot): SnapshotTokenIndex {
  const cached = snapshotIndexCache.get(snapshot);
  if (cached) return cached;

  const items: CachedSearchIndexItem[] = [];
  const seenKeys = new Set<string>();
  const byPrefix = new Map<string, Set<number>>();

  const addItem = (item: CachedSearchIndexItem) => {
    if (!item?.name || !item?.url || item.type === "Live") return;
    const key = `${item.pluginId}@@${item.url}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    const idx = items.length;
    items.push(item);

    const norm = normalizeCacheText(item.name);
    if (!norm) return;
    const words = norm.split(/\s+/);
    for (const w of words) {
      if (!w) continue;
      // Index 2-char and 3-char prefixes for fast inverted lookup without huge memory
      const p2 = w.slice(0, Math.min(2, w.length));
      let s2 = byPrefix.get(p2);
      if (!s2) {
        s2 = new Set<number>();
        byPrefix.set(p2, s2);
      }
      s2.add(idx);
      if (w.length >= 3) {
        const p3 = w.slice(0, 3);
        let s3 = byPrefix.get(p3);
        if (!s3) {
          s3 = new Set<number>();
          byPrefix.set(p3, s3);
        }
        s3.add(idx);
      }
    }
  };

  for (const item of snapshot.searchIndex) addItem(item);
  for (const home of Object.values(snapshot.homes)) {
    for (const cat of home.pages) {
      for (const raw of cat.list) {
        addItem({
          ...raw,
          pluginId: home.pluginId,
          pluginName: home.pluginName,
          pluginLanguage: home.pluginLanguage,
          repoName: home.repoName,
          pluginTvTypes: home.pluginTvTypes,
          updatedAt: home.updatedAt
        });
      }
    }
  }

  const built: SnapshotTokenIndex = { items, byPrefix };
  snapshotIndexCache.set(snapshot, built);
  return built;
}

export function queryCatalogCacheSearch(
  snapshot: CatalogCacheSnapshot,
  query: string,
  options?: {
    preferredVideoLang?: VideoLangPref;
    allowedPluginIds?: Set<string>;
    maxResults?: number;
  }
): CachedSearchIndexItem[] {
  const q = query.trim();
  const normQuery = normalizeCacheText(q);
  if (!normQuery) return [];
  const tokens = tokenizeCacheQuery(q);
  const langPref = options?.preferredVideoLang || "all";
  const allowed = options?.allowedPluginIds;
  const limit = options?.maxResults ?? 60;

  const { items, byPrefix } = getOrBuildTokenIndex(snapshot);
  if (items.length === 0) return [];

  // Narrow candidate set using shortest posting list from the inverted prefix index
  let candidateIndices: Iterable<number> | null = null;
  let bestSize = Number.MAX_SAFE_INTEGER;
  for (const tok of tokens) {
    const prefKey = tok.length >= 3 ? tok.slice(0, 3) : tok.slice(0, Math.min(2, tok.length));
    const posting = byPrefix.get(prefKey);
    if (posting && posting.size < bestSize) {
      bestSize = posting.size;
      candidateIndices = posting;
    }
  }

  const matched: Array<{ item: CachedSearchIndexItem; score: number }> = [];
  const checkIndex = (idx: number) => {
    const item = items[idx];
    if (!item) return;
    if (allowed && allowed.size > 0 && !allowed.has(item.pluginId)) return;
    if (!matchesCacheQuery(item.name, tokens)) return;
    const score = scoreCacheRelevance(item.name, normQuery, tokens);
    matched.push({ item, score });
  };

  if (candidateIndices) {
    for (const idx of candidateIndices) checkIndex(idx);
  } else {
    for (let i = 0; i < items.length; i++) checkIndex(i);
  }

  if (matched.length === 0) return [];

  // Respect preferredVideoLang when preferred matches exist; otherwise keep safe fallback
  const filteredByLang =
    langPref === "all"
      ? matched
      : (() => {
          const preferred = matched.filter(m =>
            matchesCachePluginVideoLang(
              { language: m.item.pluginLanguage, name: m.item.pluginName },
              langPref
            )
          );
          return preferred.length > 0 ? preferred : matched;
        })();

  filteredByLang.sort(
    (a, b) => b.score - a.score || b.item.updatedAt - a.item.updatedAt
  );
  return filteredByLang.slice(0, limit).map(m => m.item);
}

export function getCatalogCacheStats(snapshot: CatalogCacheSnapshot): {
  pluginCount: number;
  itemCount: number;
  updatedAt: number;
} {
  return {
    pluginCount: Object.keys(snapshot.homes).length,
    itemCount: snapshot.searchIndex.length,
    updatedAt: snapshot.updatedAt
  };
}
