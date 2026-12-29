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

type NuvioRawStream = {
  name?: string;
  title?: string;
  url?: string;
  quality?: string | number;
  provider?: string;
  type?: string;
  headers?: Record<string, string>;
};

type StremioManifest = {
  id?: string;
  name?: string;
  description?: string;
  resources?: Array<string | { name?: string; types?: string[]; idPrefixes?: string[] }>;
  types?: string[];
  catalogs?: Array<{ type?: string; id?: string; name?: string }>;
};

const CINEMETA_BASE = "https://v3-cinemeta.strem.io";

function mapStremioType(t?: string): ContentType {
  const lower = (t || "").toLowerCase();
  if (lower === "series" || lower === "tv") return "TvSeries";
  if (lower === "anime") return "Anime";
  if (lower === "channel" || lower === "live") return "Live";
  return "Movie";
}

function normalizeNuvioStreamLink(
  raw: NuvioRawStream,
  fallbackName: string
): ExtractorLink | null {
  const url = typeof raw?.url === "string" ? raw.url.trim() : "";
  if (!url || !/^https?:\/\//i.test(url)) return null;
  const label =
    (typeof raw.title === "string" && raw.title.trim()) ||
    (typeof raw.name === "string" && raw.name.trim()) ||
    fallbackName;
  const source =
    (typeof raw.provider === "string" && raw.provider.trim()) ||
    (typeof raw.name === "string" && raw.name.trim()) ||
    fallbackName;
  const quality =
    raw.quality !== undefined && raw.quality !== null && String(raw.quality).trim()
      ? String(raw.quality).trim()
      : undefined;
  const rawType = (raw.type || "").toLowerCase();
  const isM3u8 = rawType === "m3u8" || rawType === "hls" || /\.m3u8(?:$|[?#&])/i.test(url);
  return {
    name: label,
    source,
    url,
    quality,
    isM3u8,
    headers: raw.headers && typeof raw.headers === "object" ? raw.headers : undefined
  };
}

function buildStremioAddonProvider(
  manifest: StremioManifest,
  manifestUrl: string,
  fallbackName: string
): CloudStreamJsProvider {
  const baseUrl = manifestUrl.replace(/\/manifest\.json(?:[?#].*)?$/i, "").replace(/\/+$/, "");
  const catalogs = Array.isArray(manifest.catalogs) ? manifest.catalogs : [];
  const rawTypes = Array.isArray(manifest.types) ? manifest.types : ["movie", "series"];
  const supportedTypes = Array.from(new Set(rawTypes.map(mapStremioType)));

  const hasResource = (resName: string): boolean => {
    if (!Array.isArray(manifest.resources)) return false;
    return manifest.resources.some(r =>
      typeof r === "string" ? r === resName : r?.name === resName
    );
  };
  const canStream = hasResource("stream");
  const canMeta = hasResource("meta");

  const mapMetaPreview = (m: Record<string, unknown>, fallbackType: string): SearchResponseItem | null => {
    const id = typeof m.id === "string" ? m.id : "";
    const name = typeof m.name === "string" ? m.name : "";
    if (!id || !name) return null;
    const itemType = typeof m.type === "string" ? m.type : fallbackType;
    const releaseInfo = typeof m.releaseInfo === "string" ? m.releaseInfo : "";
    const yearMatch = releaseInfo.match(/(\d{4})/);
    return {
      name,
      url: `stremio://${encodeURIComponent(itemType)}/${encodeURIComponent(id)}`,
      type: mapStremioType(itemType),
      posterUrl: typeof m.poster === "string" ? m.poster : undefined,
      year: yearMatch ? Number.parseInt(yearMatch[1], 10) : undefined,
      rating: typeof m.imdbRating === "string" && m.imdbRating.trim() ? m.imdbRating : undefined
    };
  };

  const fetchCatalog = async (
    type: string,
    id: string,
    bridge: CloudStreamBridge,
    search?: string
  ): Promise<SearchResponseItem[]> => {
    const catalogBase = catalogs.some(c => c.type === type && c.id === id) ? baseUrl : CINEMETA_BASE;
    const encodedSearch = search ? `/search=${encodeURIComponent(search)}` : "";
    const url = `${catalogBase}/catalog/${encodeURIComponent(type)}/${encodeURIComponent(id)}${encodedSearch}.json`;
    const text = await bridge.httpGet(url);
    const json = bridge.parseJson<{ metas?: Array<Record<string, unknown>> }>(text);
    const metas = Array.isArray(json?.metas) ? json.metas : [];
    return metas
      .map(m => mapMetaPreview(m, type))
      .filter((x): x is SearchResponseItem => Boolean(x));
  };

  const parseTarget = (targetUrl: string): { type: string; id: string } => {
    const m = targetUrl.match(/^stremio:\/\/([^/]+)\/(.+)$/);
    if (m) {
      return { type: decodeURIComponent(m[1]), id: decodeURIComponent(m[2]) };
    }
    return { type: "movie", id: targetUrl };
  };

  return {
    name: manifest.name || fallbackName,
    mainUrl: baseUrl,
    supportedTypes,
    async getMainPage(bridge: CloudStreamBridge): Promise<HomePageList[]> {
      const targetCatalogs =
        catalogs.length > 0
          ? catalogs.slice(0, 6)
          : [
              { type: "movie", id: "top", name: "Popüler Filmler" },
              { type: "series", id: "top", name: "Popüler Diziler" }
            ];
      const settled = await Promise.allSettled(
        targetCatalogs.map(async cat => {
          const catType = cat.type || "movie";
          const catId = cat.id || "top";
          const list = await fetchCatalog(catType, catId, bridge);
          return { name: cat.name || `${manifest.name || fallbackName} (${catType})`, list };
        })
      );
      return settled
        .filter((r): r is PromiseFulfilledResult<HomePageList> => r.status === "fulfilled")
        .map(r => r.value)
        .filter(sec => sec.list.length > 0);
    },
    async search(query: string, bridge: CloudStreamBridge): Promise<SearchResponseItem[]> {
      const q = query.trim();
      if (!q) return [];
      const searchTargets: Array<{ type: string; id: string }> = [
        { type: "movie", id: "top" },
        { type: "series", id: "top" }
      ];
      if (catalogs.length > 0) {
        const firstMovieCat = catalogs.find(c => c.type === "movie" && c.id);
        const firstSeriesCat = catalogs.find(c => c.type === "series" && c.id);
        if (firstMovieCat?.id) searchTargets[0] = { type: "movie", id: firstMovieCat.id };
        if (firstSeriesCat?.id) searchTargets[1] = { type: "series", id: firstSeriesCat.id };
      }
      const settled = await Promise.allSettled(
        searchTargets.map(t => fetchCatalog(t.type, t.id, bridge, q))
      );
      const seen = new Set<string>();
      const out: SearchResponseItem[] = [];
      for (const r of settled) {
        if (r.status !== "fulfilled") continue;
        for (const it of r.value) {
          if (seen.has(it.url)) continue;
          seen.add(it.url);
          out.push(it);
        }
      }
      return out;
    },
    async load(url: string, bridge: CloudStreamBridge): Promise<LoadResponse> {
      const { type, id } = parseTarget(url);
      const metaBase = canMeta ? baseUrl : CINEMETA_BASE;
      const fallbackMetaUrl = `${CINEMETA_BASE}/meta/${encodeURIComponent(type)}/${encodeURIComponent(id)}.json`;
      let meta: Record<string, unknown> | undefined;
      try {
        const text = await bridge.httpGet(
          `${metaBase}/meta/${encodeURIComponent(type)}/${encodeURIComponent(id)}.json`
        );
        const json = bridge.parseJson<{ meta?: Record<string, unknown> }>(text);
        meta = json?.meta;
      } catch {
        // Fallback to Cinemeta metadata when addon lacks meta endpoint for this ID
      }
      if (!meta && metaBase !== CINEMETA_BASE) {
        try {
          const text = await bridge.httpGet(fallbackMetaUrl);
          const json = bridge.parseJson<{ meta?: Record<string, unknown> }>(text);
          meta = json?.meta;
        } catch {
          // Ignore fallback metadata failure
        }
      }
      const contentType = mapStremioType(type);
      const releaseInfo = typeof meta?.releaseInfo === "string" ? meta.releaseInfo : "";
      const yearMatch = releaseInfo.match(/(\d{4})/);
      const videos = Array.isArray(meta?.videos) ? (meta!.videos as Array<Record<string, unknown>>) : [];
      if (contentType === "TvSeries" && videos.length > 0) {
        const episodes = videos
          .filter(v => typeof v.id === "string" && v.id.trim())
          .map(v => ({
            name:
              (typeof v.title === "string" && v.title.trim()) ||
              (typeof v.name === "string" && v.name.trim()) ||
              `Bölüm ${v.episode ?? ""}`.trim(),
            season: typeof v.season === "number" ? v.season : undefined,
            episode: typeof v.episode === "number" ? v.episode : undefined,
            posterUrl: typeof v.thumbnail === "string" ? v.thumbnail : undefined,
            description: typeof v.overview === "string" ? v.overview : undefined,
            data: `stremio-stream://${encodeURIComponent(type)}/${encodeURIComponent(String(v.id))}`
          }));
        return {
          name: (typeof meta?.name === "string" && meta.name) || id,
          url,
          type: contentType,
          posterUrl: typeof meta?.poster === "string" ? meta.poster : undefined,
          backgroundPosterUrl: typeof meta?.background === "string" ? meta.background : undefined,
          plot: typeof meta?.description === "string" ? meta.description : undefined,
          year: yearMatch ? Number.parseInt(yearMatch[1], 10) : undefined,
          rating: typeof meta?.imdbRating === "string" ? meta.imdbRating : undefined,
          tags: Array.isArray(meta?.genres) ? meta!.genres.map(String) : undefined,
          episodes
        };
      }
      return {
        name: (typeof meta?.name === "string" && meta.name) || id,
        url,
        type: contentType,
        posterUrl: typeof meta?.poster === "string" ? meta.poster : undefined,
        backgroundPosterUrl: typeof meta?.background === "string" ? meta.background : undefined,
        plot: typeof meta?.description === "string" ? meta.description : undefined,
        year: yearMatch ? Number.parseInt(yearMatch[1], 10) : undefined,
        rating: typeof meta?.imdbRating === "string" ? meta.imdbRating : undefined,
        tags: Array.isArray(meta?.genres) ? meta!.genres.map(String) : undefined,
        dataUrl: canStream
          ? `stremio-stream://${encodeURIComponent(type)}/${encodeURIComponent(id)}`
          : undefined
      };
    },
    async loadLinks(data: string, bridge: CloudStreamBridge): Promise<ExtractorLink[]> {
      if (!canStream) return [];
      const m = data.match(/^stremio-stream:\/\/([^/]+)\/(.+)$/);
      const type = m ? decodeURIComponent(m[1]) : "movie";
      const id = m ? decodeURIComponent(m[2]) : data;
      const text = await bridge.httpGet(
        `${baseUrl}/stream/${encodeURIComponent(type)}/${encodeURIComponent(id)}.json`
      );
      const json = bridge.parseJson<{ streams?: Array<Record<string, unknown>> }>(text);
      const streams = Array.isArray(json?.streams) ? json.streams : [];
      const out: ExtractorLink[] = [];
      for (const s of streams) {
        const directUrl = typeof s.url === "string" ? s.url.trim() : "";
        if (!directUrl || !/^https?:\/\//i.test(directUrl)) continue;
        const bh = s.behaviorHints as { proxyHeaders?: { request?: Record<string, string> } } | undefined;
        out.push({
          name:
            (typeof s.title === "string" && s.title.trim()) ||
            (typeof s.name === "string" && s.name.trim()) ||
            manifest.name ||
            fallbackName,
          source: (typeof s.name === "string" && s.name.trim()) || manifest.name || fallbackName,
          url: directUrl,
          isM3u8: /\.m3u8(?:$|[?#&])/i.test(directUrl),
          headers: bh?.proxyHeaders?.request
        });
      }
      return out;
    }
  };
}

function buildNuvioScraperProvider(
  getStreamsFn: (
    tmdbId: string,
    mediaType: "movie" | "tv",
    season?: number,
    episode?: number
  ) => Promise<NuvioRawStream[]> | NuvioRawStream[],
  providerName: string,
  lang?: string
): CloudStreamJsProvider {
  const mapCinemetaItem = (m: Record<string, unknown>, mediaType: "movie" | "tv"): SearchResponseItem | null => {
    const id = typeof m.id === "string" ? m.id : "";
    const name = typeof m.name === "string" ? m.name : "";
    if (!id || !name) return null;
    const releaseInfo = typeof m.releaseInfo === "string" ? m.releaseInfo : "";
    const yearMatch = releaseInfo.match(/(\d{4})/);
    const tmdbRaw =
      typeof m.moviedb_id === "number" || typeof m.moviedb_id === "string"
        ? String(m.moviedb_id)
        : "";
    return {
      name,
      url: `nuvio://${mediaType}/${encodeURIComponent(id)}${tmdbRaw ? `?tmdb=${encodeURIComponent(tmdbRaw)}` : ""}`,
      type: mediaType === "tv" ? "TvSeries" : "Movie",
      posterUrl: typeof m.poster === "string" ? m.poster : undefined,
      year: yearMatch ? Number.parseInt(yearMatch[1], 10) : undefined,
      rating: typeof m.imdbRating === "string" && m.imdbRating.trim() ? m.imdbRating : undefined
    };
  };

  const fetchCinemetaCatalog = async (
    mediaType: "movie" | "tv",
    bridge: CloudStreamBridge,
    search?: string
  ): Promise<SearchResponseItem[]> => {
    const cType = mediaType === "tv" ? "series" : "movie";
    const suffix = search ? `/search=${encodeURIComponent(search)}` : "";
    const text = await bridge.httpGet(`${CINEMETA_BASE}/catalog/${cType}/top${suffix}.json`);
    const json = bridge.parseJson<{ metas?: Array<Record<string, unknown>> }>(text);
    const metas = Array.isArray(json?.metas) ? json.metas : [];
    return metas
      .map(m => mapCinemetaItem(m, mediaType))
      .filter((x): x is SearchResponseItem => Boolean(x));
  };

  return {
    name: providerName,
    lang,
    supportedTypes: ["Movie", "TvSeries"],
    async getMainPage(bridge: CloudStreamBridge): Promise<HomePageList[]> {
      const [moviesRes, seriesRes] = await Promise.allSettled([
        fetchCinemetaCatalog("movie", bridge),
        fetchCinemetaCatalog("tv", bridge)
      ]);
      const pages: HomePageList[] = [];
      if (moviesRes.status === "fulfilled" && moviesRes.value.length > 0) {
        pages.push({ name: `${providerName} · Filmler`, list: moviesRes.value.slice(0, 24) });
      }
      if (seriesRes.status === "fulfilled" && seriesRes.value.length > 0) {
        pages.push({ name: `${providerName} · Diziler`, list: seriesRes.value.slice(0, 24) });
      }
      return pages;
    },
    async search(query: string, bridge: CloudStreamBridge): Promise<SearchResponseItem[]> {
      const q = query.trim();
      if (!q) return [];
      const [moviesRes, seriesRes] = await Promise.allSettled([
        fetchCinemetaCatalog("movie", bridge, q),
        fetchCinemetaCatalog("tv", bridge, q)
      ]);
      const out: SearchResponseItem[] = [];
      if (moviesRes.status === "fulfilled") out.push(...moviesRes.value);
      if (seriesRes.status === "fulfilled") out.push(...seriesRes.value);
      return out;
    },
    async load(url: string, bridge: CloudStreamBridge): Promise<LoadResponse> {
      const match = url.match(/^nuvio:\/\/(movie|tv)\/([^?]+)(?:\?tmdb=([^&]+))?/);
      const mediaType: "movie" | "tv" = match?.[1] === "tv" ? "tv" : "movie";
      const imdbId = match?.[2] ? decodeURIComponent(match[2]) : url;
      const hintedTmdb = match?.[3] ? decodeURIComponent(match[3]) : "";
      const cType = mediaType === "tv" ? "series" : "movie";
      const text = await bridge.httpGet(
        `${CINEMETA_BASE}/meta/${cType}/${encodeURIComponent(imdbId)}.json`
      );
      const json = bridge.parseJson<{ meta?: Record<string, unknown> }>(text);
      const meta = json?.meta || {};
      const tmdbId =
        hintedTmdb ||
        (typeof meta.moviedb_id === "number" || typeof meta.moviedb_id === "string"
          ? String(meta.moviedb_id)
          : "") ||
        imdbId;
      const releaseInfo = typeof meta.releaseInfo === "string" ? meta.releaseInfo : "";
      const yearMatch = releaseInfo.match(/(\d{4})/);
      const videos = Array.isArray(meta.videos) ? (meta.videos as Array<Record<string, unknown>>) : [];
      if (mediaType === "tv" && videos.length > 0) {
        return {
          name: (typeof meta.name === "string" && meta.name) || imdbId,
          url,
          type: "TvSeries",
          posterUrl: typeof meta.poster === "string" ? meta.poster : undefined,
          backgroundPosterUrl: typeof meta.background === "string" ? meta.background : undefined,
          plot: typeof meta.description === "string" ? meta.description : undefined,
          year: yearMatch ? Number.parseInt(yearMatch[1], 10) : undefined,
          rating: typeof meta.imdbRating === "string" ? meta.imdbRating : undefined,
          tags: Array.isArray(meta.genres) ? meta.genres.map(String) : undefined,
          episodes: videos.map((v, idx) => ({
            name:
              (typeof v.title === "string" && v.title.trim()) ||
              (typeof v.name === "string" && v.name.trim()) ||
              `Bölüm ${v.episode ?? idx + 1}`,
            season: typeof v.season === "number" ? v.season : 1,
            episode: typeof v.episode === "number" ? v.episode : idx + 1,
            posterUrl: typeof v.thumbnail === "string" ? v.thumbnail : undefined,
            description: typeof v.overview === "string" ? v.overview : undefined,
            data: JSON.stringify({
              tmdbId,
              mediaType: "tv",
              season: typeof v.season === "number" ? v.season : 1,
              episode: typeof v.episode === "number" ? v.episode : idx + 1
            })
          }))
        };
      }
      return {
        name: (typeof meta.name === "string" && meta.name) || imdbId,
        url,
        type: mediaType === "tv" ? "TvSeries" : "Movie",
        posterUrl: typeof meta.poster === "string" ? meta.poster : undefined,
        backgroundPosterUrl: typeof meta.background === "string" ? meta.background : undefined,
        plot: typeof meta.description === "string" ? meta.description : undefined,
        year: yearMatch ? Number.parseInt(yearMatch[1], 10) : undefined,
        rating: typeof meta.imdbRating === "string" ? meta.imdbRating : undefined,
        tags: Array.isArray(meta.genres) ? meta.genres.map(String) : undefined,
        dataUrl: JSON.stringify({ tmdbId, mediaType })
      };
    },
    async loadLinks(data: string): Promise<ExtractorLink[]> {
      let payload: { tmdbId?: string; mediaType?: "movie" | "tv"; season?: number; episode?: number };
      try {
        payload = JSON.parse(data) as typeof payload;
      } catch {
        return [];
      }
      const targetId = String(payload?.tmdbId || "").trim();
      if (!targetId) return [];
      const mediaType: "movie" | "tv" = payload.mediaType === "tv" ? "tv" : "movie";
      const result = await getStreamsFn(targetId, mediaType, payload.season, payload.episode);
      if (!Array.isArray(result)) return [];
      return result
        .map(raw => normalizeNuvioStreamLink(raw, providerName))
        .filter((x): x is ExtractorLink => Boolean(x));
    }
  };
}

export function compileJsProvider(
  scriptSource: string,
  fallbackName: string,
  sourceUrl?: string
): CloudStreamJsProvider {
  const trimmed = scriptSource.trim();
  if (!trimmed) {
    throw new Error("Eklenti betiği boş.");
  }

  if (trimmed.startsWith("{")) {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    if (Array.isArray(parsed.scrapers)) {
      throw new Error("Bu bağlantı bir Nuvio repo manifest.json dosyasıdır.");
    }
    if (
      typeof parsed.name === "string" &&
      Array.isArray(parsed.resources) &&
      (Array.isArray(parsed.types) || Array.isArray(parsed.catalogs))
    ) {
      if (!sourceUrl) {
        throw new Error("Stremio/Nuvio eklenti bağlantısı için geçerli kaynak URL gerekli.");
      }
      return buildStremioAddonProvider(parsed as StremioManifest, sourceUrl, fallbackName);
    }
    if (Array.isArray(parsed.categories) || Array.isArray(parsed.items)) {
      return buildDeclarativeProvider(parsed as DeclarativeFeed, fallbackName);
    }
    throw new Error(
      "Geçersiz JSON sağlayıcı biçimi. Nuvio manifest.json, Stremio addon manifest.json veya kategori/öğe listesi bekleniyor."
    );
  }

  const moduleObj: { exports: Record<string, unknown> } = { exports: {} };
  const exportsObj = moduleObj.exports;
  const safeRequire = () => ({});

  // eslint-disable-next-line no-new-func
  const factory = new Function("exports", "module", "require", "console", trimmed);
  factory(exportsObj, moduleObj, safeRequire, globalThis.console);

  const candidate = (moduleObj.exports?.default ?? moduleObj.exports) as Partial<CloudStreamJsProvider> & {
    getStreams?: (
      tmdbId: string,
      mediaType: "movie" | "tv",
      season?: number,
      episode?: number
    ) => Promise<NuvioRawStream[]> | NuvioRawStream[];
  };
  if (
    candidate &&
    typeof candidate.getMainPage === "function" &&
    typeof candidate.search === "function" &&
    typeof candidate.load === "function" &&
    typeof candidate.loadLinks === "function"
  ) {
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

  if (candidate && typeof candidate.getStreams === "function") {
    return buildNuvioScraperProvider(
      candidate.getStreams.bind(candidate),
      candidate.name || fallbackName,
      candidate.lang
    );
  }

  throw new Error(
    "JS eklentisi getMainPage/search/load/loadLinks veya Nuvio getStreams fonksiyonunu dışa aktarmalı."
  );
}

export async function loadProviderFromPlugin(plugin: InstalledPlugin): Promise<CloudStreamJsProvider> {
  if (plugin.runtimeType === "cs3-dex") {
    throw new Error(
      `${plugin.name} (.cs3) derlenmiş Android/Kotlin DEX eklentisidir. Çalıştırmak için derlenmiş BeqTV APK sürümünü kullanın.`
    );
  }

  if (plugin.inlineScript) {
    return compileJsProvider(plugin.inlineScript, plugin.name, plugin.url);
  }

  const response = await fetch(plugin.url, {
    headers: { Accept: "application/javascript, application/json, text/plain, */*" }
  });
  if (!response.ok) {
    throw new Error(`Eklenti indirilemedi (HTTP ${response.status}).`);
  }

  const scriptText = await response.text();
  return compileJsProvider(scriptText, plugin.name, plugin.url);
}
