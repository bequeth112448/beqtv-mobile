import type { CloudStreamPluginEntry, ContentType } from "./cloudstream/types";

export type CompactCatalogItem = {
  n: string; // name
  u: string; // url
  t: ContentType; // type
  p?: string; // posterUrl
  h?: Record<string, string>; // posterHeaders
  y?: number; // year
  r?: string; // rating
  q?: string; // quality
};

export type CachedPluginCatalog = {
  pluginId: string;
  baseId: string;
  repoId: string;
  repoName: string;
  pluginName: string;
  pluginTvTypes: string[];
  url: string;
  version: number;
  homeCachedAt?: number;
  updatedAt: number;
  items: Record<string, CompactCatalogItem>;
  queries: Record<string, { at: number; urls: string[] }>;
};

export type RepoCatalogCacheFile = {
  v: 1;
  plugins: Record<string, CachedPluginCatalog>;
};

export type RepoPluginMeta = {
  pluginId: string;
  baseId: string;
  repoId: string;
  repoName: string;
  pluginName: string;
  pluginTvTypes: string[];
  url: string;
  version: number;
};

export type ExpandedCatalogItem = {
  name: string;
  url: string;
  type: ContentType;
  posterUrl?: string;
  posterHeaders?: Record<string, string>;
  year?: number;
  rating?: string;
  quality?: string;
  pluginId: string;
  pluginName: string;
  repoName: string;
  pluginTvTypes: string[];
};

const MAX_PLUGINS = 60;
const MAX_ITEMS_PER_PLUGIN = 250;
const MAX_QUERIES_PER_PLUGIN = 40;

export function createEmptyRepoCatalogCache(): RepoCatalogCacheFile {
  return { v: 1, plugins: {} };
}

export function buildPluginMetaFromEntry(
  entry: Pick<CloudStreamPluginEntry, "id" | "name" | "url" | "version" | "tvTypes">,
  repoId: string,
  repoName: string,
  overridePluginId?: string
): RepoPluginMeta {
  const pluginId = overridePluginId || entry.id;
  return {
    pluginId,
    baseId: pluginId.split("::")[0],
    repoId,
    repoName,
    pluginName: entry.name || pluginId,
    pluginTvTypes: Array.isArray(entry.tvTypes) ? entry.tvTypes : [],
    url: entry.url || "",
    version: entry.version || 0
  };
}

function toCompactItem(item: {
  name: string;
  url: string;
  type: ContentType;
  posterUrl?: string;
  posterHeaders?: Record<string, string>;
  year?: number;
  rating?: string;
  quality?: string;
}): CompactCatalogItem {
  const out: CompactCatalogItem = { n: item.name, u: item.url, t: item.type };
  if (item.posterUrl) out.p = item.posterUrl;
  if (item.posterHeaders && Object.keys(item.posterHeaders).length > 0) out.h = item.posterHeaders;
  if (item.year && item.year > 1900) out.y = item.year;
  if (item.rating) out.r = item.rating;
  if (item.quality) out.q = item.quality;
  return out;
}

export function expandCompactItem(
  compact: CompactCatalogItem,
  plugin: Pick<
    CachedPluginCatalog,
    "pluginId" | "pluginName" | "repoName" | "pluginTvTypes"
  >
): ExpandedCatalogItem {
  return {
    name: compact.n,
    url: compact.u,
    type: compact.t,
    ...(compact.p ? { posterUrl: compact.p } : {}),
    ...(compact.h ? { posterHeaders: compact.h } : {}),
    ...(compact.y ? { year: compact.y } : {}),
    ...(compact.r ? { rating: compact.r } : {}),
    ...(compact.q ? { quality: compact.q } : {}),
    pluginId: plugin.pluginId,
    pluginName: plugin.pluginName,
    repoName: plugin.repoName,
    pluginTvTypes: plugin.pluginTvTypes
  };
}

/**
 * Diffs cached plugin catalogs against current repo/installed definitions.
 * - Removed plugins are pruned.
 * - Plugins whose url or version changed have their stale items/queries wiped (changedBaseIds returned).
 * - Unchanged plugins keep every cached item and query intact.
 */
