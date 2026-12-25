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
 * Clean smoked-graphite Liquid Glass surface (Apple TV+ / Netflix luxury feel):
 * - Neutral smoked glass fill (no muddy colored wash)
 * - Soft top-to-bottom specular depth
 * - Razor-thin top caustic edge highlight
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
    intensity === "elevated" ? "0.10" : intensity === "regular" ? "0.065" : "0.04";
  const rimPeak =
    intensity === "elevated" ? "0.34" : intensity === "regular" ? "0.22" : "0.14";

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
              <Stop offset="40%" stopColor="#FFFFFF" stopOpacity="0.015" />
              <Stop offset="100%" stopColor="#000000" stopOpacity="0.16" />
            </LinearGradient>
            <LinearGradient id={`lg-toprim-${rawId}`} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.02" />
              <Stop offset="35%" stopColor="#FFFFFF" stopOpacity={rimPeak} />
              <Stop offset="65%" stopColor="#FFFFFF" stopOpacity={rimPeak} />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.02" />
            </LinearGradient>
          </Defs>

          <Rect x="0" y="0" width="320" height="160" fill={`url(#lg-body-${rawId})`} />
          <Line
            x1="14"
            y1="0.8"
            x2="306"
            y2="0.8"
            stroke={`url(#lg-toprim-${rawId})`}
            strokeWidth="1.2"
          />
        </Svg>
      </View>
      {children}
    </View>
  );
}

/**
 * Restrained cinema ambient backdrop:
 * Neutral deep obsidian canvas with a whisper of top-center overhead light so
 * content posters and the single theme accent always stay crisp and harmonious.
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
          <RadialGradient id={`amb-top-${rawId}`} cx="50%" cy="-8%" r="62%">
            <Stop offset="0%" stopColor={primary} stopOpacity="0.11" />
            <Stop offset="55%" stopColor={primary} stopOpacity="0.025" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id={`amb-neutral-${rawId}`} cx="50%" cy="22%" r="72%">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.03" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="420" height="900" fill={`url(#amb-top-${rawId})`} />
        <Rect x="0" y="0" width="420" height="900" fill={`url(#amb-neutral-${rawId})`} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    overflow: "hidden"
  }
});
