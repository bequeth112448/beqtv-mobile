import React, { useEffect, useRef } from "react";
import { Animated, Easing, Platform, View, type StyleProp, type ViewStyle } from "react-native";

type AnimatedScreenTransitionProps = {
  transitionKey: string;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
};

/**
 * Smooth fade + subtle lift transition applied whenever the user
 * switches between Home, Live TV, Discover, Plugins, and Settings.
 * Bypassed on Android TV to avoid full-screen hardware alpha compositing stutter.
 */
export function AnimatedScreenTransition({
  transitionKey,
  style,
  children
}: AnimatedScreenTransitionProps) {
  const opacity = useRef(new Animated.Value(Platform.isTV ? 1 : 0)).current;
  const translateY = useRef(new Animated.Value(Platform.isTV ? 0 : 12)).current;

  useEffect(() => {
    if (Platform.isTV) return;
    opacity.setValue(0);
    translateY.setValue(12);
    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true
      })
    ]);
    anim.start();
    return () => anim.stop();
  }, [opacity, transitionKey, translateY]);

  if (Platform.isTV) {
    return <View style={[{ flex: 1 }, style]}>{children}</View>;
  }

  return (
    <Animated.View
      style={[
        { flex: 1, opacity, transform: [{ translateY }] },
        style
      ]}
    >
      {children}
    </Animated.View>
  );
}
