import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { useTheme } from "../theme";

export type TvGlideTarget = {
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
};

type TvFocusGlideContextValue = {
  enabled: boolean;
  /** Called by a focusable element when it gains focus. Returns a focus token. */
  reportFocus: (target: TvGlideTarget, token?: number) => number;
  /** Called when a previously focused element blurs (delayed hide prevents blinking). */
  reportBlur: (token: number) => void;
  /** Immediately hide the gliding ring (e.g. on screen switch or modal open). */
  hide: () => void;
};

const TvFocusGlideContext = createContext<TvFocusGlideContextValue | null>(null);

export function useTvFocusGlide(): TvFocusGlideContextValue | null {
  return useContext(TvFocusGlideContext);
}

/**
 * Single floating, Liquid-Glass-style gliding focus ring for Android TV.
 * Instead of fading out the old card's border and fading in the new card's border,
 * this single crisp double-ring physically slides and morphs between focused elements.
 */
export function TvFocusGlideProvider({
  enabled,
  children
}: {
  enabled: boolean;
  children: React.ReactNode;
}) {
  const theme = useTheme();
  const tokenRef = useRef(0);
  const activeTokenRef = useRef(0);
  const visibleRef = useRef(false);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const leftAnim = useRef(new Animated.Value(0)).current;
  const topAnim = useRef(new Animated.Value(0)).current;
  const widthAnim = useRef(new Animated.Value(0)).current;
  const heightAnim = useRef(new Animated.Value(0)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const [radiusState, setRadiusState] = useState(12);
  const lastRadiusRef = useRef(12);
  const animRef = useRef<Animated.CompositeAnimation | null>(null);

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const hide = useCallback(() => {
    clearHideTimer();
    visibleRef.current = false;
    activeTokenRef.current = 0;
    animRef.current?.stop();
    Animated.timing(opacityAnim, {
      toValue: 0,
      duration: 90,
      easing: Easing.out(Easing.quad),
      useNativeDriver: false
    }).start();
  }, [clearHideTimer, opacityAnim]);

  const reportFocus = useCallback(
    (target: TvGlideTarget, existingToken?: number): number => {
      if (!enabled) return 0;
      if (
        !Number.isFinite(target.x) ||
        !Number.isFinite(target.y) ||
        !Number.isFinite(target.width) ||
        !Number.isFinite(target.height) ||
        target.width <= 4 ||
        target.height <= 4
      ) {
        return existingToken ?? 0;
      }

      clearHideTimer();
      const token =
        typeof existingToken === "number" && existingToken > 0
          ? existingToken
          : ++tokenRef.current;
      activeTokenRef.current = token;

      const nextRadius = Math.max(0, Math.round(target.radius || 0));
      if (nextRadius !== lastRadiusRef.current) {
        lastRadiusRef.current = nextRadius;
        setRadiusState(nextRadius);
      }

      animRef.current?.stop();

      if (!visibleRef.current) {
        visibleRef.current = true;
        leftAnim.setValue(target.x);
        topAnim.setValue(target.y);
        widthAnim.setValue(target.width);
        heightAnim.setValue(target.height);
        animRef.current = Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 80,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false
        });
        animRef.current.start();
      } else {
        // Glide directly from the previous element to the new element with zero blink.
        const springCfg = {
          stiffness: 360,
          damping: 29,
          mass: 0.72,
          useNativeDriver: false
        };
        animRef.current = Animated.parallel([
          Animated.spring(leftAnim, { toValue: target.x, ...springCfg }),
          Animated.spring(topAnim, { toValue: target.y, ...springCfg }),
          Animated.spring(widthAnim, { toValue: target.width, ...springCfg }),
          Animated.spring(heightAnim, { toValue: target.height, ...springCfg }),
          Animated.timing(opacityAnim, {
            toValue: 1,
            duration: 60,
            useNativeDriver: false
          })
        ]);
        animRef.current.start();
      }

      return token;
    },
    [clearHideTimer, enabled, heightAnim, leftAnim, opacityAnim, topAnim, widthAnim]
  );

  const reportBlur = useCallback(
    (token: number) => {
      if (!enabled || token === 0 || token !== activeTokenRef.current) return;
      clearHideTimer();
      hideTimerRef.current = setTimeout(() => {
        if (activeTokenRef.current === token) {
          hide();
        }
      }, 95);
    },
    [clearHideTimer, enabled, hide]
  );

  useEffect(() => {
    if (!enabled) {
      clearHideTimer();
      visibleRef.current = false;
      opacityAnim.setValue(0);
    }
    return () => {
      clearHideTimer();
      animRef.current?.stop();
    };
  }, [clearHideTimer, enabled, opacityAnim]);

  const value = useMemo<TvFocusGlideContextValue>(
    () => ({ enabled, reportFocus, reportBlur, hide }),
    [enabled, hide, reportBlur, reportFocus]
  );

  return (
    <TvFocusGlideContext.Provider value={value}>
      <View style={styles.root}>
        {children}
        {enabled && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.glideRingHost,
              {
                left: leftAnim,
                top: topAnim,
                width: widthAnim,
                height: heightAnim,
                opacity: opacityAnim
              }
            ]}
          >
            <View
              style={[
                styles.outerHalo,
                {
                  borderRadius: radiusState + 3,
                  borderColor: theme.accentBorder
                }
              ]}
            />
            <View
              style={[
                styles.innerRim,
                {
                  borderRadius: radiusState
                }
              ]}
            />
          </Animated.View>
        )}
      </View>
    </TvFocusGlideContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1
  },
  glideRingHost: {
    position: "absolute",
    zIndex: 9999
  },
  outerHalo: {
    position: "absolute",
    top: -3,
    left: -3,
    right: -3,
    bottom: -3,
    borderWidth: 2
  },
  innerRim: {
    position: "absolute",
    top: -1,
    left: -1,
    right: -1,
    bottom: -1,
    borderWidth: 2.5,
    borderColor: "rgba(255, 255, 255, 0.96)"
  }
});
