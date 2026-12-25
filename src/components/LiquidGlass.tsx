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
 * Apple Liquid Glass surface (iOS 26 / tvOS inspired):
 * - Thicker 1.5px translucent lens border catching light
 * - Diagonal glass refraction body with upper elliptical specular sheen
 * - Bright top caustic highlight + crisp bottom counter-reflection rim
 */
export function LiquidGlassCard({
  style,
  radius = RADII.lg,
  intensity = "regular",
  active = false,
  noBorder = false,
  children
}: LiquidGlassCardProps) {
  const theme = useTheme();
  const rawId = useId().replace(/[^a-zA-Z0-9]/g, "");

  const topAlpha =
    intensity === "elevated" ? "0.26" : intensity === "regular" ? "0.18" : "0.12";
  const midAlpha =
    intensity === "elevated" ? "0.10" : intensity === "regular" ? "0.065" : "0.04";
  const rimPeak =
    intensity === "elevated" ? "0.82" : intensity === "regular" ? "0.62" : "0.42";

  return (
    <View
      style={[
        styles.base,
        {
          borderRadius: radius,
          backgroundColor: active ? theme.active : theme.surfaceGlass,
          borderWidth: noBorder ? 0 : theme.glassBorderWidth,
          borderColor: active ? theme.activeBorder : theme.glassEdge
        },
        style
      ]}
    >
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%" viewBox="0 0 320 160" preserveAspectRatio="none">
          <Defs>
            {/* Primary diagonal glass thickness gradient */}
            <LinearGradient id={`lg-body-${rawId}`} x1="0" y1="0" x2="0.8" y2="1">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={topAlpha} />
              <Stop offset="42%" stopColor="#FFFFFF" stopOpacity={midAlpha} />
              <Stop offset="76%" stopColor="#FFFFFF" stopOpacity="0.02" />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.07" />
            </LinearGradient>
            {/* Curved lens specular sheen */}
            <LinearGradient id={`lg-sheen-${rawId}`} x1="0" y1="0" x2="0.8" y2="0.6">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.26" />
              <Stop offset="42%" stopColor="#FFFFFF" stopOpacity="0.05" />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </LinearGradient>
            {/* Top caustic mirror rim */}
            <LinearGradient id={`lg-toprim-${rawId}`} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.14" />
              <Stop offset="26%" stopColor="#FFFFFF" stopOpacity={rimPeak} />
              <Stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.45" />
              <Stop offset="82%" stopColor="#FFFFFF" stopOpacity="0.24" />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.10" />
            </LinearGradient>
            {/* Bottom counter-reflection rim */}
            <LinearGradient id={`lg-botrim-${rawId}`} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.06" />
              <Stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.28" />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.06" />
            </LinearGradient>
          </Defs>

          <Rect x="0" y="0" width="320" height="160" fill={`url(#lg-body-${rawId})`} />
          <Ellipse cx="78" cy="14" rx="150" ry="42" fill={`url(#lg-sheen-${rawId})`} />
          <Line
            x1="10"
            y1="1.1"
            x2="310"
            y2="1.1"
            stroke={`url(#lg-toprim-${rawId})`}
            strokeWidth="1.8"
          />
          <Line
            x1="20"
            y1="158.9"
            x2="300"
            y2="158.9"
            stroke={`url(#lg-botrim-${rawId})`}
            strokeWidth="1.2"
          />
        </Svg>
      </View>
      {children}
    </View>
  );
}

/**
 * Luminous iOS 26 / Liquid Glass ambient mesh backdrop so frosted glass panels
 * refract soft multi-tone light smoothly across the entire canvas.
 */
export function CinemaAmbientBackdrop({
  accentOverride
}: {
  accentOverride?: string;
}) {
  const theme = useTheme();
  const rawId = useId().replace(/[^a-zA-Z0-9]/g, "");
  const primary = accentOverride || theme.accent;
  const secondary = theme.accentSecondary;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 420 900"
        preserveAspectRatio="xMidYMid slice"
      >
        <Defs>
          <RadialGradient id={`amb-a-${rawId}`} cx="18%" cy="6%" r="68%">
            <Stop offset="0%" stopColor={primary} stopOpacity="0.34" />
            <Stop offset="48%" stopColor={primary} stopOpacity="0.12" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id={`amb-b-${rawId}`} cx="92%" cy="32%" r="62%">
            <Stop offset="0%" stopColor={secondary} stopOpacity="0.26" />
            <Stop offset="52%" stopColor={secondary} stopOpacity="0.08" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id={`amb-c-${rawId}`} cx="14%" cy="74%" r="64%">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.11" />
            <Stop offset="58%" stopColor="#FFFFFF" stopOpacity="0.03" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id={`amb-d-${rawId}`} cx="86%" cy="92%" r="58%">
            <Stop offset="0%" stopColor={primary} stopOpacity="0.24" />
            <Stop offset="56%" stopColor={primary} stopOpacity="0.07" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="420" height="900" fill={`url(#amb-a-${rawId})`} />
        <Rect x="0" y="0" width="420" height="900" fill={`url(#amb-b-${rawId})`} />
        <Rect x="0" y="0" width="420" height="900" fill={`url(#amb-c-${rawId})`} />
        <Rect x="0" y="0" width="420" height="900" fill={`url(#amb-d-${rawId})`} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    overflow: "hidden"
  }
});
