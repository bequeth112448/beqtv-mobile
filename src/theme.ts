import React, { createContext, useContext } from "react";

export type ThemePresetKey =
  | "obsidian-crimson"
  | "carbon-platinum"
  | "midnight-cobalt"
  | "noir-emerald"
  | "noir-gold";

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
 * Cinema-grade professional dark palettes redesigned from scratch:
 * - True obsidian/graphite blacks with clear surface elevation hierarchy
 * - Neutral micro-hairline borders designed to pair cleanly with Apple Liquid Glass
 * - Disciplined luxury accents led by flagship Kızıl Siyah (Obsidian Crimson)
 */
export const THEME_PRESETS: Record<ThemePresetKey, ThemePreset> = {
  "obsidian-crimson": {
    key: "obsidian-crimson",
    label: "Kızıl Siyah",
    background: "#08080A",
    surface: "#101014",
    surfaceElevated: "#17171D",
    card: "#202028",
    cardHighlight: "#2A2A34",
    accent: "#E50914",
    accentSecondary: "#FF4D58",
    accentTertiary: "#22C55E",
    accentSoft: "rgba(229, 9, 20, 0.16)",
    accentBorder: "rgba(229, 9, 20, 0.50)",
    secondarySoft: "rgba(255, 77, 88, 0.14)",
    secondaryBorder: "rgba(255, 77, 88, 0.36)",
    tertiarySoft: "rgba(34, 197, 94, 0.15)",
    tertiaryBorder: "rgba(34, 197, 94, 0.36)",
    active: "rgba(229, 9, 20, 0.22)",
    activeBorder: "#E50914",
    borderTint: "rgba(255, 255, 255, 0.09)",
    focusWash: "rgba(229, 9, 20, 0.18)",
    glowPrimary: "rgba(229, 9, 20, 0.15)",
    glowSecondary: "rgba(255, 255, 255, 0.05)",
    textMuted: "#9A9CA6",
    onAccent: "#FFFFFF"
  },
  "carbon-platinum": {
    key: "carbon-platinum",
    label: "Karbon Gümüş",
    background: "#09090B",
    surface: "#111114",
    surfaceElevated: "#19191E",
    card: "#23232A",
    cardHighlight: "#2E2E37",
    accent: "#E4E8F0",
    accentSecondary: "#FFFFFF",
    accentTertiary: "#34D399",
    accentSoft: "rgba(228, 232, 240, 0.14)",
    accentBorder: "rgba(228, 232, 240, 0.42)",
    secondarySoft: "rgba(255, 255, 255, 0.10)",
    secondaryBorder: "rgba(255, 255, 255, 0.28)",
    tertiarySoft: "rgba(52, 211, 153, 0.15)",
    tertiaryBorder: "rgba(52, 211, 153, 0.36)",
    active: "rgba(255, 255, 255, 0.16)",
    activeBorder: "#E4E8F0",
    borderTint: "rgba(255, 255, 255, 0.10)",
    focusWash: "rgba(255, 255, 255, 0.14)",
    glowPrimary: "rgba(255, 255, 255, 0.10)",
    glowSecondary: "rgba(255, 255, 255, 0.05)",
    textMuted: "#9B9EA8",
    onAccent: "#09090B"
  },
  "midnight-cobalt": {
    key: "midnight-cobalt",
    label: "Gece Safiri",
    background: "#07090E",
    surface: "#0E121B",
    surfaceElevated: "#151B27",
    card: "#1D2535",
    cardHighlight: "#273246",
    accent: "#3B82F6",
    accentSecondary: "#60A5FA",
    accentTertiary: "#22C55E",
    accentSoft: "rgba(59, 130, 246, 0.16)",
    accentBorder: "rgba(59, 130, 246, 0.48)",
    secondarySoft: "rgba(96, 165, 250, 0.14)",
    secondaryBorder: "rgba(96, 165, 250, 0.36)",
    tertiarySoft: "rgba(34, 197, 94, 0.15)",
    tertiaryBorder: "rgba(34, 197, 94, 0.36)",
    active: "rgba(59, 130, 246, 0.22)",
    activeBorder: "#3B82F6",
    borderTint: "rgba(255, 255, 255, 0.09)",
    focusWash: "rgba(59, 130, 246, 0.17)",
    glowPrimary: "rgba(59, 130, 246, 0.16)",
    glowSecondary: "rgba(255, 255, 255, 0.05)",
    textMuted: "#93A0B4",
    onAccent: "#FFFFFF"
  },
  "noir-emerald": {
    key: "noir-emerald",
    label: "Koyu Zümrüt",
    background: "#070A09",
    surface: "#0E1412",
    surfaceElevated: "#151E1B",
    card: "#1D2925",
    cardHighlight: "#263631",
    accent: "#10B981",
    accentSecondary: "#34D399",
    accentTertiary: "#38BDF8",
    accentSoft: "rgba(16, 185, 129, 0.16)",
    accentBorder: "rgba(16, 185, 129, 0.48)",
    secondarySoft: "rgba(52, 211, 153, 0.14)",
    secondaryBorder: "rgba(52, 211, 153, 0.36)",
    tertiarySoft: "rgba(56, 189, 248, 0.15)",
    tertiaryBorder: "rgba(56, 189, 248, 0.36)",
    active: "rgba(16, 185, 129, 0.20)",
    activeBorder: "#10B981",
    borderTint: "rgba(255, 255, 255, 0.09)",
    focusWash: "rgba(16, 185, 129, 0.17)",
    glowPrimary: "rgba(16, 185, 129, 0.15)",
    glowSecondary: "rgba(255, 255, 255, 0.05)",
    textMuted: "#8FA89F",
    onAccent: "#041610"
  },
  "noir-gold": {
    key: "noir-gold",
    label: "Altın Siyah",
    background: "#0A0907",
    surface: "#13110E",
    surfaceElevated: "#1C1914",
    card: "#26221B",
    cardHighlight: "#332D24",
    accent: "#D4A13E",
    accentSecondary: "#F0C66B",
    accentTertiary: "#22C55E",
    accentSoft: "rgba(212, 161, 62, 0.16)",
    accentBorder: "rgba(212, 161, 62, 0.48)",
    secondarySoft: "rgba(240, 198, 107, 0.14)",
    secondaryBorder: "rgba(240, 198, 107, 0.36)",
    tertiarySoft: "rgba(34, 197, 94, 0.15)",
    tertiaryBorder: "rgba(34, 197, 94, 0.36)",
    active: "rgba(212, 161, 62, 0.21)",
    activeBorder: "#D4A13E",
    borderTint: "rgba(255, 255, 255, 0.09)",
    focusWash: "rgba(212, 161, 62, 0.17)",
    glowPrimary: "rgba(212, 161, 62, 0.15)",
    glowSecondary: "rgba(255, 255, 255, 0.05)",
    textMuted: "#AEA496",
    onAccent: "#140E02"
  }
};

export const ThemeContext = createContext<ThemePreset>(THEME_PRESETS["obsidian-crimson"]);

export function useTheme(): ThemePreset {
  return useContext(ThemeContext);
}

export const COLORS = {
  background: "#08080A",
  surface: "#101014",
  surfaceElevated: "#17171D",
  card: "#202028",
  cardPressed: "#2A2A34",
  active: "rgba(229, 9, 20, 0.22)",
  activeBorder: "#E50914",
  accent: "#E50914",
  accentSoft: "rgba(229, 9, 20, 0.16)",
  accentBorder: "rgba(229, 9, 20, 0.50)",
  text: "#F8F9FB",
  textSecondary: "#C8CCD6",
  muted: "#9A9CA6",
  error: "#F43F5E",
  errorSoft: "rgba(244, 63, 94, 0.16)",
  green: "#22C55E",
  greenSoft: "rgba(34, 197, 94, 0.16)",
  amber: "#D4A13E",
  amberSoft: "rgba(212, 161, 62, 0.16)",
  border: "rgba(255, 255, 255, 0.09)",
  borderStrong: "rgba(255, 255, 255, 0.16)",
  overlay: "rgba(5, 6, 9, 0.86)"
} as const;

export const RADII = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 22,
  pill: 999
} as const;
