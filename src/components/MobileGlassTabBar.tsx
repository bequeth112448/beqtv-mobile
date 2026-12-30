import React, { useEffect, useRef, useState } from "react";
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

export type MobileGlassTab = "home" | "live" | "discover" | "search" | "plugins" | "settings";

type MobileGlassTabBarProps = {
  activeScreen: MobileGlassTab;
  onSelectScreen: (screen: MobileGlassTab) => void;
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
 * Refined Apple iOS 26 Liquid Glass floating dock:
 * - Outer translucent dark frosted capsule with crisp, understated 0.85px glass hairline edge
 * - Active sliding glass pill tucked 100% INSIDE the capsule (inset 4px, zero overhang/overflow)
 * - Soft neutral frosted fill on the active tab with smooth spring glide between tabs
 * - Centered with maxWidth cap so landscape mode stays compact and balanced
 */
export const MobileGlassTabBar = React.memo(function MobileGlassTabBar({
  activeScreen,
  onSelectScreen
}: MobileGlassTabBarProps) {
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const barHeight = isLandscape ? 54 : 62;
  const barRadius = barHeight / 2;
  const pillHeight = barHeight - INSET * 2;
  const pillRadius = pillHeight / 2;
  const barWidth = isLandscape ? Math.min(430, width - 40) : Math.min(416, width - 24);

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
  }, [activeIndex, slotWidth, stretchX, translateX]);

  const handleRowLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && Math.abs(w - innerWidth) > 0.5) {
      setInnerWidth(w);
    }
  };

  if (keyboardOpen) return null;

  return (
    <View pointerEvents="box-none" style={styles.rootAnchor}>
      {/* Subtle bottom soft-focus fade */}
      <View pointerEvents="none" style={[styles.bottomAtmosphere, { height: isLandscape ? 74 : 92 }]}>
        <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="lg-clean-veil" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#07090E" stopOpacity="0" />
              <Stop offset="58%" stopColor="#07090E" stopOpacity="0.40" />
              <Stop offset="100%" stopColor="#07090E" stopOpacity="0.76" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100" height="100" fill="url(#lg-clean-veil)" />
        </Svg>
      </View>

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
              borderRadius: barRadius
            }
          ]}
        >
          {/* Clipped dark translucent glass shell + understated hairline rim */}
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Svg width="100%" height="100%" viewBox="0 0 360 62" preserveAspectRatio="none">
              <Defs>
                <LinearGradient id="lg-clean-body" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor="#2B2E34" stopOpacity="0.72" />
                  <Stop offset="48%" stopColor="#1D2025" stopOpacity="0.78" />
                  <Stop offset="100%" stopColor="#16181D" stopOpacity="0.82" />
                </LinearGradient>
                <LinearGradient id="lg-clean-topglow" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.09" />
                  <Stop offset="40%" stopColor="#FFFFFF" stopOpacity="0.01" />
                  <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                </LinearGradient>
                <LinearGradient id="lg-clean-rim" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
                  <Stop offset="35%" stopColor="#FFFFFF" stopOpacity="0.08" />
                  <Stop offset="70%" stopColor="#FFFFFF" stopOpacity="0.07" />
                  <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.16" />
                </LinearGradient>
              </Defs>

              <Rect x="0" y="0" width="360" height="62" rx="31" fill="url(#lg-clean-body)" />
              <Rect x="1" y="1" width="358" height="26" rx="26" fill="url(#lg-clean-topglow)" />
              <Rect
                x="0.5"
                y="0.5"
                width="359"
                height="61"
                rx="30.5"
                fill="none"
                stroke="url(#lg-clean-rim)"
                strokeWidth="0.9"
              />
            </Svg>
          </View>

          {/* Inner padded track — active pill stays strictly INSIDE the outer capsule */}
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
                      transform: [{ translateX }, { scaleX: stretchX }]
                    }
                  ]}
                >
                  <Svg width="100%" height="100%" viewBox="0 0 100 54" preserveAspectRatio="none">
                    <Defs>
                      <LinearGradient id="lg-clean-active" x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.17" />
                        <Stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.11" />
                        <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.14" />
                      </LinearGradient>
                      <LinearGradient id="lg-clean-active-rim" x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.18" />
                        <Stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.04" />
                        <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.10" />
                      </LinearGradient>
                    </Defs>

                    <Rect x="0" y="0" width="100" height="54" rx="27" fill="url(#lg-clean-active)" />
                    <Rect
                      x="0.5"
                      y="0.5"
                      width="99"
                      height="53"
                      rx="26.5"
                      fill="none"
                      stroke="url(#lg-clean-active-rim)"
                      strokeWidth="0.7"
                    />
                  </Svg>
                </Animated.View>
              )}

              {TABS.map(tab => {
                const active = activeScreen === tab.key;
                const iconColor = active ? "#FFFFFF" : "rgba(235, 240, 248, 0.78)";
                const textColor = active ? "#FFFFFF" : "rgba(232, 237, 245, 0.78)";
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
                    {tab.icon(iconColor, isLandscape ? (active ? 17 : 16) : active ? 19 : 18)}
                    <Text
                      numberOfLines={tab.multiline ? 2 : 1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.78}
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
  glassCapsule: {
    overflow: "hidden",
    backgroundColor: "rgba(20, 22, 26, 0.56)",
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
    gap: 2,
    paddingHorizontal: 2
  },
  tabLabel: {
    fontSize: 9.5,
    fontWeight: "600",
    letterSpacing: 0.05,
    textAlign: "center"
  },
  tabLabelLandscape: {
    fontSize: 8.6
  },
  tabLabelCompact: {
    fontSize: 8.0,
    lineHeight: 9.2
  },
  tabLabelActive: {
    fontWeight: "700"
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.95 }]
  }
});
