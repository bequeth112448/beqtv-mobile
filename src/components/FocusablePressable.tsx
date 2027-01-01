import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type PressableStateCallbackType,
  type StyleProp,
  type ViewStyle
} from "react-native";
import { useTheme } from "../theme";
import { useIsTvMode, useTvMotionPrefs } from "../tvScale";

type FocusableState = PressableStateCallbackType & { focused: boolean };

type FocusablePressableProps = Omit<PressableProps, "style" | "children"> & {
  style?: StyleProp<ViewStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  focusedStyle?: StyleProp<ViewStyle>;
  pressedStyle?: StyleProp<ViewStyle>;
  disableFocusScale?: boolean;
  /** Custom focus scale factor. Defaults to safe auto scale on TV, 1.02 on mobile. */
  focusScale?: number;
  focusRadius?: number;
  focusBorderColor?: string;
  /** Disable inner translucent tint overlay (ideal for logo/artwork tiles). */
  noFocusWash?: boolean;
  /** Hide the default outer focus ring when children render their own artwork-hugging ring. */
  hideFocusRing?: boolean;
  /** Optional ref forwarded to the underlying Pressable for Android TV nextFocus* node handles. */
  pressableRef?: React.Ref<React.ComponentRef<typeof Pressable>>;
  children?: React.ReactNode | ((state: FocusableState) => React.ReactNode);
};

