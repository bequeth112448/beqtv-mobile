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
 * Airy frosted Liquid Glass card:
 * - Translucent light-catching slate body
 * - Clean top-to-bottom specular sheen
 * - Crisp top rim highlight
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
    intensity === "elevated" ? "0.18" : intensity === "regular" ? "0.13" : "0.08";
  const rimPeak =
    intensity === "elevated" ? "0.52" : intensity === "regular" ? "0.36" : "0.24";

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
            <LinearGradient id={`lg-body-${rawId}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={topAlpha} />
              <Stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.03" />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.01" />
            </LinearGradient>
            <LinearGradient id={`lg-toprim-${rawId}`} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.06" />
              <Stop offset="35%" stopColor="#FFFFFF" stopOpacity={rimPeak} />
              <Stop offset="65%" stopColor="#FFFFFF" stopOpacity={rimPeak} />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.06" />
            </LinearGradient>
          </Defs>

          <Rect x="0" y="0" width="320" height="160" fill={`url(#lg-body-${rawId})`} />
          <Line
            x1="14"
            y1="0.9"
            x2="306"
            y2="0.9"
            stroke={`url(#lg-toprim-${rawId})`}
            strokeWidth="1.25"
          />
        </Svg>
      </View>
      {children}
    </View>
  );
}

/**
 * Bright, airy ambient lighting backdrop giving screens warmth and depth
 * without any heavy dark vignette.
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
          <RadialGradient id={`amb-top-${rawId}`} cx="50%" cy="-4%" r="72%">
            <Stop offset="0%" stopColor={primary} stopOpacity="0.22" />
            <Stop offset="50%" stopColor={primary} stopOpacity="0.08" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id={`amb-right-${rawId}`} cx="95%" cy="38%" r="60%">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.10" />
            <Stop offset="60%" stopColor="#FFFFFF" stopOpacity="0.03" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id={`amb-bot-${rawId}`} cx="18%" cy="88%" r="65%">
            <Stop offset="0%" stopColor={theme.glowSecondary} stopOpacity="1" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="420" height="900" fill={`url(#amb-top-${rawId})`} />
        <Rect x="0" y="0" width="420" height="900" fill={`url(#amb-right-${rawId})`} />
        <Rect x="0" y="0" width="420" height="900" fill={`url(#amb-bot-${rawId})`} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    overflow: "hidden"
  }
});
