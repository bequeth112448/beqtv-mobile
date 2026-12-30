import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type PressableStateCallbackType,
  type StyleProp,
  type ViewStyle
} from "react-native";
import { useTheme } from "../theme";
import { useIsTvMode } from "../tvScale";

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
 * On TV mode, scale animations and zIndex invalidations are skipped for 60fps D-pad traversal.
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
  const isTv = useIsTvMode();
  const skipScale = disableFocusScale || isTv;
  const scaleAnimRef = useRef<Animated.Value | null>(null);
  if (!skipScale && scaleAnimRef.current === null) {
    scaleAnimRef.current = new Animated.Value(1);
  }
  const lastScaledFocusedRef = useRef(false);
  const canFocus = Boolean(focusable) && !disabled;
  const showFocused = focused && canFocus;

  const needsFlatStyle = showFocused && (typeof focusRadius !== "number" || !focusBorderColor);
  const flatStyle = useMemo(
    () => (needsFlatStyle ? StyleSheet.flatten(style) : undefined),
    [needsFlatStyle, style]
  );

  const resolvedRadius =
    typeof focusRadius === "number"
      ? focusRadius
      : typeof flatStyle?.borderRadius === "number"
        ? flatStyle.borderRadius
        : 0;

  const isSolidColorBg = useMemo(() => {
    if (!showFocused || focusBorderColor) return false;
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
  }, [flatStyle?.backgroundColor, focusBorderColor, showFocused, theme.accent]);

  useEffect(() => {
    if (skipScale) {
      lastScaledFocusedRef.current = false;
      return;
    }
    const scaleAnim = scaleAnimRef.current;
    if (!scaleAnim) return;
    if (lastScaledFocusedRef.current === showFocused) return;
    lastScaledFocusedRef.current = showFocused;

    const anim = Animated.spring(scaleAnim, {
      toValue: showFocused ? 1.015 : 1,
      friction: 8,
      tension: 160,
      useNativeDriver: true
    });
    anim.start();
    return () => anim.stop();
  }, [showFocused, skipScale]);

  const handleFocus = useCallback(
    (event: Parameters<NonNullable<PressableProps["onFocus"]>>[0]) => {
      if (!canFocus) return;
      setFocused(true);
      onFocus?.(event);
    },
    [canFocus, onFocus]
  );

  const handleBlur = useCallback(
    (event: Parameters<NonNullable<PressableProps["onBlur"]>>[0]) => {
      setFocused(false);
      onBlur?.(event);
    },
    [onBlur]
  );

  const pressableStyle = useCallback(
    ({ pressed }: PressableStateCallbackType) => [
      style,
      showFocused && focusedStyle,
      pressed && [styles.pressedOpacity, pressedStyle]
    ],
    [focusedStyle, pressedStyle, showFocused, style]
  );

  const ringBorderColor = focusBorderColor ?? (isSolidColorBg ? "#FFFFFF" : theme.accent);
  const ringWashColor = isSolidColorBg ? "rgba(255, 255, 255, 0.16)" : theme.focusWash;

  const pressableNode = (
    <Pressable
      {...rest}
      disabled={disabled}
      focusable={canFocus}
      accessible={accessible ?? canFocus}
      onFocus={handleFocus}
      onBlur={handleBlur}
      style={pressableStyle}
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
                (isSolidColorBg || isTv) && styles.focusRingStrong,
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

  if (skipScale || !scaleAnimRef.current) {
    return containerStyle ? <View style={containerStyle}>{pressableNode}</View> : pressableNode;
  }

  return (
    <Animated.View
      style={[
        containerStyle,
        showFocused && styles.scaledFocusZ,
        { transform: [{ scale: scaleAnimRef.current }] }
      ]}
    >
      {pressableNode}
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  pressedOpacity: {
    opacity: 0.85
  },
  scaledFocusZ: {
    zIndex: 20
  },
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
