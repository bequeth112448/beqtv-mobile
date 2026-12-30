import type { ContentType } from "./cloudstream/types";

export const DEFAULT_SOURCE_INDEX_BASE_URL =
  "https://beqtv-admin-panel-1036232014745.europe-west2.run.app";

export type SharedSourceBucket = "movie" | "series";

export type SharedSourceEntry = {
  pluginId: string;
  pluginName: string;
  pluginLanguage?: string;
  repoName?: string;
  url: string;
  name: string;
  type?: ContentType;
  year?: number;
  quality?: string;
  posterUrl?: string;
  verifiedCount?: number;
  lastVerifiedAt?: string;
};

type CachedLookup = {
  sources: SharedSourceEntry[];
  fetchedAt: number;
};

const LOOKUP_CACHE_TTL_MS = 20 * 60 * 1000; // 20 minutes
const LOOKUP_CACHE_MAX = 400;
const REPORTED_DEDUP_MAX = 600;
const ENDPOINT_BACKOFF_MS = 10 * 60 * 1000; // 10 minutes on 404/501

let baseUrl = DEFAULT_SOURCE_INDEX_BASE_URL;
let activeDeviceCode = "";
let endpointUnavailableUntil = 0;

const localLookupCache = new Map<string, CachedLookup>();
const reportedSessionKeys = new Set<string>();

export function setSourceIndexDeviceCode(code: string): void {
  activeDeviceCode = String(code || "").trim().toUpperCase();
}

export function setSourceIndexBaseUrl(url: string): void {
  const trimmed = String(url || "").trim().replace(/\/+$/, "");
  if (trimmed) {
    baseUrl = trimmed;
    endpointUnavailableUntil = 0;
  }
}

export function resetSourceIndexClientForTests(): void {
  baseUrl = DEFAULT_SOURCE_INDEX_BASE_URL;
  activeDeviceCode = "";
  endpointUnavailableUntil = 0;
  localLookupCache.clear();
  reportedSessionKeys.clear();
}

export function normalizeSourceBucket(type?: string): SharedSourceBucket {
  const t = String(type || "").trim().toLowerCase();
  if (t === "tvseries" || t === "anime" || t === "series" || t === "tv") {
    return "series";
  }
  return "movie";
}

export function normalizeSourceTitleSlug(title: string): string {
  const folded = String(title || "")
    .replace(/[İIı]/g, "i")
    .replace(/[Ğğ]/g, "g")
    .replace(/[Üü]/g, "u")
    .replace(/[Şş]/g, "s")
    .replace(/[Öö]/g, "o")
    .replace(/[Çç]/g, "c")
    .toLowerCase()
    .replace(/\((?:19|20)\d{2}\)|\[(?:19|20)\d{2}\]/g, " ")
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 80);
  return folded;
}

export function buildCanonicalSourceKey(title: string, type?: string): string {
  const slug = normalizeSourceTitleSlug(title);
  if (slug.length < 2) return "";
  return `${normalizeSourceBucket(type)}::${slug}`;
}

function getCachedLookup(key: string): SharedSourceEntry[] | null {
  const entry = localLookupCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.fetchedAt > LOOKUP_CACHE_TTL_MS) {
    localLookupCache.delete(key);
    return null;
  }
  localLookupCache.delete(key);
  localLookupCache.set(key, entry);
  return entry.sources;
}

function setCachedLookup(key: string, sources: SharedSourceEntry[]): void {
  if (!key) return;
  localLookupCache.delete(key);
  localLookupCache.set(key, { sources, fetchedAt: Date.now() });
  while (localLookupCache.size > LOOKUP_CACHE_MAX) {
    const oldest = localLookupCache.keys().next().value;
    if (!oldest) break;
    localLookupCache.delete(oldest);
  }
}

function isValidHttpUrl(url: string): boolean {
  return /^https?:\/\/[^\s]{4,}$/i.test(String(url || "").trim());
}

