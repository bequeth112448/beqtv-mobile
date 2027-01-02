import type { ExtractorLink } from "./cloudstream/types";

const CACHE_TTL_MS = 20 * 60 * 1000;
const MISS_TTL_MS = 10 * 60 * 1000;
const FETCH_TIMEOUT_MS = 3500;
const MAX_CACHE_ENTRIES = 80;

const trailerCache = new Map<
  string,
  { link: ExtractorLink | null; expiresAt: number }
>();

const inflightRequests = new Map<string, Promise<ExtractorLink | null>>();

const PIPED_API_HOSTS = [
  "https://pipedapi.kavin.rocks",
  "https://pipedapi.adminforge.de"
] as const;

function isValidYoutubeId(raw?: string | null): raw is string {
  return Boolean(raw && /^[A-Za-z0-9_-]{8,15}$/.test(raw.trim()));
}

function setCachedTrailer(ytId: string, link: ExtractorLink | null): void {
  if (trailerCache.has(ytId)) {
    trailerCache.delete(ytId);
  } else if (trailerCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = trailerCache.keys().next().value;
    if (oldest) trailerCache.delete(oldest);
  }
  trailerCache.set(ytId, {
    link,
    expiresAt: Date.now() + (link ? CACHE_TTL_MS : MISS_TTL_MS)
  });
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = FETCH_TIMEOUT_MS
): Promise<Response | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function pickBestDirectFormat(formats: unknown): { url: string; quality?: string } | null {
  if (!Array.isArray(formats) || formats.length === 0) return null;
  const usable = formats
    .filter(
      (f): f is { url: string; mimeType?: string; qualityLabel?: string; height?: number } =>
        Boolean(
          f &&
            typeof f === "object" &&
            typeof (f as { url?: unknown }).url === "string" &&
            (f as { url: string }).url.startsWith("http") &&
            (!((f as { mimeType?: string }).mimeType) ||
              String((f as { mimeType?: string }).mimeType).includes("video/mp4"))
        )
    )
    .sort((a, b) => {
      const ah = Number(a.height || 0);
      const bh = Number(b.height || 0);
      // Prefer 720p (fast start + crisp on TV), then lower HD/SD
      const score = (h: number) => (h === 720 ? 3 : h === 480 || h === 360 ? 2 : h > 720 ? 1 : 0);
      return score(bh) - score(ah) || bh - ah;
    });

  if (usable.length === 0) return null;
  return {
    url: usable[0].url,
    quality: usable[0].qualityLabel || (usable[0].height ? `${usable[0].height}p` : undefined)
  };
}

async function tryInnerTubeClient(
  ytId: string,
  clientName: "IOS" | "ANDROID",
  clientVersion: string,
  extraClient: Record<string, unknown>
): Promise<ExtractorLink | null> {
  const resp = await fetchWithTimeout(
    "https://www.youtube.com/youtubei/v1/player?prettyPrint=false",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify({
        videoId: ytId,
        context: {
          client: {
            clientName,
            clientVersion,
            hl: "en",
            gl: "US",
            ...extraClient
          }
        }
      })
    }
  );
  if (!resp || !resp.ok) return null;
  const json = (await resp.json().catch(() => null)) as {
    playabilityStatus?: { status?: string };
    streamingData?: { hlsManifestUrl?: string; formats?: unknown[] };
  } | null;
  if (!json || json.playabilityStatus?.status !== "OK") return null;

  const hlsUrl = json.streamingData?.hlsManifestUrl;
  if (typeof hlsUrl === "string" && hlsUrl.startsWith("http")) {
    return {
      name: "Fragman",
      source: "YouTube Fragman",
      url: hlsUrl,
      isM3u8: true,
      quality: "720p"
    };
  }

  const mp4 = pickBestDirectFormat(json.streamingData?.formats);
  if (mp4) {
    return {
      name: "Fragman",
      source: "YouTube Fragman",
      url: mp4.url,
      isM3u8: false,
      quality: mp4.quality
    };
  }
  return null;
}

async function tryPipedApi(ytId: string): Promise<ExtractorLink | null> {
  for (const host of PIPED_API_HOSTS) {
    const resp = await fetchWithTimeout(`${host}/streams/${encodeURIComponent(ytId)}`, {
      method: "GET",
      headers: { Accept: "application/json" }
    });
    if (!resp || !resp.ok) continue;
    const json = (await resp.json().catch(() => null)) as {
      hls?: string;
      videoStreams?: Array<{ url?: string; videoOnly?: boolean; mimeType?: string; quality?: string }>;
    } | null;
    if (!json) continue;
    if (typeof json.hls === "string" && json.hls.startsWith("http")) {
      return {
        name: "Fragman",
        source: "YouTube Fragman",
        url: json.hls,
        isM3u8: true,
        quality: "720p"
      };
    }
    const muxed = (json.videoStreams || []).find(
      s => s && !s.videoOnly && typeof s.url === "string" && s.url.startsWith("http")
    );
    if (muxed?.url) {
      return {
        name: "Fragman",
        source: "YouTube Fragman",
        url: muxed.url,
        isM3u8: false,
        quality: muxed.quality
      };
    }
  }
  return null;
}

/**
 * Resolves a YouTube trailer ID into a direct playable ExtractorLink for HeroPreviewPlayer.
 * Uses memory caching, InnerTube direct formats, and Piped fallback. Returns null silently on failure.
 */
export async function resolveYoutubeTrailerLink(
  rawYtId?: string | null
): Promise<ExtractorLink | null> {
  if (!isValidYoutubeId(rawYtId)) return null;
  const ytId = rawYtId.trim();

  const cached = trailerCache.get(ytId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.link;
  }

  const inflight = inflightRequests.get(ytId);
  if (inflight) return inflight;

  const task = (async () => {
    try {
      const fromIos = await tryInnerTubeClient(ytId, "IOS", "19.29.1", {
        deviceModel: "iPhone16,2",
        osName: "iPhone",
        osVersion: "17.5.1.21F90"
      });
      if (fromIos) {
        setCachedTrailer(ytId, fromIos);
        return fromIos;
      }

      const fromAndroid = await tryInnerTubeClient(ytId, "ANDROID", "19.09.37", {
        androidSdkVersion: 30
      });
      if (fromAndroid) {
        setCachedTrailer(ytId, fromAndroid);
        return fromAndroid;
      }

      const fromPiped = await tryPipedApi(ytId);
      setCachedTrailer(ytId, fromPiped);
      return fromPiped;
    } catch {
      setCachedTrailer(ytId, null);
      return null;
    } finally {
      inflightRequests.delete(ytId);
    }
  })();

  inflightRequests.set(ytId, task);
  return task;
}

export function extractCinemetaTrailerYoutubeId(meta: any): string | undefined {
  if (!meta || typeof meta !== "object") return undefined;
  if (Array.isArray(meta.trailerStreams)) {
    for (const entry of meta.trailerStreams) {
      if (isValidYoutubeId(entry?.ytId)) return entry.ytId.trim();
    }
  }
  if (Array.isArray(meta.trailers)) {
    for (const entry of meta.trailers) {
      if (isValidYoutubeId(entry?.source)) return entry.source.trim();
    }
  }
  return undefined;
}
