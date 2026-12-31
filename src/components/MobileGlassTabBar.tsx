import React, { type ComponentRef, type RefObject, useEffect, useRef, useState } from "react";
import {
  Animated,
  Keyboard,
  LayoutChangeEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions
} from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { HomeIcon } from "./HomeIcon";
import {
  EpisodesIcon,
  FolderIcon,
  SearchIcon,
  SettingsGearIcon,
  TvIcon
} from "./PlayerIcons";
import { isNativeBlurAvailable, SafeBlurView } from "./SafeBlurView";
import {
  isAndroidLiquidGlassSupported,
  SafeAndroidGlassTabs
} from "./SafeLiquidGlass";
import { useTheme } from "../theme";

export type MobileGlassTab = "home" | "live" | "discover" | "search" | "plugins" | "settings";

type MobileGlassTabBarProps = {
  activeScreen: MobileGlassTab;
  onSelectScreen: (screen: MobileGlassTab) => void;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
  liquidGlassEnabled?: boolean;
};

type TabDef = {
  key: MobileGlassTab;
  label: string;
  accessibilityLabel: string;
  multiline?: boolean;
  icon: (color: string, size: number) => React.ReactNode;
};

const TABS: TabDef[] = [
  {
    key: "home",
    label: "Ana",
    accessibilityLabel: "Ana Sayfa",
    icon: (color, size) => <HomeIcon size={size} color={color} />
  },
  {
    key: "live",
    label: "Canlı",
    accessibilityLabel: "Canlı TV",
    icon: (color, size) => <TvIcon size={size} color={color} />
  },
  {
    key: "discover",
    label: "Dizi ve\nFilmler",
    accessibilityLabel: "Dizi ve Filmler",
    multiline: true,
    icon: (color, size) => <EpisodesIcon size={size} color={color} />
  },
  {
    key: "search",
    label: "Ara",
    accessibilityLabel: "Arama",
    icon: (color, size) => <SearchIcon size={size} color={color} />
  },
  {
    key: "plugins",
    label: "Eklenti",
    accessibilityLabel: "Eklentiler",
    icon: (color, size) => <FolderIcon size={size} color={color} />
  },
  {
    key: "settings",
    label: "Ayarlar",
    accessibilityLabel: "Ayarlar",
    icon: (color, size) => <SettingsGearIcon size={size} color={color} />
  }
];

const INSET = 4;

/**
 * Apple iOS 26 Liquid Glass floating bottom dock for mobile:
 * - When `liquidGlassEnabled` is true:
 *   - On Android 13+ (v1.8.0+ APK): renders native GPU AGSL AndroidGlassTabs with real-time
 *     backdrop blur, optical edge/corner light refraction, and strictly clamped liquid droplet.
 *   - On Android <= 12 or older APKs: falls back to native expo-blur / smoked glass.
 * - When `liquidGlassEnabled` is false:
 *   - Renders a lightweight zero-blur matte capsule using the active theme colors for max FPS.
 */
