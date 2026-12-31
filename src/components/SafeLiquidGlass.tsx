import React, { type ComponentRef, type RefObject } from "react";
import { Platform, View, type ViewProps } from "react-native";
import type {
  AndroidGlassTabsProps,
  GlassBackdropSourceProps
} from "expo-android-glass-view";
import { SafeBlurTargetView } from "./SafeBlurView";
import { isWsaOrEmulatorDevice } from "../deviceEnv";

type AndroidGlassModuleExports = {
  AndroidGlassTabs: React.ComponentType<AndroidGlassTabsProps>;
  GlassBackdropSource: React.ComponentType<GlassBackdropSourceProps>;
};

let cachedGlassMod: AndroidGlassModuleExports | null | undefined;

/**
 * Runtime-safe loader for native AGSL GPU Liquid Glass (expo-android-glass-view).
 * - Active on Android 13+ (API 33+) real phones when compiled into the APK (v1.8.0+)
 * - Safely returns null on Android TV, WSA/emulators (ANGLE/D3D11 RenderNode crashes),
 *   Android <= 12, or older APKs receiving OTA
 */
export function getAndroidLiquidGlassModule(): AndroidGlassModuleExports | null {
  if (cachedGlassMod !== undefined) return cachedGlassMod;
  if (Platform.OS !== "android" || Platform.isTV || isWsaOrEmulatorDevice()) {
    cachedGlassMod = null;
    return null;
  }
  const apiLevel = typeof Platform.Version === "number"
    ? Platform.Version
    : parseInt(String(Platform.Version || "0"), 10) || 0;
  if (apiLevel < 33) {
    cachedGlassMod = null;
    return null;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const expoCore = require("expo-modules-core") as {
      requireOptionalNativeModule?: (name: string) => unknown;
    };
    const nativeMod = expoCore?.requireOptionalNativeModule?.("ExpoAndroidGlassView");
    if (!nativeMod) {
      cachedGlassMod = null;
      return null;
    }
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require("expo-android-glass-view") as AndroidGlassModuleExports;
    cachedGlassMod =
      mod?.AndroidGlassTabs && mod?.GlassBackdropSource ? mod : null;
  } catch {
    cachedGlassMod = null;
  }
  return cachedGlassMod;
}

export function isAndroidLiquidGlassSupported(): boolean {
  return getAndroidLiquidGlassModule() !== null;
}

type SafeLiquidGlassBackdropProps = ViewProps & {
  sourceName?: string;
  enabled?: boolean;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
};

/**
 * Wraps the main screen workspace as a backdrop source:
 * - On Android 13+ (v1.8.0+ APK): uses GlassBackdropSource for real GPU AGSL refraction + blur.
 *   When `enabled` is false, passes an empty name so our patched GlassBackdropSource skips all
 *   display-list capture with zero React tree remounting.
 * - On Android <= 12 or v1.7.0 APK: falls back to SafeBlurTargetView (expo-blur)
 * - On Android TV: plain View with zero backdrop capture overhead
 */
export const SafeLiquidGlassBackdrop = React.memo(function SafeLiquidGlassBackdrop({
  sourceName = "screen",
  enabled = true,
  blurTargetRef,
  children,
  ...rest
}: SafeLiquidGlassBackdropProps) {
  const glassMod = getAndroidLiquidGlassModule();
  if (glassMod) {
    const BackdropSource = glassMod.GlassBackdropSource;
    return (
      <BackdropSource name={enabled ? sourceName : ""} {...rest}>
        {children}
      </BackdropSource>
    );
  }
  return (
    <SafeBlurTargetView ref={blurTargetRef} {...rest}>
      {children}
    </SafeBlurTargetView>
  );
});

export type ExtendedAndroidGlassTabsProps = AndroidGlassTabsProps & {
  dropletThemeColor?: string;
  dropletCenterGlow?: number;
  dropletRoundness?: number;
  dropletSlideDurationMs?: number;
  uniforms?: Record<string, number>;
};

export const SafeAndroidGlassTabs = React.memo(function SafeAndroidGlassTabs(
  props: ExtendedAndroidGlassTabsProps
) {
  const glassMod = getAndroidLiquidGlassModule();
  if (!glassMod) return null;
  const NativeTabs = glassMod.AndroidGlassTabs as React.ComponentType<ExtendedAndroidGlassTabsProps>;
  return <NativeTabs {...props} />;
});
