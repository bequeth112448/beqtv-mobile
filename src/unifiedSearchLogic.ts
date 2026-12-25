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

function normalizeTitleKey(raw?: string): string {
  if (!raw) return "";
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
  return out
    .toLocaleLowerCase("tr-TR")
    .replace(/\s+/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .trim();
}

export function isMovieOrSeriesPlugin(entry: Pick<CloudStreamPluginEntry, "internalName" | "name" | "tvTypes">): boolean {
  const nameLower = `${entry.internalName || ""} ${entry.name || ""}`.toLowerCase();
  const types = (entry.tvTypes || []).map(t => t.trim().toLowerCase()).filter(Boolean);

  if (types.some(t => MEDIA_TV_TYPES.has(t))) {
    return true;
  }
  if (
    nameLower.includes("megawio") ||
    nameLower.includes("repo-installer") ||
    nameLower.includes("repomanager")
  ) {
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
 * Collects unique, runnable, movie/series-capable repo plugins that are not yet installed.
 */
export function collectUninstalledRepoPlugins(
  repos: CloudStreamRepo[],
  installedPlugins: InstalledPlugin[],
  nativeCs3Available: boolean
): UninstalledRepoPluginTarget[] {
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
      if (!isMovieOrSeriesPlugin(plugin)) continue;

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
};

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

/**
 * Merges movie/series search results from all plugins into a single deduplicated list
 * without repo/plugin grouping, excluding Live streams.
 */
export function buildUnifiedSearchList<T extends UnifiedSearchLikeItem>(
  items: T[],
  scoreRelevance: (name: string) => number,
  hasValidPoster: (item: T) => boolean
): T[] {
  const dedupMap = new Map<string, T>();

  for (const item of items) {
    if (!item?.name || !item?.url) continue;
    if (item.type === "Live") continue;

    const titleKey = normalizeTitleKey(item.name);
    if (!titleKey) continue;
    const bucket = item.type === "TvSeries" || item.type === "Anime" ? "series" : "movie";
    const key = `${bucket}::${titleKey}`;

    const existing = dedupMap.get(key);
    if (!existing) {
      dedupMap.set(key, item);
      continue;
    }

    const existingScore = itemRichnessScore(existing, hasValidPoster);
    const candidateScore = itemRichnessScore(item, hasValidPoster);

    if (candidateScore > existingScore) {
      const altUrl =
        hasValidPoster(existing) && existing.posterUrl !== item.posterUrl
          ? existing.posterUrl
          : item.altPosterUrl;
      const altHeaders =
        altUrl === existing.posterUrl ? existing.posterHeaders : item.altPosterHeaders;
      dedupMap.set(key, {
        ...item,
        ...(altUrl ? { altPosterUrl: altUrl, altPosterHeaders: altHeaders } : {})
      });
    } else if (!existing.altPosterUrl && hasValidPoster(item) && item.posterUrl !== existing.posterUrl) {
      dedupMap.set(key, {
        ...existing,
        altPosterUrl: item.posterUrl,
        altPosterHeaders: item.posterHeaders
      });
    }
  }

  return Array.from(dedupMap.values()).sort((a, b) => {
    const relDiff = scoreRelevance(b.name) - scoreRelevance(a.name);
    if (relDiff !== 0) return relDiff;
    const posterDiff = (hasValidPoster(b) ? 1 : 0) - (hasValidPoster(a) ? 1 : 0);
    if (posterDiff !== 0) return posterDiff;
    return (b.year ?? 0) - (a.year ?? 0);
  });
}
