import React, { type ComponentRef, type RefObject, useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Keyboard,
  LayoutChangeEvent,
  PixelRatio,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions
} from "react-native";
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";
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
import {
  DEFAULT_LIQUID_GLASS_CONFIG,
  type LiquidGlassConfig
} from "../settingsStorage";
import { useTheme } from "../theme";

export type MobileGlassTab = "home" | "live" | "discover" | "search" | "plugins" | "settings";

type MobileGlassTabBarProps = {
  activeScreen: MobileGlassTab;
  onSelectScreen: (screen: MobileGlassTab) => void;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
  liquidGlassEnabled?: boolean;
  liquidGlassConfig?: LiquidGlassConfig;
  backdropSourceName?: string;
  embeddedPreview?: boolean;
  previewWidth?: number;
  bottomInset?: number;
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
    label: "Anasayfa",
    accessibilityLabel: "Anasayfa",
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
    label: "İçerikler",
    accessibilityLabel: "İçerikler",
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

function hexToRgba(hex: string, alpha: number): string {
  const clean = (hex || "").replace("#", "").trim();
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`;
    }
  }
  return `rgba(14, 16, 20, ${alpha.toFixed(2)})`;
}

/**
 * Soft theme-tinted ambient light horizon placed INSIDE SafeLiquidGlassBackdrop
 * behind the bottom dock so transparent AGSL refraction & blur stay as vivid
 * on dark screens (Settings/Live TV/Plugins) as over bright movie posters.
 */
export const BottomGlassAmbientGlow = React.memo(function BottomGlassAmbientGlow({
  visible = true,
  height = 96
}: {
  visible?: boolean;
  height?: number;
}) {
  const theme = useTheme();
  if (!visible) return null;
  return (
    <View pointerEvents="none" style={[styles.ambientGlowWrap, { height }]}>
      <Svg width="100%" height="100%" viewBox="0 0 400 100" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="lg-amb-v" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={theme.accent} stopOpacity="0" />
            <Stop offset="55%" stopColor={theme.accent} stopOpacity="0.16" />
            <Stop offset="100%" stopColor={theme.accentSecondary} stopOpacity="0.28" />
          </LinearGradient>
          <RadialGradient id="lg-amb-c" cx="50%" cy="82%" rx="48%" ry="60%" fx="50%" fy="82%">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.18" />
            <Stop offset="42%" stopColor={theme.accent} stopOpacity="0.24" />
            <Stop offset="100%" stopColor={theme.accent} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="400" height="100" fill="url(#lg-amb-v)" />
        <Rect x="0" y="0" width="400" height="100" fill="url(#lg-amb-c)" />
      </Svg>
    </View>
  );
});

/**
 * Apple iOS 26 Liquid Glass floating bottom dock for mobile:
 * - When `liquidGlassEnabled` is true:
 *   - On Android 13+ (v1.8.0+ APK): renders native GPU AGSL AndroidGlassTabs with real-time
 *     backdrop blur, optical edge/corner light refraction, white-centered theme-matched
 *     transparent glass droplet, and strictly clamped drag bounds.
 *   - On Android <= 12 or older APKs: falls back to native expo-blur / smoked glass.
 * - When `liquidGlassEnabled` is false:
 *   - Renders a lightweight zero-blur matte capsule using the active theme colors for max FPS.
 */
export const MobileGlassTabBar = React.memo(function MobileGlassTabBar({
  activeScreen,
  onSelectScreen,
  blurTargetRef,
  liquidGlassEnabled = true,
  liquidGlassConfig = DEFAULT_LIQUID_GLASS_CONFIG,
  backdropSourceName = "screen",
  embeddedPreview = false,
  previewWidth,
  bottomInset = 0
}: MobileGlassTabBarProps) {
  const theme = useTheme();
  const { width, height } = useWindowDimensions();
  const glassCfg = liquidGlassConfig || DEFAULT_LIQUID_GLASS_CONFIG;
  const isLandscape = !embeddedPreview && width > height;
  const baseHeight = glassCfg.barHeight || 62;
  const barHeight = isLandscape ? Math.max(54, baseHeight - 6) : baseHeight;
  const barRadius = glassCfg.cornerRadius >= 999 ? barHeight / 2 : glassCfg.cornerRadius;
  const pillHeight = barHeight - INSET * 2;
  const selectionRoundness =
    typeof glassCfg.selectionRadius === "number" && Number.isFinite(glassCfg.selectionRadius)
      ? Math.max(0, Math.min(100, glassCfg.selectionRadius)) / 100
      : 1;
  const pillRadius = Math.round(
    (glassCfg.cornerRadius >= 999 ? pillHeight / 2 : Math.max(10, glassCfg.cornerRadius - INSET)) *
      selectionRoundness
  );
  const barWidth =
    typeof previewWidth === "number" && previewWidth > 0
      ? previewWidth
      : isLandscape
        ? Math.min(470, width - 28)
        : Math.min(440, width - 16);

  const configuredIconSize =
    typeof glassCfg.iconSize === "number" && Number.isFinite(glassCfg.iconSize)
      ? Math.max(16, Math.min(26, glassCfg.iconSize))
      : 21;
  const configuredLabelSize =
    typeof glassCfg.labelFontSize === "number" && Number.isFinite(glassCfg.labelFontSize)
      ? Math.max(8.5, Math.min(13, glassCfg.labelFontSize))
      : 10.5;
  const baseIconSize = isLandscape ? Math.max(16, configuredIconSize - 1) : configuredIconSize;
  const activeIconSize = Math.min(28, baseIconSize + 3);
  const baseLabelSize = isLandscape ? Math.max(8, configuredLabelSize - 0.5) : configuredLabelSize;
  const estimatedSlotWidth = Math.max(44, (barWidth - INSET * 2) / TABS.length - 6);
  const computeTabLabelSize = (label: string, active: boolean): number => {
    const desired = active ? Math.min(13.5, baseLabelSize + 0.5) : baseLabelSize;
    // Conservative average character width multiplier for bold sans-serif on Android
    const charFactor = active ? 0.62 : 0.57;
    const maxByWidth = estimatedSlotWidth / Math.max(3, label.length * charFactor);
    return Number(Math.max(7.0, Math.min(desired, maxByWidth)).toFixed(1));
  };
  // Uniform single-line slots sized for active icon pop so icons never shift vertically
  const iconSlotHeight = Math.round(Math.max(20, activeIconSize + 1));
  const labelSlotHeight = Math.round(Math.max(12, baseLabelSize + 3.5));
  const dockPadBottom = embeddedPreview
    ? 0
    : Math.max(isLandscape ? 6 : 8, bottomInset) + (glassCfg.bottomOffset || 0);

  const activeTabColor =
    glassCfg.activeIconMode === "custom" && glassCfg.customActiveColor
      ? glassCfg.customActiveColor
      : glassCfg.activeIconMode === "theme"
        ? theme.accent
        : "#FFFFFF";
  const inactiveTabColor = hexToRgba(
    glassCfg.inactiveColor || "#EBF0F8",
    typeof glassCfg.inactiveOpacity === "number" && Number.isFinite(glassCfg.inactiveOpacity)
      ? Math.max(0.35, Math.min(1, glassCfg.inactiveOpacity))
      : 0.82
  );
  const dropletThemeColor =
    glassCfg.dropletStyle === "pure-white"
      ? "#FFFFFF"
      : glassCfg.dropletStyle === "custom" && glassCfg.customDropletColor
        ? glassCfg.customDropletColor
        : theme.accent;
  const dropletCenterGlow = glassCfg.dropletStyle === "clear" ? 0 : glassCfg.centerGlow;

  const barTintColor = React.useMemo(() => {
    if (glassCfg.tintMode === "none" || glassCfg.tintOpacity <= 0.005) {
      return undefined;
    }
    if (glassCfg.tintMode === "custom" && glassCfg.customTintColor) {
      return hexToRgba(glassCfg.customTintColor, glassCfg.tintOpacity);
    }
    if (glassCfg.tintMode === "theme") {
      return hexToRgba(theme.accent, glassCfg.tintOpacity);
    }
    if (glassCfg.tintMode === "light") {
      return `rgba(245, 248, 255, ${glassCfg.tintOpacity.toFixed(2)})`;
    }
    return `rgba(12, 14, 18, ${glassCfg.tintOpacity.toFixed(2)})`;
  }, [glassCfg.customTintColor, glassCfg.tintMode, glassCfg.tintOpacity, theme.accent]);

  const shaderUniforms = React.useMemo(() => {
    const dpr = Math.max(1, PixelRatio.get() || 2);
    const physicalRingPx = Math.max(2.5, Number((glassCfg.ringPixels * dpr).toFixed(2)));
    const safeRimStrength =
      glassCfg.rimStrength > 0.75 ? Number((glassCfg.rimStrength * 0.4).toFixed(2)) : glassCfg.rimStrength;
    return {
      lensRefraction: glassCfg.refractionStrength,
      lensMirror: glassCfg.lensMirror,
      dispersion: glassCfg.dispersion,
      bendSplit: glassCfg.dispersion > 0.001 ? 1.25 : 0.15,
      ringStrength: safeRimStrength,
      ringPixels: physicalRingPx,
      maskSharpness: 48,
      saturation: glassCfg.saturation,
      lift: glassCfg.lift,
      gain: glassCfg.gain,
      fresnelAmount: glassCfg.fresnelAmount,
      edgeHighlight: Number((1.1 + safeRimStrength * 1.4).toFixed(2))
    };
  }, [
    glassCfg.dispersion,
    glassCfg.fresnelAmount,
    glassCfg.gain,
    glassCfg.lensMirror,
    glassCfg.lift,
    glassCfg.refractionStrength,
    glassCfg.rimStrength,
    glassCfg.ringPixels,
    glassCfg.saturation
  ]);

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
  const prevSlotWidthRef = useRef(0);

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
      prevSlotWidthRef.current = 0;
      return;
    }
    if (slotWidth <= 0) return;
    const targetX = activeIndex * slotWidth;
    const resized =
      prevSlotWidthRef.current > 0 && Math.abs(prevSlotWidthRef.current - slotWidth) > 0.5;
    prevSlotWidthRef.current = slotWidth;

    if (!initializedRef.current || (resized && prevIndexRef.current === activeIndex)) {
      initializedRef.current = true;
      prevIndexRef.current = activeIndex;
      translateX.stopAnimation();
      stretchX.setValue(1);
      translateX.setValue(targetX);
      return;
    }

    const distance = Math.abs(activeIndex - prevIndexRef.current);
    prevIndexRef.current = activeIndex;
    const peakScaleX = distance >= 2 ? 1.08 : 1.04;

    const slideMs =
      typeof glassCfg.transitionDurationMs === "number" &&
      Number.isFinite(glassCfg.transitionDurationMs)
        ? Math.max(150, Math.min(1200, glassCfg.transitionDurationMs))
        : 550;

    Animated.parallel([
      Animated.timing(translateX, {
        toValue: targetX,
        duration: slideMs,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true
      }),
      Animated.sequence([
        Animated.timing(stretchX, {
          toValue: peakScaleX,
          duration: Math.max(60, Math.round(slideMs * 0.25)),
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
  }, [activeIndex, glassCfg.transitionDurationMs, hasNativeAgslGlass, slotWidth, stretchX, translateX]);

  const handleRowLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && Math.abs(w - innerWidth) > 0.5) {
      setInnerWidth(w);
    }
  };

  if (keyboardOpen && !embeddedPreview) return null;

  const visibleTabs = TABS;
  const visibleActiveIndex = Math.max(
    0,
    visibleTabs.findIndex(t => t.key === activeScreen)
  );
  const gradSuffix = embeddedPreview ? "prev" : "main";

  // Native Android 13+ GPU AGSL Liquid Glass Tab Bar (real refraction + chromatic dispersion + white/theme droplet!)
  if (hasNativeAgslGlass) {
    return (
      <View
        pointerEvents="box-none"
        style={embeddedPreview ? styles.previewAnchor : styles.rootAnchor}
      >
        <View
          pointerEvents="box-none"
          style={[styles.dockWrap, { paddingBottom: dockPadBottom }]}
        >
          <SafeAndroidGlassTabs
            key={`glass-tabs-${isLandscape ? "land" : "port"}-${Math.round(barWidth)}x${Math.round(barHeight)}`}
            backdropSource={backdropSourceName}
            selectedIndex={visibleActiveIndex}
            onTabSelected={idx => {
              const target = visibleTabs[idx];
              if (target) onSelectScreen(target.key);
            }}
            theme="dark"
            glassEffectStyle={glassCfg.style}
            refraction={glassCfg.refraction}
            blurRadius={glassCfg.blurRadius}
            cornerRadius={glassCfg.cornerRadius}
            accentColor={activeTabColor}
            dropletThemeColor={dropletThemeColor}
            dropletCenterGlow={dropletCenterGlow}
            dropletRoundness={selectionRoundness}
            dropletSlideDurationMs={glassCfg.transitionDurationMs}
            tintColor={barTintColor}
            uniforms={shaderUniforms}
            fallbackColor="rgba(22, 24, 28, 0.88)"
            style={[
              styles.nativeGlassBar,
              {
                width: barWidth,
                height: barHeight
              }
            ]}
          >
            {visibleTabs.map(tab => {
              const active = activeScreen === tab.key;
              const iconColor = active ? activeTabColor : inactiveTabColor;
              const textColor = active ? activeTabColor : inactiveTabColor;
              const iconSize = active ? activeIconSize : baseIconSize;
              const labelSize = computeTabLabelSize(tab.label, active);
              const labelLineHeight = Math.max(9.5, Number((labelSize * 1.18).toFixed(1)));
              const renderLabel =
                glassCfg.showLabels && (!glassCfg.showActiveLabelOnly || active);
              return (
                <View key={tab.key} style={styles.nativeTabContent}>
                  <View style={[styles.iconSlot, { height: iconSlotHeight }]}>
                    {tab.icon(iconColor, iconSize)}
                  </View>
                  {renderLabel && (
                    <View style={[styles.labelSlot, { height: labelSlotHeight }]}>
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.62}
                        style={[
                          styles.tabLabel,
                          active && styles.tabLabelActive,
                          {
                            color: textColor,
                            fontSize: labelSize,
                            lineHeight: labelLineHeight
                          }
                        ]}
                      >
                        {tab.label}
                      </Text>
                    </View>
                  )}
                </View>
              );
            })}
          </SafeAndroidGlassTabs>
        </View>
      </View>
    );
  }

  // Fallback for Android <= 12, older APKs, or when Liquid Glass is disabled in Settings
  const previewSlotWidth = innerWidth > 0 ? innerWidth / visibleTabs.length : 0;
  const fallbackBlurIntensity = Math.round(Math.min(90, Math.max(4, glassCfg.blurRadius * 7)));
  const fallbackRimOpacity = Math.min(0.45, Math.max(0.08, glassCfg.rimStrength * 0.24));
  const fallbackWhiteCoreAlpha = (0.36 * dropletCenterGlow).toFixed(2);
  const fallbackThemeMidAlpha = (0.28 * dropletCenterGlow).toFixed(2);
  const fallbackThemeRimAlpha = (0.34 * dropletCenterGlow).toFixed(2);

  return (
    <View
      pointerEvents="box-none"
      style={embeddedPreview ? styles.previewAnchor : styles.rootAnchor}
    >
      {liquidGlassEnabled && !embeddedPreview && (
        <View
          pointerEvents="none"
          style={[styles.bottomAtmosphere, { height: (isLandscape ? 70 : 88) + bottomInset }]}
        >
          <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id={`lg-veil-${gradSuffix}`} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor="#050608" stopOpacity="0" />
                <Stop offset="62%" stopColor="#050608" stopOpacity="0.34" />
                <Stop offset="100%" stopColor="#050608" stopOpacity="0.72" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100" height="100" fill={`url(#lg-veil-${gradSuffix})`} />
          </Svg>
        </View>
      )}

      <View
        pointerEvents="box-none"
        style={[styles.dockWrap, { paddingBottom: dockPadBottom }]}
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
                  ? `rgba(14, 16, 20, ${(0.12 + glassCfg.tintOpacity * 0.7).toFixed(2)})`
                  : `rgba(18, 20, 24, ${(0.45 + glassCfg.tintOpacity * 0.8).toFixed(2)})`,
              borderWidth: !liquidGlassEnabled ? 1 : 0,
              borderColor: !liquidGlassEnabled ? theme.borderTint : "transparent"
            }
          ]}
        >
          {hasRealBlur && glassCfg.blurRadius > 0 && (
            <SafeBlurView
              pointerEvents="none"
              blurTarget={blurTargetRef}
              intensity={fallbackBlurIntensity}
              blurReductionFactor={3}
              tint="dark"
              style={[StyleSheet.absoluteFill, { borderRadius: barRadius }]}
            />
          )}

          {liquidGlassEnabled && (
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <Svg
                width="100%"
                height="100%"
                viewBox={`0 0 ${Math.round(barWidth)} ${Math.round(barHeight)}`}
                preserveAspectRatio="none"
              >
                <Defs>
                  <LinearGradient id={`lg-glaze-${gradSuffix}`} x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={glassCfg.style === "clear" ? "0.08" : "0.14"} />
                    <Stop offset="35%" stopColor="#1B1D22" stopOpacity={(glassCfg.style === "clear" ? 0.14 : 0.30).toFixed(2)} />
                    <Stop offset="100%" stopColor="#121418" stopOpacity={(glassCfg.style === "clear" ? 0.24 : 0.44).toFixed(2)} />
                  </LinearGradient>
                  <LinearGradient id={`lg-rim-${gradSuffix}`} x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={fallbackRimOpacity.toFixed(2)} />
                    <Stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.08" />
                    <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={(fallbackRimOpacity * 0.65).toFixed(2)} />
                  </LinearGradient>
                </Defs>

                <Rect
                  x="0"
                  y="0"
                  width={Math.round(barWidth)}
                  height={Math.round(barHeight)}
                  rx={barRadius}
                  fill={`url(#lg-glaze-${gradSuffix})`}
                />
                <Rect
                  x="0.75"
                  y="0.75"
                  width={Math.max(1, Math.round(barWidth) - 1.5)}
                  height={Math.max(1, Math.round(barHeight) - 1.5)}
                  rx={Math.max(1, barRadius - 0.75)}
                  fill="none"
                  stroke={`url(#lg-rim-${gradSuffix})`}
                  strokeWidth={Math.min(2.2, Math.max(0.9, glassCfg.ringPixels * 0.75))}
                />
              </Svg>
            </View>
          )}

          <View style={styles.trackArea}>
            <View style={styles.pillRow} onLayout={handleRowLayout}>
              {previewSlotWidth > 0 && (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.activePill,
                    {
                      width: previewSlotWidth,
                      height: pillHeight,
                      borderRadius: pillRadius,
                      transform: embeddedPreview
                        ? [{ translateX: visibleActiveIndex * previewSlotWidth }]
                        : [{ translateX }, { scaleX: stretchX }],
                      backgroundColor: !liquidGlassEnabled ? theme.active : "transparent",
                      borderWidth: !liquidGlassEnabled ? 1 : 0,
                      borderColor: !liquidGlassEnabled ? theme.accentBorder : "transparent"
                    }
                  ]}
                >
                  {liquidGlassEnabled && (
                    <Svg
                      width="100%"
                      height="100%"
                      viewBox={`0 0 ${Math.max(1, Math.round(previewSlotWidth))} ${Math.max(1, Math.round(pillHeight))}`}
                      preserveAspectRatio="none"
                    >
                      <Defs>
                        <RadialGradient
                          id={`lg-active-core-${gradSuffix}`}
                          cx="50%"
                          cy="50%"
                          rx="56%"
                          ry="56%"
                          fx="50%"
                          fy="50%"
                        >
                          <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={fallbackWhiteCoreAlpha} />
                          <Stop offset="55%" stopColor={dropletThemeColor} stopOpacity={fallbackThemeMidAlpha} />
                          <Stop offset="100%" stopColor={dropletThemeColor} stopOpacity="0.03" />
                        </RadialGradient>
                        <LinearGradient id={`lg-active-rim-${gradSuffix}`} x1="0" y1="0" x2="0" y2="1">
                          <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={Math.max(0.24, Number(fallbackThemeRimAlpha)).toFixed(2)} />
                          <Stop offset="55%" stopColor={dropletThemeColor} stopOpacity={fallbackThemeRimAlpha} />
                          <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.16" />
                        </LinearGradient>
                      </Defs>

                      <Rect
                        x="0"
                        y="0"
                        width={Math.max(1, Math.round(previewSlotWidth))}
                        height={Math.max(1, Math.round(pillHeight))}
                        rx={pillRadius}
                        fill={`url(#lg-active-core-${gradSuffix})`}
                      />
                      <Rect
                        x="0.5"
                        y="0.5"
                        width={Math.max(1, Math.round(previewSlotWidth) - 1)}
                        height={Math.max(1, Math.round(pillHeight) - 1)}
                        rx={Math.max(0, pillRadius - 0.5)}
                        fill="none"
                        stroke={`url(#lg-active-rim-${gradSuffix})`}
                        strokeWidth="0.95"
                      />
                    </Svg>
                  )}
                </Animated.View>
              )}

              {visibleTabs.map(tab => {
                const active = activeScreen === tab.key;
                const iconColor = active ? activeTabColor : inactiveTabColor;
                const textColor = active ? activeTabColor : inactiveTabColor;
                const iconSize = active ? activeIconSize : baseIconSize;
                const labelSize = computeTabLabelSize(tab.label, active);
                const labelLineHeight = Math.max(9.5, Number((labelSize * 1.18).toFixed(1)));
                const renderLabel =
                  glassCfg.showLabels && (!glassCfg.showActiveLabelOnly || active);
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
                    <View style={[styles.iconSlot, { height: iconSlotHeight }]}>
                      {tab.icon(iconColor, iconSize)}
                    </View>
                    {renderLabel && (
                      <View style={[styles.labelSlot, { height: labelSlotHeight }]}>
                        <Text
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.62}
                          style={[
                            styles.tabLabel,
                            active && styles.tabLabelActive,
                            {
                              color: textColor,
                              fontSize: labelSize,
                              lineHeight: labelLineHeight
                            }
                          ]}
                        >
                          {tab.label}
                        </Text>
                      </View>
                    )}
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
  previewAnchor: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center"
  },
  ambientGlowWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 5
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
    gap: 0,
    paddingHorizontal: 2
  },
  iconSlot: {
    alignItems: "center",
    justifyContent: "center"
  },
  labelSlot: {
    width: "100%",
    paddingHorizontal: 2,
    alignItems: "center",
    justifyContent: "center"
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
    gap: 0,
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
