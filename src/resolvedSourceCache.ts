import { File as ExpoFile, Paths } from "expo-file-system";

export type ResolvedSourceRecord = {
  pluginId: string;
  pluginName: string;
  url: string;
  name: string;
  type: "Movie" | "TvSeries";
  year?: number;
  updatedAt: number;
};

type ResolvedSourceStore = {
  version: 1;
  entries: Record<string, ResolvedSourceRecord[]>;
};

const CACHE_FILE = new ExpoFile(Paths.document, "beqtv-resolved-sources-v1.json");
const MAX_SOURCES_PER_KEY = 30;
const TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days
const SAVE_DEBOUNCE_MS = 1800;

let maxCacheBytes = 40 * 1024 * 1024; // 40% of default 100 MB budget
let memoryEntries: Record<string, ResolvedSourceRecord[]> = {};
let loadedFromDisk = false;
let loadPromise: Promise<void> | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

export function setResolvedSourceCacheMaxMb(totalMb: number): void {
  const safeTotal = Number.isFinite(totalMb) && totalMb > 0 ? totalMb : 100;
  maxCacheBytes = Math.max(5, Math.round(safeTotal * 0.4)) * 1024 * 1024;
  trimResolvedSourceEntriesToBudget();
}

export function getResolvedSourceCacheSizeBytes(): number {
  try {
    if (CACHE_FILE.exists && typeof CACHE_FILE.size === "number") {
      return Math.max(0, CACHE_FILE.size);
    }
  } catch {
    // Fallback to in-memory estimate
  }
  try {
    return JSON.stringify(memoryEntries).length;
  } catch {
    return 0;
  }
}

function trimResolvedSourceEntriesToBudget(): void {
  let json = "";
  try {
    json = JSON.stringify(memoryEntries);
  } catch {
    return;
  }
  if (json.length <= maxCacheBytes) return;
  const keys = Object.keys(memoryEntries).sort((a, b) => {
    const at = memoryEntries[a]?.[0]?.updatedAt || 0;
    const bt = memoryEntries[b]?.[0]?.updatedAt || 0;
    return at - bt;
  });
  let estBytes = json.length;
  for (const key of keys) {
    if (estBytes <= maxCacheBytes) break;
    const removed = memoryEntries[key];
    if (!removed) continue;
    estBytes -= key.length + JSON.stringify(removed).length + 4;
    delete memoryEntries[key];
  }
}

function normalizeResolvedTitle(raw: string): string {
  return String(raw || "")
    .toLowerCase()
    .replace(/\u0130/g, "i")
    .replace(/\u0131/g, "i")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\([^)]*\)|\[[^\]]*\]/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildResolvedSourceKey(
  title: string,
  type: "Movie" | "TvSeries"
): string {
  const norm = normalizeResolvedTitle(title);
  return norm ? `${type}::${norm}` : "";
}

function scheduleDiskFlush(): void {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      const payload: ResolvedSourceStore = {
        version: 1,
        entries: memoryEntries
      };
      void CACHE_FILE.write(JSON.stringify(payload)).catch(() => {});
    } catch {
      // Ignore storage errors
    }
  }, SAVE_DEBOUNCE_MS);
}

export async function warmResolvedSourceCache(): Promise<void> {
  if (loadedFromDisk) return;
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    try {
      if (!CACHE_FILE.exists) {
        loadedFromDisk = true;
        return;
      }
      const raw = await CACHE_FILE.text();
      const parsed = JSON.parse(raw) as Partial<ResolvedSourceStore>;
      if (parsed?.version === 1 && parsed.entries && typeof parsed.entries === "object") {
        const now = Date.now();
        const next: Record<string, ResolvedSourceRecord[]> = {};
        for (const [key, list] of Object.entries(parsed.entries)) {
          if (!Array.isArray(list)) continue;
          const valid = list.filter(
            r =>
              r &&
              typeof r.pluginId === "string" &&
              typeof r.url === "string" &&
              r.pluginId &&
              r.url &&
              now - Number(r.updatedAt || 0) < TTL_MS
          );
          if (valid.length > 0) {
            next[key] = valid.slice(0, MAX_SOURCES_PER_KEY);
          }
        }
        memoryEntries = { ...next, ...memoryEntries };
      }
    } catch {
      // Ignore corrupted cache file
    } finally {
      loadedFromDisk = true;
    }
  })();
  return loadPromise;
}

export function getResolvedSourcesForTitle(
  titles: Array<string | undefined>,
  type: "Movie" | "TvSeries"
): ResolvedSourceRecord[] {
  const now = Date.now();
  const seen = new Set<string>();
  const out: ResolvedSourceRecord[] = [];
  for (const rawTitle of titles) {
    if (!rawTitle) continue;
    const key = buildResolvedSourceKey(rawTitle, type);
    if (!key) continue;
    const list = memoryEntries[key];
    if (!list || list.length === 0) continue;
    for (const rec of list) {
      if (now - rec.updatedAt >= TTL_MS) continue;
      const dedup = `${rec.pluginId}@@${rec.url}`;
      if (seen.has(dedup)) continue;
      seen.add(dedup);
      out.push(rec);
    }
  }
  return out;
}

export function recordResolvedSourceForTitle(
  titles: Array<string | undefined>,
  record: Omit<ResolvedSourceRecord, "updatedAt">
): void {
  if (!record.pluginId || !record.url) return;
  const now = Date.now();
  let changed = false;
  for (const rawTitle of titles) {
    if (!rawTitle) continue;
    const key = buildResolvedSourceKey(rawTitle, record.type);
    if (!key) continue;
    const existing = memoryEntries[key] || [];
    const normNewName = (record.pluginName || record.pluginId || "").trim().toLowerCase();
    const filtered = existing.filter(r => {
      if (r.pluginId === record.pluginId && r.url === record.url) return false;
      const rName = (r.pluginName || r.pluginId || "").trim().toLowerCase();
      if (normNewName && rName === normNewName) return false;
      return true;
    });
    const nextList: ResolvedSourceRecord[] = [
      { ...record, updatedAt: now },
      ...filtered
    ].slice(0, MAX_SOURCES_PER_KEY);
    memoryEntries[key] = nextList;
    changed = true;
  }
  if (!changed) return;
  trimResolvedSourceEntriesToBudget();
  scheduleDiskFlush();
}

export function removeResolvedSourceForTitle(
  titles: Array<string | undefined>,
  type: "Movie" | "TvSeries",
  pluginId: string,
  url: string
): void {
  if (!pluginId || !url) return;
  let changed = false;
  for (const rawTitle of titles) {
    if (!rawTitle) continue;
    const key = buildResolvedSourceKey(rawTitle, type);
    if (!key) continue;
    const existing = memoryEntries[key];
    if (!existing || existing.length === 0) continue;
    const filtered = existing.filter(r => !(r.pluginId === pluginId && r.url === url));
    if (filtered.length !== existing.length) {
      if (filtered.length > 0) {
        memoryEntries[key] = filtered;
      } else {
        delete memoryEntries[key];
      }
      changed = true;
    }
  }
  if (changed) {
    scheduleDiskFlush();
  }
}
