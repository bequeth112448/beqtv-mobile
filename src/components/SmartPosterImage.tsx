import React, { useEffect, useMemo, useState } from "react";
import { Image, type ImageStyle, Platform, type StyleProp, Text, View, type ViewStyle } from "react-native";
import { extractUrlOrigin, normalizePosterUrl } from "../libraryLogic";
import { getCachedFallbackPoster, resolveFallbackPoster } from "../posterFallbackResolver";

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
export function SmartPosterImage({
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
  children
}: SmartPosterImageProps) {
  const normalized = useMemo(() => normalizePosterUrl(uri, pageUrl), [pageUrl, uri]);
  const altNormalized = useMemo(() => normalizePosterUrl(altPosterUrl, undefined), [altPosterUrl]);
  const headersSig = useMemo(() => JSON.stringify(sanitizeHeaders(headers) || {}), [headers]);
  const altHeadersSig = useMemo(
    () => JSON.stringify(sanitizeHeaders(altPosterHeaders) || {}),
    [altPosterHeaders]
  );

  const attempts = useMemo(() => {
    const list: Array<{ uri: string; headers?: Record<string, string>; sourceUrl: string }> = [];
    const seen = new Set<string>();
    const push = (nextUri: string, sourceUrl: string, nextHeaders?: Record<string, string>) => {
      if (!nextUri) return;
      const sig = `${nextUri}@@${JSON.stringify(nextHeaders || {})}`;
      if (seen.has(sig)) return;
      seen.add(sig);
      list.push({ uri: nextUri, sourceUrl, headers: nextHeaders });
    };

    const appendUrlAttempts = (
      targetUrl: string,
      targetHeadersRaw?: Record<string, string>,
      refPageUrl?: string
    ) => {
      if (!targetUrl || isKnownFailedPosterUrl(targetUrl)) return;
      const cleanCustom = sanitizeHeaders(targetHeadersRaw);
      const pageOrigin = extractUrlOrigin(refPageUrl);
      const imgOrigin = extractUrlOrigin(targetUrl);

      // 1. Explicit plugin posterHeaders (sanitized + Chrome UA + non-AVIF Accept)
      if (cleanCustom) {
        push(targetUrl, targetUrl, buildHeadersWithDefaults(cleanCustom));
      }

      // 2. Chrome UA + non-AVIF Accept with NO Referer (passes WAF UA blocks & CDN referer blocks)
      push(targetUrl, targetUrl, buildHeadersWithDefaults());

      // 3. Hotlink-protected CDN retry with page origin Referer
      if (pageOrigin) {
        push(targetUrl, targetUrl, buildHeadersWithDefaults(undefined, `${pageOrigin}/`));
      }

      // 4. Same-host image origin Referer retry
      if (imgOrigin && imgOrigin !== pageOrigin) {
        push(targetUrl, targetUrl, buildHeadersWithDefaults(undefined, `${imgOrigin}/`));
      }

      // 5. Bare no-header request (for strict CDNs/proxies that reject custom headers)
      push(targetUrl, targetUrl);

      // 6. Flip http <-> https
      if (/^http:\/\//i.test(targetUrl)) {
        const upgraded = targetUrl.replace(/^http:\/\//i, "https://");
        push(upgraded, targetUrl, buildHeadersWithDefaults());
        if (pageOrigin) {
          push(upgraded, targetUrl, buildHeadersWithDefaults(undefined, `${pageOrigin}/`));
        }
      } else if (/^https:\/\//i.test(targetUrl)) {
        const downgraded = targetUrl.replace(/^https:\/\//i, "http://");
        push(downgraded, targetUrl, buildHeadersWithDefaults());
      }
    };

    appendUrlAttempts(normalized, headers, pageUrl);
    if (altNormalized && altNormalized !== normalized) {
      appendUrlAttempts(altNormalized, altPosterHeaders);
    }

    return list;
  }, [altHeadersSig, altNormalized, altPosterHeaders, headers, headersSig, normalized, pageUrl]);

  const itemKey = `${normalized}||${altNormalized}||${pageUrl || ""}||${title || ""}||${contentType || ""}`;

  const [loadState, setLoadState] = useState<{
    itemKey: string;
    attemptIdx: number;
    fallbackUri: string | null;
    fallbackFailed: boolean;
  }>(() => {
    const cached = getCachedFallbackPoster(title, contentType);
    return {
      itemKey,
      attemptIdx: 0,
      fallbackUri: typeof cached === "string" ? cached : null,
      fallbackFailed: false
    };
  });

  const cachedFallback = getCachedFallbackPoster(title, contentType);
  const activeState =
    loadState.itemKey === itemKey
      ? loadState
      : {
          itemKey,
          attemptIdx: 0,
          fallbackUri: typeof cachedFallback === "string" ? cachedFallback : null,
          fallbackFailed: false
        };

  const primaryExhausted = activeState.attemptIdx >= attempts.length;
  const didExhaustLiveAttempts =
    attempts.length > 0 && loadState.itemKey === itemKey && loadState.attemptIdx >= attempts.length;

  useEffect(() => {
    if (!primaryExhausted) return;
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
    void resolveFallbackPoster(title, contentType).then(found => {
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
    };
  }, [
    activeState.fallbackUri,
    altNormalized,
    attempts,
    contentType,
    didExhaustLiveAttempts,
    itemKey,
    normalized,
    primaryExhausted,
    title
  ]);

  const advanceAttempt = () => {
    setLoadState(prev => {
      const base =
        prev.itemKey === itemKey
          ? prev
          : {
              itemKey,
              attemptIdx: 0,
              fallbackUri: typeof cachedFallback === "string" ? cachedFallback : null,
              fallbackFailed: false
            };
      if (base.attemptIdx >= attempts.length) return base;
      return { ...base, attemptIdx: base.attemptIdx + 1 };
    });
  };

  const current = attempts[activeState.attemptIdx];
  if (current) {
    return (
      <Image
        key={`${itemKey}::${current.uri}::${activeState.attemptIdx}`}
        source={current.headers ? { uri: current.uri, headers: current.headers } : { uri: current.uri }}
        resizeMode={resizeMode}
        fadeDuration={Platform.isTV ? 0 : 120}
        style={style}
        onLoad={e => {
          const w = e?.nativeEvent?.source?.width ?? 0;
          const h = e?.nativeEvent?.source?.height ?? 0;
          if ((w > 0 && w <= 16) || (h > 0 && h <= 16)) {
            advanceAttempt();
          }
        }}
        onError={advanceAttempt}
      />
    );
  }

  if (activeState.fallbackUri && !activeState.fallbackFailed) {
    return (
      <Image
        key={`fb::${itemKey}::${activeState.fallbackUri}`}
        source={{ uri: activeState.fallbackUri }}
        resizeMode={resizeMode}
        fadeDuration={Platform.isTV ? 0 : 120}
        style={style}
        onError={() =>
          setLoadState(prev =>
            prev.itemKey === itemKey
              ? { ...prev, fallbackFailed: true }
              : {
                  itemKey,
                  attemptIdx: attempts.length,
                  fallbackUri: activeState.fallbackUri,
                  fallbackFailed: true
                }
          )
        }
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
}
