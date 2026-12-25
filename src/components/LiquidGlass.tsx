import React, { useId } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, {
  Defs,
  Ellipse,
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
 * High-craft Liquid Glass surface inspired by Apple Liquid Glass:
 * - Translucent tinted frost body letting ambient light refract through
 * - Diagonal specular sweep simulating curved glass thickness
 * - Bright top caustic rim highlight + subtle bottom counter-reflection
 * - Works identically on Android Phone, Tablet, and Android TV (zero native rebuilds).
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
    intensity === "elevated" ? "0.22" : intensity === "regular" ? "0.15" : "0.09";
  const midAlpha =
    intensity === "elevated" ? "0.08" : intensity === "regular" ? "0.055" : "0.03";
  const botAlpha =
    intensity === "elevated" ? "0.24" : intensity === "regular" ? "0.20" : "0.14";
  const rimPeak =
    intensity === "elevated" ? "0.72" : intensity === "regular" ? "0.52" : "0.34";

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
        <Svg width="100%" height="100%" viewBox="0 0 320 160" preserveAspectRatio="none">
          <Defs>
            {/* Primary diagonal glass depth */}
            <LinearGradient id={`lg-body-${rawId}`} x1="0" y1="0" x2="0.65" y2="1">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={topAlpha} />
              <Stop offset="34%" stopColor="#FFFFFF" stopOpacity={midAlpha} />
              <Stop offset="70%" stopColor="#05070C" stopOpacity="0.08" />
              <Stop offset="100%" stopColor="#040508" stopOpacity={botAlpha} />
            </LinearGradient>
            {/* Soft curved refraction sheen across upper glass face */}
            <LinearGradient id={`lg-sheen-${rawId}`} x1="0" y1="0" x2="0.9" y2="0.55">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.18" />
              <Stop offset="32%" stopColor="#FFFFFF" stopOpacity="0.04" />
              <Stop offset="55%" stopColor="#FFFFFF" stopOpacity="0" />
            </LinearGradient>
            {/* Subtle theme tint refraction in top-left corner */}
            <RadialGradient id={`lg-aura-${rawId}`} cx="10%" cy="6%" r="65%">
              <Stop
                offset="0%"
                stopColor={aura}
                stopOpacity={active ? "0.26" : tintColor ? "0.18" : "0.10"}
              />
              <Stop offset="60%" stopColor={aura} stopOpacity="0.02" />
              <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
            </RadialGradient>
            {/* Top caustic mirror rim */}
            <LinearGradient id={`lg-toprim-${rawId}`} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.06" />
              <Stop offset="24%" stopColor="#FFFFFF" stopOpacity={rimPeak} />
              <Stop offset="52%" stopColor="#FFFFFF" stopOpacity="0.34" />
              <Stop offset="82%" stopColor="#FFFFFF" stopOpacity="0.16" />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.05" />
            </LinearGradient>
            {/* Subtle bottom counter-reflection rim */}
            <LinearGradient id={`lg-botrim-${rawId}`} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.02" />
              <Stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.16" />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.02" />
            </LinearGradient>
          </Defs>

          <Rect x="0" y="0" width="320" height="160" fill={`url(#lg-body-${rawId})`} />
          <Rect x="0" y="0" width="320" height="160" fill={`url(#lg-aura-${rawId})`} />
          <Ellipse cx="68" cy="18" rx="140" ry="44" fill={`url(#lg-sheen-${rawId})`} />
          <Line
            x1="12"
            y1="0.9"
            x2="308"
            y2="0.9"
            stroke={`url(#lg-toprim-${rawId})`}
            strokeWidth="1.5"
          />
          <Line
            x1="28"
            y1="159.1"
            x2="292"
            y2="159.1"
            stroke={`url(#lg-botrim-${rawId})`}
            strokeWidth="1"
          />
        </Svg>
      </View>
      {children}
    </View>
  );
}

/**
 * Multi-layered soft ambient lighting canvas behind every screen.
 * Gives Liquid Glass cards real chromatic light orbs to refract so glass surfaces
 * read as genuine frosted depth instead of flat grey boxes.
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
          <RadialGradient id={`amb-a-${rawId}`} cx="18%" cy="10%" r="58%">
            <Stop offset="0%" stopColor={primary} stopOpacity="0.28" />
            <Stop offset="48%" stopColor={primary} stopOpacity="0.08" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id={`amb-b-${rawId}`} cx="90%" cy="32%" r="52%">
            <Stop offset="0%" stopColor={theme.glowSecondary} stopOpacity="0.95" />
            <Stop offset="55%" stopColor={theme.glowSecondary} stopOpacity="0.25" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id={`amb-c-${rawId}`} cx="26%" cy="76%" r="56%">
            <Stop offset="0%" stopColor={primary} stopOpacity="0.16" />
            <Stop offset="58%" stopColor={primary} stopOpacity="0.04" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id={`amb-d-${rawId}`} cx="84%" cy="94%" r="48%">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.06" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id={`amb-vig-${rawId}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#000000" stopOpacity="0.04" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0.46" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="420" height="900" fill={`url(#amb-a-${rawId})`} />
        <Rect x="0" y="0" width="420" height="900" fill={`url(#amb-b-${rawId})`} />
        <Rect x="0" y="0" width="420" height="900" fill={`url(#amb-c-${rawId})`} />
        <Rect x="0" y="0" width="420" height="900" fill={`url(#amb-d-${rawId})`} />
        <Rect x="0" y="0" width="420" height="900" fill={`url(#amb-vig-${rawId})`} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    overflow: "hidden"
  }
});
