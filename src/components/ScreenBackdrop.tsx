import React, { useId } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { useTheme } from "../theme";

/**
 * Feather-light studio lighting backdrop that gives breathable depth to every screen
 * without dark crushed blacks or fake glass overlays.
 */
export function ScreenBackdrop() {
  const theme = useTheme();
  const rawId = useId().replace(/[^a-zA-Z0-9]/g, "");

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 420 900"
        preserveAspectRatio="xMidYMid slice"
      >
        <Defs>
          <RadialGradient id={`sb-top-${rawId}`} cx="50%" cy="-8%" r="68%">
            <Stop offset="0%" stopColor={theme.accent} stopOpacity="0.16" />
            <Stop offset="55%" stopColor={theme.accent} stopOpacity="0.045" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id={`sb-right-${rawId}`} cx="96%" cy="46%" r="58%">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.05" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="420" height="900" fill={`url(#sb-top-${rawId})`} />
        <Rect x="0" y="0" width="420" height="900" fill={`url(#sb-right-${rawId})`} />
      </Svg>
    </View>
  );
}
