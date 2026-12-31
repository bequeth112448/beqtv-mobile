import React, { useEffect, useMemo, useState } from "react";
import { type ImageStyle, type StyleProp, Text, View, type ViewStyle } from "react-native";
import { Image, type ImageContentFit, type ImageLoadEventData } from "expo-image";
import { extractUrlOrigin, normalizePosterUrl } from "../libraryLogic";
import { getCachedFallbackPoster, resolveFallbackPosterCancellable } from "../posterFallbackResolver";
import { useIsTvMode } from "../tvScale";

const BROWSER_UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";

// Explicitly omit image/avif because Android Fresco does not decode AVIF by default
const IMAGE_ACCEPT = "image/webp,image/png,image/jpeg,image/apng,image/*;q=0.8,*/*;q=0.5";

// Short-TTL cache of failed poster URLs so transient 429/timeouts during bursts don't permanently blank rows
const FAILED_URL_TTL_MS = 2 * 60 * 1000;
const failedPosterUrls = new Map<string, number>();

export function isKnownFailedPosterUrl(rawUrl?: string): boolean {
  if (!rawUrl) return false;
  const ts = failedPosterUrls.get(rawUrl);
  if (ts === undefined) return false;
  if (Date.now() - ts > FAILED_URL_TTL_MS) {
    failedPosterUrls.delete(rawUrl);
    return false;
  }
  return true;
}

function markFailedPosterUrl(rawUrl?: string) {
  if (!rawUrl) return;
  if (failedPosterUrls.size > 600) {
    const oldest = failedPosterUrls.keys().next().value;
    if (oldest) failedPosterUrls.delete(oldest);
  }
  failedPosterUrls.set(rawUrl, Date.now());
}

