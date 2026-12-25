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
 * Airy modern slate/midnight glass palette across all 5 themes.
 * Replaces crushed pure-black backgrounds with breathable cinema slate surfaces
 * so the app feels bright, open, and refined on phones, tablets, and TVs.
 */
export const THEME_PRESETS: Record<ThemePresetKey, ThemePreset> = {
  "netflix-crimson": {
    key: "netflix-crimson",
    label: "Sinema Kırmızı",
    background: "#161922",
    surface: "#1D212D",
    surfaceElevated: "#242A38",
    surfaceGlass: "rgba(38, 44, 59, 0.72)",
    glassFill: "rgba(255, 255, 255, 0.10)",
    glassFillStrong: "rgba(255, 255, 255, 0.16)",
    glassSpecular: "rgba(255, 255, 255, 0.48)",
    glassEdge: "rgba(255, 255, 255, 0.18)",
    card: "#2A3142",
    cardHighlight: "#343D52",
    accent: "#F04452",
    accentSecondary: "#FF6B78",
    accentTertiary: "#34D399",
    accentSoft: "rgba(240, 68, 82, 0.18)",
    accentBorder: "rgba(240, 68, 82, 0.46)",
    secondarySoft: "rgba(255, 107, 120, 0.16)",
    secondaryBorder: "rgba(255, 107, 120, 0.36)",
    tertiarySoft: "rgba(52, 211, 153, 0.18)",
    tertiaryBorder: "rgba(52, 211, 153, 0.40)",
    active: "rgba(240, 68, 82, 0.22)",
    activeBorder: "#F04452",
    borderTint: "rgba(255, 255, 255, 0.14)",
    focusWash: "rgba(240, 68, 82, 0.20)",
    glowPrimary: "rgba(240, 68, 82, 0.20)",
    glowSecondary: "rgba(120, 148, 220, 0.18)",
    textMuted: "#A5B0C4",
    onAccent: "#FFFFFF"
  },
  "neon-night": {
    key: "neon-night",
    label: "Buzul Mavi",
    background: "#131C2B",
    surface: "#1A2639",
    surfaceElevated: "#213047",
    surfaceGlass: "rgba(34, 49, 74, 0.72)",
    glassFill: "rgba(210, 232, 255, 0.10)",
    glassFillStrong: "rgba(210, 232, 255, 0.16)",
    glassSpecular: "rgba(235, 246, 255, 0.50)",
    glassEdge: "rgba(195, 224, 255, 0.20)",
    card: "#273854",
    cardHighlight: "#314669",
    accent: "#38BDF8",
    accentSecondary: "#60A5FA",
    accentTertiary: "#34D399",
    accentSoft: "rgba(56, 189, 248, 0.18)",
    accentBorder: "rgba(56, 189, 248, 0.46)",
    secondarySoft: "rgba(96, 165, 250, 0.16)",
    secondaryBorder: "rgba(96, 165, 250, 0.36)",
    tertiarySoft: "rgba(52, 211, 153, 0.18)",
    tertiaryBorder: "rgba(52, 211, 153, 0.40)",
    active: "rgba(56, 189, 248, 0.22)",
    activeBorder: "#38BDF8",
    borderTint: "rgba(210, 230, 255, 0.15)",
    focusWash: "rgba(56, 189, 248, 0.20)",
    glowPrimary: "rgba(56, 189, 248, 0.22)",
    glowSecondary: "rgba(129, 140, 248, 0.18)",
    textMuted: "#9FB3CC",
    onAccent: "#061421"
  },
  "cyber-violet": {
    key: "cyber-violet",
    label: "İndigo Mor",
    background: "#191628",
    surface: "#211E35",
    surfaceElevated: "#2A2643",
    surfaceGlass: "rgba(44, 39, 71, 0.72)",
    glassFill: "rgba(230, 220, 255, 0.10)",
    glassFillStrong: "rgba(230, 220, 255, 0.16)",
    glassSpecular: "rgba(246, 240, 255, 0.50)",
    glassEdge: "rgba(218, 204, 255, 0.20)",
    card: "#322D4F",
    cardHighlight: "#3E3862",
    accent: "#A78BFA",
    accentSecondary: "#C4B5FD",
    accentTertiary: "#34D399",
    accentSoft: "rgba(167, 139, 250, 0.20)",
    accentBorder: "rgba(167, 139, 250, 0.48)",
    secondarySoft: "rgba(196, 181, 253, 0.16)",
    secondaryBorder: "rgba(196, 181, 253, 0.36)",
    tertiarySoft: "rgba(52, 211, 153, 0.18)",
    tertiaryBorder: "rgba(52, 211, 153, 0.40)",
    active: "rgba(167, 139, 250, 0.22)",
    activeBorder: "#A78BFA",
    borderTint: "rgba(225, 214, 255, 0.15)",
    focusWash: "rgba(167, 139, 250, 0.20)",
    glowPrimary: "rgba(167, 139, 250, 0.22)",
    glowSecondary: "rgba(96, 165, 250, 0.18)",
    textMuted: "#B0A8CC",
    onAccent: "#120A24"
  },
  "emerald-pulse": {
    key: "emerald-pulse",
    label: "Zümrüt",
    background: "#12211E",
    surface: "#182C28",
    surfaceElevated: "#1F3732",
    surfaceGlass: "rgba(33, 58, 53, 0.72)",
    glassFill: "rgba(205, 245, 232, 0.10)",
    glassFillStrong: "rgba(205, 245, 232, 0.16)",
    glassSpecular: "rgba(235, 255, 248, 0.50)",
    glassEdge: "rgba(185, 240, 222, 0.20)",
    card: "#25423C",
    cardHighlight: "#2F534C",
    accent: "#34D399",
    accentSecondary: "#6EE7B7",
    accentTertiary: "#38BDF8",
    accentSoft: "rgba(52, 211, 153, 0.18)",
    accentBorder: "rgba(52, 211, 153, 0.46)",
    secondarySoft: "rgba(110, 231, 183, 0.16)",
    secondaryBorder: "rgba(110, 231, 183, 0.36)",
    tertiarySoft: "rgba(56, 189, 248, 0.18)",
    tertiaryBorder: "rgba(56, 189, 248, 0.40)",
    active: "rgba(52, 211, 153, 0.22)",
    activeBorder: "#34D399",
    borderTint: "rgba(195, 242, 226, 0.15)",
    focusWash: "rgba(52, 211, 153, 0.20)",
    glowPrimary: "rgba(52, 211, 153, 0.22)",
    glowSecondary: "rgba(56, 189, 248, 0.16)",
    textMuted: "#9DC0B6",
    onAccent: "#052017"
  },
  "sapphire-ice": {
    key: "sapphire-ice",
    label: "Şampanya Altın",
    background: "#1C1916",
    surface: "#25211D",
    surfaceElevated: "#2E2924",
    surfaceGlass: "rgba(50, 44, 38, 0.72)",
    glassFill: "rgba(255, 238, 208, 0.10)",
    glassFillStrong: "rgba(255, 238, 208, 0.16)",
    glassSpecular: "rgba(255, 248, 232, 0.50)",
    glassEdge: "rgba(255, 228, 185, 0.20)",
    card: "#37312B",
    cardHighlight: "#453E36",
    accent: "#F5B841",
    accentSecondary: "#FCD34D",
    accentTertiary: "#34D399",
    accentSoft: "rgba(245, 184, 65, 0.18)",
    accentBorder: "rgba(245, 184, 65, 0.46)",
    secondarySoft: "rgba(252, 211, 77, 0.16)",
    secondaryBorder: "rgba(252, 211, 77, 0.36)",
    tertiarySoft: "rgba(52, 211, 153, 0.18)",
    tertiaryBorder: "rgba(52, 211, 153, 0.40)",
    active: "rgba(245, 184, 65, 0.22)",
    activeBorder: "#F5B841",
    borderTint: "rgba(255, 232, 195, 0.15)",
    focusWash: "rgba(245, 184, 65, 0.20)",
    glowPrimary: "rgba(245, 184, 65, 0.20)",
    glowSecondary: "rgba(200, 165, 120, 0.16)",
    textMuted: "#B8AEA0",
    onAccent: "#1B1204"
  }
};

export const ThemeContext = createContext<ThemePreset>(THEME_PRESETS["netflix-crimson"]);

export function useTheme(): ThemePreset {
  return useContext(ThemeContext);
}

export const COLORS = {
  background: "#161922",
  surface: "#1D212D",
  surfaceElevated: "#242A38",
  card: "#2A3142",
  cardPressed: "#343D52",
  active: "rgba(240, 68, 82, 0.22)",
  activeBorder: "#F04452",
  accent: "#F04452",
  accentSoft: "rgba(240, 68, 82, 0.18)",
  accentBorder: "rgba(240, 68, 82, 0.46)",
  text: "#F8FAFC",
  textSecondary: "#CBD5E1",
  muted: "#9AA6B8",
  error: "#FB7185",
  errorSoft: "rgba(251, 113, 133, 0.18)",
  green: "#34D399",
  greenSoft: "rgba(52, 211, 153, 0.18)",
  amber: "#F5B841",
  amberSoft: "rgba(245, 184, 65, 0.18)",
  border: "rgba(255, 255, 255, 0.12)",
  borderStrong: "rgba(255, 255, 255, 0.20)",
  overlay: "rgba(15, 20, 30, 0.82)"
} as const;

export const RADII = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999
} as const;
