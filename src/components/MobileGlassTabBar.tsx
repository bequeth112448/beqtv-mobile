import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Keyboard,
  LayoutChangeEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View
} from "react-native";
import Svg, {
  Defs,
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

const BAR_HEIGHT = 66;
const BAR_PADDING_H = 5;
const BAR_PADDING_V = 5;
const LENS_HEIGHT = BAR_HEIGHT - BAR_PADDING_V * 2;

/**
 * Apple iOS 26 Frosted Liquid Glass floating bottom navigation dock.
 * - Soft-focus bottom atmosphere veil so scrolling edges melt gently behind the dock
 * - GPU-blurred internal frosted crystal diffusion layer (RN 0.88 RenderEffect filter)
 *   combined with theme-independent satin glass tint and prismatic optical refraction
 * - Physics-driven sliding Liquid Glass active lens with blurred specular halo and fluid stretch
 */
export const MobileGlassTabBar = React.memo(function MobileGlassTabBar({
  activeScreen,
  onSelectScreen
}: MobileGlassTabBarProps) {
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

    const peakScaleX = distance >= 2 ? 1.18 : 1.1;
    const dipScaleY = distance >= 2 ? 0.91 : 0.95;

    Animated.parallel([
      Animated.spring(translateX, {
        toValue: targetX,
        stiffness: 270,
        damping: 25,
        mass: 0.82,
        useNativeDriver: true
      }),
      Animated.sequence([
        Animated.parallel([
          Animated.timing(stretchX, {
            toValue: peakScaleX,
            duration: 95,
            useNativeDriver: true
          }),
          Animated.timing(stretchY, {
            toValue: dipScaleY,
            duration: 95,
            useNativeDriver: true
          })
        ]),
        Animated.parallel([
          Animated.spring(stretchX, {
            toValue: 1,
            stiffness: 290,
            damping: 20,
            mass: 0.7,
            useNativeDriver: true
          }),
          Animated.spring(stretchY, {
            toValue: 1,
            stiffness: 290,
            damping: 20,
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
      {/* Soft-focus bottom atmosphere veil to diffuse scrolling content behind the dock */}
      <View pointerEvents="none" style={styles.bottomAtmosphere}>
        <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="alg-bottom-veil" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#080C14" stopOpacity="0" />
              <Stop offset="48%" stopColor="#080C14" stopOpacity="0.46" />
              <Stop offset="100%" stopColor="#080C14" stopOpacity="0.82" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100" height="100" fill="url(#alg-bottom-veil)" />
        </Svg>
      </View>

      <View pointerEvents="box-none" style={styles.dockWrap}>
        <View style={styles.glassCapsuleOuter}>
          {/* Layer 1: GPU-blurred frosted diffusion substrate (theme-independent milky frost) */}
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.frostedBlurLayer]}>
            <View style={[styles.frostCloud, styles.frostCloudLeft]} />
            <View style={[styles.frostCloud, styles.frostCloudCenter]} />
            <View style={[styles.frostCloud, styles.frostCloudRight]} />
            <View style={[styles.frostCloud, styles.frostCloudBottom]} />
          </View>

          {/* Layer 2: Satin crystal tint + prismatic corner light-bending optics */}
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Svg width="100%" height="100%" viewBox="0 0 360 66" preserveAspectRatio="none">
              <Defs>
                {/* Balanced frosted obsidian-crystal fill: translucent yet creamy-diffused */}
                <LinearGradient id="alg-glass-body" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor="#DCE9FA" stopOpacity="0.16" />
                  <Stop offset="20%" stopColor="#1A2232" stopOpacity="0.60" />
                  <Stop offset="65%" stopColor="#111724" stopOpacity="0.68" />
                  <Stop offset="100%" stopColor="#1C2536" stopOpacity="0.62" />
                </LinearGradient>

                {/* Crisp overhead specular highlight */}
                <LinearGradient id="alg-top-sheen" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
                  <Stop offset="34%" stopColor="#FFFFFF" stopOpacity="0.06" />
                  <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                </LinearGradient>

                {/* Lower internal caustic bounce */}
                <LinearGradient id="alg-bottom-caustic" x1="0" y1="1" x2="0" y2="0">
                  <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
                  <Stop offset="36%" stopColor="#D6ECFF" stopOpacity="0.04" />
                  <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                </LinearGradient>

                {/* Prismatic outer refractive rim */}
                <LinearGradient id="alg-refract-rim" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.82" />
                  <Stop offset="20%" stopColor="#C8EEFF" stopOpacity="0.48" />
                  <Stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.18" />
                  <Stop offset="80%" stopColor="#E6D8FF" stopOpacity="0.44" />
                  <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.76" />
                </LinearGradient>

                {/* Subtle inner frosted bevel */}
                <LinearGradient id="alg-inner-bevel" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.24" />
                  <Stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.04" />
                  <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.16" />
                </LinearGradient>

                {/* Corner light-bending caustic glints */}
                <RadialGradient id="alg-corner-tl" cx="6%" cy="10%" r="28%" fx="6%" fy="10%">
                  <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.40" />
                  <Stop offset="45%" stopColor="#D4F1FF" stopOpacity="0.12" />
                  <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                </RadialGradient>
                <RadialGradient id="alg-corner-tr" cx="94%" cy="12%" r="26%" fx="94%" fy="12%">
                  <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.30" />
                  <Stop offset="48%" stopColor="#E9DDFF" stopOpacity="0.10" />
                  <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                </RadialGradient>
                <RadialGradient id="alg-corner-br" cx="92%" cy="94%" r="26%" fx="92%" fy="94%">
                  <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.32" />
                  <Stop offset="50%" stopColor="#D8F3FF" stopOpacity="0.10" />
                  <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                </RadialGradient>
                <RadialGradient id="alg-corner-bl" cx="8%" cy="94%" r="24%" fx="8%" fy="94%">
                  <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.24" />
                  <Stop offset="55%" stopColor="#EFE5FF" stopOpacity="0.08" />
                  <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                </RadialGradient>
              </Defs>

              <Rect x="0" y="0" width="360" height="66" rx="33" fill="url(#alg-glass-body)" />
              <Rect x="0" y="0" width="360" height="66" rx="33" fill="url(#alg-corner-tl)" />
              <Rect x="0" y="0" width="360" height="66" rx="33" fill="url(#alg-corner-tr)" />
              <Rect x="0" y="0" width="360" height="66" rx="33" fill="url(#alg-corner-br)" />
              <Rect x="0" y="0" width="360" height="66" rx="33" fill="url(#alg-corner-bl)" />
              <Rect x="1.5" y="1" width="357" height="28" rx="28" fill="url(#alg-top-sheen)" />
              <Rect x="1.5" y="38" width="357" height="27" rx="27" fill="url(#alg-bottom-caustic)" />
              <Rect
                x="2"
                y="2"
                width="356"
                height="62"
                rx="31"
                fill="none"
                stroke="url(#alg-inner-bevel)"
                strokeWidth="1"
              />
              <Rect
                x="0.75"
                y="0.75"
                width="358.5"
                height="64.5"
                rx="32.25"
                fill="none"
                stroke="url(#alg-refract-rim)"
                strokeWidth="1.3"
              />
            </Svg>
          </View>

          {/* Layer 3: Sliding Frosted Liquid Glass Active Lens + 6 Unified Tabs */}
          <View style={styles.trackArea}>
            <View style={styles.pillRow} onLayout={handleRowLayout}>
              {slotWidth > 0 && (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.slidingLens,
                    {
                      width: slotWidth,
                      height: LENS_HEIGHT,
                      transform: [
                        { translateX },
                        { scaleX: stretchX },
                        { scaleY: stretchY }
                      ]
                    }
                  ]}
                >
                  {/* GPU-blurred soft specular halo inside the sliding crystal droplet */}
                  <View pointerEvents="none" style={styles.lensBlurCore} />

                  <Svg width="100%" height="100%" viewBox="0 0 100 56" preserveAspectRatio="none">
                    <Defs>
                      <LinearGradient id="alg-lens-fill" x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.32" />
                        <Stop offset="38%" stopColor="#F0F7FF" stopOpacity="0.16" />
                        <Stop offset="76%" stopColor="#DCEBFF" stopOpacity="0.13" />
                        <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.24" />
                      </LinearGradient>
                      <LinearGradient id="alg-lens-gloss" x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.50" />
                        <Stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.06" />
                        <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                      </LinearGradient>
                      <LinearGradient id="alg-lens-rim" x1="0" y1="0" x2="1" y2="1">
                        <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
                        <Stop offset="25%" stopColor="#CBEFFF" stopOpacity="0.56" />
                        <Stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.24" />
                        <Stop offset="82%" stopColor="#E9DDFF" stopOpacity="0.52" />
                        <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.86" />
                      </LinearGradient>
                      <RadialGradient id="alg-lens-glint-tl" cx="14%" cy="14%" r="44%" fx="14%" fy="14%">
                        <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.50" />
                        <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                      </RadialGradient>
                      <RadialGradient id="alg-lens-glint-br" cx="86%" cy="88%" r="42%" fx="86%" fy="88%">
                        <Stop offset="0%" stopColor="#DDF5FF" stopOpacity="0.36" />
                        <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                      </RadialGradient>
                    </Defs>

                    <Rect x="1" y="1" width="98" height="54" rx="27" fill="url(#alg-lens-fill)" />
                    <Rect x="1" y="1" width="98" height="54" rx="27" fill="url(#alg-lens-glint-tl)" />
                    <Rect x="1" y="1" width="98" height="54" rx="27" fill="url(#alg-lens-glint-br)" />
                    <Rect x="4" y="2.5" width="92" height="22" rx="18" fill="url(#alg-lens-gloss)" />
                    <Rect
                      x="1.25"
                      y="1.25"
                      width="97.5"
                      height="53.5"
                      rx="26.75"
                      fill="none"
                      stroke="url(#alg-lens-rim)"
                      strokeWidth="1.25"
                    />
                  </Svg>
                </Animated.View>
              )}

              {TABS.map(tab => {
                const active = activeScreen === tab.key;
                const iconColor = active ? "#FFFFFF" : "rgba(232, 240, 250, 0.74)";
                const textColor = active ? "#FFFFFF" : "rgba(226, 234, 246, 0.78)";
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
                    {tab.icon(iconColor, active ? 19 : 18)}
                    <Text
                      numberOfLines={tab.multiline ? 2 : 1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.78}
                      style={[
                        styles.tabLabel,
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
    bottom: 0,
    height: 108
  },
  dockWrap: {
    paddingHorizontal: 10,
    paddingBottom: 12
  },
  glassCapsuleOuter: {
    width: "100%",
    height: BAR_HEIGHT,
    borderRadius: BAR_HEIGHT / 2,
    overflow: "hidden",
    backgroundColor: "rgba(15, 20, 30, 0.42)",
    elevation: 18,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.48,
    shadowRadius: 20
  },
  frostedBlurLayer: {
    filter: "blur(16px)"
  },
  frostCloud: {
    position: "absolute",
    borderRadius: 999
  },
  frostCloudLeft: {
    width: 140,
    height: 52,
    left: -14,
    top: -12,
    backgroundColor: "rgba(210, 236, 255, 0.22)"
  },
  frostCloudCenter: {
    width: 180,
    height: 44,
    left: "28%",
    top: 8,
    backgroundColor: "rgba(255, 255, 255, 0.14)"
  },
  frostCloudRight: {
    width: 130,
    height: 50,
    right: -10,
    bottom: -14,
    backgroundColor: "rgba(225, 214, 255, 0.20)"
  },
  frostCloudBottom: {
    width: 220,
    height: 28,
    left: "18%",
    bottom: -10,
    backgroundColor: "rgba(195, 228, 255, 0.14)"
  },
  trackArea: {
    flex: 1,
    paddingHorizontal: BAR_PADDING_H,
    paddingVertical: BAR_PADDING_V
  },
  pillRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    position: "relative"
  },
  slidingLens: {
    position: "absolute",
    left: 0,
    top: 0,
    borderRadius: LENS_HEIGHT / 2,
    overflow: "hidden"
  },
  lensBlurCore: {
    position: "absolute",
    left: 6,
    right: 6,
    top: 6,
    bottom: 6,
    borderRadius: 24,
    backgroundColor: "rgba(235, 246, 255, 0.24)",
    filter: "blur(7px)"
  },
  tabBtn: {
    flex: 1,
    height: "100%",
    borderRadius: LENS_HEIGHT / 2,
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
  tabLabelCompact: {
    fontSize: 8.2,
    lineHeight: 9.4
  },
  tabLabelActive: {
    fontWeight: "800",
    textShadowColor: "rgba(255, 255, 255, 0.35)",
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 6
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.94 }]
  }
});
