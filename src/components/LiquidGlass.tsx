import React, { useId } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, {
  Defs,
  Line,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop
} from "react-native-svg";
import { RADII, useTheme } from "../theme";

type LiquidGlassCardProps = {
  style?: StyleProp<ViewStyle>;
  radius?: number;
  intensity?: "subtle" | "regular" | "elevated";
  tintColor?: string;
  active?: boolean;
  noBorder?: boolean;
  children?: React.ReactNode;
};

/**
 * Pure GPU/SVG Liquid Glass surface that works identically across Android Phone,
 * Tablet, and Android TV (zero native blur rebuild required, instant OTA ready).
 *
 * Combines:
 * - Translucent multi-stop diagonal glass refraction fill
 * - Optional soft ambient corner aura
 * - Specular top-edge liquid light rim (caustic highlight)
 * - Crisp 1px outer glass edge
 */
export function LiquidGlassCard({
  style,
  radius = RADII.lg,
  intensity = "regular",
  tintColor,
  active = false,
  noBorder = false,
  children
}: LiquidGlassCardProps) {
  const theme = useTheme();
  const rawId = useId().replace(/[^a-zA-Z0-9]/g, "");
  const aura = tintColor || theme.accent;

  const topAlpha =
    intensity === "elevated" ? "0.15" : intensity === "regular" ? "0.105" : "0.065";
  const midAlpha =
    intensity === "elevated" ? "0.07" : intensity === "regular" ? "0.045" : "0.025";
  const sheenPeak =
    intensity === "elevated" ? "0.48" : intensity === "regular" ? "0.34" : "0.22";

  return (
    <View
      style={[
        styles.base,
        {
          borderRadius: radius,
          backgroundColor: active ? theme.active : theme.surfaceGlass,
          borderWidth: noBorder ? 0 : 1,
          borderColor: active ? theme.activeBorder : theme.glassEdge
        },
        style
      ]}
    >
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%" viewBox="0 0 300 160" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id={`lg-fill-${rawId}`} x1="0" y1="0" x2="0.85" y2="1">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={topAlpha} />
              <Stop offset="46%" stopColor="#FFFFFF" stopOpacity={midAlpha} />
              <Stop offset="100%" stopColor="#000000" stopOpacity="0.18" />
            </LinearGradient>
            <RadialGradient id={`lg-aura-${rawId}`} cx="14%" cy="8%" r="72%">
              <Stop
                offset="0%"
                stopColor={aura}
                stopOpacity={active ? "0.24" : tintColor ? "0.14" : "0.07"}
              />
              <Stop offset="65%" stopColor={aura} stopOpacity="0.02" />
              <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
            </RadialGradient>
            <LinearGradient id={`lg-sheen-${rawId}`} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.03" />
              <Stop offset="26%" stopColor="#FFFFFF" stopOpacity={sheenPeak} />
              <Stop offset="58%" stopColor="#FFFFFF" stopOpacity="0.18" />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.03" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="300" height="160" fill={`url(#lg-fill-${rawId})`} />
          <Rect x="0" y="0" width="300" height="160" fill={`url(#lg-aura-${rawId})`} />
          <Line
            x1="12"
            y1="0.8"
            x2="288"
            y2="0.8"
            stroke={`url(#lg-sheen-${rawId})`}
            strokeWidth="1.25"
          />
        </Svg>
      </View>
      {children}
    </View>
  );
}

/**
 * Ambient Netflix-cinema + Liquid Glass backdrop used behind screens so translucent
 * glass surfaces have rich depth to refract without loud neon clutter.
 */
export function CinemaAmbientBackdrop({
  accentOverride
}: {
  accentOverride?: string;
}) {
  const theme = useTheme();
  const rawId = useId().replace(/[^a-zA-Z0-9]/g, "");
  const primary = accentOverride || theme.accent;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 420 900"
        preserveAspectRatio="xMidYMid slice"
      >
        <Defs>
          <RadialGradient id={`cin-top-${rawId}`} cx="50%" cy="-6%" r="68%">
            <Stop offset="0%" stopColor={primary} stopOpacity="0.20" />
            <Stop offset="45%" stopColor={primary} stopOpacity="0.06" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id={`cin-side-${rawId}`} cx="92%" cy="38%" r="54%">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.045" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id={`cin-vig-${rawId}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#000000" stopOpacity="0" />
            <Stop offset="72%" stopColor="#000000" stopOpacity="0.16" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0.52" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="420" height="900" fill={`url(#cin-top-${rawId})`} />
        <Rect x="0" y="0" width="420" height="900" fill={`url(#cin-side-${rawId})`} />
        <Rect x="0" y="0" width="420" height="900" fill={`url(#cin-vig-${rawId})`} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    overflow: "hidden"
  }
});
