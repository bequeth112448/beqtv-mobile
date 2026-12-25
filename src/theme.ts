import React, { createContext, useContext } from "react";

export type ThemePresetKey =
  | "netflix-crimson"
  | "neon-night"
  | "cyber-violet"
  | "emerald-pulse"
  | "sapphire-ice";

export type ThemePreset = {
  key: ThemePresetKey;
  label: string;
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceGlass: string;
  glassFill: string;
  glassFillStrong: string;
  glassSpecular: string;
  glassEdge: string;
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
 * Unified obsidian/graphite neutral base across every theme (60-30-10 rule):
 * - 60% deep neutral cinema black (#08090C)
 * - 30% smoked graphite glass (#12151C / rgba(255,255,255,0.08) edge)
 * - 10% single refined theme accent (no clashing secondary rainbow hues)
 */
const BASE_NEUTRAL = {
  background: "#08090C",
  surface: "#0D0F14",
  surfaceElevated: "#12151C",
  surfaceGlass: "rgba(18, 21, 28, 0.80)",
  glassFill: "rgba(255, 255, 255, 0.055)",
  glassFillStrong: "rgba(255, 255, 255, 0.10)",
  glassSpecular: "rgba(255, 255, 255, 0.34)",
  glassEdge: "rgba(255, 255, 255, 0.095)",
  card: "#161922",
  cardHighlight: "#1E222D",
  borderTint: "rgba(255, 255, 255, 0.085)",
  glowSecondary: "rgba(255, 255, 255, 0.035)",
  textMuted: "#8B92A0"
} as const;

export const THEME_PRESETS: Record<ThemePresetKey, ThemePreset> = {
  "netflix-crimson": {
    ...BASE_NEUTRAL,
    key: "netflix-crimson",
    label: "Sinema Kırmızı",
    accent: "#E50914",
    accentSecondary: "#E50914",
    accentTertiary: "#34C77B",
    accentSoft: "rgba(229, 9, 20, 0.14)",
    accentBorder: "rgba(229, 9, 20, 0.42)",
    secondarySoft: "rgba(229, 9, 20, 0.10)",
    secondaryBorder: "rgba(229, 9, 20, 0.28)",
    tertiarySoft: "rgba(52, 199, 123, 0.14)",
    tertiaryBorder: "rgba(52, 199, 123, 0.32)",
    active: "rgba(229, 9, 20, 0.14)",
    activeBorder: "#E50914",
    focusWash: "rgba(229, 9, 20, 0.16)",
    glowPrimary: "rgba(229, 9, 20, 0.10)",
    onAccent: "#FFFFFF"
  },
  "neon-night": {
    ...BASE_NEUTRAL,
    key: "neon-night",
    label: "Buzul Mavi",
    accent: "#3B9EEB",
    accentSecondary: "#3B9EEB",
    accentTertiary: "#34C77B",
    accentSoft: "rgba(59, 158, 235, 0.14)",
    accentBorder: "rgba(59, 158, 235, 0.42)",
    secondarySoft: "rgba(59, 158, 235, 0.10)",
    secondaryBorder: "rgba(59, 158, 235, 0.28)",
    tertiarySoft: "rgba(52, 199, 123, 0.14)",
    tertiaryBorder: "rgba(52, 199, 123, 0.32)",
    active: "rgba(59, 158, 235, 0.14)",
    activeBorder: "#3B9EEB",
    focusWash: "rgba(59, 158, 235, 0.16)",
    glowPrimary: "rgba(59, 158, 235, 0.10)",
    onAccent: "#050B12"
  },
  "cyber-violet": {
    ...BASE_NEUTRAL,
    key: "cyber-violet",
    label: "İndigo Mor",
    accent: "#8B6CE8",
    accentSecondary: "#8B6CE8",
    accentTertiary: "#34C77B",
    accentSoft: "rgba(139, 108, 232, 0.14)",
    accentBorder: "rgba(139, 108, 232, 0.42)",
    secondarySoft: "rgba(139, 108, 232, 0.10)",
    secondaryBorder: "rgba(139, 108, 232, 0.28)",
    tertiarySoft: "rgba(52, 199, 123, 0.14)",
    tertiaryBorder: "rgba(52, 199, 123, 0.32)",
    active: "rgba(139, 108, 232, 0.14)",
    activeBorder: "#8B6CE8",
    focusWash: "rgba(139, 108, 232, 0.16)",
    glowPrimary: "rgba(139, 108, 232, 0.10)",
    onAccent: "#FFFFFF"
  },
  "emerald-pulse": {
    ...BASE_NEUTRAL,
    key: "emerald-pulse",
    label: "Zümrüt",
    accent: "#2DB888",
    accentSecondary: "#2DB888",
    accentTertiary: "#34C77B",
    accentSoft: "rgba(45, 184, 136, 0.14)",
    accentBorder: "rgba(45, 184, 136, 0.42)",
    secondarySoft: "rgba(45, 184, 136, 0.10)",
    secondaryBorder: "rgba(45, 184, 136, 0.28)",
    tertiarySoft: "rgba(45, 184, 136, 0.14)",
    tertiaryBorder: "rgba(45, 184, 136, 0.32)",
    active: "rgba(45, 184, 136, 0.14)",
    activeBorder: "#2DB888",
    focusWash: "rgba(45, 184, 136, 0.16)",
    glowPrimary: "rgba(45, 184, 136, 0.10)",
    onAccent: "#04120D"
  },
  "sapphire-ice": {
    ...BASE_NEUTRAL,
    key: "sapphire-ice",
    label: "Şampanya Altın",
    accent: "#D9A24E",
    accentSecondary: "#D9A24E",
    accentTertiary: "#34C77B",
    accentSoft: "rgba(217, 162, 78, 0.14)",
    accentBorder: "rgba(217, 162, 78, 0.42)",
    secondarySoft: "rgba(217, 162, 78, 0.10)",
    secondaryBorder: "rgba(217, 162, 78, 0.28)",
    tertiarySoft: "rgba(52, 199, 123, 0.14)",
    tertiaryBorder: "rgba(52, 199, 123, 0.32)",
    active: "rgba(217, 162, 78, 0.14)",
    activeBorder: "#D9A24E",
    focusWash: "rgba(217, 162, 78, 0.16)",
    glowPrimary: "rgba(217, 162, 78, 0.10)",
    onAccent: "#140D03"
  }
};

export const ThemeContext = createContext<ThemePreset>(THEME_PRESETS["netflix-crimson"]);

export function useTheme(): ThemePreset {
  return useContext(ThemeContext);
}

export const COLORS = {
  background: "#08090C",
  surface: "#0D0F14",
  surfaceElevated: "#12151C",
  card: "#161922",
  cardPressed: "#1E222D",
  active: "rgba(229, 9, 20, 0.14)",
  activeBorder: "#E50914",
  accent: "#E50914",
  accentSoft: "rgba(229, 9, 20, 0.14)",
  accentBorder: "rgba(229, 9, 20, 0.42)",
  text: "#F5F7FA",
  textSecondary: "#B4BAC6",
  muted: "#828997",
  error: "#EC6470",
  errorSoft: "rgba(236, 100, 112, 0.14)",
  green: "#34C77B",
  greenSoft: "rgba(52, 199, 123, 0.14)",
  amber: "#D9A24E",
  amberSoft: "rgba(217, 162, 78, 0.14)",
  border: "rgba(255, 255, 255, 0.08)",
  borderStrong: "rgba(255, 255, 255, 0.14)",
  overlay: "rgba(6, 7, 10, 0.88)"
} as const;

export const RADII = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999
} as const;
