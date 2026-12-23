import React, { useEffect, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { savePersistedLogoCache } from "../logoCacheStorage";
import {
  exportLogoCache,
  getCachedChannelLogo,
  isSvgUrl,
  resolveChannelLogo,
  subscribeLogoUpdates
} from "../logoResolver";
import { COLORS, useTheme } from "../theme";

type ChannelLogoProps = {
  uri?: string;
  name: string;
  selected?: boolean;
  size?: number;
};

const dataUriMemoryCache = new Map<string, string>();
const MAX_DATA_URI_CACHE = 60;

async function fetchAsDataUri(url: string): Promise<string> {
  const cached = dataUriMemoryCache.get(url);
  if (cached) return cached;

  const response = await fetch(url, {
    headers: { "User-Agent": "BeqTV/1.0 (https://beqtv.app)" }
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const blob = await response.blob();
  if (blob.size > 300 * 1024) {
    throw new Error("Image too large for data URI cache");
  }
  const dataUri = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string" && reader.result.startsWith("data:")) {
        resolve(reader.result);
      } else {
        reject(new Error("Invalid data URI"));
      }
    };
    reader.onerror = () => reject(new Error("FileReader error"));
    reader.readAsDataURL(blob);
  });

  if (dataUriMemoryCache.size >= MAX_DATA_URI_CACHE) {
    const oldestKey = dataUriMemoryCache.keys().next().value;
    if (oldestKey) dataUriMemoryCache.delete(oldestKey);
  }
  dataUriMemoryCache.set(url, dataUri);
  return dataUri;
}

export function ChannelLogo({
  uri,
  name,
  selected = false,
  size = 44
}: ChannelLogoProps) {
  const theme = useTheme();
  const usableDirectUri = uri && !isSvgUrl(uri) ? uri : undefined;
  const [directFailed, setDirectFailed] = useState(false);
  const [resolvedUri, setResolvedUri] = useState<string | undefined>(() =>
    getCachedChannelLogo(name)
  );
  const [resolvedFailed, setResolvedFailed] = useState(false);
  const [fallbackDataUri, setFallbackDataUri] = useState<string | undefined>(undefined);

  useEffect(() => {
    setDirectFailed(false);
    setResolvedUri(getCachedChannelLogo(name));
    setResolvedFailed(false);
    setFallbackDataUri(undefined);
  }, [uri, name]);

  useEffect(() => {
    return subscribeLogoUpdates(() => {
      const cached = getCachedChannelLogo(name);
      if (cached) {
        setResolvedUri(cached);
        setResolvedFailed(false);
      }
    });
  }, [name]);

  useEffect(() => {
    let cancelled = false;
    const needsLookup = (!usableDirectUri || directFailed) && !resolvedUri;
    if (!needsLookup) return;

    void resolveChannelLogo(name).then(found => {
      if (!cancelled && found) {
        setResolvedUri(found);
        setResolvedFailed(false);
        void savePersistedLogoCache(exportLogoCache());
      }
    });

    return () => {
      cancelled = true;
    };
  }, [usableDirectUri, directFailed, resolvedUri, name]);

  // If a Wikimedia URL is resolved, pre-fetch as data URI so Android Fresco never fails on headers/redirects
  useEffect(() => {
    let cancelled = false;
    const target = !directFailed && usableDirectUri ? usableDirectUri : resolvedUri;
    if (!target || target.startsWith("data:") || !target.includes("wikimedia.org")) {
      return;
    }

    void fetchAsDataUri(target)
      .then(dataUri => {
        if (!cancelled) {
          setFallbackDataUri(dataUri);
        }
      })
      .catch(() => {
        // Ignore and let Image try directly
      });

    return () => {
      cancelled = true;
    };
  }, [usableDirectUri, directFailed, resolvedUri]);

  const rawActiveUri = !directFailed && usableDirectUri ? usableDirectUri : resolvedUri;
  const activeUri = fallbackDataUri || rawActiveUri;
  const showImage = Boolean(activeUri) && !(rawActiveUri === resolvedUri && resolvedFailed && !fallbackDataUri);

  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(word => word[0])
    .join("")
    .toLocaleUpperCase("tr-TR");

  function handleLoadError() {
    if (fallbackDataUri) {
      setFallbackDataUri(undefined);
    }
    if (rawActiveUri === usableDirectUri) {
      setDirectFailed(true);
    } else {
      setResolvedFailed(true);
    }
  }

  if (showImage && activeUri) {
    return (
      <View
        style={[
          styles.logoWrap,
          { width: size, height: size, borderRadius: Math.round(size * 0.25) },
          selected && {
            borderColor: theme.accentBorder,
            backgroundColor: theme.accentSoft
          }
        ]}
      >
        <Image
          source={
            activeUri.startsWith("data:")
              ? { uri: activeUri }
              : {
                  uri: activeUri,
                  headers: { "User-Agent": "BeqTV/1.0 (https://beqtv.app)" }
                }
          }
          resizeMode="contain"
          onError={handleLoadError}
          style={styles.logoImage}
        />
      </View>
    );
  }

  return (
    <View
      style={[
        styles.logoWrap,
        styles.logoFallback,
        { width: size, height: size, borderRadius: Math.round(size * 0.25) },
        selected && {
          borderColor: theme.accentBorder,
          backgroundColor: theme.accentSoft
        }
      ]}
    >
      <Text style={styles.initials}>{initials || "TV"}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  logoWrap: {
    marginRight: 12,
    padding: 5,
    backgroundColor: "rgba(255, 255, 255, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.18)",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden"
  },
  logoWrapSelected: {
    borderColor: COLORS.accentBorder,
    backgroundColor: COLORS.accentSoft
  },
  logoFallback: {
    borderColor: COLORS.borderStrong
  },
  logoImage: {
    width: "100%",
    height: "100%"
  },
  initials: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "800"
  }
});
