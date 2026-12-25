export type StreamContentType =
  | "auto"
  | "progressive"
  | "hls"
  | "dash"
  | "smoothStreaming";

const DEFAULT_CHROME_UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";

const DEFAULT_VLC_UA = "VLC/3.0.18 LibVLC/3.0.18";

/**
 * Infers the exact ExoPlayer/expo-video ContentType directly from URL extensions
 * and query/path hints so streams open immediately without slow format probing.
 */
export function inferInitialContentType(
  url: string,
  isM3u8Hint?: boolean
): StreamContentType {
  if (isM3u8Hint) return "hls";
  const lower = (url || "").toLowerCase();

  if (
    /\.(?:m3u8|m3u|hls)(?:$|[?#&])/.test(lower) ||
    /\/hls\b|\/m3u8\b|master\.txt|chunklist|playlist\.m3u|mono\.m3u|index\.m3u/.test(lower) ||
    /[?&](?:type|format|output|ext)=(?:m3u8|hls)\b/.test(lower)
  ) {
    return "hls";
  }
  if (
    /\.mpd(?:$|[?#&])|\/dash\b|manifest\.mpd/.test(lower) ||
    /[?&](?:type|format|output|ext)=dash\b/.test(lower)
  ) {
    return "dash";
  }
  if (/\.ism(?:l)?\/manifest/.test(lower)) {
    return "smoothStreaming";
  }
  if (
    /\.(?:mp4|mkv|webm|mov|avi|flv|m4v|3gp|ts|m2ts|mts|mpg|mpeg|wmv|ogv|f4v)(?:$|[?#&])/.test(
      lower
    ) ||
    /[?&](?:type|format|output|ext)=(?:mp4|mkv|ts|mpegts)\b/.test(lower)
  ) {
    return "progressive";
  }
  return "auto";
}

const MAX_CONTENT_TYPE_CACHE = 300;
const contentTypeCache = new Map<string, StreamContentType>();

export function getCachedStreamContentType(url: string): StreamContentType | null {
  if (!url) return null;
  return contentTypeCache.get(url) ?? null;
}

export function cacheStreamContentType(url: string, type: StreamContentType): void {
  if (!url || type === "auto") return;
  if (contentTypeCache.has(url)) {
    contentTypeCache.delete(url);
  }
  contentTypeCache.set(url, type);
  if (contentTypeCache.size > MAX_CONTENT_TYPE_CACHE) {
    const oldestKey = contentTypeCache.keys().next().value;
    if (oldestKey) contentTypeCache.delete(oldestKey);
  }
}

export function detectStreamContentTypeFromResponse(
  contentTypeHeader?: string | null,
  firstBytes?: Uint8Array | string | null
): StreamContentType | null {
  const ct = (contentTypeHeader || "").toLowerCase();
  if (/mpegurl|x-mpegurl|vnd\.apple\.mpegurl/.test(ct)) {
    return "hls";
  }
  if (/dash\+xml/.test(ct)) {
    return "dash";
  }
  if (/vnd\.ms-sstr/.test(ct)) {
    return "smoothStreaming";
  }

  if (typeof firstBytes === "string") {
    const trimmed = firstBytes.replace(/^\uFEFF/, "").trimStart();
    if (/^#EXTM3U\b/i.test(trimmed)) return "hls";
    if (/^<\?xml[\s\S]{0,120}<MPD\b|^<MPD\b/i.test(trimmed)) return "dash";
    if (/^.{4}ftyp/s.test(firstBytes)) return "progressive";
  } else if (firstBytes && firstBytes.length > 0) {
    const sliceLen = Math.min(firstBytes.length, 256);
    let ascii = "";
    for (let i = 0; i < sliceLen; i += 1) {
      ascii += String.fromCharCode(firstBytes[i]);
    }
    const trimmed = ascii.replace(/^\uFEFF/, "").trimStart();
    if (/^#EXTM3U\b/i.test(trimmed)) return "hls";
    if (/^<\?xml[\s\S]{0,120}<MPD\b|^<MPD\b/i.test(trimmed)) return "dash";
    // MP4/MOV/M4V "ftyp" box signature at byte offset 4..7
    if (
      firstBytes.length >= 8 &&
      firstBytes[4] === 0x66 &&
      firstBytes[5] === 0x74 &&
      firstBytes[6] === 0x79 &&
      firstBytes[7] === 0x70
    ) {
      return "progressive";
    }
    // MKV/WebM EBML header: 0x1A 0x45 0xDF 0xA3
    if (
      firstBytes.length >= 4 &&
      firstBytes[0] === 0x1a &&
      firstBytes[1] === 0x45 &&
      firstBytes[2] === 0xdf &&
      firstBytes[3] === 0xa3
    ) {
      return "progressive";
    }
    // MPEG-TS sync byte: 0x47
    if (firstBytes[0] === 0x47) {
      return "progressive";
    }
  }

  if (/\b(?:video\/|mp4|matroska|webm|mp2t|x-flv)\b/.test(ct)) {
    return "progressive";
  }

  return null;
}

/**
 * Provides a single fast fallback container type so mis-tagged streams
 * (e.g. a progressive stream labelled as m3u8 or vice versa) recover immediately
 * without falling back to slow exhaustive extractor probing.
 */
export function getFallbackContentTypes(
  initial: StreamContentType
): StreamContentType[] {
  if (initial === "auto") return ["hls", "progressive"];
  if (initial === "hls") return ["progressive"];
  if (initial === "progressive") return ["hls"];
  if (initial === "dash") return ["hls"];
  return [];
}

export function formatContentTypeLabel(type: StreamContentType): string {
  switch (type) {
    case "hls":
      return "HLS";
    case "dash":
      return "DASH";
    case "smoothStreaming":
      return "Smooth";
    case "progressive":
      return "MP4/Video";
    default:
      return "Otomatik";
  }
}

export function isExtractorFormatError(message: string): boolean {
  if (!message) return false;
  return /none of the available extractors|unrecognizedinputformat|source error|could read the stream|parsingexception|invalid content|playliststuck/i.test(
    message
  );
}

function getHeaderValueInsensitive(
  headers: Record<string, string>,
  name: string
): string | undefined {
  const target = name.toLowerCase();
  for (const key of Object.keys(headers)) {
    if (key.toLowerCase() === target) {
      return headers[key];
    }
  }
  return undefined;
}

/**
 * Normalizes HTTP request headers for stream playback:
 * - Preserves plugin-provided headers.
 * - Chooses Chrome UA for VOD/CloudStream embeds (CDNs often block VLC UA)
 *   and VLC UA for raw Live IPTV streams.
 * - Automatically attaches Origin derived from Referer when Origin is absent.
 */
export function buildStreamHeaders(
  _url: string,
  isLive: boolean,
  rawHeaders?: Record<string, string>
): Record<string, string> {
  const merged: Record<string, string> = {};
  if (rawHeaders) {
    for (const [k, v] of Object.entries(rawHeaders)) {
      if (k && typeof v === "string" && v.trim()) {
        merged[k] = v.trim();
      }
    }
  }

  const referer = getHeaderValueInsensitive(merged, "referer");
  if (!getHeaderValueInsensitive(merged, "user-agent")) {
    merged["User-Agent"] = !isLive || referer ? DEFAULT_CHROME_UA : DEFAULT_VLC_UA;
  }

  if (referer && !getHeaderValueInsensitive(merged, "origin")) {
    try {
      const origin = new URL(referer).origin;
      if (origin && origin !== "null") {
        merged["Origin"] = origin;
      }
    } catch {
      // Ignore invalid referer URL
    }
  }

  return merged;
}

export function getSourceQualityScore(source: {
  url?: string;
  quality?: string;
  serverName?: string;
  subtitle?: string;
}): number {
  const combined = `${source.quality || ""} ${source.serverName || ""} ${source.subtitle || ""} ${source.url || ""}`.toLowerCase();
  if (/\b(2160p?|4k|uhd)\b/.test(combined)) return 2160;
  if (/\b(1440p?|2k|qhd)\b/.test(combined)) return 1440;
  if (/\b(1080p?|fhd|full\s*hd)\b/.test(combined)) return 1080;
  if (/\b(720p?|hd)\b/.test(combined)) return 720;
  if (/\b(480p?|sd)\b/.test(combined)) return 480;
  if (/\b(360p?)\b/.test(combined)) return 360;
  if (/\b(240p?)\b/.test(combined)) return 240;
  return 0;
}

/**
 * Ranks extracted playback sources so the highest true quality
 * (4K / 1440p / 1080p) and most reliable stream format is attempted first.
 */
export function rankSourcesForPlayback<
  T extends { url: string; isM3u8?: boolean; quality?: string; serverName?: string; subtitle?: string }
>(sources: T[]): T[] {
  const score = (s: T): number => {
    let total = 0;
    const lower = (s.url || "").toLowerCase();
    const res = getSourceQualityScore(s);

    // Resolution carries primary weight so a 480p HLS mirror never beats a 1080p/4K source
    if (res >= 2160) total += 100;
    else if (res >= 1440) total += 85;
    else if (res >= 1080) total += 75;
    else if (res >= 720) total += 52;
    else if (res >= 480) total += 28;
    else if (res >= 360) total += 12;
    else if (res > 0) total += 5;
    else total += 40; // unknown quality (often adaptive master playlist)

    if (s.isM3u8 || /\.m3u8(?:$|[?#&])/.test(lower)) total += 18;
    else if (/\.(?:mp4|mkv|webm)(?:$|[?#&])/.test(lower)) total += 14;
    else if (/\.mpd(?:$|[?#&])/.test(lower)) total += 10;

    if (lower.startsWith("https://")) total += 4;

    return total;
  };

  return [...sources].sort((a, b) => score(b) - score(a));
}

export type StreamProbeResult = "working" | "dead" | "unknown";

async function readFirstBytes(resp: Response, maxBytes = 512): Promise<Uint8Array | null> {
  try {
    if (resp.body && typeof resp.body.getReader === "function") {
      const reader = resp.body.getReader();
      try {
        const result = await reader.read();
        void reader.cancel().catch(() => {});
        if (result.value && result.value.length > 0) {
          return result.value.slice(0, maxBytes);
        }
        return null;
      } catch {
        void reader.cancel().catch(() => {});
        return null;
      }
    }
    const contentLength = Number(resp.headers.get("content-length") || "0");
    if (contentLength > 0 && contentLength <= 65536) {
      const buf = await resp.arrayBuffer();
      return new Uint8Array(buf.slice(0, maxBytes));
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Single-step fast reachability check and format sniffer using Range GET.
 * Skips HEAD requests (many CDNs hang on or reject HEAD) and caches the
 * detected StreamContentType so playback starts immediately without probing.
 */
export async function probeStreamReachable(
  url: string,
  headers?: Record<string, string>,
  timeoutMs = 1500
): Promise<StreamProbeResult> {
  if (!url || !/^https?:\/\//i.test(url)) return "dead";
  const mergedHeaders = buildStreamHeaders(url, false, headers);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const getResp = await fetch(url, {
      method: "GET",
      headers: { ...mergedHeaders, Range: "bytes=0-511" },
      signal: controller.signal
    });
    if (getResp.status >= 200 && getResp.status < 400) {
      const ct = getResp.headers.get("content-type");
      let detected = detectStreamContentTypeFromResponse(ct, null);
      if (!detected) {
        const bytes = await readFirstBytes(getResp);
        detected = detectStreamContentTypeFromResponse(ct, bytes);
      } else if (getResp.body && typeof getResp.body.cancel === "function") {
        void getResp.body.cancel().catch(() => {});
      }
      if (detected) {
        cacheStreamContentType(url, detected);
      }
      return "working";
    }
    if (getResp.status === 404 || getResp.status === 410) return "dead";
    return "unknown";
  } catch {
    return "unknown";
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Quickly identifies an ambiguous ("auto") stream URL's exact container format
 * via in-memory cache or a single Range GET before handing it to ExoPlayer.
 */
export async function sniffStreamContentType(
  url: string,
  headers?: Record<string, string>,
  timeoutMs = 1200
): Promise<StreamContentType> {
  const cached = getCachedStreamContentType(url);
  if (cached) return cached;
  if (!url || !/^https?:\/\//i.test(url)) return "auto";

  const mergedHeaders = buildStreamHeaders(url, false, headers);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      method: "GET",
      headers: { ...mergedHeaders, Range: "bytes=0-511" },
      signal: controller.signal
    });
    if (resp.status >= 200 && resp.status < 400) {
      const ct = resp.headers.get("content-type");
      let detected = detectStreamContentTypeFromResponse(ct, null);
      if (!detected) {
        const bytes = await readFirstBytes(resp);
        detected = detectStreamContentTypeFromResponse(ct, bytes);
      } else if (resp.body && typeof resp.body.cancel === "function") {
        void resp.body.cancel().catch(() => {});
      }
      if (detected) {
        cacheStreamContentType(url, detected);
        return detected;
      }
    }
    return "auto";
  } catch {
    return "auto";
  } finally {
    clearTimeout(timer);
  }
}
