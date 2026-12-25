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
    label: "Sinema Kırmızı",
    background: "#050608",
    surface: "#0A0B0F",
    surfaceElevated: "#111319",
    surfaceGlass: "rgba(255, 255, 255, 0.055)",
    glassFill: "rgba(255, 255, 255, 0.065)",
    glassFillStrong: "rgba(255, 255, 255, 0.12)",
    glassSpecular: "rgba(255, 255, 255, 0.52)",
    glassEdge: "rgba(255, 255, 255, 0.16)",
    card: "rgba(255, 255, 255, 0.06)",
    cardHighlight: "rgba(255, 255, 255, 0.11)",
    accent: "#E50914",
    accentSecondary: "#FF5A65",
    accentTertiary: "#38D17A",
    accentSoft: "rgba(229, 9, 20, 0.16)",
    accentBorder: "rgba(229, 9, 20, 0.48)",
    secondarySoft: "rgba(255, 90, 101, 0.14)",
    secondaryBorder: "rgba(255, 90, 101, 0.34)",
    tertiarySoft: "rgba(56, 209, 122, 0.14)",
    tertiaryBorder: "rgba(56, 209, 122, 0.34)",
    active: "rgba(229, 9, 20, 0.16)",
    activeBorder: "#E50914",
    borderTint: "rgba(255, 255, 255, 0.12)",
    focusWash: "rgba(229, 9, 20, 0.18)",
    glowPrimary: "rgba(229, 9, 20, 0.28)",
    glowSecondary: "rgba(110, 130, 190, 0.16)",
    textMuted: "#989EAC",
    onAccent: "#FFFFFF"
  },
  "neon-night": {
    key: "neon-night",
    label: "Buzul Mavi",
    background: "#04070D",
    surface: "#080D16",
    surfaceElevated: "#0E1522",
    surfaceGlass: "rgba(180, 215, 255, 0.055)",
    glassFill: "rgba(200, 225, 255, 0.065)",
    glassFillStrong: "rgba(200, 225, 255, 0.12)",
    glassSpecular: "rgba(235, 246, 255, 0.52)",
    glassEdge: "rgba(180, 215, 255, 0.18)",
    card: "rgba(180, 215, 255, 0.06)",
    cardHighlight: "rgba(180, 215, 255, 0.11)",
    accent: "#45B3F5",
    accentSecondary: "#7A9CFF",
    accentTertiary: "#38D1A0",
    accentSoft: "rgba(69, 179, 245, 0.15)",
    accentBorder: "rgba(69, 179, 245, 0.44)",
    secondarySoft: "rgba(122, 156, 255, 0.14)",
    secondaryBorder: "rgba(122, 156, 255, 0.34)",
    tertiarySoft: "rgba(56, 209, 160, 0.14)",
    tertiaryBorder: "rgba(56, 209, 160, 0.34)",
    active: "rgba(69, 179, 245, 0.16)",
    activeBorder: "#45B3F5",
    borderTint: "rgba(195, 222, 255, 0.12)",
    focusWash: "rgba(69, 179, 245, 0.16)",
    glowPrimary: "rgba(42, 140, 230, 0.28)",
    glowSecondary: "rgba(102, 118, 220, 0.16)",
    textMuted: "#8F9DB2",
    onAccent: "#04101A"
  },
  "cyber-violet": {
    key: "cyber-violet",
    label: "Gece Ametist",
    background: "#06050B",
    surface: "#0C0A15",
    surfaceElevated: "#131021",
    surfaceGlass: "rgba(215, 195, 255, 0.055)",
    glassFill: "rgba(220, 205, 255, 0.065)",
    glassFillStrong: "rgba(220, 205, 255, 0.12)",
    glassSpecular: "rgba(246, 238, 255, 0.50)",
    glassEdge: "rgba(215, 195, 255, 0.18)",
    card: "rgba(215, 195, 255, 0.06)",
    cardHighlight: "rgba(215, 195, 255, 0.11)",
    accent: "#9F7DF2",
    accentSecondary: "#D97BB5",
    accentTertiary: "#45B3F5",
    accentSoft: "rgba(159, 125, 242, 0.15)",
    accentBorder: "rgba(159, 125, 242, 0.44)",
    secondarySoft: "rgba(217, 123, 181, 0.14)",
    secondaryBorder: "rgba(217, 123, 181, 0.34)",
    tertiarySoft: "rgba(69, 179, 245, 0.14)",
    tertiaryBorder: "rgba(69, 179, 245, 0.34)",
    active: "rgba(159, 125, 242, 0.16)",
    activeBorder: "#9F7DF2",
    borderTint: "rgba(220, 205, 255, 0.12)",
    focusWash: "rgba(159, 125, 242, 0.16)",
    glowPrimary: "rgba(130, 92, 230, 0.28)",
    glowSecondary: "rgba(200, 96, 175, 0.14)",
    textMuted: "#9A93AE",
    onAccent: "#0E071B"
  },
  "emerald-pulse": {
    key: "emerald-pulse",
    label: "Derin Zümrüt",
    background: "#040807",
    surface: "#08100E",
    surfaceElevated: "#0D1815",
    surfaceGlass: "rgba(175, 240, 215, 0.055)",
    glassFill: "rgba(185, 242, 220, 0.065)",
    glassFillStrong: "rgba(185, 242, 220, 0.12)",
    glassSpecular: "rgba(235, 255, 248, 0.50)",
    glassEdge: "rgba(175, 240, 215, 0.18)",
    card: "rgba(175, 240, 215, 0.06)",
    cardHighlight: "rgba(175, 240, 215, 0.11)",
    accent: "#36C995",
    accentSecondary: "#45B3F5",
    accentTertiary: "#9F7DF2",
    accentSoft: "rgba(54, 201, 149, 0.15)",
    accentBorder: "rgba(54, 201, 149, 0.44)",
    secondarySoft: "rgba(69, 179, 245, 0.14)",
    secondaryBorder: "rgba(69, 179, 245, 0.34)",
    tertiarySoft: "rgba(159, 125, 242, 0.14)",
    tertiaryBorder: "rgba(159, 125, 242, 0.34)",
    active: "rgba(54, 201, 149, 0.16)",
    activeBorder: "#36C995",
    borderTint: "rgba(190, 240, 222, 0.12)",
    focusWash: "rgba(54, 201, 149, 0.16)",
    glowPrimary: "rgba(32, 168, 122, 0.26)",
    glowSecondary: "rgba(42, 140, 195, 0.14)",
    textMuted: "#8AA199",
    onAccent: "#04140E"
  },
  "sapphire-ice": {
    key: "sapphire-ice",
    label: "Bronz Altın",
    background: "#070605",
    surface: "#0F0D0B",
    surfaceElevated: "#171411",
    surfaceGlass: "rgba(255, 225, 175, 0.055)",
    glassFill: "rgba(255, 232, 190, 0.065)",
    glassFillStrong: "rgba(255, 232, 190, 0.12)",
    glassSpecular: "rgba(255, 246, 228, 0.50)",
    glassEdge: "rgba(255, 225, 175, 0.18)",
    card: "rgba(255, 225, 175, 0.06)",
    cardHighlight: "rgba(255, 225, 175, 0.11)",
    accent: "#E3A64B",
    accentSecondary: "#F2C679",
    accentTertiary: "#36C995",
    accentSoft: "rgba(227, 166, 75, 0.15)",
    accentBorder: "rgba(227, 166, 75, 0.44)",
    secondarySoft: "rgba(242, 198, 121, 0.14)",
    secondaryBorder: "rgba(242, 198, 121, 0.34)",
    tertiarySoft: "rgba(54, 201, 149, 0.14)",
    tertiaryBorder: "rgba(54, 201, 149, 0.34)",
    active: "rgba(227, 166, 75, 0.16)",
    activeBorder: "#E3A64B",
    borderTint: "rgba(255, 232, 190, 0.12)",
    focusWash: "rgba(227, 166, 75, 0.16)",
    glowPrimary: "rgba(212, 148, 56, 0.25)",
    glowSecondary: "rgba(180, 118, 72, 0.14)",
    textMuted: "#A69B8B",
    onAccent: "#140D04"
  }
};

