import React, { useEffect, useMemo, useState } from "react";
import { Image, type ImageStyle, type StyleProp, Text, View, type ViewStyle } from "react-native";
import { extractUrlOrigin, normalizePosterUrl } from "../libraryLogic";
import { getCachedFallbackPoster, resolveFallbackPoster } from "../posterFallbackResolver";

const BROWSER_UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";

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
 * 2. Retries with plugin headers, browser Referer/UA, no-header, and http->https
 * 3. Rejects 1x1 / tiny dummy hotlink-block images via onLoad dimensions
 * 4. Automatically falls back to public metadata poster (TVMaze / iTunes) if enabled via title
 * 5. Finally falls back to a styled title card instead of a blank black box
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
  const [resolvedFallbackUri, setResolvedFallbackUri] = useState<string | null>(() => {
    const cached = getCachedFallbackPoster(title, contentType);
    return typeof cached === "string" ? cached : null;
  });

  const attempts = useMemo(() => {
    if (!normalized) return [] as Array<{ uri: string; headers?: Record<string, string> }>;
    const list: Array<{ uri: string; headers?: Record<string, string> }> = [];
    const seen = new Set<string>();
    const push = (nextUri: string, nextHeaders?: Record<string, string>) => {
      if (!nextUri) return;
      const sig = `${nextUri}@@${JSON.stringify(nextHeaders || {})}`;
      if (seen.has(sig)) return;
      seen.add(sig);
      list.push({ uri: nextUri, headers: nextHeaders });
    };

    const refOrigin = extractUrlOrigin(pageUrl) || extractUrlOrigin(normalized);
    const hasCustomHeaders = Boolean(headers && Object.keys(headers).length > 0);

    // Attempt 1: plugin-supplied headers (ensuring User-Agent exists)
    if (hasCustomHeaders) {
      push(normalized, {
        "User-Agent": BROWSER_UA,
        ...headers
      });
    } else if (refOrigin) {
      push(normalized, {
        "User-Agent": BROWSER_UA,
        Referer: `${refOrigin}/`
      });
    } else {
      push(normalized);
    }

    // Attempt 2: clean request with NO custom headers (fixes Cloudflare/TMDB header rejects)
    push(normalized);

    // Attempt 3: explicit Referer from pageUrl/posterUrl origin
    if (refOrigin) {
      push(normalized, {
        "User-Agent": BROWSER_UA,
        Referer: `${refOrigin}/`
      });
    }

    // Attempt 4: upgrade http -> https (handles cleartext-blocked hosts)
    if (/^http:\/\//i.test(normalized)) {
      const upgraded = normalized.replace(/^http:\/\//i, "https://");
      push(upgraded);
      push(upgraded, refOrigin ? { "User-Agent": BROWSER_UA, Referer: `${refOrigin}/` } : undefined);
    }

    return list;
  }, [headers, normalized, pageUrl]);

  const [attemptIdx, setAttemptIdx] = useState(0);
  const [fallbackFailed, setFallbackFailed] = useState(false);

  useEffect(() => {
    setAttemptIdx(0);
    setFallbackFailed(false);
    const cached = getCachedFallbackPoster(title, contentType);
    setResolvedFallbackUri(typeof cached === "string" ? cached : null);
  }, [contentType, normalized, title]);

  const primaryExhausted = attemptIdx >= attempts.length;

  useEffect(() => {
    if (!primaryExhausted || !title || contentType === "Live") return;
    if (resolvedFallbackUri) return;
    const cached = getCachedFallbackPoster(title, contentType);
    if (cached === null) return;
    let cancelled = false;
    void resolveFallbackPoster(title, contentType).then(found => {
      if (!cancelled && found) {
        setResolvedFallbackUri(found);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [contentType, primaryExhausted, resolvedFallbackUri, title]);

  const current = attempts[attemptIdx];
  if (current) {
    return (
      <Image
        key={`${current.uri}-${attemptIdx}`}
        source={current.headers ? { uri: current.uri, headers: current.headers } : { uri: current.uri }}
        resizeMode={resizeMode}
        style={style}
        onLoad={e => {
          const w = e?.nativeEvent?.source?.width ?? 0;
          const h = e?.nativeEvent?.source?.height ?? 0;
          if ((w > 0 && w <= 16) || (h > 0 && h <= 16)) {
            setAttemptIdx(prev => (prev < attempts.length ? prev + 1 : prev));
          }
        }}
        onError={() => {
          setAttemptIdx(prev => (prev < attempts.length ? prev + 1 : prev));
        }}
      />
    );
  }

  if (resolvedFallbackUri && !fallbackFailed) {
    return (
      <Image
        key={`fb-${resolvedFallbackUri}`}
        source={{ uri: resolvedFallbackUri }}
        resizeMode={resizeMode}
        style={style}
        onError={() => setFallbackFailed(true)}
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
