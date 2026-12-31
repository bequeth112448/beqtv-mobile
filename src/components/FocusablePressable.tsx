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
import { useTvFocusGlide } from "./TvFocusGlide";

type FocusableState = PressableStateCallbackType & { focused: boolean };

type FocusablePressableProps = Omit<PressableProps, "style" | "children"> & {
  style?: StyleProp<ViewStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  focusedStyle?: StyleProp<ViewStyle>;
  pressedStyle?: StyleProp<ViewStyle>;
  disableFocusScale?: boolean;
  /** Custom focus scale factor. Defaults to 1.07 on Android TV (Apple TV / Netflix feel), 1.02 on mobile. */
  focusScale?: number;
  focusRadius?: number;
  focusBorderColor?: string;
  /** Disable inner translucent tint/elevation overlay (ideal for logo/artwork tiles). */
  noFocusWash?: boolean;
  /** Hide the default outer focus ring when children render their own artwork-hugging ring. */
  hideFocusRing?: boolean;
  /** Optional ref to a child View (e.g. poster artwork) that the TV gliding ring should hug. */
  focusTargetRef?: React.RefObject<React.ComponentRef<typeof View> | null>;
  /** Optional ref forwarded to the underlying Pressable for Android TV nextFocus* node handles. */
  pressableRef?: React.Ref<React.ComponentRef<typeof Pressable>>;
  children?: React.ReactNode | ((state: FocusableState) => React.ReactNode);
};

