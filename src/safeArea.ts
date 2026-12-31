import { useEffect, useMemo, useState } from "react";
import {
  DeviceEventEmitter,
  Dimensions,
  Platform,
  StatusBar,
  useWindowDimensions
} from "react-native";

export type AppSafeInsets = {
  top: number;
  bottom: number;
  left: number;
  right: number;
};

let cachedNativeInsets: AppSafeInsets | null = null;
const nativeInsetListeners = new Set<(next: AppSafeInsets) => void>();
let nativeListenerInstalled = false;

function ensureNativeInsetsListener(): void {
  if (nativeListenerInstalled || Platform.OS !== "android" || Platform.isTV) {
    return;
  }
  nativeListenerInstalled = true;
  try {
    DeviceEventEmitter.addListener("onAndroidWindowInsets", payload => {
      if (!payload || typeof payload !== "object") return;
      const toSafeDp = (v: unknown) =>
        typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.min(120, Math.round(v)) : 0;
      const next: AppSafeInsets = {
        top: toSafeDp((payload as Record<string, unknown>).top),
        bottom: toSafeDp((payload as Record<string, unknown>).bottom),
        left: toSafeDp((payload as Record<string, unknown>).left),
        right: toSafeDp((payload as Record<string, unknown>).right)
      };
      if (
        cachedNativeInsets &&
        cachedNativeInsets.top === next.top &&
        cachedNativeInsets.bottom === next.bottom &&
        cachedNativeInsets.left === next.left &&
        cachedNativeInsets.right === next.right
      ) {
        return;
      }
      cachedNativeInsets = next;
      nativeInsetListeners.forEach(fn => fn(next));
    });
  } catch {
    // Safe fallback if DeviceEventEmitter is unavailable
  }
}

/**
 * Safe-area inset calculator for Expo SDK edgeToEdgeEnabled builds
 * where React Native's built-in <SafeAreaView> is a no-op on Android.
 *
 * Uses exact hardware WindowInsets emitted by MainActivity ("onAndroidWindowInsets")
 * when running on v2.0.7+ APKs, and falls back gracefully on older APKs.
 */
export function computeSafeInsets(params: {
  width: number;
  height: number;
  screenHeight?: number;
  screenWidth?: number;
  isTvLayout?: boolean;
  isFullscreen?: boolean;
  nativeInsets?: AppSafeInsets | null;
}): AppSafeInsets {
  const { width, height, isTvLayout = false, isFullscreen = false, nativeInsets } = params;

  if (isTvLayout || Platform.isTV) {
    return { top: 0, bottom: 0, left: 0, right: 0 };
  }

  const isPortrait = height >= width;
  const statusBarHeight =
    Platform.OS === "android" ? Math.max(0, StatusBar.currentHeight ?? 0) : 0;

  if (Platform.OS === "android") {
    if (nativeInsets) {
      if (isFullscreen) {
        return {
          top: isPortrait ? Math.max(nativeInsets.top, 16) : Math.max(10, Math.min(nativeInsets.top, 24)),
          bottom: isPortrait ? Math.max(nativeInsets.bottom, 16) : Math.max(10, nativeInsets.bottom),
          left: isPortrait ? 0 : nativeInsets.left,
          right: isPortrait ? 0 : nativeInsets.right
        };
      }
      if (isPortrait) {
        return {
          top: Math.max(nativeInsets.top, 12),
          bottom: Math.max(nativeInsets.bottom, 8),
          left: nativeInsets.left,
          right: nativeInsets.right
        };
      }
      return {
        top: Math.max(nativeInsets.top, 6),
        bottom: Math.max(nativeInsets.bottom, 6),
        left: nativeInsets.left,
        right: nativeInsets.right
      };
    }

    const screenH = params.screenHeight ?? Dimensions.get("screen").height;
    const rawBottom = Math.max(0, screenH - height - statusBarHeight);

    if (isFullscreen) {
      // In fullscreen player, keep video edge-to-edge and only supply safe HUD padding
      const isUltraWideLandscape = !isPortrait && width / Math.max(1, height) > 1.85;
      return {
        top: isPortrait ? Math.min(Math.max(statusBarHeight, 24), 48) : 12,
        bottom: isPortrait ? (rawBottom >= 16 ? Math.min(rawBottom, 72) : 28) : 14,
        left: isUltraWideLandscape ? Math.min(Math.max(statusBarHeight, 20), 48) : 0,
        right: isUltraWideLandscape ? Math.min(Math.max(statusBarHeight, 20), 48) : 0
      };
    }

    if (isPortrait) {
      // Some Android 15/16 edge-to-edge devices report StatusBar.currentHeight = 0 or
      // window.height === screen.height. Allow up to 72dp when rawBottom is reported so
      // taller 3-button navigation bars never cover the bottom dock.
      const top = Math.min(Math.max(statusBarHeight, 26), 54);
      const bottom =
        rawBottom >= 16
          ? Math.min(rawBottom, 72)
          : 14;
      return { top, bottom, left: 0, right: 0 };
    }

    // Mobile landscape (non-TV)
    const isTallAspect = width / Math.max(1, height) > 1.85;
    const sideCutout = isTallAspect ? Math.min(Math.max(statusBarHeight, 16), 44) : 0;
    return {
      top: Math.min(Math.max(statusBarHeight, 8), 24),
      bottom: rawBottom >= 10 ? Math.min(rawBottom, 56) : 6,
      left: sideCutout,
      right: sideCutout
    };
  }

  // iOS fallback (SafeAreaView handles actual hardware notch/indicator on iOS)
  return {
    top: isFullscreen ? 12 : 0,
    bottom: isFullscreen ? 16 : 0,
    left: isFullscreen && !isPortrait ? 20 : 0,
    right: isFullscreen && !isPortrait ? 20 : 0
  };
}

export function useAppSafeInsets(
  isTvLayout = false,
  isFullscreen = false
): AppSafeInsets {
  const { width, height } = useWindowDimensions();
  const [nativeInsets, setNativeInsets] = useState<AppSafeInsets | null>(() => cachedNativeInsets);

  useEffect(() => {
    if (Platform.OS !== "android" || isTvLayout || Platform.isTV) return;
    ensureNativeInsetsListener();
    if (cachedNativeInsets) setNativeInsets(cachedNativeInsets);
    const onChange = (next: AppSafeInsets) => setNativeInsets(next);
    nativeInsetListeners.add(onChange);
    return () => {
      nativeInsetListeners.delete(onChange);
    };
  }, [isTvLayout]);

  return useMemo(() => {
    const screen = Dimensions.get("screen");
    return computeSafeInsets({
      width,
      height,
      screenHeight: screen.height,
      screenWidth: screen.width,
      isTvLayout,
      isFullscreen,
      nativeInsets
    });
  }, [height, isFullscreen, isTvLayout, nativeInsets, width]);
}
