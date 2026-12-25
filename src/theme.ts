import React, { createContext, useContext } from "react";

export type ThemePresetKey =
  | "neon-night"
  | "netflix-crimson"
  | "cyber-violet"
  | "emerald-pulse"
  | "sapphire-ice";

export type ThemePreset = {
  key: ThemePresetKey;
  label: string;
  background: string;
  surface: string;
  surfaceElevated: string;
  card: string;
  cardHighlight: string;
  accent: string;
  accentSecondary: string;
  accentTertiary: string;
  accentSoft: string;
  accentBorder: string;
  secondarySoft: string;
  secondaryBorder: string;
  tertiarySoft: string;
  tertiaryBorder: string;
  active: string;
  activeBorder: string;
  borderTint: string;
  focusWash: string;
  glowPrimary: string;
  glowSecondary: string;
  textMuted: string;
  onAccent: string;
};

/**
 * Clean, modern matte cinema palette (5 harmonious presets).
 * - Breathable elevated slate/charcoal surfaces (never crushed gloomy black)
 * - Crisp 1px hairline borders with solid matte card depth
 * - Disciplined single accent color for CTAs, active tabs, and TV D-pad focus
 */
export const THEME_PRESETS: Record<ThemePresetKey, ThemePreset> = {
  "neon-night": {
    key: "neon-night",
    label: "Okyanus Gece",
    background: "#101722",
    surface: "#151F2E",
    surfaceElevated: "#1C283B",
    card: "#23324A",
    cardHighlight: "#2B3D5A",
    accent: "#4DA3FF",
    accentSecondary: "#7EB8FF",
    accentTertiary: "#34D399",
    accentSoft: "rgba(77, 163, 255, 0.16)",
    accentBorder: "rgba(77, 163, 255, 0.48)",
    secondarySoft: "rgba(126, 184, 255, 0.14)",
    secondaryBorder: "rgba(126, 184, 255, 0.34)",
    tertiarySoft: "rgba(52, 211, 153, 0.16)",
    tertiaryBorder: "rgba(52, 211, 153, 0.38)",
    active: "#1C3150",
    activeBorder: "#4DA3FF",
    borderTint: "rgba(190, 212, 245, 0.11)",
    focusWash: "rgba(77, 163, 255, 0.16)",
    glowPrimary: "rgba(77, 163, 255, 0.16)",
    glowSecondary: "rgba(255, 255, 255, 0.05)",
    textMuted: "#98A9C2",
    onAccent: "#061322"
  },
  "netflix-crimson": {
    key: "netflix-crimson",
    label: "Sinema Kırmızı",
    background: "#14161D",
    surface: "#1A1D26",
    surfaceElevated: "#222633",
    card: "#2A2F3F",
    cardHighlight: "#343A4E",
    accent: "#EB4A55",
    accentSecondary: "#FF7580",
    accentTertiary: "#34D399",
    accentSoft: "rgba(235, 74, 85, 0.16)",
    accentBorder: "rgba(235, 74, 85, 0.48)",
    secondarySoft: "rgba(255, 117, 128, 0.14)",
    secondaryBorder: "rgba(255, 117, 128, 0.34)",
    tertiarySoft: "rgba(52, 211, 153, 0.16)",
    tertiaryBorder: "rgba(52, 211, 153, 0.38)",
    active: "#342029",
    activeBorder: "#EB4A55",
    borderTint: "rgba(255, 255, 255, 0.10)",
    focusWash: "rgba(235, 74, 85, 0.16)",
    glowPrimary: "rgba(235, 74, 85, 0.15)",
    glowSecondary: "rgba(255, 255, 255, 0.05)",
    textMuted: "#9FA7B8",
    onAccent: "#FFFFFF"
  },
  "cyber-violet": {
    key: "cyber-violet",
    label: "Ametist",
    background: "#151322",
    surface: "#1C192D",
    surfaceElevated: "#24213A",
    card: "#2D2948",
    cardHighlight: "#373257",
    accent: "#9C84F5",
    accentSecondary: "#BBA9FF",
    accentTertiary: "#34D399",
    accentSoft: "rgba(156, 132, 245, 0.17)",
    accentBorder: "rgba(156, 132, 245, 0.48)",
    secondarySoft: "rgba(187, 169, 255, 0.14)",
    secondaryBorder: "rgba(187, 169, 255, 0.34)",
    tertiarySoft: "rgba(52, 211, 153, 0.16)",
    tertiaryBorder: "rgba(52, 211, 153, 0.38)",
    active: "#2E254D",
    activeBorder: "#9C84F5",
    borderTint: "rgba(215, 205, 255, 0.11)",
    focusWash: "rgba(156, 132, 245, 0.17)",
    glowPrimary: "rgba(156, 132, 245, 0.16)",
    glowSecondary: "rgba(255, 255, 255, 0.05)",
    textMuted: "#A8A0C4",
    onAccent: "#0E0922"
  },
  "emerald-pulse": {
    key: "emerald-pulse",
    label: "Zümrüt",
    background: "#101C1A",
    surface: "#152522",
    surfaceElevated: "#1C302C",
    card: "#233C37",
    cardHighlight: "#2C4B44",
    accent: "#32C997",
    accentSecondary: "#6FE0B8",
    accentTertiary: "#4DA3FF",
    accentSoft: "rgba(50, 201, 151, 0.16)",
    accentBorder: "rgba(50, 201, 151, 0.48)",
    secondarySoft: "rgba(111, 224, 184, 0.14)",
    secondaryBorder: "rgba(111, 224, 184, 0.34)",
    tertiarySoft: "rgba(77, 163, 255, 0.16)",
    tertiaryBorder: "rgba(77, 163, 255, 0.38)",
    active: "#1B3B33",
    activeBorder: "#32C997",
    borderTint: "rgba(185, 232, 216, 0.11)",
    focusWash: "rgba(50, 201, 151, 0.16)",
    glowPrimary: "rgba(50, 201, 151, 0.15)",
    glowSecondary: "rgba(255, 255, 255, 0.05)",
    textMuted: "#93B5AC",
    onAccent: "#041C14"
  },
  "sapphire-ice": {
    key: "sapphire-ice",
    label: "Kehribar",
    background: "#181512",
    surface: "#201C18",
    surfaceElevated: "#29241F",
    card: "#342E27",
    cardHighlight: "#413931",
    accent: "#EBB24A",
    accentSecondary: "#F5CE7A",
    accentTertiary: "#34D399",
    accentSoft: "rgba(235, 178, 74, 0.16)",
    accentBorder: "rgba(235, 178, 74, 0.48)",
    secondarySoft: "rgba(245, 206, 122, 0.14)",
    secondaryBorder: "rgba(245, 206, 122, 0.34)",
    tertiarySoft: "rgba(52, 211, 153, 0.16)",
    tertiaryBorder: "rgba(52, 211, 153, 0.38)",
    active: "#3A2F1E",
    activeBorder: "#EBB24A",
    borderTint: "rgba(245, 224, 190, 0.11)",
    focusWash: "rgba(235, 178, 74, 0.16)",
    glowPrimary: "rgba(235, 178, 74, 0.14)",
    glowSecondary: "rgba(255, 255, 255, 0.05)",
    textMuted: "#B5AA9A",
    onAccent: "#1B1203"
  }
};

export const ThemeContext = createContext<ThemePreset>(THEME_PRESETS["neon-night"]);

export function useTheme(): ThemePreset {
  return useContext(ThemeContext);
}

export const COLORS = {
  background: "#101722",
  surface: "#151F2E",
  surfaceElevated: "#1C283B",
  card: "#23324A",
  cardPressed: "#2B3D5A",
  active: "#1C3150",
  activeBorder: "#4DA3FF",
  accent: "#4DA3FF",
  accentSoft: "rgba(77, 163, 255, 0.16)",
  accentBorder: "rgba(77, 163, 255, 0.46)",
  text: "#F5F8FC",
  textSecondary: "#C5D0E0",
  muted: "#92A1B8",
  error: "#F26373",
  errorSoft: "rgba(242, 99, 115, 0.16)",
  green: "#34D399",
  greenSoft: "rgba(52, 211, 153, 0.16)",
  amber: "#EBB24A",
  amberSoft: "rgba(235, 178, 74, 0.16)",
  border: "rgba(255, 255, 255, 0.10)",
  borderStrong: "rgba(255, 255, 255, 0.16)",
  overlay: "rgba(10, 14, 22, 0.86)"
} as const;

export const RADII = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 22,
  pill: 999
} as const;
