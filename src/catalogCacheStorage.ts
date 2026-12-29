import { File as ExpoFile, Paths } from "expo-file-system";
import {
  createEmptyCatalogCache,
  sanitizeCatalogCache,
  type CatalogCacheSnapshot
} from "./catalogCacheLogic";

const CATALOG_CACHE_FILE = new ExpoFile(Paths.document, "beqtv-catalog-cache.json");
const SAVE_DEBOUNCE_MS = 2500;

let pendingSnapshot: CatalogCacheSnapshot | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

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
    await CATALOG_CACHE_FILE.write(JSON.stringify(snapshot));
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
        void CATALOG_CACHE_FILE.write(JSON.stringify(toWrite)).catch(() => {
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
