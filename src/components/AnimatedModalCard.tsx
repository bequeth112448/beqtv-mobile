import React, { useEffect, useRef } from "react";
import { Animated, Easing, View, type StyleProp, type ViewStyle } from "react-native";
import { useIsTvMode } from "../tvScale";

type AnimatedModalCardProps = {
  visible?: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
};

/**
 * Smooth spring zoom-in + fade-in entrance wrapper for any popup/modal card.
 * Uses an instant native View on Android TV to avoid spring scaling / alpha layer stutter.
 */
export function AnimatedModalCard({
  visible = true,
  style,
  children
}: AnimatedModalCardProps) {
  const isTv = useIsTvMode();
  const opacity = useRef(new Animated.Value(isTv ? 1 : 0)).current;
  const scale = useRef(new Animated.Value(isTv ? 1 : 0.92)).current;

  useEffect(() => {
    if (!visible || isTv) return;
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
  }, [isTv, opacity, scale, visible]);

  if (isTv) {
    return <View style={style}>{children}</View>;
  }

  return (
    <Animated.View style={[style, { opacity, transform: [{ scale }] }]}>
      {children}
    </Animated.View>
  );
}
