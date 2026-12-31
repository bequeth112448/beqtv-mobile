export type StreamContentType =
  | "auto"
  | "progressive"
  | "hls"
  | "dash"
  | "smoothStreaming";

const DEFAULT_CHROME_UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";

const DEFAULT_VLC_UA = "VLC/3.0.18 LibVLC/3.0.18";

export function isUnsupportedProtocolUrl(url: string): string | null {
  const trimmed = (url || "").trim();
  const lower = trimmed.toLowerCase();
  if (!lower) return "Boş URL";
  if (/^rtmps?:\/\//.test(lower)) return "RTMP";
  if (/^rtsp:\/\//.test(lower)) return "RTSP";
  if (/^mmsh?:\/\//.test(lower)) return "MMS";
  if (/^magnet:/.test(lower)) return "Torrent/Magnet";
  if (/^(?:ftp|javascript|data|blob|file):/.test(lower)) return "Desteklenmeyen";
  if (!/^https?:\/\//.test(lower)) return "Desteklenmeyen";
  const pathOnly = lower.split(/[?#]/)[0];
  if (/\.(?:torrent|rar|zip|7z|tar|gz|iso|apk|exe|dmg|pdf)(?:$)/.test(pathOnly)) {
    return "Arşiv/Dosya";
  }
  if (/\.(?:srt|vtt|ass|ssa|sub|idx)(?:$)/.test(pathOnly)) {
    return "Altyazı";
  }
  if (/\.(?:jpg|jpeg|png|webp|gif|svg|avif|ico|bmp|css|js|json)(?:$)/.test(pathOnly)) {
    return "Desteklenmeyen";
  }
  if (/\.(?:html?|xhtml)(?:$)/.test(pathOnly)) {
    return "Web Sayfası";
  }
  return null;
}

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

  // Dosya uzantısı klasör adından önce gelir: /hls/film.mp4 bir HLS listesi değildir.
  const path = lower.split(/[?#]/)[0];
  const hasFormatParam = /[?&](?:type|format|output|ext|fmt|mode)=(?:m3u8|hls|dash)\b/.test(lower);
  if (!hasFormatParam && /\.(?:mp4|mkv|webm|mov|avi|m4v)$/.test(path)) {
    return "progressive";
  }

  if (
    /\.(?:m3u8|m3u|hls)(?:$|[?#&/_])/.test(lower) ||
    /\/hls\b|\/m3u8\b|master\.txt|chunklist|playlist\.m3u|mono\.m3u|index\.m3u|manifest\.m3u8|master\.m3u8/.test(lower) ||
    /\/vavo\.php(?:$|[?#&])|vavoo\./.test(lower) ||
    /[?&](?:type|format|output|ext|fmt|mode)=(?:m3u8|hls)\b/.test(lower)
  ) {
    return "hls";
  }
  if (
    /\.mpd(?:$|[?#&/_])|\/dash\b|manifest\.mpd/.test(lower) ||
    /[?&](?:type|format|output|ext|fmt|mode)=dash\b/.test(lower)
  ) {
    return "dash";
  }
  if (/\.ism(?:l)?\/manifest|\.ismc(?:$|[?#&])|smoothstreaming/.test(lower)) {
    return "smoothStreaming";
  }
  if (
    /\.(?:mp4|mkv|webm|mov|avi|flv|m4v|3gp|ts|m2ts|mts|mpg|mpeg|wmv|ogv|ogg|f4v|mp3|aac|m4a)(?:$|[?#&])/.test(
      lower
    ) ||
    /[?&](?:type|format|output|ext|fmt|mode)=(?:mp4|mkv|ts|mpegts|webm|flv|avi|mov)\b/.test(lower)
  ) {
    return "progressive";
  }
  return "auto";
}

const MAX_CONTENT_TYPE_CACHE = 300;
const contentTypeCache = new Map<string, StreamContentType>();

function getEndpointPatternKey(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (!parsed.pathname || parsed.pathname === "/") return null;
    return `ep:${parsed.origin}${parsed.pathname}`.toLowerCase();
  } catch {
    return null;
  }
}

export function getCachedStreamContentType(url: string): StreamContentType | null {
  if (!url) return null;
  const exact = contentTypeCache.get(url);
  if (exact) return exact;
  const epKey = getEndpointPatternKey(url);
  return epKey ? contentTypeCache.get(epKey) ?? null : null;
}

export function cacheStreamContentType(url: string, type: StreamContentType): void {
  if (!url || type === "auto") return;
  if (contentTypeCache.has(url)) {
    contentTypeCache.delete(url);
  }
  contentTypeCache.set(url, type);
  const epKey = getEndpointPatternKey(url);
  if (epKey && /\.php$/i.test(epKey)) {
    if (contentTypeCache.has(epKey)) contentTypeCache.delete(epKey);
    contentTypeCache.set(epKey, type);
  }
  if (contentTypeCache.size > MAX_CONTENT_TYPE_CACHE) {
    const oldestKey = contentTypeCache.keys().next().value;
    if (oldestKey) contentTypeCache.delete(oldestKey);
  }
}

const preferredUaCache = new Map<string, "chrome" | "vlc">();

export function getCachedStreamUaMode(url: string): "chrome" | "vlc" | null {
  if (!url) return null;
  return preferredUaCache.get(url) ?? null;
}

export function cacheStreamUaMode(url: string, mode: "chrome" | "vlc"): void {
  if (!url) return;
  if (preferredUaCache.has(url)) {
    preferredUaCache.delete(url);
  }
  preferredUaCache.set(url, mode);
  if (preferredUaCache.size > MAX_CONTENT_TYPE_CACHE) {
    const oldestKey = preferredUaCache.keys().next().value;
    if (oldestKey) preferredUaCache.delete(oldestKey);
  }
}

const unplayableUrls = new Set<string>();

export function markStreamUnplayable(url: string): void {
  if (!url) return;
  if (unplayableUrls.has(url)) {
    unplayableUrls.delete(url);
  }
  unplayableUrls.add(url);
  if (unplayableUrls.size > MAX_CONTENT_TYPE_CACHE) {
    const oldest = unplayableUrls.values().next().value;
    if (oldest) unplayableUrls.delete(oldest);
  }
}

export function isStreamMarkedUnplayable(url: string): boolean {
  if (!url) return false;
  return unplayableUrls.has(url);
}

const sourceHostHealth = new Map<string, { ok: number; fail: number; lastAt: number }>();

function extractSourceHost(url?: string): string {
  if (!url) return "";
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
}

export function recordSourceHostSuccess(url?: string, now = Date.now()): void {
  const host = extractSourceHost(url);
  if (!host) return;
  const prev = sourceHostHealth.get(host) || { ok: 0, fail: 0, lastAt: now };
  sourceHostHealth.set(host, {
    ok: prev.ok + 1,
    fail: Math.max(0, prev.fail - 1),
    lastAt: now
  });
  if (sourceHostHealth.size > 160) {
    const oldest = sourceHostHealth.keys().next().value;
    if (oldest) sourceHostHealth.delete(oldest);
  }
}

export function recordSourceHostFailure(url?: string, now = Date.now()): void {
  const host = extractSourceHost(url);
  if (!host) return;
  const prev = sourceHostHealth.get(host) || { ok: 0, fail: 0, lastAt: now };
  sourceHostHealth.set(host, {
    ok: prev.ok,
    fail: prev.fail + 1,
    lastAt: now
  });
  if (sourceHostHealth.size > 160) {
    const oldest = sourceHostHealth.keys().next().value;
    if (oldest) sourceHostHealth.delete(oldest);
  }
}

export function getSourceHostReliabilityScore(url?: string): number {
  const host = extractSourceHost(url);
  if (!host) return 0;
  const rec = sourceHostHealth.get(host);
  if (!rec) return 0;
  const net = rec.ok - rec.fail * 2;
  if (rec.fail >= 3 && rec.ok === 0) return -110;
  if (net < 0) return Math.max(-90, net * 18);
  return Math.min(35, net * 8);
}

export function resetSourceHostHealth(): void {
  sourceHostHealth.clear();
}

export function isLikelyDolbyVisionSource(source: {
  url?: string;
  quality?: string;
  serverName?: string;
  subtitle?: string;
  name?: string;
}): boolean {
  const combined = `${source.quality || ""} ${source.name || ""} ${source.serverName || ""} ${source.subtitle || ""} ${source.url || ""}`;
  return /(?:^|[\s._\-\[\]()/|])(?:dolby[\s._-]*vision|dovi|dvhe|dvh1|dva1|dvav|dv)(?:$|[\s._\-\[\]()/|])/i.test(
    combined
  );
}

/**
 * Detects HTML challenge pages, embed webpages, JSON errors, images, Dolby Vision
 * streams unsupported on standard Android/TV hardware, and non-manifest plain-text responses.
 */
export function isHtmlOrInvalidStreamResponse(
  contentTypeHeader?: string | null,
  firstBytes?: Uint8Array | string | null
): boolean {
  const ct = (contentTypeHeader || "").toLowerCase();
  if (ct.includes("dolby-vision")) {
    return true;
  }
  if (
    /\b(?:text\/html|application\/xhtml|application\/json|text\/css|text\/javascript|application\/javascript|image\/|application\/pdf|application\/zip)\b/.test(
      ct
    ) &&
    !/mpegurl|dash\+xml/.test(ct)
  ) {
    return true;
  }

  let trimmed = "";
  if (typeof firstBytes === "string") {
    trimmed = firstBytes.replace(/^\uFEFF/, "").trimStart();
  } else if (firstBytes && firstBytes.length > 0) {
    const sliceLen = Math.min(firstBytes.length, 384);
    let ascii = "";
    for (let i = 0; i < sliceLen; i += 1) {
      ascii += String.fromCharCode(firstBytes[i]);
    }
    trimmed = ascii.replace(/^\uFEFF/, "").trimStart();
  }

  if (trimmed) {
    const lower = trimmed.toLowerCase();
    if (
      lower.startsWith("<!doctype html") ||
      lower.startsWith("<html") ||
      lower.startsWith("<head") ||
      lower.startsWith("<body") ||
      lower.startsWith("<script") ||
      lower.startsWith("{\"error") ||
      lower.startsWith("{\"status\":\"error") ||
      lower.startsWith("{\"message\"") ||
      lower.includes("video/dolby-vision")
    ) {
      return true;
    }
    if (
      /\btext\/plain\b/.test(ct) &&
      !/^#EXTM3U\b|^#EXT-X-/i.test(trimmed) &&
      !/^(?:<\?xml[\s\S]{0,240})?<MPD\b|<MPD\b/i.test(trimmed) &&
      !/^(?:<\?xml[\s\S]{0,240})?<SmoothStreamingMedia\b/i.test(trimmed)
    ) {
      return true;
    }
  }

  return false;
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
    if (/^#EXTM3U\b|^#EXT-X-/i.test(trimmed)) return "hls";
    if (/^(?:<\?xml[\s\S]{0,240})?<MPD\b|<MPD\b/i.test(trimmed)) return "dash";
    if (/^(?:<\?xml[\s\S]{0,240})?<SmoothStreamingMedia\b/i.test(trimmed)) {
      return "smoothStreaming";
    }
    if (/^.{4}ftyp/s.test(firstBytes)) return "progressive";
    if (/^FLV/.test(firstBytes)) return "progressive";
    if (/^RIFF.{4}AVI /s.test(firstBytes)) return "progressive";
    if (/^OggS/.test(firstBytes)) return "progressive";
  } else if (firstBytes && firstBytes.length > 0) {
    const sliceLen = Math.min(firstBytes.length, 384);
    let ascii = "";
    for (let i = 0; i < sliceLen; i += 1) {
      ascii += String.fromCharCode(firstBytes[i]);
    }
    const trimmed = ascii.replace(/^\uFEFF/, "").trimStart();
    if (/^#EXTM3U\b|^#EXT-X-/i.test(trimmed)) return "hls";
    if (/^(?:<\?xml[\s\S]{0,240})?<MPD\b|<MPD\b/i.test(trimmed)) return "dash";
    if (/^(?:<\?xml[\s\S]{0,240})?<SmoothStreamingMedia\b/i.test(trimmed)) {
      return "smoothStreaming";
    }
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
    // FLV signature: "FLV" (0x46 0x4C 0x56)
    if (
      firstBytes.length >= 3 &&
      firstBytes[0] === 0x46 &&
      firstBytes[1] === 0x4c &&
      firstBytes[2] === 0x56
    ) {
      return "progressive";
    }
    // AVI / RIFF signature: "RIFF....AVI "
    if (
      firstBytes.length >= 12 &&
      firstBytes[0] === 0x52 &&
      firstBytes[1] === 0x49 &&
      firstBytes[2] === 0x46 &&
      firstBytes[3] === 0x46 &&
      firstBytes[8] === 0x41 &&
      firstBytes[9] === 0x56 &&
      firstBytes[10] === 0x49
    ) {
      return "progressive";
    }
    // OGG signature: "OggS"
    if (
      firstBytes.length >= 4 &&
      firstBytes[0] === 0x4f &&
      firstBytes[1] === 0x67 &&
      firstBytes[2] === 0x67 &&
      firstBytes[3] === 0x53
    ) {
      return "progressive";
    }
    // MPEG-TS sync byte: 0x47 (confirm at +188 when buffer is long enough to avoid text false positives)
    if (
      firstBytes[0] === 0x47 &&
      (firstBytes.length < 189 || firstBytes[188] === 0x47)
    ) {
      return "progressive";
    }
  }

  if (/\b(?:video\/|mp4|matroska|webm|mp2t|x-flv|quicktime|x-msvideo|3gpp|ogg)\b/.test(ct)) {
    return "progressive";
  }

  return null;
}

/**
 * Provides an ordered fallback chain across all ExoPlayer container types so
 * disguised or mis-tagged streams (HLS, MP4/TS/MKV, DASH, SmoothStreaming)
 * recover automatically instead of failing immediately.
 */
export function getFallbackContentTypes(
  initial: StreamContentType
): StreamContentType[] {
  switch (initial) {
    case "auto":
      return ["hls", "progressive", "dash"];
    case "hls":
      return ["progressive", "dash", "auto"];
    case "progressive":
      return ["hls", "dash", "auto"];
    case "dash":
      return ["hls", "progressive", "auto"];
    case "smoothStreaming":
      return ["dash", "hls", "progressive", "auto"];
    default:
      return ["hls", "progressive", "dash"];
  }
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
  return /none of the available extractors|unrecognizedinputformat|source error|could read the stream|parsingexception|invalid content|playliststuck|malformed|unexpected|format|container|extractor|playlist|mpd|manifest|mediacodec|decoder|playback exception/i.test(
    message
  );
}

export function isHardNotFoundError(message: string): boolean {
  if (!message) return false;
  return /\b(?:404|410)\b|not found|unknownhost|failed to connect|econnrefused|network is unreachable|no address associated/i.test(
    message
  );
}

export function isUserAgentBlockedError(message: string): boolean {
  if (!message) return false;
  return /\b(?:401|403|406|451)\b|forbidden|unauthorized|access denied|response code:\s*40[136]/i.test(
    message
  );
}

/**
 * Identifies hardware decoder / codec errors (e.g. Dolby Vision, 10-bit HEVC, DTS, TrueHD)
 * where retrying container formats (HLS/DASH/MP4) or User-Agent can never succeed.
 */
export function isCodecUnsupportedError(message: string): boolean {
  if (!message) return false;
  return /mediacodecvideorenderer|mediacodecaudiorenderer|dolby[\s_-]*vision|dvhe|dvh1|dva1|dvav|no_supported_decoder|no_exceeds_capabilities|exceeds capabilities|decoder init failed|decoder_init|querying decoders|error_code_decoder/i.test(
    message
  );
}

export function formatPlaybackErrorMessage(errMsg: string): string {
  const raw = (errMsg || "").trim();
  if (!raw) {
    return "Yayın açılamadı. Başka bir kaynak seçmeyi deneyebilirsin.";
  }
  if (/dolby[\s_-]*vision|dvhe|dvh1/i.test(raw)) {
    return "Bu cihaz Dolby Vision video biçimini desteklemiyor. Çalışan başka bir kaynak bulunamadı.";
  }
  if (isCodecUnsupportedError(raw)) {
    return "Bu cihaz bu kaynağın video/ses kodeğini desteklemiyor. Çalışan başka bir kaynak bulunamadı.";
  }
  if (isHardNotFoundError(raw)) {
    return "Kaynak bağlantısı bulunamadı veya kaldırılmış.";
  }
  if (isUserAgentBlockedError(raw)) {
    return "Kaynak erişime kapalı (403/401).";
  }
  return raw;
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
 * - Uses Chrome UA for VOD, HTTPS HLS, and embeds with Referer (CDNs often block VLC UA);
 *   uses VLC UA only for raw non-HLS Live IPTV streams.
 * - Supports optional forceUserAgentMode ("chrome" | "vlc") for 403/401 retry fallback.
 * - Automatically attaches Origin derived from Referer when Origin is absent.
 */
export function buildStreamHeaders(
  url: string,
  isLive: boolean,
  rawHeaders?: Record<string, string>,
  forceUserAgentMode?: "chrome" | "vlc"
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
  const effectiveUaMode = forceUserAgentMode ?? getCachedStreamUaMode(url) ?? undefined;
  if (effectiveUaMode) {
    for (const key of Object.keys(merged)) {
      if (key.toLowerCase() === "user-agent") delete merged[key];
    }
    merged["User-Agent"] =
      effectiveUaMode === "chrome" ? DEFAULT_CHROME_UA : DEFAULT_VLC_UA;
  } else if (!getHeaderValueInsensitive(merged, "user-agent")) {
    const inferred = inferInitialContentType(url);
    const preferChrome = !isLive || Boolean(referer) || inferred === "hls" || inferred === "dash";
    merged["User-Agent"] = preferChrome ? DEFAULT_CHROME_UA : DEFAULT_VLC_UA;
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

export function isLikelyPromoSourceLabel(source: {
  url?: string;
  quality?: string;
  serverName?: string;
  subtitle?: string;
  name?: string;
}): boolean {
  const metaText = `${source.quality || ""} ${source.name || ""} ${source.serverName || ""}`;
  const lowerUrl = (source.url || "").toLowerCase().split("?")[0];
  const combined = `${metaText} ${lowerUrl}`
    .replace(/\u0130/g, "i")
    .replace(/\u0131/g, "i")
    .toLowerCase()
    .replace(/\u015f/g, "s")
    .replace(/\u011f/g, "g")
    .replace(/\u00fc/g, "u")
    .replace(/\u00f6/g, "o")
    .replace(/\u00e7/g, "c");
  return /(?:^|[\s._\-\[\]()/|])(?:fragman|trailer|teaser|tanitim|paywall|satinal|satin[\s._-]*al|odeme|uyelik|vip[\s._-]*(?:uyari|only|bilgi|paket)|demo[\s._-]*video|sample[\s._-]*video|promo[\s._-]*clip|reklam[\s._-]*video)(?:$|[\s._\-\[\]()/|])/.test(
    combined
  );
}

/**
 * Sums #EXTINF durations for a complete (non-master) VOD HLS media playlist.
 * Returns null for master playlists, incomplete playlists, or non-HLS payloads.
 */
export function parseShortHlsVodDurationSec(
  firstBytes?: Uint8Array | string | null
): number | null {
  if (!firstBytes) return null;
  let text = "";
  if (typeof firstBytes === "string") {
    text = firstBytes;
  } else {
    const sliceLen = Math.min(firstBytes.length, 4096);
    for (let i = 0; i < sliceLen; i += 1) {
      text += String.fromCharCode(firstBytes[i]);
    }
  }
  const trimmed = text.replace(/^\uFEFF/, "").trimStart();
  if (!/^#EXTM3U\b/i.test(trimmed)) return null;
  if (/#EXT-X-STREAM-INF/i.test(trimmed)) return null;
  if (!/#EXT-X-ENDLIST\b/i.test(trimmed)) return null;
  let total = 0;
  let hits = 0;
  const re = /#EXTINF:\s*([\d.]+)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(trimmed)) !== null) {
    const val = Number.parseFloat(m[1]);
    if (Number.isFinite(val) && val > 0) {
      total += val;
      hits += 1;
    }
  }
  return hits > 0 ? total : null;
}

export type PromoClipCheckContext = {
  isPortrait?: boolean;
  hasExplicitPromoLabel?: boolean;
  isSingleSource?: boolean;
  title?: string;
  sourceLabel?: string;
};

function isLikelyShortFormTitleOrLabel(text: string): boolean {
  if (!text) return false;
  const norm = text
    .replace(/\u0130/g, "i")
    .replace(/\u0131/g, "i")
    .toLowerCase()
    .replace(/\u015f/g, "s")
    .replace(/\u011f/g, "g")
    .replace(/\u00fc/g, "u")
    .replace(/\u00f6/g, "o")
    .replace(/\u00e7/g, "c");
  return /(?:^|[\s._\-\[\]()/|])(?:shorts?|reels?|tiktok|vertical|dikey|mikro[\s._-]*dizi|mini[\s._-]*dizi|kisa[\s._-]*dizi|kisa[\s._-]*film|short[\s._-]*drama|dramabox|reelshort|shortmax|kalostv|moboreels|clip|klip)(?:$|[\s._\-\[\]()/|])/.test(
    norm
  );
}

/**
 * Returns true only when a reported VOD duration strongly indicates a fake
 * paywall/promo placeholder clip instead of legitimate vertical/shorts drama content.
 */
export function isLikelyPromoClipDuration(
  durationSeconds: number,
  isEpisode: boolean,
  context?: PromoClipCheckContext
): boolean {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) return false;
  if (context?.hasExplicitPromoLabel && durationSeconds <= 180) {
    return true;
  }
  // Vertical videos (9:16 shorts/dramas) and explicitly short-form titles must NEVER be auto-skipped
  if (context?.isPortrait) return false;
  if (isLikelyShortFormTitleOrLabel(`${context?.title || ""} ${context?.sourceLabel || ""}`)) {
    return false;
  }
  // Never block playback if there is no alternative source available
  if (context?.isSingleSource) return false;
  // Short episodes (e.g. 30–110s drama shorts) must not be killed purely by duration;
  // only flag ultra-short <= 25s non-portrait clips when another source exists.
  if (isEpisode) {
    return durationSeconds <= 25;
  }
  // Landscape full movies <= 45s with an alternative source are almost certainly paywall/promo stubs
  return durationSeconds <= 45;
}

export type VideoLangPref = "all" | "tr" | "en";

const STRICT_FOREIGN_LANG_CODES = new Set([
  "de",
  "es",
  "fr",
  "it",
  "ru",
  "pt",
  "ar",
  "hi",
  "id",
  "pl",
  "vi",
  "ko",
  "ja",
  "zh",
  "fa",
  "ur",
  "ta",
  "te",
  "th",
  "nl",
  "cs",
  "ro",
  "hu",
  "uk",
  "sv",
  "no",
  "da",
  "fi",
  "el",
  "he"
]);

const TURKISH_PLUGIN_NAME_RE =
  /(?:turkish|t[üu]rk[çc]e|\btr\b|dizipal|dizibox|dizigom|sezonlukdizi|yabancidizi|hdfilm|filmcehennem|fullhdfilm|filmmodu|webteizle|sinemacx|selcuk|rectv|inattv|exxen|tabii|gain|blutv)/i;

function getPluginLangCodes(entry: {
  language?: string;
  name?: string;
}): string[] {
  const raw = (entry.language || "").toLowerCase().trim();
  const codes = new Set<string>();
  if (raw) {
    for (const part of raw.split(/[,;|]+/)) {
      const cleaned = part.trim();
      if (!cleaned) continue;
      const base = cleaned.split(/[-_\s/]/)[0];
      if (base) codes.add(base);
    }
  }
  if (codes.size === 0) {
    const name = (entry.name || "").toLowerCase();
    if (TURKISH_PLUGIN_NAME_RE.test(name)) codes.add("tr");
    else if (/\b(?:english|ingilizce|eng)\b/i.test(name)) codes.add("en");
  }
  return Array.from(codes);
}

export function isStrictlyForeignLanguageCode(code: string): boolean {
  return Boolean(code) && STRICT_FOREIGN_LANG_CODES.has(code);
}

export function isExactPreferredPlugin(
  entry: { language?: string; name?: string },
  pref: VideoLangPref = "all"
): boolean {
  if (pref === "all") return true;
  const codes = getPluginLangCodes(entry);
  if (pref === "tr") {
    return codes.includes("tr") || codes.includes("tur");
  }
  return codes.includes("en") || codes.includes("eng");
}

/**
 * Scores how well a plugin matches the user's preferred video language.
 */
export function scorePluginVideoLanguage(
  entry: { language?: string; name?: string },
  pref: VideoLangPref = "all"
): number {
  if (pref === "all") return 0;
  const codes = getPluginLangCodes(entry);
  if (codes.length === 0) return 0;
  const isMulti = codes.some(
    c => c === "multi" || c === "all" || c === "intl" || c === "und"
  );
  const hasTr = codes.includes("tr") || codes.includes("tur");
  const hasEn = codes.includes("en") || codes.includes("eng");
  const hasForeign = codes.some(isStrictlyForeignLanguageCode);

  if (pref === "tr") {
    if (hasTr) return 120;
    if (isMulti) return 20;
    if (hasEn) return -80;
    if (hasForeign) return -140;
    return -40;
  }
  // pref === "en"
  if (hasEn) return 120;
  if (isMulti) return 20;
  if (hasTr) return -80;
  if (hasForeign) return -140;
  return -40;
}

/**
 * Strict plugin language eligibility check:
 * - "all": allow every plugin
 * - "tr": allow TR and multi/neutral plugins; exclude EN-only and foreign-only plugins
 * - "en": allow EN and multi/neutral plugins; exclude TR-only and foreign-only plugins
 */
export function shouldIncludePluginForVideoLang(
  entry: { language?: string; name?: string },
  pref: VideoLangPref = "all"
): boolean {
  if (pref === "all") return true;
  const codes = getPluginLangCodes(entry);
  if (codes.length === 0) return true;
  if (codes.some(c => c === "multi" || c === "all" || c === "intl" || c === "und")) {
    return true;
  }
  if (pref === "tr") {
    return codes.includes("tr") || codes.includes("tur");
  }
  return codes.includes("en") || codes.includes("eng");
}

/**
 * Scores a playback source against the user's preferred video language using
 * explicit stream labels (Dual, Türkçe Dublaj, Altyazılı, English/Original, foreign labels)
 * with fallback to pluginLanguage when stream labels carry no language cue.
 */
export function scoreSourceVideoLanguage(
  s: {
    url?: string;
    quality?: string;
    serverName?: string;
    subtitle?: string;
    source?: string;
    name?: string;
    pluginLanguage?: string;
  },
  pref: VideoLangPref = "all"
): number {
  if (pref === "all") return 0;

  const label = [s.name, s.serverName, s.subtitle, s.source, s.quality]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  const urlLower = (s.url || "").toLowerCase();

  const hasDual =
    /(?:^|[\s•|\-_([/])(?:dual|dual[\s\-_]?audio|multi[\s\-_]?audio|cift[\s\-_]?ses|çift[\s\-_]?ses|tr[\s+/&\-]+en|en[\s+/&\-]+tr)(?:$|[\s•|\-_)\]/])/i.test(
      label
    );
  const hasTrDub =
    /(?:t[üu]rk[çc]e\s*dublaj|tr\s*dublaj|\bdublaj\b|\bdubbed\s*tr\b|\bturkish\s*dub\b)/i.test(
      label
    );
  const hasTrSub =
    /(?:t[üu]rk[çc]e\s*altyaz|tr\s*altyaz|\baltyaz[iİıI]l[iİıI]\b|\baltyaz[iİıI]\b|\bturkish\s*sub\b|\btr\s*sub\b)/i.test(
      label
    );
  const hasTrGeneric =
    /(?:t[üu]rk[çc]e|turkish|\byerli\b)/i.test(label) ||
    /(?:^|[\s•|\-_([/])(?:tr|tur)(?:$|[\s•|\-_)\]/])/i.test(label) ||
    /(?:[?&_/-]lang=tr\b|[/_-]tr[/_-])/i.test(urlLower);

  const hasEn =
    /(?:english|ingilizce|original|orijinal)/i.test(label) ||
    /(?:^|[\s•|\-_([/])(?:en|eng|en[\s\-_]?dub|en[\s\-_]?audio|raw)(?:$|[\s•|\-_)\]/])/i.test(
      label
    ) ||
    /(?:[?&_/-]lang=en\b|[/_-]eng?[/_-])/i.test(urlLower);

  const hasForeign =
    /(?:hindi|bollywood|espa[ñn]ol|latino|castellano|deutsch|german|fran[çc]ais|french|italiano|russian|рус|arabic|عرب|portugu[êe]s|brazilian|indonesian|vietnamese|polish|tagalog|\b(?:hin|esp|deu|ger|fra|fre|ita|rus|ara|por)\b)/i.test(
      label
    );

  if (hasDual) return 95;

  if (pref === "tr") {
    if (hasTrDub) return 110;
    if (hasTrSub) return 95;
    if (hasTrGeneric) return 85;
    if (hasForeign) return -150;
    if (hasEn) return -90;
  } else {
    // pref === "en"
    if (hasEn) return 110;
    if (hasTrSub && !hasTrDub) return 45; // TR-subtitled foreign media usually keeps original English audio
    if (hasTrDub) return -95;
    if (hasTrGeneric && !hasEn) return -80;
    if (hasForeign) return -150;
  }

  // Fallback to declared plugin language when stream text carries no explicit language cue
  const pluginCodes = getPluginLangCodes({ language: s.pluginLanguage });
  const hasTrPlug = pluginCodes.includes("tr") || pluginCodes.includes("tur");
  const hasEnPlug = pluginCodes.includes("en") || pluginCodes.includes("eng");
  if (pref === "tr") {
    if (hasTrPlug) return 60;
    if (hasEnPlug) return -55;
  } else {
    if (hasEnPlug) return 60;
    if (hasTrPlug) return -55;
  }
  if (pluginCodes.some(isStrictlyForeignLanguageCode)) {
    return -110;
  }
  return 0;
}

export function isStrictlyWrongVideoLangSource(
  s: {
    url?: string;
    quality?: string;
    serverName?: string;
    subtitle?: string;
    source?: string;
    name?: string;
    pluginLanguage?: string;
  },
  pref: VideoLangPref = "all"
): boolean {
  if (pref === "all") return false;
  return scoreSourceVideoLanguage(s, pref) < 0;
}

/**
 * Drops opposite-language and foreign streams whenever at least one
 * preferred-language stream is available, preventing English/foreign clutter
 * without ever breaking playback when only fallback sources exist.
 */
export function filterSourcesByVideoLang<
  T extends {
    url?: string;
    quality?: string;
    serverName?: string;
    subtitle?: string;
    source?: string;
    name?: string;
    pluginLanguage?: string;
  }
>(sources: T[], pref: VideoLangPref = "all"): T[] {
  if (pref === "all" || sources.length <= 1) return sources;
  const preferred = sources.filter(s => scoreSourceVideoLanguage(s, pref) > 0);
  if (preferred.length === 0) return sources;
  const hasExplicit = preferred.some(s => scoreSourceVideoLanguage(s, pref) >= 85);
  const kept = sources.filter(s => {
    const sc = scoreSourceVideoLanguage(s, pref);
    if (sc < 0) return false;
    if (hasExplicit && sc === 0) return false;
    return true;
  });
  return kept.length > 0 ? kept : preferred;
}

/**
 * Matches an expo-video AudioTrack against the user's preferred video language.
 */
export function matchesAudioTrackVideoLang(
  track: { language?: string; label?: string; name?: string },
  pref: VideoLangPref = "all"
): boolean {
  if (pref === "all") return false;
  const lang = (track.language || "").toLowerCase().trim();
  const meta = `${track.label || ""} ${track.name || ""}`.toLowerCase();
  if (pref === "tr") {
    return (
      lang === "tr" ||
      lang === "tur" ||
      lang.startsWith("tr-") ||
      lang.startsWith("tr_") ||
      /t[üu]rk|turkish/i.test(meta)
    );
  }
  return (
    lang === "en" ||
    lang === "eng" ||
    lang.startsWith("en-") ||
    lang.startsWith("en_") ||
    /english|ingiliz|original|orijinal/i.test(meta)
  );
}

/**
 * Ranks extracted playback sources so the user's preferred video language,
 * highest true quality (4K / 1440p / 1080p), and most reliable stream format
 * are attempted first, hiding wrong-language sources when preferred ones exist.
 */
export function rankSourcesForPlayback<
  T extends {
    url: string;
    isM3u8?: boolean;
    quality?: string;
    serverName?: string;
    subtitle?: string;
    source?: string;
    name?: string;
    pluginLanguage?: string;
  }
>(sources: T[], preferredVideoLang: VideoLangPref = "all"): T[] {
  const score = (s: T): number => {
    let total = 0;
    const lower = (s.url || "").toLowerCase();
    const res = getSourceQualityScore(s);

    // Resolution carries primary quality weight within the same language tier
    if (res >= 2160) total += 100;
    else if (res >= 1440) total += 85;
    else if (res >= 1080) total += 75;
    else if (res >= 720) total += 52;
    else if (res >= 480) total += 28;
    else if (res >= 360) total += 12;
    else if (res > 0) total += 5;
    else total += 40; // unknown quality (often adaptive master playlist)

    // User's preferred video language takes priority over raw resolution when explicitly tagged
    total += scoreSourceVideoLanguage(s, preferredVideoLang);

    if (s.isM3u8 || /\.m3u8(?:$|[?#&])/.test(lower)) total += 18;
    else if (/\.(?:mp4|webm)(?:$|[?#&])/.test(lower)) total += 14;
    else if (/\.mpd(?:$|[?#&])/.test(lower)) total += 10;
    else if (/\.mkv(?:$|[?#&])/.test(lower)) total += 6;

    // Heavily demote Dolby Vision sources that fail MediaCodec on standard Android phones/TVs
    if (isLikelyDolbyVisionSource(s)) {
      total -= 120;
    }

    // Heavily demote explicit promo/trailer/paywall placeholder labels
    if (isLikelyPromoSourceLabel(s)) {
      total -= 140;
    }

    // Demote legacy containers that ExoPlayer/Android TV commonly fails to decode
    if (/\.(?:avi|wmv|flv|f4v|ogv|rmvb|asf)(?:$|[?#&])/.test(lower)) {
      total -= 45;
    }

    if (lower.startsWith("https://")) total += 4;
    total += getSourceHostReliabilityScore(s.url);

    return total;
  };

  const filtered = filterSourcesByVideoLang(sources, preferredVideoLang);
  return [...filtered].sort((a, b) => score(b) - score(a));
}

export type PreferredSourceRef = {
  url?: string;
  pluginId?: string;
  pluginName?: string;
  serverName?: string;
  subtitle?: string;
};

function normalizeSourceToken(raw?: string): string {
  if (!raw) return "";
  // Strip leading provider prefix like "Dizipal · VidMoly" or "Dizipal • VidMoly"
  const parts = raw.split(/\s*[·•|]\s*/).filter(Boolean);
  const tail = parts.length > 1 ? parts[parts.length - 1] : raw;
  return tail
    .toLocaleLowerCase("tr-TR")
    .replace(/\(\s*\d{3,4}p\s*\)|\(\s*4k\s*\)|\(\s*uhd\s*\)/gi, "")
    .replace(/\b(?:4k|uhd|fhd|hd|sd|1080p|720p|480p|360p|kaynak|server)\b/gi, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function matchesPreferredSourceServer(
  candidate: {
    pluginId?: string;
    pluginName?: string;
    serverName?: string;
    subtitle?: string;
    source?: string;
    name?: string;
  },
  preferred?: PreferredSourceRef | null
): boolean {
  if (!preferred) return false;
  const prefServer = (preferred.serverName || "").trim().toLocaleLowerCase("tr-TR");
  const candServer = (candidate.serverName || candidate.name || candidate.source || "")
    .trim()
    .toLocaleLowerCase("tr-TR");
  if (prefServer && candServer && prefServer === candServer) return true;

  const prefToken = normalizeSourceToken(preferred.serverName || preferred.subtitle);
  const candToken = normalizeSourceToken(
    candidate.serverName || candidate.name || candidate.source || candidate.subtitle
  );
  if (prefToken.length >= 2 && candToken.length >= 2) {
    if (prefToken === candToken) return true;
    if (
      (prefToken.length >= 4 && candToken.includes(prefToken)) ||
      (candToken.length >= 4 && prefToken.includes(candToken))
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Moves sources matching the user's currently watched provider/server (or exact URL)
 * to the front while preserving the relative order of all fallback backups behind them.
 */
export function prioritizePreferredSource<
  T extends {
    url?: string;
    pluginId?: string;
    pluginName?: string;
    serverName?: string;
    subtitle?: string;
    source?: string;
    name?: string;
  }
>(sources: T[], preferred?: PreferredSourceRef | null): T[] {
  if (!preferred || sources.length <= 1) return sources;
  const prefUrl = (preferred.url || "").trim();
  const prefPluginId = (preferred.pluginId || "").trim();
  const prefBasePluginId = prefPluginId ? prefPluginId.split("::")[0] : "";
  const prefPluginName = (preferred.pluginName || "").trim().toLocaleLowerCase("tr-TR");

  const matchScore = (cand: T): number => {
    if (prefUrl && cand.url && cand.url === prefUrl) return 100;
    const candPluginId = (cand.pluginId || "").trim();
    const candBasePluginId = candPluginId ? candPluginId.split("::")[0] : "";
    const samePlugin =
      (Boolean(prefPluginId) && candPluginId === prefPluginId) ||
      (Boolean(prefBasePluginId) && candBasePluginId === prefBasePluginId) ||
      (Boolean(prefPluginName) &&
        (cand.pluginName || "").trim().toLocaleLowerCase("tr-TR") === prefPluginName);
    const sameServer = matchesPreferredSourceServer(cand, preferred);

    if (samePlugin && sameServer) return 80;
    if (samePlugin) return 50;
    if (sameServer) return 30;
    return 0;
  };

  let anyMatch = false;
  const scored = sources.map((item, idx) => {
    const score = matchScore(item);
    if (score > 0) anyMatch = true;
    return { item, idx, score };
  });
  if (!anyMatch) return sources;
  scored.sort((a, b) => b.score - a.score || a.idx - b.idx);
  return scored.map(entry => entry.item);
}

export type StreamProbeResult = "working" | "unknown" | "blocked" | "dead";

async function readFirstBytes(resp: Response, maxBytes = 512): Promise<Uint8Array | null> {
  try {
    if (resp.body && typeof resp.body.getReader === "function") {
      const reader = resp.body.getReader();
      try {
        const chunks: Uint8Array[] = [];
        let total = 0;
        while (total < maxBytes) {
          const result = await reader.read();
          if (result.done || !result.value || result.value.length === 0) break;
          chunks.push(result.value);
          total += result.value.length;
        }
        void reader.cancel().catch(() => {});
        if (total === 0) return null;
        if (chunks.length === 1) return chunks[0].slice(0, maxBytes);
        const merged = new Uint8Array(Math.min(total, maxBytes));
        let offset = 0;
        for (const chunk of chunks) {
          const take = Math.min(chunk.length, merged.length - offset);
          if (take <= 0) break;
          merged.set(chunk.subarray(0, take), offset);
          offset += take;
        }
        return merged;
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
 * Definite 404/410 and non-media/Dolby-Vision HTTP 200 payloads are marked "dead";
 * short complete HLS VOD playlists (e.g. vertical shorts/dramas) are NOT rejected by duration;
 * 401/403/406 return "ua-blocked" and 400/405/416/451/5xx/timeouts return "unknown"
 * because some CDNs reject Range GET probes in fetch() while still playing in ExoPlayer.
 */
async function probeStreamOnce(
  url: string,
  headers: Record<string, string> | undefined,
  timeoutMs: number,
  isLive: boolean,
  forceUaMode?: "chrome" | "vlc"
): Promise<StreamProbeResult | "ua-blocked"> {
  const mergedHeaders = buildStreamHeaders(url, isLive, headers, forceUaMode);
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
      if (isHtmlOrInvalidStreamResponse(ct, null)) {
        if (getResp.body && typeof getResp.body.cancel === "function") {
          void getResp.body.cancel().catch(() => {});
        }
        return "dead";
      }
      let detected = detectStreamContentTypeFromResponse(ct, null);
      if (!detected) {
        const bytes = await readFirstBytes(getResp, 512);
        if (isHtmlOrInvalidStreamResponse(ct, bytes)) {
          return "dead";
        }
        detected = detectStreamContentTypeFromResponse(ct, bytes);
      } else if (getResp.body && typeof getResp.body.cancel === "function") {
        void getResp.body.cancel().catch(() => {});
      }
      if (detected) {
        cacheStreamContentType(url, detected);
      }
      if (forceUaMode) {
        cacheStreamUaMode(url, forceUaMode);
      }
      return "working";
    }
    if (getResp.status === 401 || getResp.status === 403 || getResp.status === 406) {
      return "ua-blocked";
    }
    if (getResp.status === 404 || getResp.status === 410) {
      return "dead";
    }
    // 400/405/416/451/5xx can happen when a CDN dislikes Range GET probes or rate-limits bursts
    return "unknown";
  } catch {
    return "unknown";
  } finally {
    clearTimeout(timer);
  }
}

const WORKING_PROBE_TTL_MS = 45_000;
const DEAD_PROBE_TTL_MS = 45_000;
const probeVerdictCache = new Map<
  string,
  { status: "working" | "dead"; expiresAt: number }
>();

export function clearStreamProbeCache(url?: string): void {
  if (url) {
    probeVerdictCache.delete(url);
  } else {
    probeVerdictCache.clear();
  }
}

function getCachedProbeVerdict(url: string): "working" | "dead" | null {
  const entry = probeVerdictCache.get(url);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    probeVerdictCache.delete(url);
    return null;
  }
  return entry.status;
}

function cacheProbeVerdict(url: string, status: "working" | "dead"): void {
  if (!url) return;
  if (probeVerdictCache.has(url)) {
    probeVerdictCache.delete(url);
  }
  probeVerdictCache.set(url, {
    status,
    expiresAt: Date.now() + (status === "working" ? WORKING_PROBE_TTL_MS : DEAD_PROBE_TTL_MS)
  });
  if (probeVerdictCache.size > MAX_CONTENT_TYPE_CACHE) {
    const oldestKey = probeVerdictCache.keys().next().value;
    if (oldestKey) probeVerdictCache.delete(oldestKey);
  }
}

export async function probeStreamReachable(
  url: string,
  headers?: Record<string, string>,
  timeoutMs = 2400,
  isLive = false,
  skipCache = false
): Promise<StreamProbeResult> {
  if (isUnsupportedProtocolUrl(url) || isStreamMarkedUnplayable(url)) return "dead";
  if (!skipCache) {
    const cachedVerdict = getCachedProbeVerdict(url);
    if (cachedVerdict) return cachedVerdict;
  }
  const first = await probeStreamOnce(url, headers, timeoutMs, isLive);
  if (first !== "ua-blocked") {
    if (first === "working" || first === "dead") {
      cacheProbeVerdict(url, first);
    }
    return first;
  }

  const hasCustomUa = Boolean(headers && getHeaderValueInsensitive(headers, "user-agent"));
  if (hasCustomUa) {
    // Do NOT cache 401/403/406 as hard dead; ExoPlayer may still succeed with native DataSource
    return "blocked";
  }

  const inferred = inferInitialContentType(url);
  const referer = headers ? getHeaderValueInsensitive(headers, "referer") : undefined;
  const wasChrome = !isLive || Boolean(referer) || inferred === "hls" || inferred === "dash";
  const altUa: "chrome" | "vlc" = wasChrome ? "vlc" : "chrome";
  const second = await probeStreamOnce(
    url,
    headers,
    Math.min(timeoutMs, 1600),
    isLive,
    altUa
  );
  if (second === "working") {
    cacheProbeVerdict(url, "working");
    return "working";
  }
  if (second === "dead") {
    cacheProbeVerdict(url, "dead");
    return "dead";
  }
  return "blocked";
}

/**
 * Quickly identifies an ambiguous ("auto") stream URL's exact container format
 * via in-memory cache or a single Range GET before handing it to ExoPlayer.
 */
export async function sniffStreamContentType(
  url: string,
  headers?: Record<string, string>,
  timeoutMs = 1200,
  isLive = false
): Promise<StreamContentType> {
  const cached = getCachedStreamContentType(url);
  if (cached) return cached;
  if (!url || !/^https?:\/\//i.test(url)) return "auto";

  const mergedHeaders = buildStreamHeaders(url, isLive, headers);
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