export function syncRepoCatalogWithSources(
  cache: RepoCatalogCacheFile,
  currentSources: RepoPluginMeta[]
): {
  nextCache: RepoCatalogCacheFile;
  changedBaseIds: string[];
  prunedPluginIds: string[];
  didChange: boolean;
} {
  const activeBaseMap = new Map<string, RepoPluginMeta>();
  for (const src of currentSources) {
    if (!src.baseId) continue;
    activeBaseMap.set(src.baseId, src);
  }

  const nextPlugins: Record<string, CachedPluginCatalog> = {};
  const changedBaseSet = new Set<string>();
  const prunedPluginIds: string[] = [];
  let didChange = false;

  for (const [pluginId, cached] of Object.entries(cache.plugins)) {
    const active = activeBaseMap.get(cached.baseId);
    if (!active) {
      prunedPluginIds.push(pluginId);
      didChange = true;
      continue;
    }
    const urlChanged = active.url && cached.url !== active.url;
    const versionChanged = (active.version || 0) !== (cached.version || 0);
    if (urlChanged || versionChanged) {
      changedBaseSet.add(cached.baseId);
      didChange = true;
      // Drop stale items/queries for this changed plugin so it is cleanly rescanned
      continue;
    }
    nextPlugins[pluginId] = cached;
  }

  return {
    nextCache: didChange ? { v: 1, plugins: nextPlugins } : cache,
    changedBaseIds: Array.from(changedBaseSet),
    prunedPluginIds,
    didChange
  };
}

function ensurePluginBucket(
  cache: RepoCatalogCacheFile,
  meta: RepoPluginMeta,
  now: number
): CachedPluginCatalog {
  const existing = cache.plugins[meta.pluginId];
  if (existing && existing.url === meta.url && (existing.version || 0) === (meta.version || 0)) {
    existing.updatedAt = now;
    if (meta.pluginName) existing.pluginName = meta.pluginName;
    if (meta.repoName) existing.repoName = meta.repoName;
    if (meta.pluginTvTypes.length > 0) existing.pluginTvTypes = meta.pluginTvTypes;
    return existing;
  }

  // Enforce global plugin cap (evict least-recently updated)
  const keys = Object.keys(cache.plugins);
  if (keys.length >= MAX_PLUGINS && !cache.plugins[meta.pluginId]) {
    let oldestKey = keys[0];
    let oldestTs = cache.plugins[oldestKey]?.updatedAt || 0;
    for (const k of keys) {
      const ts = cache.plugins[k]?.updatedAt || 0;
      if (ts < oldestTs) {
        oldestTs = ts;
        oldestKey = k;
      }
    }
    delete cache.plugins[oldestKey];
  }

  const created: CachedPluginCatalog = {
    pluginId: meta.pluginId,
    baseId: meta.baseId,
    repoId: meta.repoId,
    repoName: meta.repoName,
    pluginName: meta.pluginName,
    pluginTvTypes: meta.pluginTvTypes,
    url: meta.url,
    version: meta.version || 0,
    updatedAt: now,
    items: {},
    queries: {}
  };
  cache.plugins[meta.pluginId] = created;
  return created;
}

function trimPluginItems(bucket: CachedPluginCatalog) {
  const urls = Object.keys(bucket.items);
  if (urls.length <= MAX_ITEMS_PER_PLUGIN) return;
  const keep = new Set<string>();
  // Keep URLs referenced by recent queries first
  const recentQueries = Object.values(bucket.queries).sort((a, b) => b.at - a.at);
  for (const q of recentQueries) {
    for (const u of q.urls) {
      if (bucket.items[u]) keep.add(u);
      if (keep.size >= MAX_ITEMS_PER_PLUGIN) break;
    }
    if (keep.size >= MAX_ITEMS_PER_PLUGIN) break;
  }
  for (let i = urls.length - 1; i >= 0 && keep.size < MAX_ITEMS_PER_PLUGIN; i--) {
    keep.add(urls[i]);
  }
  const trimmed: Record<string, CompactCatalogItem> = {};
  for (const u of keep) {
    trimmed[u] = bucket.items[u];
  }
  bucket.items = trimmed;
}

