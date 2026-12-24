import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle
} from "react-native";
import { useTheme } from "../theme";

type FocusablePressableProps = Omit<PressableProps, "style"> & {
  style?: StyleProp<ViewStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  focusedStyle?: StyleProp<ViewStyle>;
  pressedStyle?: StyleProp<ViewStyle>;
  disableFocusScale?: boolean;
  focusRadius?: number;
};

/**
 * TV & mobile focus wrapper with a zero-layout-shift inner focus ring.
 * Because the focus ring is rendered as an absolute overlay matching the
 * element's exact borderRadius, focused items never expand or clip past
 * parent borders on Android TV.
 */
export function FocusablePressable({
  style,
  containerStyle,
  focusedStyle,
  pressedStyle,
  disableFocusScale = false,
  focusRadius,
  onFocus,
  onBlur,
  children,
  ...rest
}: FocusablePressableProps) {
  const [focused, setFocused] = useState(false);
  const theme = useTheme();
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const resolvedRadius = useMemo(() => {
    if (typeof focusRadius === "number") return focusRadius;
    const flat = StyleSheet.flatten(style);
    if (typeof flat?.borderRadius === "number") return flat.borderRadius;
    return 0;
  }, [focusRadius, style]);

  useEffect(() => {
    if (disableFocusScale) return;
    Animated.spring(scaleAnim, {
      toValue: focused ? (Platform.isTV ? 1.018 : 1.012) : 1,
      friction: 8,
      tension: 150,
      useNativeDriver: true
    }).start();
  }, [disableFocusScale, focused, scaleAnim]);

  return (
    <Animated.View
      style={[
        containerStyle,
        disableFocusScale
          ? { zIndex: focused ? 20 : 0 }
          : { transform: [{ scale: scaleAnim }], zIndex: focused ? 20 : 0 }
      ]}
    >
      <Pressable
        focusable
        {...rest}
        onFocus={event => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={event => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={({ pressed }) => [
          style,
          focused && focusedStyle,
          pressed && [{ opacity: 0.84 }, pressedStyle]
        ]}
      >
        {state => (
          <>
            {typeof children === "function" ? children(state) : children}
            {focused && (
              <View
                pointerEvents="none"
                style={[
                  styles.focusRing,
                  {
                    borderRadius: resolvedRadius,
                    borderColor: theme.accent,
                    backgroundColor: theme.focusWash
                  }
                ]}
              />
            )}
          </>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  focusRing: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderWidth: 2,
    zIndex: 99
  }
});
