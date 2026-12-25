import { File as ExpoFile, Paths } from "expo-file-system";
import {
  createEmptyRepoCatalogCache,
  type RepoCatalogCacheFile
} from "./repoCatalogLogic";

const REPO_CATALOG_CACHE_FILE = new ExpoFile(
  Paths.document,
  "beqtv-repo-catalog-cache.json"
);

export async function loadRepoCatalogCache(): Promise<RepoCatalogCacheFile> {
  try {
    if (!REPO_CATALOG_CACHE_FILE.exists) {
      return createEmptyRepoCatalogCache();
    }
    const raw = await REPO_CATALOG_CACHE_FILE.text();
    const parsed = JSON.parse(raw) as Partial<RepoCatalogCacheFile>;
    if (
      !parsed ||
      parsed.v !== 1 ||
      !parsed.plugins ||
      typeof parsed.plugins !== "object" ||
      Array.isArray(parsed.plugins)
    ) {
      return createEmptyRepoCatalogCache();
    }
    return { v: 1, plugins: parsed.plugins };
  } catch {
    return createEmptyRepoCatalogCache();
  }
}

export async function saveRepoCatalogCache(
  cache: RepoCatalogCacheFile
): Promise<void> {
  try {
    await REPO_CATALOG_CACHE_FILE.write(JSON.stringify(cache));
  } catch {
    // Ignore disk cache write errors so search never fails
  }
}

export async function clearRepoCatalogCacheFile(): Promise<void> {
  try {
    if (REPO_CATALOG_CACHE_FILE.exists) {
      REPO_CATALOG_CACHE_FILE.delete();
    }
  } catch {
    try {
      await REPO_CATALOG_CACHE_FILE.write(
        JSON.stringify(createEmptyRepoCatalogCache())
      );
    } catch {
      // ignore
    }
  }
}
