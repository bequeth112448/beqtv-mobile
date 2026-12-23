import { File as ExpoFile, Paths } from "expo-file-system";
import type { CloudStreamRepo, InstalledPlugin } from "./types";

const CLOUDSTREAM_STATE_FILE = new ExpoFile(Paths.document, "beqtv-cloudstream-state.json");

export type CloudStreamPersistedState = {
  repos: CloudStreamRepo[];
  installedPlugins: InstalledPlugin[];
};

const DEFAULT_STATE: CloudStreamPersistedState = {
  repos: [],
  installedPlugins: []
};

export async function loadCloudStreamState(): Promise<CloudStreamPersistedState> {
  try {
    if (!CLOUDSTREAM_STATE_FILE.exists) {
      return DEFAULT_STATE;
    }
    const raw = await CLOUDSTREAM_STATE_FILE.text();
    const parsed = JSON.parse(raw) as Partial<CloudStreamPersistedState>;
    const repos = Array.isArray(parsed.repos) ? parsed.repos : [];
    const installedPlugins = Array.isArray(parsed.installedPlugins)
      ? parsed.installedPlugins.filter(p => p.id !== "builtin-open-media-js")
      : [];

    return {
      repos,
      installedPlugins
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export async function saveCloudStreamState(state: CloudStreamPersistedState): Promise<void> {
  await CLOUDSTREAM_STATE_FILE.write(JSON.stringify(state));
}
