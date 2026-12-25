import React, { useEffect, useMemo, useState } from "react";
import { Image, type ImageStyle, type StyleProp, Text, View, type ViewStyle } from "react-native";
import { extractUrlOrigin, normalizePosterUrl } from "../libraryLogic";
import { getCachedFallbackPoster, resolveFallbackPoster } from "../posterFallbackResolver";

const BROWSER_UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";

// Track URLs that failed all attempts in this session so cross-plugin borrowing skips dead links
const failedPosterUrls = new Set<string>();

export function isKnownFailedPosterUrl(rawUrl?: string): boolean {
  if (!rawUrl) return false;
  return failedPosterUrls.has(rawUrl);
}

type SmartPosterImageProps = {
  uri?: string;
  pageUrl?: string;
  headers?: Record<string, string>;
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
 * 1. Normalizes //, relative URLs, &amp;, spaces, and drops lazy-load placeholders
 * 2. Tries plugin headers (if sent) or bare NO-header FIRST, then Referer retries, then http<->https flip
 * 3. Rejects 1x1 / tiny dummy hotlink-block images via onLoad dimensions
 * 4. Strictly title-verified metadata fallback (TVMaze / iTunes) only if primary URL is missing or exhausted
 * 5. Falls back cleanly to a matte title card instead of a blank box or wrong image
 */
export function SmartPosterImage({
  uri,
  pageUrl,
  headers,
  title,
  contentType,
  style,
  fallbackStyle,
  fallbackLabel,
  resizeMode = "cover",
  children
}: SmartPosterImageProps) {
  const normalized = useMemo(() => normalizePosterUrl(uri, pageUrl), [pageUrl, uri]);

  const attempts = useMemo(() => {
    if (!normalized || failedPosterUrls.has(normalized)) {
      return [] as Array<{ uri: string; headers?: Record<string, string> }>;
    }
    const list: Array<{ uri: string; headers?: Record<string, string> }> = [];
    const seen = new Set<string>();
    const push = (nextUri: string, nextHeaders?: Record<string, string>) => {
      if (!nextUri) return;
      const sig = `${nextUri}@@${JSON.stringify(nextHeaders || {})}`;
      if (seen.has(sig)) return;
      seen.add(sig);
      list.push({ uri: nextUri, headers: nextHeaders });
    };

    const pageOrigin = extractUrlOrigin(pageUrl);
    const imgOrigin = extractUrlOrigin(normalized);
    const hasCustomHeaders = Boolean(headers && Object.keys(headers).length > 0);

    // 1. If plugin provided explicit headers, try those first
    if (hasCustomHeaders) {
      push(normalized, {
        "User-Agent": BROWSER_UA,
        ...headers
      });
    }

    // 2. Clean bare request (fastest & best for TMDB, Cloudflare CDNs, Amazon/IMDb, WP.com)
    push(normalized);

    // 3. Hotlink-protected CDN retry with page origin Referer + browser UA
    if (pageOrigin) {
      push(normalized, {
        "User-Agent": BROWSER_UA,
        Referer: `${pageOrigin}/`
      });
    }

    // 4. Retry with image host's own origin as Referer (some CDNs check same-host referer)
    if (imgOrigin && imgOrigin !== pageOrigin) {
      push(normalized, {
        "User-Agent": BROWSER_UA,
        Referer: `${imgOrigin}/`
      });
    }

    // 5. Flip http <-> https
    if (/^http:\/\//i.test(normalized)) {
      const upgraded = normalized.replace(/^http:\/\//i, "https://");
      push(upgraded);
      if (pageOrigin) {
        push(upgraded, { "User-Agent": BROWSER_UA, Referer: `${pageOrigin}/` });
      }
    } else if (/^https:\/\//i.test(normalized)) {
      const downgraded = normalized.replace(/^https:\/\//i, "http://");
      push(downgraded);
    }

    return list;
  }, [headers, normalized, pageUrl]);

  const itemKey = `${normalized}||${pageUrl || ""}||${title || ""}||${contentType || ""}`;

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
    if (didExhaustLiveAttempts && normalized) {
      failedPosterUrls.add(normalized);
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
    attempts.length,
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
