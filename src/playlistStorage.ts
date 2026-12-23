import { File as ExpoFile, Paths } from "expo-file-system";
import type { Channel } from "./playlist";

const PLAYLISTS_FILE = new ExpoFile(Paths.document, "beqtv-playlists.json");

export type SavedPlaylist = {
  id: string;
  name: string;
  sourceType: "url" | "local";
  url?: string;
  enabled: boolean;
  channels: Channel[];
  updatedAt: string;
};

export async function loadSavedPlaylists(): Promise<SavedPlaylist[]> {
  try {
    if (!PLAYLISTS_FILE.exists) {
      return [];
    }
    const raw = await PLAYLISTS_FILE.text();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedPlaylist[]) : [];
  } catch {
    return [];
  }
}

export async function savePlaylists(playlists: SavedPlaylist[]): Promise<void> {
  await PLAYLISTS_FILE.write(JSON.stringify(playlists));
}

export function prefixPlaylistChannels(
  playlistId: string,
  channels: Channel[]
): Channel[] {
  return channels.map((ch, idx) => ({
    ...ch,
    id: `${playlistId}__${ch.id}_${idx}`
  }));
}
