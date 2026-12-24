import React, { useEffect, useRef } from "react";
import { Animated, Easing, type StyleProp, type ViewStyle } from "react-native";

type AnimatedScreenTransitionProps = {
  transitionKey: string;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
};

/**
 * Smooth fade + subtle lift transition applied whenever the user
 * switches between Home, Live TV, Discover, Plugins, and Settings.
 */
export function AnimatedScreenTransition({
  transitionKey,
  style,
  children
}: AnimatedScreenTransitionProps) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(12)).current;

  useEffect(() => {
    opacity.setValue(0);
    translateY.setValue(12);
    Animated.parallel([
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
    ]).start();
  }, [opacity, transitionKey, translateY]);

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
