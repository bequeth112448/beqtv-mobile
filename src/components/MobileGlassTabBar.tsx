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
import Svg, {
  Defs,
  Ellipse,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop
} from "react-native-svg";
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

const BAR_PADDING_H = 6;

/**
 * Apple iOS 26 Liquid Glass floating bottom dock (matching WhatsApp iOS 26 style):
 * - Sleek, dark smoked-glass capsule with ultra-subtle hairline edge (no heavy white borders)
 * - Centered with maxWidth cap so landscape mobile never stretches across the full screen
 * - Clear convex sliding Liquid Glass droplet that gently bulges past the bar top/bottom
 *   with delicate hairline water-surface rim and subtle lower-edge chromatic refraction
 */
export const MobileGlassTabBar = React.memo(function MobileGlassTabBar({
  activeScreen,
  onSelectScreen
}: MobileGlassTabBarProps) {
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const barHeight = isLandscape ? 54 : 62;
  const barRadius = barHeight / 2;
  const lensOverhangY = 3;
  const lensOverhangX = 4;
  const lensHeight = barHeight + lensOverhangY * 2;
  const lensRadius = lensHeight / 2;
  const maxBarWidth = isLandscape ? Math.min(430, width - 40) : Math.min(420, width - 24);

  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [innerWidth, setInnerWidth] = useState(0);

  const activeIndex = Math.max(
    0,
    TABS.findIndex(t => t.key === activeScreen)
  );
  const slotWidth = innerWidth > 0 ? innerWidth / TABS.length : 0;

  const translateX = useRef(new Animated.Value(0)).current;
  const stretchX = useRef(new Animated.Value(1)).current;
  const stretchY = useRef(new Animated.Value(1)).current;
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

    // Subtle organic liquid-droplet glide & swell
    const peakScaleX = distance >= 2 ? 1.12 : 1.07;
    const peakScaleY = distance >= 2 ? 1.06 : 1.04;

    Animated.parallel([
      Animated.spring(translateX, {
        toValue: targetX,
        stiffness: 280,
        damping: 26,
        mass: 0.8,
        useNativeDriver: true
      }),
      Animated.sequence([
        Animated.parallel([
          Animated.timing(stretchX, {
            toValue: peakScaleX,
            duration: 90,
            useNativeDriver: true
          }),
          Animated.timing(stretchY, {
            toValue: peakScaleY,
            duration: 90,
            useNativeDriver: true
          })
        ]),
        Animated.parallel([
          Animated.spring(stretchX, {
            toValue: 1,
            stiffness: 300,
            damping: 22,
            mass: 0.7,
            useNativeDriver: true
          }),
          Animated.spring(stretchY, {
            toValue: 1,
            stiffness: 300,
            damping: 22,
            mass: 0.7,
            useNativeDriver: true
          })
        ])
      ])
    ]).start();
  }, [activeIndex, slotWidth, stretchX, stretchY, translateX]);

  const handleRowLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && Math.abs(w - innerWidth) > 0.5) {
      setInnerWidth(w);
    }
  };

  if (keyboardOpen) return null;

  return (
    <View pointerEvents="box-none" style={styles.rootAnchor}>
      {/* Subtle dark bottom soft-focus fade so content melts smoothly under the floating dock */}
      <View pointerEvents="none" style={[styles.bottomAtmosphere, { height: isLandscape ? 78 : 96 }]}>
        <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="lg26-veil" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#07090E" stopOpacity="0" />
              <Stop offset="55%" stopColor="#07090E" stopOpacity="0.42" />
              <Stop offset="100%" stopColor="#07090E" stopOpacity="0.78" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100" height="100" fill="url(#lg26-veil)" />
        </Svg>
      </View>

      <View
        pointerEvents="box-none"
        style={[
          styles.dockWrap,
          { paddingBottom: isLandscape ? 8 : 12 }
        ]}
      >
        <View
          style={[
            styles.capsuleHost,
            {
              width: maxBarWidth,
              height: barHeight
            }
          ]}
        >
          {/* Clipped dark smoked-glass dock capsule (ultra-subtle hairline edge, zero bright white frame) */}
          <View
            pointerEvents="none"
            style={[
              styles.capsuleShell,
              {
                borderRadius: barRadius
              }
            ]}
          >
            <Svg width="100%" height="100%" viewBox="0 0 360 62" preserveAspectRatio="none">
              <Defs>
                {/* Neutral dark smoked charcoal glass — matches iOS 26 dark Liquid Glass */}
                <LinearGradient id="lg26-dock-fill" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor="#32353B" stopOpacity="0.74" />
                  <Stop offset="45%" stopColor="#23262B" stopOpacity="0.80" />
                  <Stop offset="100%" stopColor="#1B1D22" stopOpacity="0.84" />
                </LinearGradient>
                {/* Ultra-subtle hairline edge — delicate top catchlight only */}
                <LinearGradient id="lg26-dock-rim" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.18" />
                  <Stop offset="35%" stopColor="#FFFFFF" stopOpacity="0.06" />
                  <Stop offset="75%" stopColor="#FFFFFF" stopOpacity="0.04" />
                  <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.11" />
                </LinearGradient>
              </Defs>

              <Rect x="0" y="0" width="360" height="62" rx="31" fill="url(#lg26-dock-fill)" />
              <Rect
                x="0.5"
                y="0.5"
                width="359"
                height="61"
                rx="30.5"
                fill="none"
                stroke="url(#lg26-dock-rim)"
                strokeWidth="0.9"
              />
            </Svg>
          </View>

          {/* Interactive track (overflow visible so the crystal Liquid Glass droplet gently bulges out) */}
          <View style={styles.trackArea}>
            <View style={styles.pillRow} onLayout={handleRowLayout}>
              {/* Sliding Clear Convex Apple Liquid Glass Droplet */}
              {slotWidth > 0 && (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.slidingDroplet,
                    {
                      width: slotWidth + lensOverhangX * 2,
                      height: lensHeight,
                      left: -lensOverhangX,
                      top: -lensOverhangY,
                      borderRadius: lensRadius,
                      transform: [
                        { translateX },
                        { scaleX: stretchX },
                        { scaleY: stretchY }
                      ]
                    }
                  ]}
                >
                  <Svg width="100%" height="100%" viewBox="0 0 120 68" preserveAspectRatio="none">
                    <Defs>
                      {/* Clear convex glass interior (dark transparent, NOT white!) */}
                      <LinearGradient id="lg26-drop-body" x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.14" />
                        <Stop offset="26%" stopColor="#2A2D34" stopOpacity="0.12" />
                        <Stop offset="74%" stopColor="#1A1D22" stopOpacity="0.18" />
                        <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.12" />
                      </LinearGradient>

                      {/* Razor-thin water-surface specular rim */}
                      <LinearGradient id="lg26-drop-rim" x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.52" />
                        <Stop offset="22%" stopColor="#FFFFFF" stopOpacity="0.22" />
                        <Stop offset="52%" stopColor="#FFFFFF" stopOpacity="0.10" />
                        <Stop offset="82%" stopColor="#D8F2FF" stopOpacity="0.28" />
                        <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.48" />
                      </LinearGradient>

                      {/* Delicate upper meniscus highlight */}
                      <RadialGradient id="lg26-drop-top-arc" cx="50%" cy="6%" r="54%" fx="50%" fy="6%">
                        <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.24" />
                        <Stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.05" />
                        <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                      </RadialGradient>

                      {/* Subtle lower-edge chromatic optical caustic refraction (cool cyan + warm amber) */}
                      <RadialGradient id="lg26-prism-left" cx="26%" cy="94%" r="32%" fx="26%" fy="94%">
                        <Stop offset="0%" stopColor="#FFCCA8" stopOpacity="0.34" />
                        <Stop offset="55%" stopColor="#9EEBFF" stopOpacity="0.14" />
                        <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                      </RadialGradient>
                      <RadialGradient id="lg26-prism-right" cx="76%" cy="94%" r="34%" fx="76%" fy="94%">
                        <Stop offset="0%" stopColor="#A6F0FF" stopOpacity="0.32" />
                        <Stop offset="55%" stopColor="#E4D6FF" stopOpacity="0.12" />
                        <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                      </RadialGradient>
                    </Defs>

                    {/* Clear convex glass lens fill */}
                    <Rect x="1" y="1" width="118" height="66" rx="33" fill="url(#lg26-drop-body)" />
                    {/* Upper meniscus catchlight */}
                    <Rect x="1" y="1" width="118" height="66" rx="33" fill="url(#lg26-drop-top-arc)" />
                    {/* Subtle chromatic prism dispersion at bottom curved edge */}
                    <Ellipse cx="32" cy="63" rx="28" ry="8" fill="url(#lg26-prism-left)" />
                    <Ellipse cx="88" cy="63" rx="28" ry="8" fill="url(#lg26-prism-right)" />
                    {/* Crisp hairline glass rim */}
                    <Rect
                      x="0.75"
                      y="0.75"
                      width="118.5"
                      height="66.5"
                      rx="33.25"
                      fill="none"
                      stroke="url(#lg26-drop-rim)"
                      strokeWidth="1.0"
                    />
                  </Svg>
                </Animated.View>
              )}

              {TABS.map(tab => {
                const active = activeScreen === tab.key;
                const iconColor = active ? "#FFFFFF" : "rgba(244, 246, 250, 0.80)";
                const textColor = active ? "#FFFFFF" : "rgba(236, 240, 246, 0.80)";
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
  capsuleHost: {
    position: "relative",
    overflow: "visible"
  },
  capsuleShell: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: "hidden",
    backgroundColor: "rgba(22, 24, 28, 0.56)",
    elevation: 14,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.44,
    shadowRadius: 18
  },
  trackArea: {
    flex: 1,
    paddingHorizontal: BAR_PADDING_H
  },
  pillRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    position: "relative",
    overflow: "visible"
  },
  slidingDroplet: {
    position: "absolute",
    overflow: "hidden",
    elevation: 6,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.34,
    shadowRadius: 10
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
    fontWeight: "800"
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.94 }]
  }
});
