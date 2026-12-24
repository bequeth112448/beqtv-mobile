import type {
  CloudStreamJsProvider,
  ExtractorLink,
  HomePageList,
  InstalledPlugin,
  LoadResponse,
  SearchResponseItem
} from "./types";

export type NativeCs3InstallResult = {
  kind: "provider" | "repo-installer" | "utility";
  name: string;
  mainUrl?: string;
  lang?: string;
  hasMainApi: boolean;
  providers?: Array<{
    name: string;
    mainUrl: string;
    lang: string;
    hasMainPage: boolean;
    tvTypes: string[];
  }>;
  addedRepos?: Array<{
    name: string;
    url: string;
    iconUrl?: string;
  }>;
};

type NativeCloudStreamDexModule = {
  isAvailable(): boolean;
  installCs3(pluginId: string, cs3Url: string): Promise<string>;
  getMainPage(pluginId: string): Promise<string>;
  search(pluginId: string, query: string): Promise<string>;
  load(pluginId: string, url: string): Promise<string>;
  loadLinks(pluginId: string, data: string): Promise<string>;
  removeCs3(pluginId: string): Promise<boolean>;
};

let cachedModule: NativeCloudStreamDexModule | null | undefined;

function getNativeModule(): NativeCloudStreamDexModule | null {
  if (cachedModule !== undefined) return cachedModule;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const expoCore = require("expo-modules-core") as {
      requireOptionalNativeModule?: <T>(name: string) => T | null;
    };
    const mod = expoCore?.requireOptionalNativeModule?.<NativeCloudStreamDexModule>(
      "CloudStreamDex"
    );
    cachedModule = mod && typeof mod.isAvailable === "function" && mod.isAvailable()
      ? mod
      : null;
  } catch {
    cachedModule = null;
  }
  return cachedModule;
}

export function isNativeCs3Supported(): boolean {
  return getNativeModule() !== null;
}

export async function installNativeCs3(
  pluginId: string,
  cs3Url: string
): Promise<NativeCs3InstallResult> {
  const mod = getNativeModule();
  if (!mod) {
    throw new Error("Native .cs3 DEX modülü bu ortamda aktif değil.");
  }
  const raw = await mod.installCs3(pluginId, cs3Url);
  try {
    return JSON.parse(raw) as NativeCs3InstallResult;
  } catch {
    return {
      kind: "provider",
      name: pluginId,
      hasMainApi: true
    };
  }
}

export async function removeNativeCs3(pluginId: string): Promise<void> {
  const mod = getNativeModule();
  if (!mod) return;
  await mod.removeCs3(pluginId).catch(() => {});
}

export function createNativeCs3Provider(
  plugin: InstalledPlugin
): CloudStreamJsProvider {
  const mod = getNativeModule();
  if (!mod) {
    throw new Error("Native .cs3 DEX modülü bu ortamda aktif değil.");
  }

  return {
    name: plugin.name,
    lang: plugin.language,
    async getMainPage(): Promise<HomePageList[]> {
      const json = await mod.getMainPage(plugin.id);
      return JSON.parse(json) as HomePageList[];
    },
    async search(query: string): Promise<SearchResponseItem[]> {
      const json = await mod.search(plugin.id, query);
      return JSON.parse(json) as SearchResponseItem[];
    },
    async load(url: string): Promise<LoadResponse> {
      const json = await mod.load(plugin.id, url);
      return JSON.parse(json) as LoadResponse;
    },
    async loadLinks(data: string): Promise<ExtractorLink[]> {
      const json = await mod.loadLinks(plugin.id, data);
      return JSON.parse(json) as ExtractorLink[];
    }
  };
}