function sanitizeHeaders(raw?: Record<string, string>): Record<string, string> | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const out: Record<string, string> = {};
  const seenLower = new Set<string>();
  for (const [k, v] of Object.entries(raw)) {
    const key = (k || "").trim();
    if (!key || typeof v !== "string") continue;
    const val = v.trim();
    if (!val) continue;
    const lower = key.toLowerCase();
    if (seenLower.has(lower)) continue;
    seenLower.add(lower);
    out[key] = val;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function buildHeadersWithDefaults(
  extra?: Record<string, string>,
  overrideReferer?: string
): Record<string, string> {
  const cleanExtra = sanitizeHeaders(extra) || {};
  const out: Record<string, string> = { ...cleanExtra };
  const keysLower = new Set(Object.keys(out).map(k => k.toLowerCase()));
  if (!keysLower.has("user-agent")) out["User-Agent"] = BROWSER_UA;
  if (!keysLower.has("accept")) out["Accept"] = IMAGE_ACCEPT;
  if (overrideReferer && !keysLower.has("referer")) out["Referer"] = overrideReferer;
  return out;
}

type SmartPosterImageProps = {
  uri?: string;
  pageUrl?: string;
  headers?: Record<string, string>;
  altPosterUrl?: string;
  altPosterHeaders?: Record<string, string>;
  title?: string;
  contentType?: string;
  style?: StyleProp<ImageStyle>;
  fallbackStyle?: StyleProp<ViewStyle>;
  fallbackLabel?: string;
  resizeMode?: "cover" | "contain" | "stretch" | "center";
  deferLoad?: boolean;
  children?: React.ReactNode;
};

/**
 * Resilient poster image loader for CloudStream plugins:
 * 1. Normalizes //, relative URLs, &amp;, Turkish chars, spaces, and drops placeholder images
 * 2. Sends Chrome UA + non-AVIF Accept header (sanitizing plugin headers), Referer retries, bare fallback, and http<->https flip
 * 3. Tries an optional altPosterUrl from another plugin with the same verified title before metadata APIs
 * 4. Rejects 1x1 / tiny dummy hotlink-block images via onLoad dimensions
 * 5. Strictly title-verified metadata fallback (TVMaze / iTunes) only if all image URLs fail
 */
function optimizePosterThumbnailUrl(rawUrl: string): string {
  if (!rawUrl) return rawUrl;
  let out = rawUrl;
  // TMDB: serve compact w342 thumbnails instead of multi-MB original/w780/w1280 posters
  if (/^https?:\/\/image\.tmdb\.org\/t\/p\/(?:original|w1280|w780|w500)\//i.test(out)) {
    out = out.replace(/\/t\/p\/(?:original|w1280|w780|w500)\//i, "/t/p/w342/");
  }
  // iTunes / Apple Music artwork: request 340x340 instead of 600x600/1000x1000
  if (/mzstatic\.com\//i.test(out)) {
    out = out.replace(/\/(?:600|800|1000|1200)x(?:600|800|1000|1200)(bb|sr)?\.(jpg|jpeg|png|webp)/i, "/340x340$1.$2");
  }
  return out;
}

export const SmartPosterImage = React.memo(function SmartPosterImage({
  uri,
  pageUrl,
  headers,
  altPosterUrl,
  altPosterHeaders,
  title,
  contentType,
  style,
  fallbackStyle,
  fallbackLabel,
  resizeMode = "cover",
  deferLoad = false,
  children
}: SmartPosterImageProps) {
  const isTv = useIsTvMode();
  const normalized = useMemo(
    () => (deferLoad ? "" : optimizePosterThumbnailUrl(normalizePosterUrl(uri, pageUrl))),
    [deferLoad, pageUrl, uri]
  );
  const altNormalized = useMemo(
    () => (deferLoad ? "" : optimizePosterThumbnailUrl(normalizePosterUrl(altPosterUrl, undefined))),
    [altPosterUrl, deferLoad]
  );
  const cleanHeaders = useMemo(
    () => (deferLoad ? undefined : sanitizeHeaders(headers)),
    [deferLoad, headers]
  );
  const cleanAltHeaders = useMemo(
    () => (deferLoad ? undefined : sanitizeHeaders(altPosterHeaders)),
    [altPosterHeaders, deferLoad]
  );

  const attempts = useMemo(() => {
    if (deferLoad) return [];
    const list: Array<{ uri: string; headers?: Record<string, string>; sourceUrl: string }> = [];
    const seen = new Set<string>();
    const push = (
      nextUri: string,
      sourceUrl: string,
      sigTag: string,
      nextHeaders?: Record<string, string>
    ) => {
      if (!nextUri) return;
      const sig = `${nextUri}@@${sigTag}`;
      if (seen.has(sig)) return;
      seen.add(sig);
      list.push({ uri: nextUri, sourceUrl, headers: nextHeaders });
    };

    const appendUrlAttempts = (
      targetUrl: string,
      targetHeadersClean?: Record<string, string>,
      refPageUrl?: string
    ) => {
      if (!targetUrl || isKnownFailedPosterUrl(targetUrl)) return;
      const pageOrigin = extractUrlOrigin(refPageUrl);

      // 1. Primary attempt: explicit plugin posterHeaders OR page origin Referer (else bare Chrome UA)
      if (targetHeadersClean) {
        push(targetUrl, targetUrl, "custom", buildHeadersWithDefaults(targetHeadersClean));
      } else if (pageOrigin) {
        push(
          targetUrl,
          targetUrl,
          `ref:${pageOrigin}`,
          buildHeadersWithDefaults(undefined, `${pageOrigin}/`)
        );
      } else {
        push(targetUrl, targetUrl, "noref", buildHeadersWithDefaults());
      }

      // 2. Single resilient retry: upgrade http:// -> https:// if cleartext, otherwise bare no-referer
      if (/^http:\/\//i.test(targetUrl)) {
        const upgraded = targetUrl.replace(/^http:\/\//i, "https://");
        push(upgraded, targetUrl, "https", buildHeadersWithDefaults());
      } else if (targetHeadersClean || pageOrigin) {
        push(targetUrl, targetUrl, "noref", buildHeadersWithDefaults());
      }
    };

    appendUrlAttempts(normalized, cleanHeaders, pageUrl);
    if (altNormalized && altNormalized !== normalized) {
      appendUrlAttempts(altNormalized, cleanAltHeaders);
    }

    return list;
  }, [altNormalized, cleanAltHeaders, cleanHeaders, deferLoad, normalized, pageUrl]);

  const itemKey = `${normalized}||${altNormalized}||${pageUrl || ""}||${title || ""}||${contentType || ""}`;

  const [loadState, setLoadState] = useState<{
    itemKey: string;
    attemptIdx: number;
    fallbackUri: string | null;
    fallbackFailed: boolean;
  }>(() => {
    const cached =
      deferLoad || attempts.length > 0 ? undefined : getCachedFallbackPoster(title, contentType);
    return {
      itemKey,
      attemptIdx: 0,
      fallbackUri: typeof cached === "string" ? cached : null,
      fallbackFailed: false
    };
  });

  const needsFallbackInit = !deferLoad && attempts.length === 0 && loadState.itemKey !== itemKey;
  const cachedFallback = needsFallbackInit ? getCachedFallbackPoster(title, contentType) : undefined;
  const activeState =
    loadState.itemKey === itemKey
      ? loadState
      : {
          itemKey,
          attemptIdx: 0,
          fallbackUri: typeof cachedFallback === "string" ? cachedFallback : null,
          fallbackFailed: false
        };

  const primaryExhausted = !deferLoad && activeState.attemptIdx >= attempts.length;
  const didExhaustLiveAttempts =
    !deferLoad &&
    attempts.length > 0 &&
    loadState.itemKey === itemKey &&
    loadState.attemptIdx >= attempts.length;

  useEffect(() => {
    if (deferLoad || !primaryExhausted) return;
    if (didExhaustLiveAttempts) {
      if (normalized && attempts.some(a => a.sourceUrl === normalized)) {
        markFailedPosterUrl(normalized);
      }
      if (altNormalized && attempts.some(a => a.sourceUrl === altNormalized)) {
        markFailedPosterUrl(altNormalized);
      }
    }
    if (!title || contentType === "Live") return;
    if (activeState.fallbackUri) return;
    const cached = getCachedFallbackPoster(title, contentType);
    if (cached === null) return;
    let cancelled = false;
    const req = resolveFallbackPosterCancellable(title, contentType);
    void req.promise.then(found => {
      if (!cancelled && found) {
        setLoadState(prev =>
          prev.itemKey === itemKey
            ? { ...prev, fallbackUri: found, fallbackFailed: false }
            : { itemKey, attemptIdx: attempts.length, fallbackUri: found, fallbackFailed: false }
        );
      }
    });
    return () => {
      cancelled = true;
      req.cancel();
    };
  }, [
    activeState.fallbackUri,
    altNormalized,
    attempts,
    contentType,
    deferLoad,
    didExhaustLiveAttempts,
    itemKey,
    normalized,
    primaryExhausted,
    title
  ]);

  const advanceAttempt = React.useCallback(() => {
    setLoadState(prev => {
      const base =
        prev.itemKey === itemKey
          ? prev
          : {
              itemKey,
              attemptIdx: 0,
              fallbackUri: null,
              fallbackFailed: false
            };
      if (base.attemptIdx >= attempts.length) return base;
      return { ...base, attemptIdx: base.attemptIdx + 1 };
    });
  }, [attempts.length, itemKey]);

  const handleLoad = React.useCallback(
    (e: ImageLoadEventData) => {
      const w = e?.source?.width ?? 0;
      const h = e?.source?.height ?? 0;
      if ((w > 0 && w <= 16) || (h > 0 && h <= 16)) {
        advanceAttempt();
      }
    },
    [advanceAttempt]
  );

  const handleFallbackError = React.useCallback(() => {
    setLoadState(prev =>
      prev.itemKey === itemKey
        ? { ...prev, fallbackFailed: true }
        : {
            itemKey,
            attemptIdx: attempts.length,
            fallbackUri: activeState.fallbackUri,
            fallbackFailed: true
          }
    );
  }, [activeState.fallbackUri, attempts.length, itemKey]);

  const contentFit: ImageContentFit =
    resizeMode === "stretch"
      ? "fill"
      : resizeMode === "center"
        ? "scale-down"
        : resizeMode;

  const current = deferLoad ? undefined : attempts[activeState.attemptIdx];
  const currentSource = useMemo(
    () =>
      current
        ? current.headers
          ? { uri: current.uri, headers: current.headers }
          : { uri: current.uri }
        : undefined,
    [current]
  );
  const fallbackSource = useMemo(
    () => (activeState.fallbackUri ? { uri: activeState.fallbackUri } : undefined),
    [activeState.fallbackUri]
  );

  if (current && currentSource) {
    return (
      <Image
        source={currentSource}
        contentFit={contentFit}
        cachePolicy={isTv ? "disk" : "memory-disk"}
        allowDownscaling
        autoplay={!isTv}
        priority={isTv ? "low" : "normal"}
        recyclingKey={`${itemKey}::${activeState.attemptIdx}`}
        transition={isTv ? 0 : 120}
        style={style}
        onLoad={handleLoad}
        onError={advanceAttempt}
      />
    );
  }

  if (!deferLoad && fallbackSource && !activeState.fallbackFailed) {
    return (
      <Image
        source={fallbackSource}
        contentFit={contentFit}
        cachePolicy={isTv ? "disk" : "memory-disk"}
        allowDownscaling
        autoplay={!isTv}
        priority={isTv ? "low" : "normal"}
        recyclingKey={`fb::${itemKey}`}
        transition={isTv ? 0 : 120}
        style={style}
        onError={handleFallbackError}
      />
    );
  }

  if (children) {
    return <View style={fallbackStyle}>{children}</View>;
  }

  return (
    <View
      style={[
        {
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#23324A",
          paddingHorizontal: 8
        },
        fallbackStyle
      ]}
    >
      {!!fallbackLabel && (
        <Text
          numberOfLines={2}
          style={{
            color: "#C5D0E0",
            fontSize: 11,
            fontWeight: "700",
            textAlign: "center"
          }}
        >
          {fallbackLabel}
        </Text>
      )}
    </View>
  );
});
