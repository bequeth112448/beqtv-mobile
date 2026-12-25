import { File as ExpoFile, Paths } from "expo-file-system";
import {
  EMPTY_LIBRARY_STATE,
  type EpisodeProgressEntry,
  type FavoriteChannelItem,
  type LibraryState,
  type WatchlistItem
} from "./libraryLogic";

const LIBRARY_FILE = new ExpoFile(Paths.document, "beqtv-library.json");

export async function loadLibraryState(): Promise<LibraryState> {
  try {
    if (!LIBRARY_FILE.exists) return EMPTY_LIBRARY_STATE;
    const raw = await LIBRARY_FILE.text();
    const parsed = JSON.parse(raw) as Partial<LibraryState>;
    const watchlist: WatchlistItem[] = Array.isArray(parsed.watchlist)
      ? parsed.watchlist.filter(
          (i): i is WatchlistItem =>
            Boolean(i) &&
            typeof i.id === "string" &&
            typeof i.url === "string" &&
            typeof i.name === "string" &&
            typeof i.pluginId === "string"
        )
      : [];
    const favoriteChannels: FavoriteChannelItem[] = Array.isArray(parsed.favoriteChannels)
      ? parsed.favoriteChannels.filter(
          (c): c is FavoriteChannelItem =>
            Boolean(c) && typeof c.url === "string" && typeof c.name === "string"
        )
      : [];
    const episodeProgress: Record<string, EpisodeProgressEntry> = {};
    if (parsed.episodeProgress && typeof parsed.episodeProgress === "object") {
      for (const [k, v] of Object.entries(parsed.episodeProgress)) {
        if (
          v &&
          typeof v === "object" &&
          typeof v.showKey === "string" &&
          typeof v.positionSeconds === "number" &&
          typeof v.durationSeconds === "number"
        ) {
          episodeProgress[k] = v;
        }
      }
    }
    return { watchlist, favoriteChannels, episodeProgress };
  } catch {
    return EMPTY_LIBRARY_STATE;
  }
}

export async function saveLibraryState(state: LibraryState): Promise<void> {
  try {
    await LIBRARY_FILE.write(JSON.stringify(state));
  } catch {
    // Ignore persistence error
  }
}
