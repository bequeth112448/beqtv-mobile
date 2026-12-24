import React, { useEffect, useRef } from "react";
import { Animated, Easing, type StyleProp, type ViewStyle } from "react-native";

type AnimatedModalCardProps = {
  visible?: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
};

/**
 * Smooth spring zoom-in + fade-in entrance wrapper for any popup/modal card.
 * Reuse this for all existing and future modals so every dialog feels cohesive.
 */
export function AnimatedModalCard({
  visible = true,
  style,
  children
}: AnimatedModalCardProps) {
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.92)).current;

  useEffect(() => {
    if (!visible) return;
    opacity.setValue(0);
    scale.setValue(0.92);
    Animated.parallel([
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
    ]).start();
  }, [opacity, scale, visible]);

  return (
    <Animated.View
      style={[
        style,
        { opacity, transform: [{ scale }] }
      ]}
    >
      {children}
    </Animated.View>
  );
}
