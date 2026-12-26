import type {
  CloudStreamBridge,
  CloudStreamJsProvider,
  ContentType,
  ExtractorLink,
  HomePageList,
  InstalledPlugin,
  LoadResponse,
  SearchResponseItem
} from "./types";

function decodeBase64(input: string): string {
  if (typeof globalThis.atob === "function") {
    return globalThis.atob(input);
  }
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=";
  let str = input.replace(/=+$/, "");
  let output = "";
  for (let bc = 0, bs = 0, buffer: number, idx = 0; (buffer = str.charCodeAt(idx++)); ) {
    const pos = chars.indexOf(String.fromCharCode(buffer));
    if (pos === -1) continue;
    bs = bc % 4 ? bs * 64 + pos : pos;
    if (bc++ % 4) {
      output += String.fromCharCode(255 & (bs >> ((-2 * bc) & 6)));
    }
  }
  return output;
}

const JS_BRIDGE_FETCH_TIMEOUT_MS = 8000;

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = JS_BRIDGE_FETCH_TIMEOUT_MS
): Promise<Response> {
  if (typeof AbortController !== "function") {
    return fetch(url, init);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export function createCloudStreamBridge(): CloudStreamBridge {
  return {
    async httpGet(url: string, headers?: Record<string, string>) {
      const response = await fetchWithTimeout(url, {
        method: "GET",
        headers: {
          "User-Agent": "BeqTV-CloudStreamJS/1.0",
          ...(headers || {})
        }
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return response.text();
    },
    async httpPost(url: string, body: string, headers?: Record<string, string>) {
      const response = await fetchWithTimeout(url, {
        method: "POST",
        headers: {
          "User-Agent": "BeqTV-CloudStreamJS/1.0",
          "Content-Type": "application/x-www-form-urlencoded",
          ...(headers || {})
        },
        body
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return response.text();
    },
    parseJson<T = unknown>(text: string): T {
      return JSON.parse(text) as T;
    },
    regexAll(input: string, pattern: string, flags = "g"): string[][] {
      const ensuredFlags = flags.includes("g") ? flags : `${flags}g`;
      const regex = new RegExp(pattern, ensuredFlags);
      const matches: string[][] = [];
      let match: RegExpExecArray | null;
      while ((match = regex.exec(input)) !== null) {
        matches.push(Array.from(match));
        if (match[0] === "") {
          regex.lastIndex++;
        }
      }
      return matches;
    },
    resolveUrl(baseUrl: string, relativeUrl: string): string {
      try {
        return new URL(relativeUrl, baseUrl).toString();
      } catch {
        return relativeUrl;
      }
    },
    base64Decode: decodeBase64
  };
}

type DeclarativeCatalogItem = {
  id?: string;
  name: string;
  url?: string;
  type?: ContentType;
  posterUrl?: string;
  backgroundPosterUrl?: string;
  plot?: string;
  year?: number;
  rating?: string;
  quality?: string;
  tags?: string[];
  category?: string;
  links?: ExtractorLink[];
  episodes?: Array<{
    name: string;
    season?: number;
    episode?: number;
    posterUrl?: string;
    description?: string;
    links: ExtractorLink[];
  }>;
};

type DeclarativeFeed = {
  name?: string;
  mainUrl?: string;
  lang?: string;
  categories?: Array<{ name: string; items: DeclarativeCatalogItem[] }>;
  items?: DeclarativeCatalogItem[];
};

function buildDeclarativeProvider(feed: DeclarativeFeed, fallbackName: string): CloudStreamJsProvider {
  const categories = feed.categories?.length
    ? feed.categories
    : [{ name: "Öne Çıkanlar", items: feed.items || [] }];

  const allItems = categories.flatMap(cat => cat.items);

  function toSearchItem(item: DeclarativeCatalogItem, index: number): SearchResponseItem {
    return {
      name: item.name,
      url: item.url || item.id || `item://${index}-${encodeURIComponent(item.name)}`,
      type: item.type || "Movie",
      posterUrl: item.posterUrl,
      quality: item.quality,
      year: item.year,
      rating: item.rating
    };
  }

  function findItem(targetUrl: string): DeclarativeCatalogItem | undefined {
    return allItems.find(
      (item, index) => (item.url || item.id || `item://${index}-${encodeURIComponent(item.name)}`) === targetUrl
    );
  }

  return {
    name: feed.name || fallbackName,
    mainUrl: feed.mainUrl,
    lang: feed.lang,
    async getMainPage(): Promise<HomePageList[]> {
      return categories.map(cat => ({
        name: cat.name,
        list: cat.items.map((item, idx) => toSearchItem(item, idx))
      }));
    },
    async search(query: string): Promise<SearchResponseItem[]> {
      const q = query.trim().toLocaleLowerCase("tr-TR");
      if (!q) return allItems.map((item, idx) => toSearchItem(item, idx));
      return allItems
        .filter(item => item.name.toLocaleLowerCase("tr-TR").includes(q))
        .map((item, idx) => toSearchItem(item, idx));
    },
    async load(url: string): Promise<LoadResponse> {
      const item = findItem(url);
      if (!item) {
        throw new Error("İçerik bulunamadı.");
      }

      if (item.episodes && item.episodes.length > 0) {
        return {
          name: item.name,
          url,
          type: item.type || "TvSeries",
          posterUrl: item.posterUrl,
          backgroundPosterUrl: item.backgroundPosterUrl || item.posterUrl,
          plot: item.plot,
          year: item.year,
          rating: item.rating,
          tags: item.tags,
          episodes: item.episodes.map((ep, idx) => ({
            name: ep.name,
            season: ep.season,
            episode: ep.episode,
            posterUrl: ep.posterUrl,
            description: ep.description,
            data: JSON.stringify(ep.links || [])
          }))
        };
      }

      return {
        name: item.name,
        url,
        type: item.type || "Movie",
        posterUrl: item.posterUrl,
        backgroundPosterUrl: item.backgroundPosterUrl || item.posterUrl,
        plot: item.plot,
        year: item.year,
        rating: item.rating,
        tags: item.tags,
        dataUrl: JSON.stringify(item.links || [])
      };
    },
    async loadLinks(data: string): Promise<ExtractorLink[]> {
      try {
        const parsed = JSON.parse(data);
        return Array.isArray(parsed) ? (parsed as ExtractorLink[]) : [];
      } catch {
        return [];
      }
    }
  };
}

export function compileJsProvider(scriptSource: string, fallbackName: string): CloudStreamJsProvider {
  const trimmed = scriptSource.trim();
  if (!trimmed) {
    throw new Error("Eklenti betiği boş.");
  }

  if (trimmed.startsWith("{")) {
    const parsed = JSON.parse(trimmed) as DeclarativeFeed;
    return buildDeclarativeProvider(parsed, fallbackName);
  }

  const moduleObj: { exports: Record<string, unknown> } = { exports: {} };
  const exportsObj = moduleObj.exports;

  // eslint-disable-next-line no-new-func
  const factory = new Function("exports", "module", trimmed);
  factory(exportsObj, moduleObj);

  const candidate = (moduleObj.exports?.default ?? moduleObj.exports) as Partial<CloudStreamJsProvider>;
  if (
    !candidate ||
    typeof candidate.getMainPage !== "function" ||
    typeof candidate.search !== "function" ||
    typeof candidate.load !== "function" ||
    typeof candidate.loadLinks !== "function"
  ) {
    throw new Error(
      "JS eklentisi getMainPage, search, load ve loadLinks fonksiyonlarını dışa aktarmalı."
    );
  }

  return {
    name: candidate.name || fallbackName,
    mainUrl: candidate.mainUrl,
    lang: candidate.lang,
    supportedTypes: candidate.supportedTypes,
    getMainPage: candidate.getMainPage.bind(candidate),
    search: candidate.search.bind(candidate),
    load: candidate.load.bind(candidate),
    loadLinks: candidate.loadLinks.bind(candidate)
  };
}

export async function loadProviderFromPlugin(plugin: InstalledPlugin): Promise<CloudStreamJsProvider> {
  if (plugin.runtimeType === "cs3-dex") {
    throw new Error(
      `${plugin.name} (.cs3) derlenmiş Android/Kotlin DEX eklentisidir. Çalıştırmak için derlenmiş BeqTV APK sürümünü kullanın.`
    );
  }

  if (plugin.inlineScript) {
    return compileJsProvider(plugin.inlineScript, plugin.name);
  }

  const response = await fetch(plugin.url, {
    headers: { Accept: "application/javascript, application/json, text/plain, */*" }
  });
  if (!response.ok) {
    throw new Error(`Eklenti indirilemedi (HTTP ${response.status}).`);
  }

  const scriptText = await response.text();
  return compileJsProvider(scriptText, plugin.name);
}
