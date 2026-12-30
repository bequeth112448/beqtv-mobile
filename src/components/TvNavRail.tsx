import React, { useEffect, useRef, useState } from "react";
import { Animated, Image, StyleSheet, Text, View } from "react-native";
import { FocusablePressable } from "./FocusablePressable";
import { HomeIcon } from "./HomeIcon";
import {
  EpisodesIcon,
  FolderIcon,
  PlusIcon,
  SearchIcon,
  SettingsGearIcon,
  SlidersIcon,
  TvIcon
} from "./PlayerIcons";
import { COLORS, useTheme } from "../theme";
import { useTvScale } from "../tvScale";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const APP_LOGO_SRC = require("../../assets/icon.png");

export type TvRailSection = "live" | "discover" | "search" | "plugins" | "settings";

type TvNavRailProps = {
  activeScreen: "home" | TvRailSection;
  filterActive?: boolean;
  filterLabel?: string;
  onGoHome: () => void;
  onSelectSection: (section: TvRailSection) => void;
  onTriggerSearch: () => void;
  onTriggerFilter: () => void;
  onOpenSourceModal: () => void;
};

type RailItemDef = {
  key: string;
  label: string;
  active: boolean;
  highlight?: boolean;
  accessibilityLabel: string;
  icon: (color: string, size: number) => React.ReactNode;
  onPress: () => void;
};

/**
 * Fixed-width Android TV Left Navigation Rail (Stremio / Jellyfin / Apple TV pattern).
 * - Displays the real BeqTV app logo at top
 * - Smooth physics-driven sliding vertical active glass indicator + left accent bar
 *   whenever the active section changes (never teleports)
 */
