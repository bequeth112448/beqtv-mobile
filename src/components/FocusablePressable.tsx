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
 * TV, Tablet & Mobile focus wrapper with a zero-layout-shift Liquid Glass inner focus ring.
 * Because the focus ring is rendered as an absolute overlay matching the element's exact
 * borderRadius, focused items never expand or clip past parent borders on Android TV.
 *
 * When placed on a solid accent-colored button (e.g. Netflix red Play or Next Episode),
 * the focus ring automatically switches to a high-contrast white liquid rim so D-pad
 * focus remains unmistakable on every television.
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
    Animated.spring(scaleAnim, {
      toValue: focused && canFocus ? (Platform.isTV ? 1.032 : 1.016) : 1,
      friction: 8,
      tension: 160,
      useNativeDriver: true
    }).start();
  }, [canFocus, disableFocusScale, focused, scaleAnim]);

  const showFocused = focused && canFocus;
  const ringBorderColor = focusBorderColor ?? (isSolidAccent ? "#FFFFFF" : "#FFFFFF");
  const ringAccentRim = isSolidAccent ? "rgba(255, 255, 255, 0.92)" : theme.accent;
  const ringWashColor = isSolidAccent ? "rgba(255, 255, 255, 0.16)" : theme.focusWash;

  return (
    <Animated.View
      style={[
        containerStyle,
        disableFocusScale
          ? { zIndex: showFocused ? 20 : 0 }
          : { transform: [{ scale: scaleAnim }], zIndex: showFocused ? 20 : 0 }
      ]}
    >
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
          pressed && [{ opacity: 0.86 }, pressedStyle]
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
                    borderColor: isSolidAccent ? ringBorderColor : ringAccentRim,
                    backgroundColor: ringWashColor
                  }
                ]}
              >
                <View
                  style={[
                    styles.innerSpecularRim,
                    {
                      borderRadius: Math.max(0, resolvedRadius - 2)
                    }
                  ]}
                />
              </View>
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
  },
  focusRingSolidAccent: {
    borderWidth: 2.5
  },
  innerSpecularRim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.45)"
  }
});
