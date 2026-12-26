import React, { useId } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { useTheme } from "../theme";
import { useIsTvMode } from "../tvScale";

/**
 * Feather-light studio lighting backdrop that gives breathable depth to every screen.
 * Uses a zero-SVG native translucent glow on Android TV to eliminate GPU overdraw lag.
 */
export const ScreenBackdrop = React.memo(function ScreenBackdrop() {
  const theme = useTheme();
  const isTv = useIsTvMode();
  const rawId = useId().replace(/[^a-zA-Z0-9]/g, "");

  if (isTv) {
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 220,
            backgroundColor: theme.accent,
            opacity: 0.045
          }}
        />
      </View>
    );
  }

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg
        width="100%"
        height="45%"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        style={styles.topBand}
      >
        <Defs>
          <LinearGradient id={`sb-lin-${rawId}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={theme.accent} stopOpacity="0.14" />
            <Stop offset="55%" stopColor={theme.accent} stopOpacity="0.035" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill={`url(#sb-lin-${rawId})`} />
      </Svg>
    </View>
  );
});

const styles = StyleSheet.create({
  topBand: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0
  }
});