export const MobileGlassTabBar = React.memo(function MobileGlassTabBar({
  activeScreen,
  onSelectScreen,
  blurTargetRef,
  liquidGlassEnabled = true
}: MobileGlassTabBarProps) {
  const theme = useTheme();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const barHeight = isLandscape ? 58 : 68;
  const barRadius = barHeight / 2;
  const pillHeight = barHeight - INSET * 2;
  const pillRadius = pillHeight / 2;
  const barWidth = isLandscape ? Math.min(470, width - 32) : Math.min(440, width - 16);

  const hasNativeAgslGlass = liquidGlassEnabled && isAndroidLiquidGlassSupported();
  const hasRealBlur =
    liquidGlassEnabled && !hasNativeAgslGlass && isNativeBlurAvailable() && Boolean(blurTargetRef);

  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [innerWidth, setInnerWidth] = useState(0);

  const activeIndex = Math.max(
    0,
    TABS.findIndex(t => t.key === activeScreen)
  );
  const slotWidth = innerWidth > 0 ? innerWidth / TABS.length : 0;

  const translateX = useRef(new Animated.Value(0)).current;
  const stretchX = useRef(new Animated.Value(1)).current;
  const initializedRef = useRef(false);
  const prevIndexRef = useRef(activeIndex);

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const s1 = Keyboard.addListener(showEvent, () => setKeyboardOpen(true));
    const s2 = Keyboard.addListener(hideEvent, () => setKeyboardOpen(false));
    return () => {
      s1.remove();
      s2.remove();
    };
  }, []);

  useEffect(() => {
    if (hasNativeAgslGlass) {
      initializedRef.current = false;
      return;
    }
    if (slotWidth <= 0) return;
    const targetX = activeIndex * slotWidth;
    if (!initializedRef.current) {
      initializedRef.current = true;
      prevIndexRef.current = activeIndex;
      translateX.setValue(targetX);
      return;
    }

    const distance = Math.abs(activeIndex - prevIndexRef.current);
    prevIndexRef.current = activeIndex;
    const peakScaleX = distance >= 2 ? 1.08 : 1.04;

    Animated.parallel([
      Animated.spring(translateX, {
        toValue: targetX,
        stiffness: 290,
        damping: 27,
        mass: 0.78,
        useNativeDriver: true
      }),
      Animated.sequence([
        Animated.timing(stretchX, {
          toValue: peakScaleX,
          duration: 85,
          useNativeDriver: true
        }),
        Animated.spring(stretchX, {
          toValue: 1,
          stiffness: 310,
          damping: 24,
          mass: 0.7,
          useNativeDriver: true
        })
      ])
    ]).start();
  }, [activeIndex, hasNativeAgslGlass, slotWidth, stretchX, translateX]);

  const handleRowLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && Math.abs(w - innerWidth) > 0.5) {
      setInnerWidth(w);
    }
  };

  if (keyboardOpen) return null;

  // Native Android 13+ GPU AGSL Liquid Glass Tab Bar (real refraction + chromatic dispersion + droplet!)
  if (hasNativeAgslGlass) {
    return (
      <View pointerEvents="box-none" style={styles.rootAnchor}>
        <View
          pointerEvents="box-none"
          style={[styles.dockWrap, { paddingBottom: isLandscape ? 8 : 12 }]}
        >
          <SafeAndroidGlassTabs
            backdropSource="screen"
            selectedIndex={activeIndex}
            onTabSelected={idx => {
              const target = TABS[idx];
              if (target) onSelectScreen(target.key);
            }}
            theme="dark"
            glassEffectStyle="regular"
            refraction={true}
            blurRadius={6.5}
            cornerRadius={999}
            accentColor="#FFFFFF"
            fallbackColor="rgba(22, 24, 28, 0.88)"
            style={[
              styles.nativeGlassBar,
              {
                width: barWidth,
                height: barHeight
              }
            ]}
          >
            {TABS.map(tab => {
              const active = activeScreen === tab.key;
              const iconColor = active ? "#FFFFFF" : "rgba(235, 240, 248, 0.82)";
              const textColor = active ? "#FFFFFF" : "rgba(232, 237, 245, 0.82)";
              return (
                <View key={tab.key} style={styles.nativeTabContent}>
                  {tab.icon(iconColor, isLandscape ? (active ? 21 : 20) : active ? 23 : 22)}
                  <Text
                    numberOfLines={tab.multiline ? 2 : 1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.82}
                    style={[
                      styles.tabLabel,
                      isLandscape && styles.tabLabelLandscape,
                      tab.multiline && styles.tabLabelCompact,
                      active && styles.tabLabelActive,
                      { color: textColor }
                    ]}
                  >
                    {tab.label}
                  </Text>
                </View>
              );
            })}
          </SafeAndroidGlassTabs>
        </View>
      </View>
    );
  }

  // Fallback for Android <= 12, older APKs, or when Liquid Glass is disabled in Settings
  return (
    <View pointerEvents="box-none" style={styles.rootAnchor}>
      {liquidGlassEnabled && (
        <View
          pointerEvents="none"
          style={[styles.bottomAtmosphere, { height: isLandscape ? 70 : 88 }]}
        >
          <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="lg-native-veil" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor="#050608" stopOpacity="0" />
                <Stop offset="62%" stopColor="#050608" stopOpacity="0.34" />
                <Stop offset="100%" stopColor="#050608" stopOpacity="0.72" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100" height="100" fill="url(#lg-native-veil)" />
          </Svg>
        </View>
      )}

      <View
        pointerEvents="box-none"
        style={[styles.dockWrap, { paddingBottom: isLandscape ? 8 : 12 }]}
      >
        <View
          style={[
            styles.glassCapsule,
            {
              width: barWidth,
              height: barHeight,
              borderRadius: barRadius,
              backgroundColor: !liquidGlassEnabled
                ? theme.surfaceElevated
                : hasRealBlur
                  ? "rgba(16, 18, 22, 0.24)"
                  : "rgba(20, 22, 26, 0.62)",
              borderWidth: !liquidGlassEnabled ? 1 : 0,
              borderColor: !liquidGlassEnabled ? theme.borderTint : "transparent"
            }
          ]}
        >
          {hasRealBlur && (
            <SafeBlurView
              pointerEvents="none"
              blurTarget={blurTargetRef}
              intensity={48}
              blurReductionFactor={3}
              tint="dark"
              style={[StyleSheet.absoluteFill, { borderRadius: barRadius }]}
            />
          )}

          {liquidGlassEnabled && (
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <Svg width="100%" height="100%" viewBox="0 0 360 62" preserveAspectRatio="none">
                <Defs>
                  <LinearGradient id="lg-native-glaze" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={hasRealBlur ? "0.10" : "0.12"} />
                    <Stop offset="28%" stopColor="#1B1D22" stopOpacity={hasRealBlur ? "0.26" : "0.70"} />
                    <Stop offset="100%" stopColor="#121418" stopOpacity={hasRealBlur ? "0.38" : "0.80"} />
                  </LinearGradient>
                  <LinearGradient id="lg-native-rim" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.24" />
                    <Stop offset="35%" stopColor="#FFFFFF" stopOpacity="0.08" />
                    <Stop offset="70%" stopColor="#FFFFFF" stopOpacity="0.07" />
                    <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.16" />
                  </LinearGradient>
                </Defs>

                <Rect x="0" y="0" width="360" height="62" rx="31" fill="url(#lg-native-glaze)" />
                <Rect
                  x="0.5"
                  y="0.5"
                  width="359"
                  height="61"
                  rx="30.5"
                  fill="none"
                  stroke="url(#lg-native-rim)"
                  strokeWidth="0.9"
                />
              </Svg>
            </View>
          )}

          <View style={styles.trackArea}>
            <View style={styles.pillRow} onLayout={handleRowLayout}>
              {slotWidth > 0 && (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.activePill,
                    {
                      width: slotWidth,
                      height: pillHeight,
                      borderRadius: pillRadius,
                      transform: [{ translateX }, { scaleX: stretchX }],
                      backgroundColor: !liquidGlassEnabled ? theme.active : "transparent",
                      borderWidth: !liquidGlassEnabled ? 1 : 0,
                      borderColor: !liquidGlassEnabled ? theme.accentBorder : "transparent"
                    }
                  ]}
                >
                  {liquidGlassEnabled && (
                    <Svg width="100%" height="100%" viewBox="0 0 100 54" preserveAspectRatio="none">
                      <Defs>
                        <LinearGradient id="lg-native-active" x1="0" y1="0" x2="0" y2="1">
                          <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.19" />
                          <Stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.12" />
                          <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.15" />
                        </LinearGradient>
                        <LinearGradient id="lg-native-active-rim" x1="0" y1="0" x2="0" y2="1">
                          <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.20" />
                          <Stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.04" />
                          <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.12" />
                        </LinearGradient>
                      </Defs>

                      <Rect x="0" y="0" width="100" height="54" rx="27" fill="url(#lg-native-active)" />
                      <Rect
                        x="0.5"
                        y="0.5"
                        width="99"
                        height="53"
                        rx="26.5"
                        fill="none"
                        stroke="url(#lg-native-active-rim)"
                        strokeWidth="0.7"
                      />
                    </Svg>
                  )}
                </Animated.View>
              )}

              {TABS.map(tab => {
                const active = activeScreen === tab.key;
                const iconColor = active ? "#FFFFFF" : "rgba(238, 242, 248, 0.80)";
                const textColor = active ? "#FFFFFF" : "rgba(234, 238, 246, 0.80)";
                return (
                  <Pressable
                    key={tab.key}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={tab.accessibilityLabel}
                    onPress={() => onSelectScreen(tab.key)}
                    style={({ pressed }) => [
                      styles.tabBtn,
                      pressed && styles.pressed
                    ]}
                  >
                    {tab.icon(iconColor, isLandscape ? (active ? 21 : 20) : active ? 23 : 22)}
                    <Text
                      numberOfLines={tab.multiline ? 2 : 1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.82}
                      style={[
                        styles.tabLabel,
                        isLandscape && styles.tabLabelLandscape,
                        tab.multiline && styles.tabLabelCompact,
                        active && styles.tabLabelActive,
                        { color: textColor }
                      ]}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  rootAnchor: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 40
  },
  bottomAtmosphere: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0
  },
  dockWrap: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center"
  },
  nativeGlassBar: {
    flexDirection: "row",
    padding: INSET
  },
  nativeTabContent: {
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    paddingHorizontal: 2
  },
  glassCapsule: {
    overflow: "hidden",
    elevation: 14,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.44,
    shadowRadius: 18
  },
  trackArea: {
    flex: 1,
    padding: INSET
  },
  pillRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    position: "relative"
  },
  activePill: {
    position: "absolute",
    left: 0,
    top: 0,
    overflow: "hidden"
  },
  tabBtn: {
    flex: 1,
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    paddingHorizontal: 2
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.05,
    textAlign: "center"
  },
  tabLabelLandscape: {
    fontSize: 10
  },
  tabLabelCompact: {
    fontSize: 9.5,
    lineHeight: 10.6
  },
  tabLabelActive: {
    fontWeight: "700"
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.95 }]
  }
});
