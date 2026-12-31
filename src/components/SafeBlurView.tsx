import React, { type ComponentRef, type RefObject } from "react";
import { Platform, View, type ViewProps } from "react-native";
import { isWsaOrEmulatorDevice } from "../deviceEnv";

type ExpoBlurExports = {
  BlurView: React.ComponentType<
    ViewProps & {
      blurTarget?: RefObject<ComponentRef<typeof View> | null>;
      tint?: string;
      intensity?: number;
      blurReductionFactor?: number;
      blurMethod?: "none" | "dimezisBlurView" | "dimezisBlurViewSdk31Plus";
    }
  >;
  BlurTargetView: React.ComponentType<
    ViewProps & { ref?: React.Ref<ComponentRef<typeof View>> }
  >;
};

let cachedNativeBlur: ExpoBlurExports | null | undefined;

/**
 * Runtime check so the JS bundle remains 100% OTA-safe on older APKs without ExpoBlur,
 * while enabling true real-time native Dimezis BlurView backdrop blur on new APKs!
 * Disabled on WSA/emulators where RenderScript/RenderNode readback can crash ANGLE/D3D11.
 */
export function getNativeBlurModule(): ExpoBlurExports | null {
  if (cachedNativeBlur !== undefined) return cachedNativeBlur;
  if (Platform.OS === "web" || isWsaOrEmulatorDevice()) {
    cachedNativeBlur = null;
    return null;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const expoCore = require("expo-modules-core") as {
      requireOptionalNativeModule?: (name: string) => unknown;
    };
    const nativeMod = expoCore?.requireOptionalNativeModule?.("ExpoBlur");
    if (!nativeMod) {
      cachedNativeBlur = null;
      return null;
    }
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require("expo-blur") as ExpoBlurExports;
    cachedNativeBlur = mod?.BlurView && mod?.BlurTargetView ? mod : null;
  } catch {
    cachedNativeBlur = null;
  }
  return cachedNativeBlur;
}

export function isNativeBlurAvailable(): boolean {
  return getNativeBlurModule() !== null;
}

export const SafeBlurTargetView = React.forwardRef<ComponentRef<typeof View>, ViewProps>(
  function SafeBlurTargetView(props, ref) {
    const mod = getNativeBlurModule();
    if (mod && !Platform.isTV) {
      const Target = mod.BlurTargetView;
      return <Target ref={ref} {...props} />;
    }
    return <View ref={ref} {...props} />;
  }
);

export type SafeBlurViewProps = ViewProps & {
  blurTarget?: RefObject<ComponentRef<typeof View> | null>;
  intensity?: number;
  blurReductionFactor?: number;
  tint?: string;
};

export const SafeBlurView = React.memo(function SafeBlurView({
  blurTarget,
  intensity = 46,
  blurReductionFactor = 3,
  tint = "dark",
  style,
  children,
  ...rest
}: SafeBlurViewProps) {
  const mod = getNativeBlurModule();
  if (mod && !Platform.isTV) {
    const NativeBlur = mod.BlurView;
    return (
      <NativeBlur
        blurTarget={blurTarget}
        blurMethod="dimezisBlurView"
        intensity={intensity}
        blurReductionFactor={blurReductionFactor}
        tint={tint}
        style={style}
        {...rest}
      >
        {children}
      </NativeBlur>
    );
  }
  return (
    <View style={style} {...rest}>
      {children}
    </View>
  );
});