/**
 * Apple TV / Netflix / Disney+ style focus wrapper:
 * - Fluid spring scale-up using native GPU driver (60fps, zero layout shift)
 * - Softly fading, razor-thin theme-matched luminous ring (no thick harsh borders)
 * - Elevated zIndex + tinted glow shadow so focused items float cleanly above neighbors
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
  focusTargetRef,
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
  const glide = useTvFocusGlide();
  const useGlide = Boolean(isTv && glide?.enabled && !hideFocusRing);
  const hostViewRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const glideTokenRef = useRef(0);
  const glideTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const unscaledSizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const scaleAnimRef = useRef<Animated.Value | null>(null);
  const ringOpacityRef = useRef<Animated.Value | null>(null);
  if (scaleAnimRef.current === null) {
    scaleAnimRef.current = new Animated.Value(1);
  }
  if (ringOpacityRef.current === null) {
    ringOpacityRef.current = new Animated.Value(0);
  }
  const lastFocusedRef = useRef(false);
  const canFocus = Boolean(focusable) && !disabled;
  const showFocused = focused && canFocus;
  const tvConfiguredScale =
    disableFocusScale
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

  const tvTiming = useMemo(() => {
    switch (tvMotion.focusSpeed) {
      case "very-slow":
        return { ringIn: 360, ringOut: 280, stiffIn: 140, stiffOut: 160, damp: 20, mass: 0.85 };
      case "slow":
        return { ringIn: 240, ringOut: 190, stiffIn: 210, stiffOut: 240, damp: 22, mass: 0.78 };
      case "normal":
        return { ringIn: 140, ringOut: 110, stiffIn: 300, stiffOut: 330, damp: 25, mass: 0.7 };
      case "fast":
        return { ringIn: 95, ringOut: 75, stiffIn: 420, stiffOut: 450, damp: 28, mass: 0.6 };
      case "auto":
      default:
        // Crisp, responsive Apple TV / Netflix feel: immediate feedback, velvety settle.
        return { ringIn: 115, ringOut: 90, stiffIn: 360, stiffOut: 390, damp: 26, mass: 0.65 };
    }
  }, [tvMotion.focusSpeed]);

  // Resolved even while unfocused so the first focused frame already has its rounded corners.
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

  const clearGlideTimers = useCallback(() => {
    if (glideTimersRef.current.length > 0) {
      for (const t of glideTimersRef.current) clearTimeout(t);
      glideTimersRef.current = [];
    }
  }, []);

  const measureAndReportGlide = useCallback(
    (isInitial: boolean) => {
      if (!useGlide || !glide) return;
      const targetNode = focusTargetRef?.current ?? hostViewRef.current;
      if (!targetNode || typeof targetNode.measureInWindow !== "function") return;
      try {
        targetNode.measureInWindow((x, y, width, height) => {
          if (width <= 4 || height <= 4) return;
          let effScale = 1;
          if (isInitial) {
            unscaledSizeRef.current = { w: width, h: height };
            effScale = targetScale;
          } else if (
            unscaledSizeRef.current.w > 0 &&
            width < unscaledSizeRef.current.w * (1 + (targetScale - 1) * 0.4)
          ) {
            effScale = targetScale;
          }
          const cx = x + width / 2;
          const cy = y + height / 2;
          const sw = width * effScale;
          const sh = height * effScale;
          const tok = glide.reportFocus(
            {
              x: cx - sw / 2,
              y: cy - sh / 2,
              width: sw,
              height: sh,
              radius: resolvedRadius
            },
            isInitial ? undefined : glideTokenRef.current
          );
          if (tok > 0) glideTokenRef.current = tok;
        });
      } catch {
        // Ignore measurement errors on unmounted/transitioning views
      }
    },
    [focusTargetRef, glide, resolvedRadius, targetScale, useGlide]
  );

  useEffect(() => {
    return () => {
      clearGlideTimers();
      if (glide && glideTokenRef.current > 0) {
        glide.reportBlur(glideTokenRef.current);
      }
    };
  }, [clearGlideTimers, glide]);

  useEffect(() => {
    const scaleAnim = scaleAnimRef.current;
    const ringAnim = ringOpacityRef.current;
    if (!scaleAnim || !ringAnim) return;
    if (lastFocusedRef.current === showFocused) return;
    lastFocusedRef.current = showFocused;

    const animations: Animated.CompositeAnimation[] = [];
    if (!useGlide) {
      animations.push(
        Animated.timing(ringAnim, {
          toValue: showFocused ? 1 : 0,
          duration: isTv ? (showFocused ? tvTiming.ringIn : tvTiming.ringOut) : showFocused ? 160 : 120,
          easing: showFocused ? Easing.out(Easing.cubic) : Easing.in(Easing.quad),
          useNativeDriver: true
        })
      );
    }

    if (targetScale !== 1) {
      animations.push(
        Animated.spring(scaleAnim, {
          toValue: showFocused ? targetScale : 1,
          stiffness: isTv ? (showFocused ? tvTiming.stiffIn : tvTiming.stiffOut) : showFocused ? 270 : 300,
          damping: isTv ? tvTiming.damp : showFocused ? 22 : 26,
          mass: isTv ? tvTiming.mass : 0.72,
          useNativeDriver: true
        })
      );
    }

    if (animations.length === 0) return;
    const combo = Animated.parallel(animations);
    combo.start();
    return () => combo.stop();
  }, [isTv, showFocused, targetScale, tvTiming, useGlide]);

  const handleFocus = useCallback(
    (event: Parameters<NonNullable<PressableProps["onFocus"]>>[0]) => {
      if (!canFocus) return;
      setFocused(true);
      if (useGlide) {
        clearGlideTimers();
        measureAndReportGlide(true);
        // Re-sync after fast horizontal/vertical list scrolling settles so the ring stays locked onto the card.
        glideTimersRef.current = [
          setTimeout(() => measureAndReportGlide(false), 180),
          setTimeout(() => measureAndReportGlide(false), 360)
        ];
      }
      onFocus?.(event);
    },
    [canFocus, clearGlideTimers, measureAndReportGlide, onFocus, useGlide]
  );

  const handleBlur = useCallback(
    (event: Parameters<NonNullable<PressableProps["onBlur"]>>[0]) => {
      setFocused(false);
      if (useGlide && glide && glideTokenRef.current > 0) {
        clearGlideTimers();
        glide.reportBlur(glideTokenRef.current);
      }
      onBlur?.(event);
    },
    [clearGlideTimers, glide, onBlur, useGlide]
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
    (isTv ? "rgba(255, 255, 255, 0.94)" : isSolidColorBg ? "#FFFFFF" : theme.accent);
  const outerHaloColor = focusBorderColor ? "rgba(255, 255, 255, 0.22)" : theme.accentBorder;
  const ringWashColor = noFocusWash
    ? "transparent"
    : isSolidColorBg
      ? "rgba(255, 255, 255, 0.14)"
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
          {!hideFocusRing && !useGlide && isTv && (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.focusOuterHalo,
                {
                  opacity: ringOpacityRef.current!,
                  borderRadius: resolvedRadius + 3,
                  borderColor: outerHaloColor
                }
              ]}
            />
          )}
          {!hideFocusRing && !useGlide && (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.focusRing,
                isTv && styles.focusRingTv,
                isSolidColorBg && styles.focusRingSolid,
                // No elevation on TV: Android renders it as a dark shadow inside the translucent ring.
                showFocused && !noFocusWash && !isTv && {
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

  return (
    <Animated.View
      ref={hostViewRef}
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
  focusOuterHalo: {
    position: "absolute",
    top: -3,
    left: -3,
    right: -3,
    bottom: -3,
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
    borderWidth: 2
  },
  focusRingSolid: {
    borderWidth: 1.75
  }
});
