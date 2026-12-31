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
 * Subtle theme-tinted filter + gentle breathing border overlay for Android TV artwork cards.
 * Pure native-driver GPU animations (60fps, zero layout shift).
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
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const breathAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const fade = Animated.timing(fadeAnim, {
      toValue: active ? 1 : 0,
      duration: active ? 140 : 100,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true
    });
    fade.start();

    let loop: Animated.CompositeAnimation | null = null;
    if (active) {
      breathAnim.setValue(1);
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(breathAnim, {
            toValue: 0.4,
            duration: 1100,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true
          }),
          Animated.timing(breathAnim, {
            toValue: 1,
            duration: 1100,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true
          })
        ])
      );
      loop.start();
    } else {
      breathAnim.stopAnimation();
      breathAnim.setValue(1);
    }

    return () => {
      fade.stop();
      loop?.stop();
    };
  }, [active, breathAnim, fadeAnim]);

  const tintColor = useMemo(
    () => accentWithAlpha(theme.accent, 0.11, theme.accentSoft),
    [theme.accent, theme.accentSoft]
  );
  const ringOpacity = useMemo(
    () => Animated.multiply(fadeAnim, breathAnim),
    [breathAnim, fadeAnim]
  );

  return (
    <>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.focusTintLayer,
          {
            borderRadius: radius,
            backgroundColor: tintColor,
            opacity: fadeAnim
          }
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.focusRing,
          {
            borderRadius: radius,
            borderColor: borderColor ?? "rgba(255, 255, 255, 0.68)",
            opacity: ringOpacity
          }
        ]}
      />
    </>
  );
});

/**
 * Refined, 60fps native-driver focus wrapper:
 * - Pure GPU-accelerated scale & soft translucent rim locked 1:1 to the item during scrolling
 * - Very subtle theme-colored tint filter on Android TV
 * - Gentle breathing opacity pulse on the focused border on Android TV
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
  const breathAnimRef = useRef<Animated.Value | null>(null);
  if (scaleAnimRef.current === null) {
    scaleAnimRef.current = new Animated.Value(1);
  }
  if (ringOpacityRef.current === null) {
    ringOpacityRef.current = new Animated.Value(0);
  }
  if (breathAnimRef.current === null) {
    breathAnimRef.current = new Animated.Value(1);
  }
  const lastFocusedRef = useRef(false);
  const canFocus = Boolean(focusable) && !disabled;
  const showFocused = focused && canFocus;
  const tvConfiguredScale = disableFocusScale
    ? 1
    : tvMotion.focusScale === "auto"
      ? typeof focusScale === "number"
        ? Math.min(focusScale, 1.15)
        : 1.08
      : 1 + tvMotion.focusScale / 100;
  const targetScale = isTv
    ? tvConfiguredScale
    : typeof focusScale === "number"
      ? focusScale
      : disableFocusScale
        ? 1
        : 1.02;

  // Resolved even while unfocused so the very first focused frame already has exact rounded corners.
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

  const tvRingOpacity = useMemo(
    () => Animated.multiply(ringOpacityRef.current!, breathAnimRef.current!),
    []
  );

  useEffect(() => {
    const scaleAnim = scaleAnimRef.current;
    const ringAnim = ringOpacityRef.current;
    const breathAnim = breathAnimRef.current;
    if (!scaleAnim || !ringAnim || !breathAnim) return;
    if (lastFocusedRef.current === showFocused) return;
    lastFocusedRef.current = showFocused;

    const animations: Animated.CompositeAnimation[] = [
      Animated.timing(ringAnim, {
        toValue: showFocused ? 1 : 0,
        duration: isTv ? (showFocused ? 140 : 100) : showFocused ? 150 : 110,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true
      })
    ];

    if (targetScale !== 1) {
      animations.push(
        Animated.spring(scaleAnim, {
          toValue: showFocused ? targetScale : 1,
          stiffness: isTv ? (showFocused ? 340 : 380) : 280,
          damping: isTv ? 28 : 24,
          mass: 0.7,
          useNativeDriver: true
        })
      );
    }

    const combo = Animated.parallel(animations);
    combo.start();

    let breathLoop: Animated.CompositeAnimation | null = null;
    if (isTv && !hideFocusRing && showFocused) {
      breathAnim.setValue(1);
      breathLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(breathAnim, {
            toValue: 0.4,
            duration: 1100,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true
          }),
          Animated.timing(breathAnim, {
            toValue: 1,
            duration: 1100,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true
          })
        ])
      );
      breathLoop.start();
    } else {
      breathAnim.stopAnimation();
      breathAnim.setValue(1);
    }

    return () => {
      combo.stop();
      breathLoop?.stop();
    };
  }, [hideFocusRing, isTv, showFocused, targetScale]);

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
      ? "rgba(255, 255, 255, 0.68)"
      : isSolidColorBg
        ? "rgba(255, 255, 255, 0.85)"
        : theme.accent);
  const tvThemeTint = useMemo(
    () => accentWithAlpha(theme.accent, 0.11, theme.accentSoft),
    [theme.accent, theme.accentSoft]
  );
  const ringWashColor = noFocusWash
    ? "transparent"
    : isSolidColorBg
      ? "rgba(255, 255, 255, 0.12)"
      : isTv
        ? "transparent"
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
          {!hideFocusRing && isTv && !noFocusWash && (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.focusTintLayer,
                {
                  opacity: ringOpacityRef.current!,
                  borderRadius: resolvedRadius,
                  backgroundColor: tvThemeTint
                }
              ]}
            />
          )}
          {!hideFocusRing && (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.focusRing,
                isSolidColorBg && styles.focusRingSolid,
                showFocused && !noFocusWash && !isTv && {
                  shadowColor: ringBorderColor,
                  shadowOpacity: 0.35,
                  shadowRadius: 6,
                  shadowOffset: { width: 0, height: 0 }
                },
                {
                  opacity: isTv ? tvRingOpacity : ringOpacityRef.current!,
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
    zIndex: 25
  },
  focusTintLayer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 97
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
  focusRingSolid: {
    borderWidth: 1.75
  }
});
