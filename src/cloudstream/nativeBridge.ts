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
  searchCancellable?: (pluginId: string, query: string, requestId: string) => Promise<string>;
  cancelRequest?: (requestId: string) => void;
  cancelRequestsByPrefix?: (prefix: string) => void;
  load(pluginId: string, url: string): Promise<string>;
  loadLinks(pluginId: string, data: string): Promise<string>;
  loadLinksStream?: (pluginId: string, data: string, requestId: string) => Promise<string>;
  addListener?: (
    eventName: "onLinkFound",
    listener: (payload: { requestId?: string; linkJson?: string }) => void
  ) => { remove(): void };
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

export function hasNativeLinkStreaming(): boolean {
  const mod = getNativeModule();
  return Boolean(mod && typeof mod.loadLinksStream === "function" && typeof mod.addListener === "function");
}

export async function loadNativeLinksStream(
  pluginId: string,
  data: string,
  onLink: (link: ExtractorLink) => void
): Promise<ExtractorLink[]> {
  const mod = getNativeModule();
  if (!mod) {
    throw new Error("Native .cs3 DEX modülü bu ortamda aktif değil.");
  }

  if (typeof mod.loadLinksStream !== "function" || typeof mod.addListener !== "function") {
    const json = await mod.loadLinks(pluginId, data);
    const all = JSON.parse(json) as ExtractorLink[];
    for (const item of all) onLink(item);
    return all;
  }

  const requestId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const subscription = mod.addListener("onLinkFound", payload => {
    if (!payload || payload.requestId !== requestId || !payload.linkJson) return;
    try {
      const parsed = JSON.parse(payload.linkJson) as ExtractorLink;
      if (parsed?.url) onLink(parsed);
    } catch {
      // Ignore malformed single event
    }
  });

  try {
    const json = await mod.loadLinksStream(pluginId, data, requestId);
    return JSON.parse(json) as ExtractorLink[];
  } finally {
    try {
      subscription.remove();
    } catch {
      // ignore
    }
  }
}

export function hasNativeCancellableSearch(): boolean {
  const mod = getNativeModule();
  return Boolean(
    mod &&
      typeof mod.searchCancellable === "function" &&
      typeof mod.cancelRequestsByPrefix === "function"
  );
}

export async function searchNativeCancellable(
  pluginId: string,
  query: string,
  requestId: string
): Promise<SearchResponseItem[]> {
  const mod = getNativeModule();
  if (!mod) {
    throw new Error("Native .cs3 DEX modülü bu ortamda aktif değil.");
  }
  const json =
    typeof mod.searchCancellable === "function"
      ? await mod.searchCancellable(pluginId, query, requestId)
      : await mod.search(pluginId, query);
  return JSON.parse(json) as SearchResponseItem[];
}

export function cancelNativeRequest(requestId: string): void {
  const mod = getNativeModule();
  if (!mod || !requestId || typeof mod.cancelRequest !== "function") return;
  try {
    mod.cancelRequest(requestId);
  } catch {
    // ignore
  }
}

export function cancelNativeRequestsByPrefix(prefix: string): void {
  const mod = getNativeModule();
  if (!mod || !prefix || typeof mod.cancelRequestsByPrefix !== "function") return;
  try {
    mod.cancelRequestsByPrefix(prefix);
  } catch {
    // ignore
  }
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
