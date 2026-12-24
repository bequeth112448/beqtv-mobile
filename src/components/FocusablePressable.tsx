import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Platform,
  Pressable,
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
};

export function FocusablePressable({
  style,
  containerStyle,
  focusedStyle,
  pressedStyle,
  disableFocusScale = false,
  onFocus,
  onBlur,
  ...rest
}: FocusablePressableProps) {
  const [focused, setFocused] = useState(false);
  const theme = useTheme();
  const scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (disableFocusScale) return;
    Animated.spring(scaleAnim, {
      toValue: focused ? (Platform.isTV ? 1.035 : 1.02) : 1,
      friction: 7,
      tension: 120,
      useNativeDriver: true
    }).start();
  }, [disableFocusScale, focused, scaleAnim]);

  return (
    <Animated.View
      style={[
        containerStyle,
        disableFocusScale
          ? undefined
          : { transform: [{ scale: scaleAnim }], zIndex: focused ? 10 : 0 }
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
          focused && [
            {
              borderColor: theme.accent,
              borderWidth: 2,
              elevation: 8,
              shadowColor: theme.accent,
              shadowOpacity: 0.35,
              shadowRadius: 8,
              shadowOffset: { width: 0, height: 2 }
            },
            focusedStyle
          ],
          pressed && [{ opacity: 0.82 }, pressedStyle]
        ]}
      />
    </Animated.View>
  );
}