export const ThemeContext = createContext<ThemePreset>(THEME_PRESETS["netflix-crimson"]);

export function useTheme(): ThemePreset {
  return useContext(ThemeContext);
}

export const COLORS = {
  background: "#050608",
  surface: "#0A0B0F",
  surfaceElevated: "#111319",
  card: "rgba(255, 255, 255, 0.06)",
  cardPressed: "rgba(255, 255, 255, 0.11)",
  active: "rgba(229, 9, 20, 0.16)",
  activeBorder: "#E50914",
  accent: "#E50914",
  accentSoft: "rgba(229, 9, 20, 0.15)",
  accentBorder: "rgba(229, 9, 20, 0.44)",
  text: "#F7F8FA",
  textSecondary: "#BDC3CE",
  muted: "#878F9C",
  error: "#FF5A67",
  errorSoft: "rgba(255, 90, 103, 0.15)",
  green: "#38D17A",
  greenSoft: "rgba(56, 209, 122, 0.15)",
  amber: "#E3A64B",
  amberSoft: "rgba(227, 166, 75, 0.15)",
  border: "rgba(255, 255, 255, 0.10)",
  borderStrong: "rgba(255, 255, 255, 0.18)",
  overlay: "rgba(5, 6, 9, 0.86)"
} as const;

export const RADII = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 26,
  pill: 999
} as const;