export const TvNavRail = React.memo(function TvNavRail({
  activeScreen,
  filterActive = false,
  filterLabel = "Filtre",
  onGoHome,
  onSelectSection,
  onTriggerSearch,
  onTriggerFilter,
  onOpenSourceModal
}: TvNavRailProps) {
  const theme = useTheme();
  const tv = useTvScale(true);
  const railWidth = tv.dim(74, 84);
  const itemW = tv.dim(60, 68);
  const itemH = tv.dim(46, 54);
  const iconSize = tv.dim(18, 22);
  const labelSize = tv.font(9.5, 11);
  const logoSize = tv.dim(38, 44);

  const items: RailItemDef[] = [
    {
      key: "home",
      label: "Ana",
      active: activeScreen === "home",
      accessibilityLabel: "Ana Sayfa",
      icon: (color, size) => <HomeIcon size={size} color={color} />,
      onPress: onGoHome
    },
    {
      key: "live",
      label: "Canlı",
      active: activeScreen === "live",
      accessibilityLabel: "Canlı TV",
      icon: (color, size) => <TvIcon size={size} color={color} />,
      onPress: () => onSelectSection("live")
    },
    {
      key: "discover",
      label: "Dizi ve\nFilmler",
      active: activeScreen === "discover",
      accessibilityLabel: "Dizi ve Filmler",
      icon: (color, size) => <EpisodesIcon size={size} color={color} />,
      onPress: () => onSelectSection("discover")
    },
    {
      key: "search",
      label: "Ara",
      active: activeScreen === "search",
      accessibilityLabel: "Film veya dizi ara",
      icon: (color, size) => <SearchIcon size={size} color={color} />,
      onPress: onTriggerSearch
    }
  ];

  if (activeScreen === "discover") {
    items.push({
      key: "filter",
      label: filterActive ? filterLabel : "Filtre",
      active: false,
      highlight: filterActive,
      accessibilityLabel: `Filtre: ${filterLabel}`,
      icon: (color, size) => <SlidersIcon size={size} color={color} />,
      onPress: onTriggerFilter
    });
  } else if (activeScreen === "live") {
    items.push({
      key: "m3u",
      label: "Liste",
      active: false,
      accessibilityLabel: "M3U listesi ekle",
      icon: (color, size) => <PlusIcon size={size} color={color} />,
      onPress: onOpenSourceModal
    });
  }

  items.push(
    {
      key: "plugins",
      label: "Eklenti",
      active: activeScreen === "plugins",
      accessibilityLabel: "Eklentiler ve Repolar",
      icon: (color, size) => <FolderIcon size={size} color={color} />,
      onPress: () => onSelectSection("plugins")
    },
    {
      key: "settings",
      label: "Ayarlar",
      active: activeScreen === "settings",
      accessibilityLabel: "Ayarlar",
      icon: (color, size) => <SettingsGearIcon size={size} color={color} />,
      onPress: () => onSelectSection("settings")
    }
  );

  // Measure each item's Y position so the active indicator glides smoothly even when contextual items appear
  const slotYsRef = useRef<Record<string, number>>({});
  const [layoutTick, setLayoutTick] = useState(0);
  const [indicatorReady, setIndicatorReady] = useState(false);
  const indicatorY = useRef(new Animated.Value(0)).current;
  const initializedRef = useRef(false);

  const activeKey = items.find(it => it.active)?.key || "home";

  useEffect(() => {
    const targetY = slotYsRef.current[activeKey];
    if (typeof targetY !== "number") return;
    if (!initializedRef.current) {
      initializedRef.current = true;
      indicatorY.setValue(targetY);
      setIndicatorReady(true);
      return;
    }
    Animated.spring(indicatorY, {
      toValue: targetY,
      stiffness: 280,
      damping: 26,
      mass: 0.78,
      useNativeDriver: true
    }).start();
  }, [activeKey, indicatorY, layoutTick]);

  return (
    <View
      style={[
        styles.rail,
        {
          width: railWidth,
          backgroundColor: theme.surface,
          borderRightColor: theme.borderTint
        }
      ]}
    >
      {/* Real BeqTV App Logo */}
      <View
        style={[
          styles.logoWrap,
          {
            width: logoSize,
            height: logoSize,
            borderRadius: Math.round(logoSize * 0.28),
            borderColor: theme.borderTint
          }
        ]}
      >
        <Image
          source={APP_LOGO_SRC}
          style={styles.logoImage}
          resizeMode="cover"
          fadeDuration={0}
        />
      </View>

      <View style={styles.railItems}>
        {/* Smoothly sliding vertical active pill + left accent bar */}
        {indicatorReady && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.slidingIndicatorRow,
              {
                height: itemH,
                transform: [{ translateY: indicatorY }]
              }
            ]}
          >
            <View style={[styles.activeBar, { backgroundColor: theme.accent }]} />
            <View
              style={[
                styles.activeBackdropPill,
                {
                  width: itemW,
                  height: itemH,
                  backgroundColor: theme.active,
                  borderColor: theme.accentBorder
                }
              ]}
            />
          </Animated.View>
        )}

        {items.map(item => {
          const isHighlight = Boolean(item.highlight);
          const iconColor = isHighlight
            ? theme.onAccent
            : item.active
              ? theme.accent
              : COLORS.textSecondary;
          const textColor = isHighlight
            ? theme.onAccent
            : item.active
              ? theme.accent
              : COLORS.textSecondary;

          return (
            <View
              key={item.key}
              style={styles.railSlot}
              onLayout={e => {
                const y = e.nativeEvent.layout.y;
                if (slotYsRef.current[item.key] !== y) {
                  slotYsRef.current[item.key] = y;
                  if (item.key === activeKey) {
                    setLayoutTick(t => t + 1);
                  }
                }
              }}
            >
              <FocusablePressable
                disableFocusScale
                focusRadius={14}
                accessibilityRole="button"
                accessibilityLabel={item.accessibilityLabel}
                accessibilityState={{ selected: item.active || isHighlight }}
                onPress={item.onPress}
                style={[
                  styles.railBtn,
                  {
                    width: itemW,
                    height: itemH,
                    backgroundColor: isHighlight ? theme.accent : "transparent",
                    borderColor: isHighlight ? theme.accent : "transparent"
                  }
                ]}
              >
                {item.icon(iconColor, iconSize)}
                <Text
                  numberOfLines={2}
                  style={[
                    styles.railLabel,
                    {
                      color: textColor,
                      fontSize: item.label.includes("\n") ? Math.max(8, labelSize - 1.2) : labelSize,
                      lineHeight: item.label.includes("\n") ? Math.max(9.5, labelSize) : undefined,
                      fontWeight: item.active || isHighlight ? "800" : "600"
                    }
                  ]}
                >
                  {item.label}
                </Text>
              </FocusablePressable>
            </View>
          );
        })}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  rail: {
    borderRightWidth: 1,
    alignItems: "center",
    paddingVertical: 14,
    gap: 12
  },
  logoWrap: {
    overflow: "hidden",
    borderWidth: 1,
    backgroundColor: "#0B0B0E",
    elevation: 6,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8
  },
  logoImage: {
    width: "100%",
    height: "100%"
  },
  railItems: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    width: "100%",
    position: "relative"
  },
  slidingIndicatorRow: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    alignItems: "center",
    justifyContent: "center"
  },
  activeBar: {
    position: "absolute",
    left: 0,
    width: 3.5,
    height: 24,
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4
  },
  activeBackdropPill: {
    borderRadius: 14,
    borderWidth: 1
  },
  railSlot: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    position: "relative"
  },
  railBtn: {
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    paddingHorizontal: 4
  },
  railLabel: {
    textAlign: "center"
  }
});
