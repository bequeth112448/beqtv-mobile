import React, { useEffect, useMemo, useState } from "react";
import { Image, type ImageStyle, type StyleProp, Text, View, type ViewStyle } from "react-native";
import { extractUrlOrigin, normalizePosterUrl } from "../libraryLogic";

const BROWSER_UA =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";

type SmartPosterImageProps = {
  uri?: string;
  pageUrl?: string;
  headers?: Record<string, string>;
  style?: StyleProp<ImageStyle>;
  fallbackStyle?: StyleProp<ViewStyle>;
  fallbackLabel?: string;
  resizeMode?: "cover" | "contain" | "stretch" | "center";
  children?: React.ReactNode;
};

/**
 * Resilient poster image loader for CloudStream plugins:
 * 1. Normalizes //, relative URLs, &amp;, and spaces
 * 2. Retries with browser Referer/User-Agent (for hotlink-protected CDNs)
 * 3. Retries without custom headers (for CDNs that reject spoofed Referer)
 * 4. Retries upgrading http:// -> https:// (for cleartext-blocked hosts)
 * 5. Falls back gracefully to a styled title card instead of a blank black box
 */
export function SmartPosterImage({
  uri,
  pageUrl,
  headers,
  style,
  fallbackStyle,
  fallbackLabel,
  resizeMode = "cover",
  children
}: SmartPosterImageProps) {
  const normalized = useMemo(() => normalizePosterUrl(uri, pageUrl), [pageUrl, uri]);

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
      // Attempt 1 (when plugin sent no headers): browser UA + Referer
      push(normalized, {
        "User-Agent": BROWSER_UA,
        Referer: `${refOrigin}/`
      });
    } else {
      push(normalized);
    }

    // Attempt 2: explicit Referer from pageUrl/posterUrl origin
    if (refOrigin) {
      push(normalized, {
        "User-Agent": BROWSER_UA,
        Referer: `${refOrigin}/`
      });
    }

    // Attempt 3: clean request with NO custom headers (fixes Cloudflare/TMDB header rejects)
    push(normalized);

    // Attempt 4: upgrade http -> https
    if (/^http:\/\//i.test(normalized)) {
      const upgraded = normalized.replace(/^http:\/\//i, "https://");
      push(upgraded, refOrigin ? { "User-Agent": BROWSER_UA, Referer: `${refOrigin}/` } : undefined);
      push(upgraded);
    }

    return list;
  }, [headers, normalized, pageUrl]);

  const [attemptIdx, setAttemptIdx] = useState(0);

  useEffect(() => {
    setAttemptIdx(0);
  }, [normalized]);

  const current = attempts[attemptIdx];
  if (!current) {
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

  return (
    <Image
      key={`${current.uri}-${attemptIdx}`}
      source={current.headers ? { uri: current.uri, headers: current.headers } : { uri: current.uri }}
      resizeMode={resizeMode}
      style={style}
      onError={() => {
        setAttemptIdx(prev => (prev < attempts.length ? prev + 1 : prev));
      }}
    />
  );
}