function accentWithAlpha(color: string, alpha: number, fallback: string): string {
  const hex = (color || "").trim();
  if (/^#[0-9a-fA-F]{6}$/.test(hex)) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  return fallback;
}

/**
 * Lightweight static focus overlay for Android TV artwork cards.
 * Zero Animated.Value / loop / GPU pressure so low-RAM TVs stay rock-solid.
 */
export const TvFocusArtworkOverlay = React.memo(function TvFocusArtworkOverlay({
  active,
  radius,
  borderColor
}: {
  active: boolean;
  radius: number;
  borderColor?: string;
}) {
  const theme = useTheme();
  const baseColor = borderColor ?? theme.accent;
  const outerHalo = useMemo(
    () => accentWithAlpha(baseColor, 0.22, theme.accentSoft),
    [baseColor, theme.accentSoft]
  );
  const midGlow = useMemo(
    () => accentWithAlpha(baseColor, 0.5, theme.accent),
    [baseColor, theme.accent]
  );
  const tintColor = useMemo(
    () => accentWithAlpha(baseColor, 0.08, theme.accentSoft),
    [baseColor, theme.accentSoft]
  );

  if (!active) return null;

  return (
    <>
      <View
        pointerEvents="none"
        style={[
          styles.focusHaloOuter,
          {
            borderRadius: radius + 3,
            borderColor: outerHalo
          }
        ]}
      />
      <View
        pointerEvents="none"
        style={[
          styles.focusHaloMid,
          {
            borderRadius: radius + 1,
            borderColor: midGlow
          }
        ]}
      />
      <View
        pointerEvents="none"
        style={[
          styles.focusRing,
          {
            borderRadius: radius,
            borderColor: "rgba(255, 255, 255, 0.78)",
            borderWidth: 1.5,
            backgroundColor: tintColor
          }
        ]}
      />
    </>
  );
});

/**
 * Dual-mode focus wrapper:
 * - Android TV: zero animation loops, subtle 1.05 lift + soft multi-layered glow border.
 * - Mobile: smooth native-driver scale & soft fade.
 */
export const FocusablePressable = React.memo(function FocusablePressable({
  style,
  containerStyle,
  focusedStyle,
  pressedStyle,
  disableFocusScale = false,
  focusScale,
  focusRadius,
  focusBorderColor,
  noFocusWash = false,
  hideFocusRing = false,
  pressableRef,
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
  const tvMotion = useTvMotionPrefs();
  const scaleAnimRef = useRef<Animated.Value | null>(null);
  const ringOpacityRef = useRef<Animated.Value | null>(null);
  if (!isTv && scaleAnimRef.current === null) {
    scaleAnimRef.current = new Animated.Value(1);
  }
  if (!isTv && ringOpacityRef.current === null) {
    ringOpacityRef.current = new Animated.Value(0);
  }
  const lastFocusedRef = useRef(false);
  const canFocus = Boolean(focusable) && !disabled;
  const showFocused = focused && canFocus;

  const tvConfiguredScale = disableFocusScale
    ? 1
    : tvMotion.focusScale === "auto"
      ? 1.05
      : 1 + tvMotion.focusScale / 100;
  const targetScale = isTv
    ? tvConfiguredScale
    : typeof focusScale === "number"
      ? focusScale
      : disableFocusScale
        ? 1
        : 1.02;

  const needsFlatStyle = canFocus && (typeof focusRadius !== "number" || !focusBorderColor);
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
    if (!canFocus || focusBorderColor) return false;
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
  }, [flatStyle?.backgroundColor, focusBorderColor, canFocus, theme.accent]);

  // Mobile-only smooth focus animation; Android TV stays 100% static/instant for maximum stability.
  useEffect(() => {
    if (isTv) return;
    const scaleAnim = scaleAnimRef.current;
    const ringAnim = ringOpacityRef.current;
    if (!scaleAnim || !ringAnim) return;
    if (lastFocusedRef.current === showFocused) return;
    lastFocusedRef.current = showFocused;

    const animations: Animated.CompositeAnimation[] = [
      Animated.timing(ringAnim, {
        toValue: showFocused ? 1 : 0,
        duration: showFocused ? 150 : 110,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true
      })
    ];

    if (targetScale !== 1) {
      animations.push(
        Animated.spring(scaleAnim, {
          toValue: showFocused ? targetScale : 1,
          stiffness: 280,
          damping: 24,
          mass: 0.7,
          useNativeDriver: true
        })
      );
    }

    const combo = Animated.parallel(animations);
    combo.start();
    return () => combo.stop();
  }, [isTv, showFocused, targetScale]);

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

  const ringBorderColor =
    focusBorderColor ??
    (isTv
      ? theme.accent
      : isSolidColorBg
        ? "rgba(255, 255, 255, 0.85)"
        : theme.accent);
  const tvOuterHalo = useMemo(
    () => accentWithAlpha(ringBorderColor, 0.22, theme.accentSoft),
    [ringBorderColor, theme.accentSoft]
  );
  const tvMidGlow = useMemo(
    () => accentWithAlpha(ringBorderColor, 0.5, theme.accent),
    [ringBorderColor, theme.accent]
  );
  const tvThemeTint = useMemo(
    () => (noFocusWash ? "transparent" : accentWithAlpha(theme.accent, 0.08, theme.accentSoft)),
    [noFocusWash, theme.accent, theme.accentSoft]
  );
  const ringWashColor = noFocusWash
    ? "transparent"
    : isSolidColorBg
      ? "rgba(255, 255, 255, 0.12)"
      : theme.focusWash;

  const pressableNode = (
    <Pressable
      ref={pressableRef}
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
          {!hideFocusRing && isTv && showFocused && (
            <>
              <View
                pointerEvents="none"
                style={[
                  styles.focusHaloOuter,
                  {
                    borderRadius: resolvedRadius + 3,
                    borderColor: tvOuterHalo
                  }
                ]}
              />
              <View
                pointerEvents="none"
                style={[
                  styles.focusHaloMid,
                  {
                    borderRadius: resolvedRadius + 1,
                    borderColor: tvMidGlow
                  }
                ]}
              />
              <View
                pointerEvents="none"
                style={[
                  styles.focusRing,
                  styles.focusRingTv,
                  {
                    borderRadius: resolvedRadius,
                    borderColor: isSolidColorBg ? "rgba(255, 255, 255, 0.85)" : "rgba(255, 255, 255, 0.72)",
                    backgroundColor: tvThemeTint
                  }
                ]}
              />
            </>
          )}
          {!hideFocusRing && !isTv && (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.focusRing,
                isSolidColorBg && styles.focusRingSolid,
                showFocused && !noFocusWash && {
                  shadowColor: ringBorderColor,
                  shadowOpacity: 0.35,
                  shadowRadius: 6,
                  shadowOffset: { width: 0, height: 0 }
                },
                {
                  opacity: ringOpacityRef.current!,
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

  if (isTv) {
    return (
      <View
        style={[
          containerStyle,
          showFocused && targetScale !== 1
            ? [styles.scaledFocusZ, { transform: [{ scale: targetScale }] }]
            : undefined
        ]}
      >
        {pressableNode}
      </View>
    );
  }

  return (
    <Animated.View
      style={[
        containerStyle,
        showFocused && styles.scaledFocusZ,
        targetScale !== 1 ? { transform: [{ scale: scaleAnimRef.current! }] } : undefined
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
    zIndex: 25,
    elevation: 6
  },
  focusHaloOuter: {
    position: "absolute",
    top: -3,
    left: -3,
    right: -3,
    bottom: -3,
    borderWidth: 2.5,
    zIndex: 97
  },
  focusHaloMid: {
    position: "absolute",
    top: -1.5,
    left: -1.5,
    right: -1.5,
    bottom: -1.5,
    borderWidth: 2,
    zIndex: 98
  },
  focusRing: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderWidth: 1.5,
    zIndex: 99
  },
  focusRingTv: {
    borderWidth: 1.5
  },
  focusRingSolid: {
    borderWidth: 1.75
  }
});
