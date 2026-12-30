import React from "react";
import { StyleSheet, Text, View } from "react-native";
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
 * Fixed-width Android TV Left Navigation Rail (Stremio / Jellyfin / Netflix pattern).
 * Fixed width eliminates layout reflow jank on low-RAM TVs and keeps Left-edge
 * D-pad escape reachable from any row on any screen.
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
      <View style={[styles.brandPill, { backgroundColor: theme.active, borderColor: theme.accentBorder }]}>
        <Text style={[styles.brandText, { color: theme.accent, fontSize: tv.font(10, 12) }]}>
          BEQ
        </Text>
      </View>

      <View style={styles.railItems}>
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
            <View key={item.key} style={styles.railSlot}>
              {item.active && (
                <View
                  pointerEvents="none"
                  style={[styles.activeBar, { backgroundColor: theme.accent }]}
                />
              )}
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
                    backgroundColor: isHighlight
                      ? theme.accent
                      : item.active
                        ? theme.active
                        : "transparent",
                    borderColor: isHighlight
                      ? theme.accent
                      : item.active
                        ? theme.accentBorder
                        : "transparent"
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
    paddingVertical: 12,
    gap: 12
  },
  brandPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1
  },
  brandText: {
    fontWeight: "900",
    letterSpacing: 1.2
  },
  railItems: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    width: "100%"
  },
  railSlot: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    position: "relative"
  },
  activeBar: {
    position: "absolute",
    left: 0,
    width: 3.5,
    height: 24,
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4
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
