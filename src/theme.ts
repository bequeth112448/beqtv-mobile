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

export const THEME_PRESETS: Record<ThemePresetKey, ThemePreset> = {
  "netflix-crimson": {
    key: "netflix-crimson",
    label: "Netflix Sinema",
    background: "#070709",
    surface: "#0D0E12",
    surfaceElevated: "#14151B",
    surfaceGlass: "rgba(22, 23, 30, 0.72)",
    glassFill: "rgba(255, 255, 255, 0.065)",
    glassFillStrong: "rgba(255, 255, 255, 0.11)",
    glassSpecular: "rgba(255, 255, 255, 0.34)",
    glassEdge: "rgba(255, 255, 255, 0.14)",
    card: "#191B22",
    cardHighlight: "#232631",
    accent: "#E50914",
    accentSecondary: "#FF4D57",
    accentTertiary: "#46D369",
    accentSoft: "rgba(229, 9, 20, 0.16)",
    accentBorder: "rgba(229, 9, 20, 0.44)",
    secondarySoft: "rgba(255, 77, 87, 0.14)",
    secondaryBorder: "rgba(255, 77, 87, 0.34)",
    tertiarySoft: "rgba(70, 211, 105, 0.14)",
    tertiaryBorder: "rgba(70, 211, 105, 0.34)",
    active: "rgba(229, 9, 20, 0.18)",
    activeBorder: "#E50914",
    borderTint: "rgba(255, 255, 255, 0.11)",
    focusWash: "rgba(229, 9, 20, 0.18)",
    glowPrimary: "rgba(229, 9, 20, 0.18)",
    glowSecondary: "rgba(255, 255, 255, 0.06)",
    textMuted: "#969CA8",
    onAccent: "#FFFFFF"
  },
  "neon-night": {
    key: "neon-night",
    label: "Buzul Okyanus",
    background: "#06080D",
    surface: "#0B0F17",
    surfaceElevated: "#111723",
    surfaceGlass: "rgba(18, 25, 38, 0.72)",
    glassFill: "rgba(255, 255, 255, 0.065)",
    glassFillStrong: "rgba(255, 255, 255, 0.11)",
    glassSpecular: "rgba(255, 255, 255, 0.34)",
    glassEdge: "rgba(255, 255, 255, 0.14)",
    card: "#161E2D",
    cardHighlight: "#1E293D",
    accent: "#38BDF8",
    accentSecondary: "#818CF8",
    accentTertiary: "#34D399",
    accentSoft: "rgba(56, 189, 248, 0.15)",
    accentBorder: "rgba(56, 189, 248, 0.40)",
    secondarySoft: "rgba(129, 140, 248, 0.14)",
    secondaryBorder: "rgba(129, 140, 248, 0.34)",
    tertiarySoft: "rgba(52, 211, 153, 0.14)",
    tertiaryBorder: "rgba(52, 211, 153, 0.34)",
    active: "rgba(56, 189, 248, 0.16)",
    activeBorder: "#38BDF8",
    borderTint: "rgba(255, 255, 255, 0.11)",
    focusWash: "rgba(56, 189, 248, 0.16)",
    glowPrimary: "rgba(56, 189, 248, 0.16)",
    glowSecondary: "rgba(129, 140, 248, 0.08)",
    textMuted: "#8F9BB0",
    onAccent: "#041019"
  },
  "cyber-violet": {
    key: "cyber-violet",
    label: "Ametist Cam",
    background: "#08070D",
    surface: "#0E0C17",
    surfaceElevated: "#151223",
    surfaceGlass: "rgba(23, 19, 38, 0.72)",
    glassFill: "rgba(255, 255, 255, 0.065)",
    glassFillStrong: "rgba(255, 255, 255, 0.11)",
    glassSpecular: "rgba(255, 255, 255, 0.34)",
    glassEdge: "rgba(255, 255, 255, 0.14)",
    card: "#1C182E",
    cardHighlight: "#26203E",
    accent: "#A78BFA",
    accentSecondary: "#F472B6",
    accentTertiary: "#38BDF8",
    accentSoft: "rgba(167, 139, 250, 0.15)",
    accentBorder: "rgba(167, 139, 250, 0.40)",
    secondarySoft: "rgba(244, 114, 182, 0.14)",
    secondaryBorder: "rgba(244, 114, 182, 0.34)",
    tertiarySoft: "rgba(56, 189, 248, 0.14)",
    tertiaryBorder: "rgba(56, 189, 248, 0.34)",
    active: "rgba(167, 139, 250, 0.16)",
    activeBorder: "#A78BFA",
    borderTint: "rgba(255, 255, 255, 0.11)",
    focusWash: "rgba(167, 139, 250, 0.16)",
    glowPrimary: "rgba(167, 139, 250, 0.16)",
    glowSecondary: "rgba(244, 114, 182, 0.08)",
    textMuted: "#9A93B0",
    onAccent: "#0E071B"
  },
  "emerald-pulse": {
    key: "emerald-pulse",
    label: "Zümrüt Kristal",
    background: "#060A09",
    surface: "#0B1210",
    surfaceElevated: "#101B17",
    surfaceGlass: "rgba(17, 29, 25, 0.72)",
    glassFill: "rgba(255, 255, 255, 0.065)",
    glassFillStrong: "rgba(255, 255, 255, 0.11)",
    glassSpecular: "rgba(255, 255, 255, 0.34)",
    glassEdge: "rgba(255, 255, 255, 0.14)",
    card: "#15241F",
    cardHighlight: "#1D312A",
    accent: "#34D399",
    accentSecondary: "#38BDF8",
    accentTertiary: "#A78BFA",
    accentSoft: "rgba(52, 211, 153, 0.15)",
    accentBorder: "rgba(52, 211, 153, 0.40)",
    secondarySoft: "rgba(56, 189, 248, 0.14)",
    secondaryBorder: "rgba(56, 189, 248, 0.34)",
    tertiarySoft: "rgba(167, 139, 250, 0.14)",
    tertiaryBorder: "rgba(167, 139, 250, 0.34)",
    active: "rgba(52, 211, 153, 0.16)",
    activeBorder: "#34D399",
    borderTint: "rgba(255, 255, 255, 0.11)",
    focusWash: "rgba(52, 211, 153, 0.16)",
    glowPrimary: "rgba(52, 211, 153, 0.16)",
    glowSecondary: "rgba(56, 189, 248, 0.08)",
    textMuted: "#8BA199",
    onAccent: "#04140E"
  },
  "sapphire-ice": {
    key: "sapphire-ice",
    label: "Titanyum Altın",
    background: "#090807",
    surface: "#11100E",
    surfaceElevated: "#191714",
    surfaceGlass: "rgba(27, 24, 21, 0.74)",
    glassFill: "rgba(255, 255, 255, 0.065)",
    glassFillStrong: "rgba(255, 255, 255, 0.11)",
    glassSpecular: "rgba(255, 255, 255, 0.34)",
    glassEdge: "rgba(255, 255, 255, 0.14)",
    card: "#211E1A",
    cardHighlight: "#2C2822",
    accent: "#F59E0B",
    accentSecondary: "#FBBF24",
    accentTertiary: "#34D399",
    accentSoft: "rgba(245, 158, 11, 0.15)",
    accentBorder: "rgba(245, 158, 11, 0.40)",
    secondarySoft: "rgba(251, 191, 36, 0.14)",
    secondaryBorder: "rgba(251, 191, 36, 0.34)",
    tertiarySoft: "rgba(52, 211, 153, 0.14)",
    tertiaryBorder: "rgba(52, 211, 153, 0.34)",
    active: "rgba(245, 158, 11, 0.16)",
    activeBorder: "#F59E0B",
    borderTint: "rgba(255, 255, 255, 0.11)",
    focusWash: "rgba(245, 158, 11, 0.16)",
    glowPrimary: "rgba(245, 158, 11, 0.15)",
    glowSecondary: "rgba(251, 191, 36, 0.08)",
    textMuted: "#A39B8F",
    onAccent: "#140C02"
  }
};

export const ThemeContext = createContext<ThemePreset>(THEME_PRESETS["netflix-crimson"]);

export function useTheme(): ThemePreset {
  return useContext(ThemeContext);
}

export const COLORS = {
  background: "#070709",
  surface: "#0D0E12",
  surfaceElevated: "#14151B",
  card: "#191B22",
  cardPressed: "#232631",
  active: "rgba(229, 9, 20, 0.18)",
  activeBorder: "#E50914",
  accent: "#E50914",
  accentSoft: "rgba(229, 9, 20, 0.15)",
  accentBorder: "rgba(229, 9, 20, 0.42)",
  text: "#F7F8FA",
  textSecondary: "#B8BEC9",
  muted: "#858C99",
  error: "#FF5A67",
  errorSoft: "rgba(255, 90, 103, 0.15)",
  green: "#46D369",
  greenSoft: "rgba(70, 211, 105, 0.15)",
  amber: "#F5B841",
  amberSoft: "rgba(245, 184, 65, 0.15)",
  border: "rgba(255, 255, 255, 0.09)",
  borderStrong: "rgba(255, 255, 255, 0.16)",
  overlay: "rgba(6, 7, 10, 0.86)"
} as const;

export const RADII = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 26,
  pill: 999
} as const;
