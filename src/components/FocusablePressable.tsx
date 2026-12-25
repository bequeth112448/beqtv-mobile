import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type PressableStateCallbackType,
  type StyleProp,
  type ViewStyle
} from "react-native";
import { useTheme } from "../theme";

type FocusableState = PressableStateCallbackType & { focused: boolean };

type FocusablePressableProps = Omit<PressableProps, "style" | "children"> & {
  style?: StyleProp<ViewStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  focusedStyle?: StyleProp<ViewStyle>;
  pressedStyle?: StyleProp<ViewStyle>;
  disableFocusScale?: boolean;
  focusRadius?: number;
  focusBorderColor?: string;
  children?: React.ReactNode | ((state: FocusableState) => React.ReactNode);
};

/**
 * Crisp TV, Tablet & Mobile focus wrapper with a zero-layout-shift inner focus ring.
 * Switches automatically to a clean white ring on solid accent/white buttons so
 * D-pad focus stays unmistakable across every theme and screen.
 */
export function FocusablePressable({
  style,
  containerStyle,
  focusedStyle,
  pressedStyle,
  disableFocusScale = false,
  focusRadius,
  focusBorderColor,
  disabled,
  focusable = true,
  accessible,
  onFocus,
  onBlur,
  children,
  ...rest
}: FocusablePressableProps) {
  const [focused, setFocused] = useState(false);
  const theme = useTheme();
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const canFocus = Boolean(focusable) && !disabled;

  const flatStyle = useMemo(() => StyleSheet.flatten(style), [style]);

  const resolvedRadius = useMemo(() => {
    if (typeof focusRadius === "number") return focusRadius;
    if (typeof flatStyle?.borderRadius === "number") return flatStyle.borderRadius;
    return 0;
  }, [focusRadius, flatStyle?.borderRadius]);

  const isSolidAccent = useMemo(() => {
    const bg = flatStyle?.backgroundColor;
    if (typeof bg !== "string") return false;
    const lower = bg.trim().toLowerCase();
    return lower === theme.accent.trim().toLowerCase() || lower === "#ffffff";
  }, [flatStyle?.backgroundColor, theme.accent]);

  useEffect(() => {
    if (!canFocus && focused) {
      setFocused(false);
    }
  }, [canFocus, focused]);

  useEffect(() => {
    if (disableFocusScale) return;
    if (Platform.isTV) {
      Animated.timing(scaleAnim, {
        toValue: focused && canFocus ? 1.03 : 1,
        duration: 95,
        useNativeDriver: true
      }).start();
      return;
    }
    Animated.spring(scaleAnim, {
      toValue: focused && canFocus ? 1.015 : 1,
      friction: 8,
      tension: 160,
      useNativeDriver: true
    }).start();
  }, [canFocus, disableFocusScale, focused, scaleAnim]);

  const showFocused = focused && canFocus;
  const ringBorderColor = focusBorderColor ?? (isSolidAccent ? "#FFFFFF" : theme.accent);
  const ringWashColor = isSolidAccent ? "rgba(255, 255, 255, 0.14)" : theme.focusWash;

  const pressableNode = (
    <Pressable
      {...rest}
      disabled={disabled}
      focusable={canFocus}
      accessible={accessible ?? canFocus}
      onFocus={event => {
        if (!canFocus) return;
        setFocused(true);
        onFocus?.(event);
      }}
      onBlur={event => {
        setFocused(false);
        onBlur?.(event);
      }}
      style={({ pressed }) => [
        style,
        showFocused && focusedStyle,
        pressed && [{ opacity: 0.85 }, pressedStyle]
      ]}
    >
      {state => (
        <>
          {typeof children === "function"
            ? children({ ...state, focused: showFocused })
            : children}
          {showFocused && (
            <View
              pointerEvents="none"
              style={[
                styles.focusRing,
                isSolidAccent && styles.focusRingSolidAccent,
                {
                  borderRadius: resolvedRadius,
                  borderColor: ringBorderColor,
                  backgroundColor: ringWashColor
                }
              ]}
            />
          )}
        </>
      )}
    </Pressable>
  );

  if (disableFocusScale) {
    return (
      <View style={[containerStyle, { zIndex: showFocused ? 20 : 0 }]}>
        {pressableNode}
      </View>
    );
  }

  return (
    <Animated.View
      style={[
        containerStyle,
        { transform: [{ scale: scaleAnim }], zIndex: showFocused ? 20 : 0 }
      ]}
    >
      {pressableNode}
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
  },
  focusRingSolidAccent: {
    borderWidth: 2.5
  }
});
