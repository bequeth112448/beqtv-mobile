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
export const FocusablePressable = React.memo(function FocusablePressable({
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
  const scaleAnimRef = useRef<Animated.Value | null>(null);
  if (!disableFocusScale && scaleAnimRef.current === null) {
    scaleAnimRef.current = new Animated.Value(1);
  }
  const lastScaledFocusedRef = useRef(false);
  const canFocus = Boolean(focusable) && !disabled;
  const showFocused = focused && canFocus;

  const flatStyle = useMemo(
    () => (showFocused ? StyleSheet.flatten(style) : undefined),
    [showFocused, style]
  );

  const resolvedRadius =
    typeof focusRadius === "number"
      ? focusRadius
      : typeof flatStyle?.borderRadius === "number"
        ? flatStyle.borderRadius
        : 0;

  const isSolidColorBg = useMemo(() => {
    if (!showFocused) return false;
    const bg = flatStyle?.backgroundColor;
    if (typeof bg !== "string") return false;
    const lower = bg.trim().toLowerCase();
    return (
      lower === theme.accent.trim().toLowerCase() ||
      lower === "#ffffff" ||
      lower === "#34d399" ||
      lower === "#32c997" ||
      lower === "#ef4444" ||
      lower === "#eb4a55"
    );
  }, [flatStyle?.backgroundColor, showFocused, theme.accent]);

  useEffect(() => {
    if (disableFocusScale) {
      lastScaledFocusedRef.current = false;
      return;
    }
    const scaleAnim = scaleAnimRef.current;
    if (!scaleAnim) return;
    if (lastScaledFocusedRef.current === showFocused) return;
    lastScaledFocusedRef.current = showFocused;

    const anim = Platform.isTV
      ? Animated.timing(scaleAnim, {
          toValue: showFocused ? 1.03 : 1,
          duration: 95,
          useNativeDriver: true
        })
      : Animated.spring(scaleAnim, {
          toValue: showFocused ? 1.015 : 1,
          friction: 8,
          tension: 160,
          useNativeDriver: true
        });
    anim.start();
    return () => anim.stop();
  }, [disableFocusScale, showFocused]);

  const ringBorderColor = focusBorderColor ?? (isSolidColorBg ? "#FFFFFF" : theme.accent);
  const ringWashColor = isSolidColorBg ? "rgba(255, 255, 255, 0.16)" : theme.focusWash;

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
                (isSolidColorBg || Platform.isTV) && styles.focusRingStrong,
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

  if (disableFocusScale || !scaleAnimRef.current) {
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
        { transform: [{ scale: scaleAnimRef.current }], zIndex: showFocused ? 20 : 0 }
      ]}
    >
      {pressableNode}
    </Animated.View>
  );
});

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
  focusRingStrong: {
    borderWidth: 3
  }
});
