import { File as ExpoFile, Paths } from "expo-file-system";

const HISTORY_FILE = new ExpoFile(Paths.document, "beqtv-watch-history.json");
const MAX_HISTORY_ITEMS = 25;

export type WatchHistorySource = {
  id: string;
  title: string;
  subtitle: string;
  url: string;
  isM3u8?: boolean;
  quality?: string;
  serverName?: string;
  headers?: Record<string, string>;
  pluginId?: string;
  pluginName?: string;
  pluginLanguage?: string;
  pluginUrl?: string;
  repoId?: string;
  repoName?: string;
  repoUrl?: string;
  seriesUrl?: string;
};

export type WatchHistoryEpisode = {
  name: string;
  data: string;
  season?: number;
  episode?: number;
  posterUrl?: string;
};

export type WatchHistoryItem = {
  id: string;
  title: string;
  showTitle?: string;
  season?: number;
  episode?: number;
  episodeName?: string;
  episodeData?: string;
  pluginId?: string;
  pluginName?: string;
  pluginLanguage?: string;
  pluginUrl?: string;
  repoId?: string;
  repoName?: string;
  repoUrl?: string;
  seriesUrl?: string;
  episodes?: WatchHistoryEpisode[];
  subtitle: string;
  url: string;
  isM3u8?: boolean;
  quality?: string;
  serverName?: string;
  headers?: Record<string, string>;
  posterUrl?: string;
  positionSeconds: number;
  durationSeconds: number;
  updatedAt: string;
  sources?: WatchHistorySource[];
};

export function formatEpisodeBadge(item: {
  season?: number;
  episode?: number;
  episodeName?: string;
}): string {
  const parts: string[] = [];
  if (typeof item.season === "number") parts.push(`S${item.season}`);
  if (typeof item.episode === "number") parts.push(`B${item.episode}`);
  if (parts.length > 0) return parts.join(" • ");
  return item.episodeName || "";
}

export function formatRemainingTime(
  positionSeconds: number,
  durationSeconds: number
): string {
  const remaining = Math.max(0, Math.floor(durationSeconds - positionSeconds));
  if (remaining <= 0) return "Bitti";
  const hrs = Math.floor(remaining / 3600);
  const mins = Math.floor((remaining % 3600) / 60);
  if (hrs > 0) return `${hrs} sa ${mins} dk kaldı`;
  if (mins > 0) return `${mins} dk kaldı`;
  return `${remaining} sn kaldı`;
}

function normalizeHistoryTitle(value?: string): string {
  if (!value) return "";
  return value
    .toLocaleLowerCase("tr-TR")
    .replace(/\s+/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .trim();
}

function getWatchHistoryKey(item: Pick<WatchHistoryItem, "showTitle" | "title" | "url" | "id">): string {
  const showKey = normalizeHistoryTitle(item.showTitle);
  if (showKey) return `show:${showKey}`;
  const titleKey = normalizeHistoryTitle(item.title);
  if (titleKey) return `title:${titleKey}`;
  return `url:${item.url || item.id}`;
}

export function dedupeWatchHistory(items: WatchHistoryItem[]): WatchHistoryItem[] {
  const seen = new Set<string>();
  const out: WatchHistoryItem[] = [];
  for (const item of items) {
    const key = getWatchHistoryKey(item);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
    if (out.length >= MAX_HISTORY_ITEMS) break;
  }
  return out;
}

export async function loadWatchHistory(): Promise<WatchHistoryItem[]> {
  try {
    if (!HISTORY_FILE.exists) return [];
    const raw = await HISTORY_FILE.text();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid = parsed.filter(
      (item): item is WatchHistoryItem =>
        Boolean(item) &&
        typeof item.id === "string" &&
        typeof item.title === "string" &&
        typeof item.url === "string" &&
        item.url.length > 0 &&
        typeof item.positionSeconds === "number" &&
        typeof item.durationSeconds === "number"
    );
    return dedupeWatchHistory(valid);
  } catch {
    return [];
  }
}

export async function saveWatchHistory(items: WatchHistoryItem[]): Promise<void> {
  try {
    await HISTORY_FILE.write(JSON.stringify(dedupeWatchHistory(items)));
  } catch {
    // Ignore persistence error
  }
}

/**
 * Pure helper to upsert a non-live playback progress entry.
 * Removes entry when >= 95% finished; keeps entries started at the beginning (positionSeconds >= 0).
 * Deduplicates by normalized showTitle or movie title so the same movie/series never appears twice.
 * Preserves previously saved episodes and pinned repo/plugin metadata when the new save omits them.
 */
export function upsertWatchHistoryItem(
  current: WatchHistoryItem[],
  entry: WatchHistoryItem
): WatchHistoryItem[] {
  if (!entry.url || !entry.title) return current;
  if (entry.durationSeconds <= 0 || entry.positionSeconds < 0) return current;

  const entryKey = getWatchHistoryKey(entry);
  const ratio = entry.positionSeconds / entry.durationSeconds;
  if (ratio >= 0.95) {
    return current.filter(
      i =>
        i.id !== entry.id &&
        i.url !== entry.url &&
        getWatchHistoryKey(i) !== entryKey
    );
  }

  const prevSame = current.find(
    i =>
      i.id === entry.id ||
      i.url === entry.url ||
      getWatchHistoryKey(i) === entryKey
  );
  const samePlugin =
    !prevSame?.pluginId || !entry.pluginId || prevSame.pluginId === entry.pluginId;
  const mergedEntry: WatchHistoryItem = prevSame
    ? {
        ...entry,
        pluginId: entry.pluginId || prevSame.pluginId,
        pluginName: entry.pluginName || (samePlugin ? prevSame.pluginName : undefined),
        pluginLanguage: entry.pluginLanguage || (samePlugin ? prevSame.pluginLanguage : undefined),
        pluginUrl: entry.pluginUrl || (samePlugin ? prevSame.pluginUrl : undefined),
        repoId: entry.repoId || (samePlugin ? prevSame.repoId : undefined),
        repoName: entry.repoName || (samePlugin ? prevSame.repoName : undefined),
        repoUrl: entry.repoUrl || (samePlugin ? prevSame.repoUrl : undefined),
        seriesUrl: entry.seriesUrl || (samePlugin ? prevSame.seriesUrl : undefined),
        episodes:
          entry.episodes && entry.episodes.length > 0
            ? entry.episodes
            : samePlugin && prevSame.episodes && prevSame.episodes.length > 0
              ? prevSame.episodes
              : entry.episodes
      }
    : entry;

  const filtered = current.filter(
    i =>
      i.id !== entry.id &&
      i.url !== entry.url &&
      getWatchHistoryKey(i) !== entryKey
  );
  return dedupeWatchHistory([mergedEntry, ...filtered]);
}
