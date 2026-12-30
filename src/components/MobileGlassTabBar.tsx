import React, { useEffect, useState } from "react";
import { Keyboard, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { HomeIcon } from "./HomeIcon";
import {
  EpisodesIcon,
  FolderIcon,
  SearchIcon,
  SettingsGearIcon,
  TvIcon
} from "./PlayerIcons";
import { COLORS, useTheme } from "../theme";

export type MobileGlassTab = "home" | "live" | "discover" | "search" | "plugins" | "settings";

type MobileGlassTabBarProps = {
  activeScreen: MobileGlassTab;
  onSelectScreen: (screen: MobileGlassTab) => void;
};

type PillTabDef = {
  key: Exclude<MobileGlassTab, "settings">;
  label: string;
  icon: (color: string, size: number) => React.ReactNode;
};

const PILL_TABS: PillTabDef[] = [
  {
    key: "home",
    label: "Ana",
    icon: (color, size) => <HomeIcon size={size} color={color} />
  },
  {
    key: "live",
    label: "Canlı",
    icon: (color, size) => <TvIcon size={size} color={color} />
  },
  {
    key: "discover",
    label: "Keşfet",
    icon: (color, size) => <EpisodesIcon size={size} color={color} />
  },
  {
    key: "search",
    label: "Ara",
    icon: (color, size) => <SearchIcon size={size} color={color} />
  },
  {
    key: "plugins",
    label: "Eklenti",
    icon: (color, size) => <FolderIcon size={size} color={color} />
  }
];

/**
 * iOS 26 / WhatsApp-inspired floating Liquid Glass bottom navigation bar for mobile.
 * Features a frosted translucent 5-tab pill with specular top rim + a detached
 * circular Liquid Glass Settings button, auto-hiding whenever the keyboard opens.
 */
export const MobileGlassTabBar = React.memo(function MobileGlassTabBar({
  activeScreen,
  onSelectScreen
}: MobileGlassTabBarProps) {
  const theme = useTheme();
  const [keyboardOpen, setKeyboardOpen] = useState(false);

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

  if (keyboardOpen) return null;

  const settingsActive = activeScreen === "settings";

  return (
    <View pointerEvents="box-none" style={styles.dockWrap}>
      {/* Main Floating Liquid Glass Capsule Pill */}
      <View
        style={[
          styles.glassPillOuter,
          {
            shadowColor: "#000000",
            borderColor: "rgba(255, 255, 255, 0.22)"
          }
        ]}
      >
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%" viewBox="0 0 320 62" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="lg-pill-bg" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor="#1E293B" stopOpacity="0.88" />
                <Stop offset="45%" stopColor="#0F172A" stopOpacity="0.90" />
                <Stop offset="100%" stopColor="#090D16" stopOpacity="0.94" />
              </LinearGradient>
              <LinearGradient id="lg-pill-sheen" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
                <Stop offset="38%" stopColor="#FFFFFF" stopOpacity="0.04" />
                <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="320" height="62" rx="31" fill="url(#lg-pill-bg)" />
            <Rect x="1" y="1" width="318" height="28" rx="28" fill="url(#lg-pill-sheen)" />
          </Svg>
        </View>

        <View style={styles.pillRow}>
          {PILL_TABS.map(tab => {
            const active = activeScreen === tab.key;
            const iconColor = active ? theme.accent : "rgba(226, 232, 240, 0.72)";
            const textColor = active ? theme.accent : "rgba(203, 213, 225, 0.78)";
            return (
              <Pressable
                key={tab.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                accessibilityLabel={tab.label}
                onPress={() => onSelectScreen(tab.key)}
                style={({ pressed }) => [
                  styles.tabBtn,
                  active && [
                    styles.tabBtnActive,
                    {
                      backgroundColor: theme.active,
                      borderColor: theme.accentBorder
                    }
                  ],
                  pressed && styles.pressed
                ]}
              >
                {tab.icon(iconColor, active ? 20 : 19)}
                <Text
                  numberOfLines={1}
                  style={[
                    styles.tabLabel,
                    { color: textColor, fontWeight: active ? "800" : "600" }
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Detached Circular Liquid Glass Settings Button (iOS 26 style) */}
      <Pressable
        accessibilityRole="tab"
        accessibilityState={{ selected: settingsActive }}
        accessibilityLabel="Ayarlar"
        onPress={() => onSelectScreen("settings")}
        style={({ pressed }) => [
          styles.settingsOrb,
          {
            borderColor: settingsActive
              ? theme.accentBorder
              : "rgba(255, 255, 255, 0.22)"
          },
          pressed && styles.pressed
        ]}
      >
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%" viewBox="0 0 60 60" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="lg-orb-bg" x1="0" y1="0" x2="0" y2="1">
                <Stop
                  offset="0%"
                  stopColor={settingsActive ? theme.surfaceElevated : "#1E293B"}
                  stopOpacity="0.90"
                />
                <Stop offset="100%" stopColor="#090D16" stopOpacity="0.94" />
              </LinearGradient>
              <LinearGradient id="lg-orb-sheen" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.24" />
                <Stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.03" />
                <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="60" height="60" rx="30" fill="url(#lg-orb-bg)" />
            <Rect x="1" y="1" width="58" height="28" rx="28" fill="url(#lg-orb-sheen)" />
          </Svg>
        </View>
        {settingsActive && (
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: theme.active, borderRadius: 30 }
            ]}
          />
        )}
        <SettingsGearIcon
          size={22}
          color={settingsActive ? theme.accent : COLORS.text}
        />
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  dockWrap: {
    position: "absolute",
    left: 12,
    right: 12,
    bottom: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    zIndex: 40
  },
  glassPillOuter: {
    flex: 1,
    height: 62,
    borderRadius: 31,
    borderWidth: 1,
    overflow: "hidden",
    elevation: 14,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 16
  },
  pillRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 5,
    paddingVertical: 5,
    gap: 2
  },
  tabBtn: {
    flex: 1,
    height: "100%",
    borderRadius: 26,
    borderWidth: 1,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    paddingHorizontal: 2
  },
  tabBtnActive: {
    borderWidth: 1
  },
  tabLabel: {
    fontSize: 10,
    letterSpacing: 0.1
  },
  settingsOrb: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 1,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    elevation: 14,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 16
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.96 }]
  }
});
