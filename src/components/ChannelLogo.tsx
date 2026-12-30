import React, { useCallback, useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { savePersistedLogoCache } from "../logoCacheStorage";
import {
  exportLogoCache,
  getCachedChannelLogo,
  isSvgUrl,
  resolveChannelLogo,
  subscribeLogoCacheClear,
  subscribeLogoUpdates
} from "../logoResolver";
import { COLORS, useTheme } from "../theme";
import { useIsTvMode } from "../tvScale";

type ChannelLogoProps = {
  uri?: string;
  name: string;
  selected?: boolean;
  size?: number;
};

const LOGO_IMAGE_HEADERS = { "User-Agent": "BeqTV/1.0 (https://beqtv.app)" };
const dataUriMemoryCache = new Map<string, string>();
const inflightDataUris = new Map<string, Promise<string>>();
const MAX_DATA_URI_CACHE = 24;
let saveLogoTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleSaveLogoCache() {
  if (saveLogoTimer) clearTimeout(saveLogoTimer);
  saveLogoTimer = setTimeout(() => {
    saveLogoTimer = null;
    void savePersistedLogoCache(exportLogoCache());
  }, 1500);
}

subscribeLogoCacheClear(() => {
  if (saveLogoTimer) {
    clearTimeout(saveLogoTimer);
    saveLogoTimer = null;
  }
  dataUriMemoryCache.clear();
  inflightDataUris.clear();
});

async function fetchAsDataUri(url: string): Promise<string> {
  const cached = dataUriMemoryCache.get(url);
  if (cached) return cached;
  const inflight = inflightDataUris.get(url);
  if (inflight) return inflight;

  const task = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const response = await fetch(url, {
        headers: LOGO_IMAGE_HEADERS,
        signal: controller.signal
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const blob = await response.blob();
      if (blob.size > 220 * 1024) {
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
    } finally {
      clearTimeout(timer);
      inflightDataUris.delete(url);
    }
  })();

  inflightDataUris.set(url, task);
  return task;
}

export const ChannelLogo = React.memo(function ChannelLogo({
  uri,
  name,
  selected = false,
  size = 44
}: ChannelLogoProps) {
  const theme = useTheme();
  const isTv = useIsTvMode();
  const usableDirectUri = uri && !isSvgUrl(uri) ? uri : undefined;
  const itemKey = `${usableDirectUri || ""}@@${name}`;

  const [state, setState] = useState<{
    itemKey: string;
    directFailed: boolean;
    resolvedUri: string | undefined;
    resolvedFailed: boolean;
    fallbackDataUri: string | undefined;
  }>(() => ({
    itemKey,
    directFailed: false,
    resolvedUri: getCachedChannelLogo(name),
    resolvedFailed: false,
    fallbackDataUri: undefined
  }));

  const activeState =
    state.itemKey === itemKey
      ? state
      : {
          itemKey,
          directFailed: false,
          resolvedUri: getCachedChannelLogo(name),
          resolvedFailed: false,
          fallbackDataUri: undefined
        };

  useEffect(() => {
    return subscribeLogoUpdates(() => {
      const cached = getCachedChannelLogo(name);
      if (cached) {
        setState(prev => {
          const base =
            prev.itemKey === itemKey
              ? prev
              : {
                  itemKey,
                  directFailed: false,
                  resolvedUri: undefined,
                  resolvedFailed: false,
                  fallbackDataUri: undefined
                };
          if (base.resolvedUri === cached && !base.resolvedFailed) return prev;
          return { ...base, resolvedUri: cached, resolvedFailed: false };
        });
      }
    }, name);
  }, [itemKey, name]);

  useEffect(() => {
    let cancelled = false;
    const needsLookup = (!usableDirectUri || activeState.directFailed) && !activeState.resolvedUri;
    if (!needsLookup) return;

    void resolveChannelLogo(name).then(found => {
      if (!cancelled && found) {
        setState(prev => {
          const base =
            prev.itemKey === itemKey
              ? prev
              : {
                  itemKey,
                  directFailed: false,
                  resolvedUri: undefined,
                  resolvedFailed: false,
                  fallbackDataUri: undefined
                };
          return { ...base, resolvedUri: found, resolvedFailed: false };
        });
        scheduleSaveLogoCache();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [activeState.directFailed, activeState.resolvedUri, itemKey, name, usableDirectUri]);

  // Only fetch Wikimedia URL as data URI if Glide direct load fails (saves RAM/FileReader overhead)
  useEffect(() => {
    let cancelled = false;
    const failedDirectWiki =
      usableDirectUri &&
      !usableDirectUri.startsWith("data:") &&
      usableDirectUri.includes("wikimedia.org") &&
      activeState.directFailed &&
      !activeState.resolvedUri
        ? usableDirectUri
        : undefined;
    const failedResolvedWiki =
      activeState.resolvedUri &&
      !activeState.resolvedUri.startsWith("data:") &&
      activeState.resolvedUri.includes("wikimedia.org") &&
      activeState.resolvedFailed
        ? activeState.resolvedUri
        : undefined;
    const rawTarget = failedResolvedWiki || failedDirectWiki;
    if (!rawTarget || activeState.fallbackDataUri) {
      return;
    }

    void fetchAsDataUri(rawTarget)
      .then(dataUri => {
        if (!cancelled) {
          setState(prev => {
            if (prev.itemKey !== itemKey) {
              return {
                itemKey,
                directFailed: false,
                resolvedUri: getCachedChannelLogo(name),
                resolvedFailed: false,
                fallbackDataUri: dataUri
              };
            }
            return prev.fallbackDataUri === dataUri ? prev : { ...prev, fallbackDataUri: dataUri };
          });
        }
      })
      .catch(() => {
        // Ignore; initials fallback will show
      });

    return () => {
      cancelled = true;
    };
  }, [
    activeState.directFailed,
    activeState.fallbackDataUri,
    activeState.resolvedFailed,
    activeState.resolvedUri,
    itemKey,
    name,
    usableDirectUri
  ]);

  const rawActiveUri =
    !activeState.directFailed && usableDirectUri ? usableDirectUri : activeState.resolvedUri;
  const activeUri = activeState.fallbackDataUri || rawActiveUri;
  const showImage =
    Boolean(activeUri) &&
    !(rawActiveUri === activeState.resolvedUri && activeState.resolvedFailed && !activeState.fallbackDataUri);

  const initials = useMemo(
    () =>
      name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(word => word[0])
        .join("")
        .toLocaleUpperCase("tr-TR"),
    [name]
  );

  const imageSource = useMemo(
    () =>
      activeUri
        ? activeUri.startsWith("data:")
          ? { uri: activeUri }
          : activeUri.includes("wikimedia.org")
            ? { uri: activeUri, headers: LOGO_IMAGE_HEADERS }
            : { uri: activeUri }
        : undefined,
    [activeUri]
  );

  const handleLoadError = useCallback(() => {
    setState(prev => {
      const base =
        prev.itemKey === itemKey
          ? prev
          : {
              itemKey,
              directFailed: false,
              resolvedUri: getCachedChannelLogo(name),
              resolvedFailed: false,
              fallbackDataUri: undefined
            };
      // If data URI fallback failed, try raw URL directly once before marking failed
      if (base.fallbackDataUri) {
        return { ...base, fallbackDataUri: undefined };
      }
      if (rawActiveUri === usableDirectUri) {
        return { ...base, directFailed: true };
      }
      return { ...base, resolvedFailed: true };
    });
  }, [itemKey, name, rawActiveUri, usableDirectUri]);

  if (showImage && imageSource) {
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
          source={imageSource}
          contentFit="contain"
          cachePolicy="memory-disk"
          recyclingKey={itemKey}
          transition={isTv ? 0 : 120}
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
});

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
