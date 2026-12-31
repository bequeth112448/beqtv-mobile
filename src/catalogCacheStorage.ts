import { File as ExpoFile, Paths } from "expo-file-system";
import {
  createEmptyCatalogCache,
  sanitizeCatalogCache,
  type CatalogCacheSnapshot
} from "./catalogCacheLogic";

const CATALOG_CACHE_FILE = new ExpoFile(Paths.document, "beqtv-catalog-cache.json");
const SAVE_DEBOUNCE_MS = 2500;

let maxCatalogCacheBytes = 60 * 1024 * 1024; // 60% of default 100 MB budget
let pendingSnapshot: CatalogCacheSnapshot | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

export function setCatalogCacheMaxMb(totalMb: number): void {
  const safeTotal = Number.isFinite(totalMb) && totalMb > 0 ? totalMb : 100;
  maxCatalogCacheBytes = Math.max(10, Math.round(safeTotal * 0.6)) * 1024 * 1024;
}

export function getCatalogCacheSizeBytes(): number {
  try {
    if (CATALOG_CACHE_FILE.exists && typeof CATALOG_CACHE_FILE.size === "number") {
      return Math.max(0, CATALOG_CACHE_FILE.size);
    }
  } catch {
    // Ignore stat error
  }
  return 0;
}

function serializeCatalogWithBudget(snapshot: CatalogCacheSnapshot): string {
  let raw = JSON.stringify(snapshot);
  if (raw.length <= maxCatalogCacheBytes) return raw;

  const homes = { ...snapshot.homes };
  const keys = Object.keys(homes).sort((a, b) => {
    const at = homes[a]?.updatedAt || 0;
    const bt = homes[b]?.updatedAt || 0;
    return at - bt;
  });

  for (const k of keys) {
    if (raw.length <= maxCatalogCacheBytes) break;
    delete homes[k];
    raw = JSON.stringify({ ...snapshot, homes });
  }
  return raw;
}

export async function loadCatalogCache(): Promise<CatalogCacheSnapshot> {
  try {
    if (!CATALOG_CACHE_FILE.exists) {
      return createEmptyCatalogCache();
    }
    const raw = await CATALOG_CACHE_FILE.text();
    const parsed = JSON.parse(raw);
    return sanitizeCatalogCache(parsed);
  } catch {
    return createEmptyCatalogCache();
  }
}

export async function saveCatalogCacheNow(snapshot: CatalogCacheSnapshot): Promise<void> {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  pendingSnapshot = null;
  try {
    await CATALOG_CACHE_FILE.write(serializeCatalogWithBudget(snapshot));
  } catch {
    // Ignore disk write failure on constrained storage
  }
}

export function scheduleSaveCatalogCache(snapshot: CatalogCacheSnapshot): void {
  pendingSnapshot = snapshot;
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    const toWrite = pendingSnapshot;
    pendingSnapshot = null;
    if (!toWrite) return;
    requestAnimationFrame(() => {
      setTimeout(() => {
        void CATALOG_CACHE_FILE.write(serializeCatalogWithBudget(toWrite)).catch(() => {
          // Ignore background cache persistence error
        });
      }, 0);
    });
  }, SAVE_DEBOUNCE_MS);
}

export async function deleteCatalogCache(): Promise<void> {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  pendingSnapshot = null;
  try {
    if (CATALOG_CACHE_FILE.exists) {
      CATALOG_CACHE_FILE.delete();
    }
  } catch {
    // Ignore delete failure
  }
}