function sanitizeSourceEntries(raw: unknown): SharedSourceEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: SharedSourceEntry[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const pluginId = String(obj.pluginId || "").trim();
    const url = String(obj.url || "").trim();
    const name = String(obj.name || "").trim();
    if (!pluginId || !name || !isValidHttpUrl(url)) continue;
    const dedupKey = `${pluginId}@@${url}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);
    out.push({
      pluginId,
      pluginName: String(obj.pluginName || pluginId).trim(),
      pluginLanguage: typeof obj.pluginLanguage === "string" ? obj.pluginLanguage.trim() : undefined,
      repoName: typeof obj.repoName === "string" ? obj.repoName.trim() : undefined,
      url,
      name,
      type: typeof obj.type === "string" ? (obj.type as ContentType) : undefined,
      year: typeof obj.year === "number" && Number.isFinite(obj.year) ? obj.year : undefined,
      quality: typeof obj.quality === "string" ? obj.quality.trim() : undefined,
      posterUrl: typeof obj.posterUrl === "string" && isValidHttpUrl(obj.posterUrl) ? obj.posterUrl.trim() : undefined,
      verifiedCount: typeof obj.verifiedCount === "number" ? obj.verifiedCount : undefined,
      lastVerifiedAt: typeof obj.lastVerifiedAt === "string" ? obj.lastVerifiedAt : undefined
    });
  }
  return out;
}

async function fetchJsonWithAbort(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<{ status: number; data: unknown | null }> {
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = setTimeout(() => {
    try {
      controller?.abort();
    } catch {
      // ignore
    }
  }, Math.max(400, timeoutMs));
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller?.signal
    });
    if (res.status === 404 || res.status === 501) {
      endpointUnavailableUntil = Date.now() + ENDPOINT_BACKOFF_MS;
      return { status: res.status, data: null };
    }
    if (!res.ok) {
      return { status: res.status, data: null };
    }
    const data = await res.json().catch(() => null);
    return { status: res.status, data };
  } catch {
    return { status: 0, data: null };
  } finally {
    clearTimeout(timer);
  }
}

export async function lookupSharedSources(params: {
  title: string;
  originalTitle?: string;
  type?: string;
  year?: number;
  timeoutMs?: number;
}): Promise<SharedSourceEntry[]> {
  const primaryKey = buildCanonicalSourceKey(params.title, params.type);
  const altKey = params.originalTitle
    ? buildCanonicalSourceKey(params.originalTitle, params.type)
    : "";
  const lookupKey = primaryKey || altKey;
  if (!lookupKey) return [];

  const cachedPrimary = primaryKey ? getCachedLookup(primaryKey) : null;
  if (cachedPrimary && cachedPrimary.length > 0) return cachedPrimary;
  if (altKey && altKey !== primaryKey) {
    const cachedAlt = getCachedLookup(altKey);
    if (cachedAlt && cachedAlt.length > 0) return cachedAlt;
  }
  if (cachedPrimary !== null) return [];

  if (Date.now() < endpointUnavailableUntil) return [];

  const qs = new URLSearchParams();
  qs.set("title", params.title);
  if (params.originalTitle && params.originalTitle !== params.title) {
    qs.set("originalTitle", params.originalTitle);
  }
  qs.set("type", normalizeSourceBucket(params.type));
  if (typeof params.year === "number" && params.year >= 1900 && params.year <= 2100) {
    qs.set("year", String(params.year));
  }
  if (activeDeviceCode) {
    qs.set("code", activeDeviceCode);
  }

  const { data } = await fetchJsonWithAbort(
    `${baseUrl}/api/sources/lookup?${qs.toString()}`,
    { method: "GET", headers: { Accept: "application/json" } },
    params.timeoutMs ?? 1800
  );

  const obj = data && typeof data === "object" ? (data as { sources?: unknown }) : null;
  const sources = sanitizeSourceEntries(obj?.sources);
  if (primaryKey) setCachedLookup(primaryKey, sources);
  if (altKey && altKey !== primaryKey && sources.length > 0) {
    setCachedLookup(altKey, sources);
  }
  return sources;
}

export async function lookupSharedSourcesBatch(
  items: Array<{
    title: string;
    originalTitle?: string;
    type?: string;
    year?: number;
  }>,
  timeoutMs = 2400
): Promise<Map<string, SharedSourceEntry[]>> {
  const result = new Map<string, SharedSourceEntry[]>();
  if (!Array.isArray(items) || items.length === 0) return result;

  const missing: Array<{
    key: string;
    title: string;
    originalTitle?: string;
    type: SharedSourceBucket;
    year?: number;
  }> = [];
  const seenMissingKeys = new Set<string>();

  for (const item of items) {
    const key = buildCanonicalSourceKey(item.title, item.type);
    const altKey = item.originalTitle
      ? buildCanonicalSourceKey(item.originalTitle, item.type)
      : "";
    const effectiveKey = key || altKey;
    if (!effectiveKey) continue;

    const cached = getCachedLookup(effectiveKey);
    if (cached !== null) {
      if (cached.length > 0) result.set(effectiveKey, cached);
      continue;
    }
    if (altKey && altKey !== effectiveKey) {
      const cachedAlt = getCachedLookup(altKey);
      if (cachedAlt && cachedAlt.length > 0) {
        result.set(effectiveKey, cachedAlt);
        continue;
      }
    }
    if (!seenMissingKeys.has(effectiveKey)) {
      seenMissingKeys.add(effectiveKey);
      missing.push({
        key: effectiveKey,
        title: item.title,
        originalTitle: item.originalTitle,
        type: normalizeSourceBucket(item.type),
        year: item.year
      });
    }
  }

  if (missing.length === 0 || Date.now() < endpointUnavailableUntil) {
    return result;
  }

  const batchSlice = missing.slice(0, 40);
  const { status, data } = await fetchJsonWithAbort(
    `${baseUrl}/api/sources/lookup-batch`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify({
        code: activeDeviceCode || undefined,
        items: batchSlice.map(m => ({
          title: m.title,
          originalTitle: m.originalTitle,
          type: m.type,
          year: m.year
        }))
      })
    },
    timeoutMs
  );

  if (status < 200 || status >= 300 || !data || typeof data !== "object") {
    return result;
  }

  const rawResults = (data as { results?: Record<string, unknown> }).results;
  if (!rawResults || typeof rawResults !== "object") return result;

  for (const m of batchSlice) {
    const altKey = m.originalTitle
      ? buildCanonicalSourceKey(m.originalTitle, m.type)
      : "";
    const rawList = rawResults[m.key] ?? (altKey ? rawResults[altKey] : undefined);
    const cleaned = sanitizeSourceEntries(rawList);
    setCachedLookup(m.key, cleaned);
    if (cleaned.length > 0) {
      result.set(m.key, cleaned);
    }
  }

  return result;
}

export async function reportVerifiedSource(params: {
  title: string;
  originalTitle?: string;
  type?: string;
  year?: number;
  source: SharedSourceEntry;
  timeoutMs?: number;
}): Promise<boolean> {
  const key = buildCanonicalSourceKey(params.title, params.type);
  if (!key) return false;
  if (!params.source?.pluginId || !isValidHttpUrl(params.source.url)) return false;

  // Always update local in-memory cache immediately so repeated opens in same session are instant
  const existing = getCachedLookup(key) || [];
  const merged = [
    params.source,
    ...existing.filter(
      e => !(e.pluginId === params.source.pluginId && e.url === params.source.url)
    )
  ].slice(0, 12);
  setCachedLookup(key, merged);

  if (Date.now() < endpointUnavailableUntil) return false;

  const dedupKey = `${key}@@${params.source.pluginId}@@${params.source.url}`;
  if (reportedSessionKeys.has(dedupKey)) return false;
  reportedSessionKeys.add(dedupKey);
  if (reportedSessionKeys.size > REPORTED_DEDUP_MAX) {
    const first = reportedSessionKeys.values().next().value;
    if (first) reportedSessionKeys.delete(first);
  }

  const { status } = await fetchJsonWithAbort(
    `${baseUrl}/api/sources/report`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify({
        code: activeDeviceCode || undefined,
        title: params.title,
        originalTitle: params.originalTitle,
        type: normalizeSourceBucket(params.type),
        year: params.year,
        source: {
          pluginId: params.source.pluginId,
          pluginName: params.source.pluginName || params.source.pluginId,
          pluginLanguage: params.source.pluginLanguage || "",
          repoName: params.source.repoName || "",
          url: params.source.url,
          name: params.source.name || params.title,
          type: params.source.type,
          year: params.source.year,
          quality: params.source.quality,
          posterUrl: params.source.posterUrl
        }
      })
    },
    params.timeoutMs ?? 2500
  );

  return status >= 200 && status < 300;
}
