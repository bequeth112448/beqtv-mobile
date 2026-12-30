import { File as ExpoFile, Paths } from "expo-file-system";
import type { CloudStreamRepo, InstalledPlugin } from "./types";

const CLOUDSTREAM_STATE_FILE = new ExpoFile(Paths.document, "beqtv-cloudstream-state.json");

export type CloudStreamPersistedState = {
  repos: CloudStreamRepo[];
  installedPlugins: InstalledPlugin[];
  defaultReposSeeded?: boolean;
  seededRepoUrls?: string[];
};

const DEFAULT_STATE: CloudStreamPersistedState = {
  repos: [],
  installedPlugins: [],
  defaultReposSeeded: false,
  seededRepoUrls: []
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
    const defaultReposSeeded =
      parsed.defaultReposSeeded === true ||
      repos.length > 0 ||
      installedPlugins.length > 0;
    const seededRepoUrls = Array.isArray(parsed.seededRepoUrls)
      ? parsed.seededRepoUrls.filter(u => typeof u === "string" && u.trim().length > 0)
      : [];

    return {
      repos,
      installedPlugins,
      defaultReposSeeded,
      seededRepoUrls
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export async function saveCloudStreamState(state: CloudStreamPersistedState): Promise<void> {
  await CLOUDSTREAM_STATE_FILE.write(
    JSON.stringify({
      ...state,
      defaultReposSeeded: state.defaultReposSeeded ?? true,
      ...(state.seededRepoUrls ? { seededRepoUrls: state.seededRepoUrls } : {})
    })
  );
}
