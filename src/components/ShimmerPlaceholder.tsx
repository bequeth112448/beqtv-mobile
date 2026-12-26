import React, { useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  Platform,
  View,
  type StyleProp,
  type ViewStyle
} from "react-native";

type ShimmerPlaceholderProps = {
  width?: number | `${number}%`;
  height: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * Lightweight 60fps native-driver pulsing skeleton block for loading states.
 */
export const ShimmerPlaceholder = React.memo(function ShimmerPlaceholder({
  width = "100%",
  height,
  borderRadius = 8,
  style
}: ShimmerPlaceholderProps) {
  const opacity = useRef(new Animated.Value(0.32)).current;

  useEffect(() => {
    if (Platform.isTV) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.72,
          duration: 680,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true
        }),
        Animated.timing(opacity, {
          toValue: 0.32,
          duration: 680,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true
        })
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  if (Platform.isTV) {
    return (
      <View
        style={[
          {
            width,
            height,
            borderRadius,
            backgroundColor: "rgba(255, 255, 255, 0.14)",
            opacity: 0.45
          },
          style
        ]}
      />
    );
  }

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: "rgba(255, 255, 255, 0.14)",
          opacity
        },
        style
      ]}
    />
  );
});
