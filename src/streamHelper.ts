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
 * Infers the most likely ExoPlayer/expo-video ContentType from URL patterns
 * and optional CloudStream ExtractorLink hints (isM3u8).
 */
export function inferInitialContentType(
  url: string,
  isM3u8Hint?: boolean
): StreamContentType {
  if (isM3u8Hint) return "hls";
  const lower = url.toLowerCase();
  if (
    /\.m3u8(?:$|[?#&])/.test(lower) ||
    /\/hls\b|\/m3u8\b|master\.txt|chunklist|playlist\.m3u|mono\.m3u/.test(lower)
  ) {
    return "hls";
  }
  if (/\.mpd(?:$|[?#&])|\/dash\b|manifest\.mpd/.test(lower)) {
    return "dash";
  }
  if (/\.ism(?:l)?\/manifest/.test(lower)) {
    return "smoothStreaming";
  }
  if (/\.(?:mp4|mkv|webm|mov|avi|flv|m4v|3gp)(?:$|[?#&])/.test(lower)) {
    return "progressive";
  }
  return "auto";
}

/**
 * Returns the ordered fallback ContentTypes to probe automatically when
 * ExoPlayer throws "None of the available extractors" / "Source error".
 * This lets streams disguised with odd extensions (.txt, .jpg, .php, none) play.
 */
export function getFallbackContentTypes(
  initial: StreamContentType
): StreamContentType[] {
  const candidates: StreamContentType[] =
    initial === "hls"
      ? ["progressive", "dash", "auto"]
      : initial === "dash"
        ? ["hls", "progressive", "auto"]
        : initial === "progressive"
          ? ["hls", "dash", "auto"]
          : ["hls", "dash", "progressive"];
  return candidates.filter(c => c !== initial);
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

/**
 * Ranks extracted playback sources so the most reliable & highest-quality
 * stream (HLS / direct MP4 with 1080p/720p/4K) is attempted first.
 */
export function rankSourcesForPlayback<
  T extends { url: string; isM3u8?: boolean; quality?: string }
>(sources: T[]): T[] {
  const score = (s: T): number => {
    let total = 0;
    const lower = (s.url || "").toLowerCase();
    if (s.isM3u8 || /\.m3u8(?:$|[?#&])/.test(lower)) total += 50;
    else if (/\.(?:mp4|mkv|webm)(?:$|[?#&])/.test(lower)) total += 40;
    else if (/\.mpd(?:$|[?#&])/.test(lower)) total += 30;
    else total += 10;

    if (lower.startsWith("https://")) total += 5;

    const q = (s.quality || "").toLowerCase();
    if (q.includes("2160") || q.includes("4k")) total += 20;
    else if (q.includes("1080")) total += 18;
    else if (q.includes("720")) total += 14;
    else if (q.includes("480")) total += 10;
    else if (q.includes("360")) total += 6;

    return total;
  };

  return [...sources].sort((a, b) => score(b) - score(a));
}
