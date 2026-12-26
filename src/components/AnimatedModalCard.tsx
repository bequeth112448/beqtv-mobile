import React, { useEffect, useRef } from "react";
import { Animated, Easing, Platform, type StyleProp, type ViewStyle } from "react-native";

type AnimatedModalCardProps = {
  visible?: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
};

/**
 * Smooth spring zoom-in + fade-in entrance wrapper for any popup/modal card.
 * Uses a fast fade-only entrance on Android TV to avoid spring scaling stutter.
 */
export function AnimatedModalCard({
  visible = true,
  style,
  children
}: AnimatedModalCardProps) {
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(Platform.isTV ? 1 : 0.92)).current;

  useEffect(() => {
    if (!visible) return;
    if (Platform.isTV) {
      opacity.setValue(0);
      const anim = Animated.timing(opacity, {
        toValue: 1,
        duration: 120,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true
      });
      anim.start();
      return () => anim.stop();
    }
    opacity.setValue(0);
    scale.setValue(0.92);
    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 190,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true
      }),
      Animated.spring(scale, {
        toValue: 1,
        friction: 7,
        tension: 140,
        useNativeDriver: true
      })
    ]);
    anim.start();
    return () => anim.stop();
  }, [opacity, scale, visible]);

  return (
    <Animated.View
      style={
        Platform.isTV
          ? [style, { opacity }]
          : [style, { opacity, transform: [{ scale }] }]
      }
    >
      {children}
    </Animated.View>
  );
}
