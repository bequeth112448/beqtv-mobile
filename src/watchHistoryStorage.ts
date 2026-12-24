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
};

export type WatchHistoryItem = {
  id: string;
  title: string;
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

export async function loadWatchHistory(): Promise<WatchHistoryItem[]> {
  try {
    if (!HISTORY_FILE.exists) return [];
    const raw = await HISTORY_FILE.text();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is WatchHistoryItem =>
          Boolean(item) &&
          typeof item.id === "string" &&
          typeof item.title === "string" &&
          typeof item.url === "string" &&
          item.url.length > 0 &&
          typeof item.positionSeconds === "number" &&
          typeof item.durationSeconds === "number"
      )
      .slice(0, MAX_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

export async function saveWatchHistory(items: WatchHistoryItem[]): Promise<void> {
  try {
    await HISTORY_FILE.write(JSON.stringify(items.slice(0, MAX_HISTORY_ITEMS)));
  } catch {
    // Ignore persistence error
  }
}

/**
 * Pure helper to upsert a non-live playback progress entry.
 * Removes entry when >= 95% finished; ignores < 5s watched.
 */
export function upsertWatchHistoryItem(
  current: WatchHistoryItem[],
  entry: WatchHistoryItem
): WatchHistoryItem[] {
  if (!entry.url || !entry.title) return current;
  if (entry.durationSeconds <= 0) return current;

  const ratio = entry.positionSeconds / entry.durationSeconds;
  if (ratio >= 0.95) {
    return current.filter(i => i.id !== entry.id && i.title !== entry.title);
  }
  if (entry.positionSeconds < 5) {
    return current;
  }

  const filtered = current.filter(
    i => i.id !== entry.id && i.url !== entry.url
  );
  return [entry, ...filtered].slice(0, MAX_HISTORY_ITEMS);
}
