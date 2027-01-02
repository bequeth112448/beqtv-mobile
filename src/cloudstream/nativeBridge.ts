import type {
  CloudStreamJsProvider,
  ExtractorLink,
  HomePageList,
  InstalledPlugin,
  LoadResponse,
  SearchResponseItem
} from "./types";
import {
  cancelScheduledTasksByTag,
  getSearchSchedulerLimits,
  markDexPluginWarm,
  scheduleSearchTask,
  type SearchPriority
} from "../searchScheduler";

export type NativeScheduleOptions = {
  priority?: SearchPriority;
  tag?: string;
  isCancelled?: () => boolean;
  dropIfPaused?: boolean;
  execTimeoutMs?: number;
  onExecTimeout?: () => void;
};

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

export type NativeDeviceHardwareInfo = {
  memoryClassMb: number;
  largeMemoryClassMb: number;
  isLowRamDevice: boolean;
  cpuCores: number;
};

export type NativeSearchBatchSummary = {
  pluginId: string;
  ok: boolean;
  elapsedMs: number;
  count: number;
  error?: string;
};

export type NativeSearchBatchEvent = {
  pluginId: string;
  ok: boolean;
  elapsedMs: number;
  items: SearchResponseItem[];
  error?: string;
};

type NativeCloudStreamDexModule = {
  isAvailable(): boolean;
  getDeviceHardwareInfo?: () => string;
  installCs3(pluginId: string, cs3Url: string): Promise<string>;
  getMainPage(pluginId: string): Promise<string>;
  search(pluginId: string, query: string): Promise<string>;
  searchCancellable?: (pluginId: string, query: string, requestId: string) => Promise<string>;
  searchBatch?: (
    pluginKeysJson: string,
    query: string,
    requestId: string,
    maxConcurrency: number,
    perPluginTimeoutMs: number
  ) => Promise<string>;
  resolveTitleStream?: (
    pluginKeysJson: string,
    query: string,
    requestId: string,
    maxConcurrency: number,
    perPluginTimeoutMs: number,
    targetType: string
  ) => Promise<string>;
  cancelRequest?: (requestId: string) => void;
  cancelRequestsByPrefix?: (prefix: string) => void;
  load(pluginId: string, url: string): Promise<string>;
  loadLinks(pluginId: string, data: string): Promise<string>;
  loadLinksStream?: (pluginId: string, data: string, requestId: string) => Promise<string>;
  addListener?: (
    eventName: "onLinkFound" | "onSearchBatchResult" | "onResolveResult",
    listener: (payload: {
      requestId?: string;
      linkJson?: string;
      pluginId?: string;
      ok?: boolean;
      elapsedMs?: number;
      itemsJson?: string;
      searchItemJson?: string;
      loadResponseJson?: string;
      linksJson?: string;
      error?: string;
    }) => void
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
  cs3Url: string,
  schedOpts?: NativeScheduleOptions
): Promise<NativeCs3InstallResult> {
  const mod = getNativeModule();
  if (!mod) {
    throw new Error("Native .cs3 DEX modülü bu ortamda aktif değil.");
  }
  return scheduleSearchTask(
    {
      lane: "dex",
      priority: schedOpts?.priority ?? "normal",
      tag: schedOpts?.tag || `cs3-install-${pluginId}`,
      isCancelled: schedOpts?.isCancelled,
      dropIfPaused: schedOpts?.dropIfPaused,
      execTimeoutMs: schedOpts?.execTimeoutMs,
      onExecTimeout: schedOpts?.onExecTimeout
    },
    async () => {
      const raw = await mod.installCs3(pluginId, cs3Url);
      markDexPluginWarm(pluginId);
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
  );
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
  onLink: (link: ExtractorLink) => void,
  schedOpts?: NativeScheduleOptions
): Promise<ExtractorLink[]> {
  const mod = getNativeModule();
  if (!mod) {
    throw new Error("Native .cs3 DEX modülü bu ortamda aktif değil.");
  }

  const requestId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return scheduleSearchTask(
    {
      lane: "dex",
      priority: schedOpts?.priority ?? "critical",
      tag: schedOpts?.tag || `cs3-links-${pluginId}`,
      isCancelled: schedOpts?.isCancelled,
      dropIfPaused: schedOpts?.dropIfPaused,
      execTimeoutMs: schedOpts?.execTimeoutMs,
      onExecTimeout: () => {
        if (typeof mod.cancelRequest === "function") {
          try {
            mod.cancelRequest(requestId);
          } catch {
            // ignore
          }
        }
        schedOpts?.onExecTimeout?.();
      }
    },
    async () => {
      if (typeof mod.loadLinksStream !== "function" || typeof mod.addListener !== "function") {
        const json = await mod.loadLinks(pluginId, data);
        markDexPluginWarm(pluginId);
        const all = JSON.parse(json) as ExtractorLink[];
        for (const item of all) {
          if (schedOpts?.isCancelled?.()) break;
          onLink(item);
        }
        return all;
      }

      let cancelledSent = false;
      const subscription = mod.addListener("onLinkFound", payload => {
        if (!payload || payload.requestId !== requestId) return;
        if (schedOpts?.isCancelled?.()) {
          if (!cancelledSent && typeof mod.cancelRequest === "function") {
            cancelledSent = true;
            try {
              mod.cancelRequest(requestId);
            } catch {
              // ignore
            }
          }
          return;
        }
        if (!payload.linkJson) return;
        try {
          const parsed = JSON.parse(payload.linkJson) as ExtractorLink;
          if (parsed?.url) onLink(parsed);
        } catch {
          // Ignore malformed single event
        }
      });

      try {
        const json = await mod.loadLinksStream(pluginId, data, requestId);
        markDexPluginWarm(pluginId);
        return JSON.parse(json) as ExtractorLink[];
      } finally {
        try {
          subscription.remove();
        } catch {
          // ignore
        }
      }
    }
  );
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
  requestId: string,
  schedOpts?: NativeScheduleOptions
): Promise<SearchResponseItem[]> {
  const mod = getNativeModule();
  if (!mod) {
    throw new Error("Native .cs3 DEX modülü bu ortamda aktif değil.");
  }
  return scheduleSearchTask(
    {
      lane: "dex",
      priority: schedOpts?.priority ?? "high",
      tag: schedOpts?.tag || requestId,
      isCancelled: schedOpts?.isCancelled,
      dropIfPaused: schedOpts?.dropIfPaused,
      execTimeoutMs: schedOpts?.execTimeoutMs,
      onExecTimeout: schedOpts?.onExecTimeout
    },
    async () => {
      const json =
        typeof mod.searchCancellable === "function"
          ? await mod.searchCancellable(pluginId, query, requestId)
          : await mod.search(pluginId, query);
      markDexPluginWarm(pluginId);
      return JSON.parse(json) as SearchResponseItem[];
    }
  );
}

export function cancelNativeRequest(requestId: string): void {
  if (requestId) {
    cancelScheduledTasksByTag(requestId);
  }
  const mod = getNativeModule();
  if (!mod || !requestId || typeof mod.cancelRequest !== "function") return;
  try {
    mod.cancelRequest(requestId);
  } catch {
    // ignore
  }
}

export function cancelNativeRequestsByPrefix(prefix: string): void {
  if (prefix) {
    cancelScheduledTasksByTag(prefix);
  }
  const mod = getNativeModule();
  if (!mod || !prefix || typeof mod.cancelRequestsByPrefix !== "function") return;
  try {
    mod.cancelRequestsByPrefix(prefix);
  } catch {
    // ignore
  }
}

let cachedHardwareInfo: NativeDeviceHardwareInfo | null | undefined;

export function getNativeDeviceHardwareInfo(): NativeDeviceHardwareInfo | null {
  if (cachedHardwareInfo !== undefined) return cachedHardwareInfo;
  const mod = getNativeModule();
  if (!mod || typeof mod.getDeviceHardwareInfo !== "function") {
    cachedHardwareInfo = null;
    return null;
  }
  try {
    const raw = mod.getDeviceHardwareInfo();
    const parsed = JSON.parse(raw) as Partial<NativeDeviceHardwareInfo>;
    const memoryClassMb = Number(parsed?.memoryClassMb || 0);
    const largeMemoryClassMb = Number(parsed?.largeMemoryClassMb || memoryClassMb || 0);
    const cpuCores = Number(parsed?.cpuCores || 0);
    const isLowRamDevice = Boolean(parsed?.isLowRamDevice);
    if (memoryClassMb > 0 || cpuCores > 0) {
      cachedHardwareInfo = {
        memoryClassMb,
        largeMemoryClassMb,
        isLowRamDevice,
        cpuCores
      };
      return cachedHardwareInfo;
    }
  } catch {
    // ignore and fall back to JS heuristics
  }
  cachedHardwareInfo = null;
  return null;
}

export function hasNativeSearchBatch(): boolean {
  const mod = getNativeModule();
  return Boolean(
    mod &&
      typeof mod.searchBatch === "function" &&
      typeof mod.addListener === "function" &&
      typeof mod.cancelRequest === "function"
  );
}

export async function searchNativeBatch(
  pluginIds: string[],
  query: string,
  requestId: string,
  maxConcurrency: number,
  perPluginTimeoutMs: number,
  onResult: (event: NativeSearchBatchEvent) => void,
  schedOpts?: NativeScheduleOptions
): Promise<NativeSearchBatchSummary[]> {
  const mod = getNativeModule();
  if (!mod || typeof mod.searchBatch !== "function" || typeof mod.addListener !== "function") {
    throw new Error("Native searchBatch bu APK sürümünde desteklenmiyor.");
  }
  if (pluginIds.length === 0) return [];
  if (schedOpts?.isCancelled?.()) return [];

  // Kotlin searchBatch already enforces its own Semaphore(clampedConcurrency);
  // do NOT hold the JS dex lane locked across the whole multi-plugin batch so
  // critical detail load()/loadLinks() calls can execute immediately as hits stream in.
  const limits = getSearchSchedulerLimits();
  const clampedConcurrency = Math.max(1, Math.min(maxConcurrency, limits.maxNativeBatch));
  const subscription = mod.addListener("onSearchBatchResult", payload => {
    if (!payload || payload.requestId !== requestId || !payload.pluginId) return;
    markDexPluginWarm(payload.pluginId);
    let items: SearchResponseItem[] = [];
    if (payload.ok && payload.itemsJson) {
      try {
        const parsed = JSON.parse(payload.itemsJson);
        if (Array.isArray(parsed)) items = parsed as SearchResponseItem[];
      } catch {
        items = [];
      }
    }
    onResult({
      pluginId: payload.pluginId,
      ok: Boolean(payload.ok),
      elapsedMs: Number(payload.elapsedMs || 0),
      items,
      error: payload.error
    });
  });

  try {
    const raw = await mod.searchBatch(
      JSON.stringify(pluginIds),
      query,
      requestId,
      clampedConcurrency,
      perPluginTimeoutMs
    );
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as NativeSearchBatchSummary[]) : [];
  } finally {
    try {
      subscription.remove();
    } catch {
      // ignore
    }
  }
}

export type NativeResolveTitleEvent = {
  pluginId: string;
  searchItem: SearchResponseItem;
  loadResponse: LoadResponse;
  links: ExtractorLink[];
};

export function hasNativeResolveTitleStream(): boolean {
  const mod = getNativeModule();
  return Boolean(
    mod &&
      typeof mod.resolveTitleStream === "function" &&
      typeof mod.addListener === "function" &&
      typeof mod.cancelRequest === "function"
  );
}

export async function resolveTitleStreamNative(
  pluginIds: string[],
  query: string,
  requestId: string,
  maxConcurrency: number,
  perPluginTimeoutMs: number,
  targetType: "Movie" | "TvSeries",
  handlers: {
    onSearchResult?: (event: NativeSearchBatchEvent) => void;
    onResolveResult?: (event: NativeResolveTitleEvent) => void;
  },
  schedOpts?: NativeScheduleOptions
): Promise<NativeSearchBatchSummary[]> {
  const mod = getNativeModule();
  if (!mod || typeof mod.resolveTitleStream !== "function" || typeof mod.addListener !== "function") {
    throw new Error("Native resolveTitleStream bu APK sürümünde desteklenmiyor.");
  }
  if (pluginIds.length === 0) return [];
  if (schedOpts?.isCancelled?.()) return [];

  const limits = getSearchSchedulerLimits();
  const clampedConcurrency = Math.max(1, Math.min(maxConcurrency, limits.maxNativeBatch));
  const searchSub = mod.addListener("onSearchBatchResult", payload => {
    if (!payload || payload.requestId !== requestId || !payload.pluginId) return;
    markDexPluginWarm(payload.pluginId);
    let items: SearchResponseItem[] = [];
    if (payload.ok && payload.itemsJson) {
      try {
        const parsed = JSON.parse(payload.itemsJson);
        if (Array.isArray(parsed)) items = parsed as SearchResponseItem[];
      } catch {
        items = [];
      }
    }
    handlers.onSearchResult?.({
      pluginId: payload.pluginId,
      ok: Boolean(payload.ok),
      elapsedMs: Number(payload.elapsedMs || 0),
      items,
      error: payload.error
    });
  });

  const resolveSub = mod.addListener("onResolveResult", payload => {
    if (!payload || payload.requestId !== requestId || !payload.pluginId) return;
    markDexPluginWarm(payload.pluginId);
    try {
      const searchItem = payload.searchItemJson
        ? (JSON.parse(payload.searchItemJson) as SearchResponseItem)
        : null;
      const loadResponse = payload.loadResponseJson
        ? (JSON.parse(payload.loadResponseJson) as LoadResponse)
        : null;
      const links = payload.linksJson
        ? (JSON.parse(payload.linksJson) as ExtractorLink[])
        : [];
      if (searchItem && loadResponse) {
        handlers.onResolveResult?.({
          pluginId: payload.pluginId,
          searchItem,
          loadResponse,
          links: Array.isArray(links) ? links : []
        });
      }
    } catch {
      // ignore malformed single event
    }
  });

  try {
    const raw = await mod.resolveTitleStream(
      JSON.stringify(pluginIds),
      query,
      requestId,
      clampedConcurrency,
      perPluginTimeoutMs,
      targetType
    );
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as NativeSearchBatchSummary[]) : [];
  } finally {
    try {
      searchSub.remove();
    } catch {
      // ignore
    }
    try {
      resolveSub.remove();
    } catch {
      // ignore
    }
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
      return scheduleSearchTask(
        { lane: "dex", priority: "normal", tag: `cs3-home-${plugin.id}` },
        async () => {
          const json = await mod.getMainPage(plugin.id);
          markDexPluginWarm(plugin.id);
          return JSON.parse(json) as HomePageList[];
        }
      );
    },
    async search(query: string): Promise<SearchResponseItem[]> {
      return scheduleSearchTask(
        { lane: "dex", priority: "high", tag: `cs3-search-${plugin.id}` },
        async () => {
          const json = await mod.search(plugin.id, query);
          markDexPluginWarm(plugin.id);
          return JSON.parse(json) as SearchResponseItem[];
        }
      );
    },
    async load(url: string): Promise<LoadResponse> {
      return scheduleSearchTask(
        { lane: "dex", priority: "critical", tag: `cs3-load-${plugin.id}` },
        async () => {
          const json = await mod.load(plugin.id, url);
          markDexPluginWarm(plugin.id);
          return JSON.parse(json) as LoadResponse;
        }
      );
    },
    async loadLinks(data: string): Promise<ExtractorLink[]> {
      return scheduleSearchTask(
        { lane: "dex", priority: "critical", tag: `cs3-links-${plugin.id}` },
        async () => {
          const json = await mod.loadLinks(plugin.id, data);
          markDexPluginWarm(plugin.id);
          return JSON.parse(json) as ExtractorLink[];
        }
      );
    }
  };
}
