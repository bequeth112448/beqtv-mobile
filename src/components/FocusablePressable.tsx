import React, { useState } from "react";
import {
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle
} from "react-native";
import { useTheme } from "../theme";

type FocusablePressableProps = Omit<PressableProps, "style"> & {
  style?: StyleProp<ViewStyle>;
  focusedStyle?: StyleProp<ViewStyle>;
  pressedStyle?: StyleProp<ViewStyle>;
};

export function FocusablePressable({
  style,
  focusedStyle,
  pressedStyle,
  onFocus,
  onBlur,
  ...rest
}: FocusablePressableProps) {
  const [focused, setFocused] = useState(false);
  const theme = useTheme();

  return (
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
            borderWidth: 2
          },
          focusedStyle
        ],
        pressed && [{ opacity: 0.8 }, pressedStyle]
      ]}
    />
  );
}