export function upsertPluginCatalogItems(
  cache: RepoCatalogCacheFile,
  meta: RepoPluginMeta,
  items: Array<{
    name: string;
    url: string;
    type: ContentType;
    posterUrl?: string;
    posterHeaders?: Record<string, string>;
    year?: number;
    rating?: string;
    quality?: string;
  }>,
  options?: { markHomeCached?: boolean; now?: number }
): void {
  const now = options?.now ?? Date.now();
  const bucket = ensurePluginBucket(cache, meta, now);
  for (const item of items) {
    if (!item?.url || !item?.name) continue;
    bucket.items[item.url] = toCompactItem(item);
  }
  if (options?.markHomeCached) {
    bucket.homeCachedAt = now;
  }
  trimPluginItems(bucket);
}

export function recordPluginQueryResult(
  cache: RepoCatalogCacheFile,
  meta: RepoPluginMeta,
  normQuery: string,
  items: Array<{
    name: string;
    url: string;
    type: ContentType;
    posterUrl?: string;
    posterHeaders?: Record<string, string>;
    year?: number;
    rating?: string;
    quality?: string;
  }>,
  now = Date.now()
): void {
  if (!normQuery) return;
  const bucket = ensurePluginBucket(cache, meta, now);
  const urls: string[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    if (!item?.url || !item?.name || seen.has(item.url)) continue;
    seen.add(item.url);
    bucket.items[item.url] = toCompactItem(item);
    urls.push(item.url);
  }
  bucket.queries[normQuery] = { at: now, urls };

  const qKeys = Object.keys(bucket.queries);
  if (qKeys.length > MAX_QUERIES_PER_PLUGIN) {
    const sorted = qKeys.sort((a, b) => (bucket.queries[b]?.at || 0) - (bucket.queries[a]?.at || 0));
    for (let i = MAX_QUERIES_PER_PLUGIN; i < sorted.length; i++) {
      delete bucket.queries[sorted[i]];
    }
  }
  trimPluginItems(bucket);
}

/**
 * Returns cached items (possibly empty []) if the plugin has NOT changed (same url & version)
 * and already answered `normQuery`. Returns `null` if the plugin needs a live scan.
 */
export function getCachedPluginQueryItems(
  cache: RepoCatalogCacheFile,
  meta: Pick<RepoPluginMeta, "pluginId" | "url" | "version">,
  normQuery: string
): ExpandedCatalogItem[] | null {
  const bucket = cache.plugins[meta.pluginId];
  if (!bucket) return null;
  if (bucket.url !== meta.url || (bucket.version || 0) !== (meta.version || 0)) {
    return null;
  }
  const entry = bucket.queries[normQuery];
  if (!entry) return null;
  const out: ExpandedCatalogItem[] = [];
  for (const u of entry.urls) {
    const compact = bucket.items[u];
    if (compact) {
      out.push(expandCompactItem(compact, bucket));
    }
  }
  return out;
}

export function getAllCachedCatalogItemsMatching(
  cache: RepoCatalogCacheFile,
  predicate: (name: string) => boolean
): ExpandedCatalogItem[] {
  const out: ExpandedCatalogItem[] = [];
  for (const bucket of Object.values(cache.plugins)) {
    for (const compact of Object.values(bucket.items)) {
      if (predicate(compact.n)) {
        out.push(expandCompactItem(compact, bucket));
      }
    }
  }
  return out;
}

export function getRepoCatalogStats(cache: RepoCatalogCacheFile): {
  pluginCount: number;
  itemCount: number;
  queryCount: number;
} {
  let itemCount = 0;
  let queryCount = 0;
  const plugins = Object.values(cache.plugins);
  for (const p of plugins) {
    itemCount += Object.keys(p.items).length;
    queryCount += Object.keys(p.queries).length;
  }
  return { pluginCount: plugins.length, itemCount, queryCount };
}
