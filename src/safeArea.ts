import { useMemo } from "react";
import { Dimensions, Platform, StatusBar, useWindowDimensions } from "react-native";

export type AppSafeInsets = {
  top: number;
  bottom: number;
  left: number;
  right: number;
};

/**
 * Pure JS/RN safe-area inset calculator for Expo SDK edgeToEdgeEnabled builds
 * where React Native's built-in <SafeAreaView> is a no-op on Android.
 *
 * 100% OTA-safe (zero extra native module required).
 */
export function computeSafeInsets(params: {
  width: number;
  height: number;
  screenHeight?: number;
  screenWidth?: number;
  isTvLayout?: boolean;
  isFullscreen?: boolean;
}): AppSafeInsets {
  const { width, height, isTvLayout = false, isFullscreen = false } = params;

  if (isTvLayout || Platform.isTV) {
    return { top: 0, bottom: 0, left: 0, right: 0 };
  }

  const isPortrait = height >= width;
  const statusBarHeight =
    Platform.OS === "android" ? Math.max(0, StatusBar.currentHeight ?? 0) : 0;

  if (Platform.OS === "android") {
    const screenH = params.screenHeight ?? Dimensions.get("screen").height;
    const screenW = params.screenWidth ?? Dimensions.get("screen").width;
    const rawBottom = Math.max(0, screenH - height - statusBarHeight);

    if (isFullscreen) {
      // In fullscreen player, keep video edge-to-edge and only supply safe HUD padding
      const isUltraWideLandscape = !isPortrait && width / Math.max(1, height) > 1.85;
      return {
        top: isPortrait ? Math.min(Math.max(statusBarHeight, 24), 48) : 12,
        bottom: isPortrait ? (rawBottom >= 16 ? Math.min(rawBottom, 56) : 28) : 14,
        left: isUltraWideLandscape ? Math.min(Math.max(statusBarHeight, 20), 40) : 0,
        right: isUltraWideLandscape ? Math.min(Math.max(statusBarHeight, 20), 40) : 0
      };
    }

    if (isPortrait) {
      // Some Android 15/16 edge-to-edge devices report StatusBar.currentHeight = 0 or
      // window.height === screen.height even with a cutout / 3-button nav bar.
      const top = Math.min(Math.max(statusBarHeight, 26), 54);
      const bottom =
        rawBottom >= 16
          ? Math.min(rawBottom, 64)
          : screenH / Math.max(1, screenW) >= 1.75
            ? 38
            : 22;
      return { top, bottom, left: 0, right: 0 };
    }

    // Mobile landscape (non-TV)
    const isTallAspect = width / Math.max(1, height) > 1.85;
    const sideCutout = isTallAspect ? Math.min(Math.max(statusBarHeight, 16), 36) : 0;
    return {
      top: Math.min(Math.max(statusBarHeight, 8), 24),
      bottom: rawBottom >= 10 ? Math.min(rawBottom, 28) : 10,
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
  return useMemo(() => {
    const screen = Dimensions.get("screen");
    return computeSafeInsets({
      width,
      height,
      screenHeight: screen.height,
      screenWidth: screen.width,
      isTvLayout,
      isFullscreen
    });
  }, [height, isFullscreen, isTvLayout, width]);
}
