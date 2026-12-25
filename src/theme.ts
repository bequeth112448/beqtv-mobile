import React, { createContext, useContext } from "react";

export type ThemePresetKey =
  | "neon-night"
  | "cyber-violet"
  | "emerald-pulse"
  | "crimson-flare"
  | "sapphire-ice";

export type ThemePreset = {
  key: ThemePresetKey;
  label: string;
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceGlass: string;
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
  "neon-night": {
    key: "neon-night",
    label: "Neon Gece",
    background: "#03060E",
    surface: "#060B18",
    surfaceElevated: "#091124",
    surfaceGlass: "rgba(9, 17, 36, 0.88)",
    card: "#0D1730",
    cardHighlight: "#132142",
    accent: "#22D3EE",
    accentSecondary: "#8B5CF6",
    accentTertiary: "#10B981",
    accentSoft: "rgba(14, 165, 233, 0.24)",
    accentBorder: "rgba(56, 189, 248, 0.78)",
    secondarySoft: "rgba(139, 92, 246, 0.24)",
    secondaryBorder: "rgba(192, 132, 252, 0.76)",
    tertiarySoft: "rgba(16, 185, 129, 0.22)",
    tertiaryBorder: "rgba(52, 211, 153, 0.74)",
    active: "#0C213B",
    activeBorder: "#22D3EE",
    borderTint: "rgba(56, 189, 248, 0.34)",
    focusWash: "rgba(34, 211, 238, 0.24)",
    glowPrimary: "rgba(14, 165, 233, 0.24)",
    glowSecondary: "rgba(139, 92, 246, 0.20)",
    textMuted: "#8AA0BF",
    onAccent: "#04101B"
  },
  "cyber-violet": {
    key: "cyber-violet",
    label: "Siber Mor",
    background: "#060312",
    surface: "#0C0720",
    surfaceElevated: "#120B2E",
    surfaceGlass: "rgba(18, 11, 46, 0.88)",
    card: "#19103D",
    cardHighlight: "#231752",
    accent: "#A855F7",
    accentSecondary: "#EC4899",
    accentTertiary: "#38BDF8",
    accentSoft: "rgba(168, 85, 247, 0.24)",
    accentBorder: "rgba(192, 132, 252, 0.78)",
    secondarySoft: "rgba(236, 72, 153, 0.24)",
    secondaryBorder: "rgba(244, 114, 182, 0.76)",
    tertiarySoft: "rgba(56, 189, 248, 0.22)",
    tertiaryBorder: "rgba(125, 211, 252, 0.74)",
    active: "#22124A",
    activeBorder: "#C084FC",
    borderTint: "rgba(192, 132, 252, 0.34)",
    focusWash: "rgba(168, 85, 247, 0.26)",
    glowPrimary: "rgba(168, 85, 247, 0.24)",
    glowSecondary: "rgba(236, 72, 153, 0.20)",
    textMuted: "#9F93C0",
    onAccent: "#12041E"
  },
  "emerald-pulse": {
    key: "emerald-pulse",
    label: "Zümrüt Neon",
    background: "#020C0A",
    surface: "#061613",
    surfaceElevated: "#09211C",
    surfaceGlass: "rgba(9, 33, 28, 0.88)",
    card: "#0E2D26",
    cardHighlight: "#143D34",
    accent: "#10B981",
    accentSecondary: "#06B6D4",
    accentTertiary: "#8B5CF6",
    accentSoft: "rgba(16, 185, 129, 0.24)",
    accentBorder: "rgba(52, 211, 153, 0.78)",
    secondarySoft: "rgba(6, 182, 212, 0.24)",
    secondaryBorder: "rgba(34, 211, 238, 0.74)",
    tertiarySoft: "rgba(139, 92, 246, 0.22)",
    tertiaryBorder: "rgba(167, 139, 250, 0.72)",
    active: "#0B3028",
    activeBorder: "#34D399",
    borderTint: "rgba(52, 211, 153, 0.34)",
    focusWash: "rgba(16, 185, 129, 0.25)",
    glowPrimary: "rgba(16, 185, 129, 0.24)",
    glowSecondary: "rgba(6, 182, 212, 0.20)",
    textMuted: "#84ACA2",
    onAccent: "#031610"
  },
  "crimson-flare": {
    key: "crimson-flare",
    label: "Alev Kırmızı",
    background: "#0C0408",
    surface: "#15070E",
    surfaceElevated: "#1E0B14",
    surfaceGlass: "rgba(30, 11, 20, 0.88)",
    card: "#2A101C",
    cardHighlight: "#381625",
    accent: "#F43F5E",
    accentSecondary: "#F97316",
    accentTertiary: "#A855F7",
    accentSoft: "rgba(244, 63, 94, 0.24)",
    accentBorder: "rgba(251, 113, 133, 0.78)",
    secondarySoft: "rgba(249, 115, 22, 0.24)",
    secondaryBorder: "rgba(251, 146, 60, 0.74)",
    tertiarySoft: "rgba(168, 85, 247, 0.22)",
    tertiaryBorder: "rgba(192, 132, 252, 0.72)",
    active: "#331220",
    activeBorder: "#FB7185",
    borderTint: "rgba(251, 113, 133, 0.34)",
    focusWash: "rgba(251, 113, 133, 0.28)",
    glowPrimary: "rgba(244, 63, 94, 0.24)",
    glowSecondary: "rgba(249, 115, 22, 0.20)",
    textMuted: "#AD8D99",
    onAccent: "#1B050A"
  },
  "sapphire-ice": {
    key: "sapphire-ice",
    label: "Safir Buz",
    background: "#030914",
    surface: "#061124",
    surfaceElevated: "#0A1934",
    surfaceGlass: "rgba(10, 25, 52, 0.88)",
    card: "#0F2447",
    cardHighlight: "#16315D",
    accent: "#38BDF8",
    accentSecondary: "#6366F1",
    accentTertiary: "#2DD4BF",
    accentSoft: "rgba(56, 189, 248, 0.24)",
    accentBorder: "rgba(125, 211, 252, 0.78)",
    secondarySoft: "rgba(99, 102, 241, 0.24)",
    secondaryBorder: "rgba(129, 140, 248, 0.76)",
    tertiarySoft: "rgba(45, 212, 191, 0.22)",
    tertiaryBorder: "rgba(94, 234, 212, 0.74)",
    active: "#0E2850",
    activeBorder: "#38BDF8",
    borderTint: "rgba(125, 211, 252, 0.34)",
    focusWash: "rgba(56, 189, 248, 0.25)",
    glowPrimary: "rgba(56, 189, 248, 0.24)",
    glowSecondary: "rgba(99, 102, 241, 0.20)",
    textMuted: "#8AA3C9",
    onAccent: "#041122"
  }
};

export const ThemeContext = createContext<ThemePreset>(THEME_PRESETS["neon-night"]);

export function useTheme(): ThemePreset {
  return useContext(ThemeContext);
}

export const COLORS = {
  background: "#03060E",
  surface: "#060B18",
  surfaceElevated: "#091124",
  card: "#0D1730",
  cardPressed: "#132142",
  active: "#0C213B",
  activeBorder: "#22D3EE",
  accent: "#22D3EE",
  accentSoft: "rgba(14, 165, 233, 0.16)",
  accentBorder: "rgba(56, 189, 248, 0.42)",
  text: "#F5F9FF",
  textSecondary: "#B3C3DC",
  muted: "#7D93B4",
  error: "#FF6B84",
  errorSoft: "rgba(255, 107, 132, 0.16)",
  green: "#34D399",
  greenSoft: "rgba(16, 185, 129, 0.16)",
  amber: "#F5B841",
  amberSoft: "rgba(245, 184, 65, 0.16)",
  border: "rgba(255, 255, 255, 0.10)",
  borderStrong: "rgba(255, 255, 255, 0.18)",
  overlay: "rgba(3, 6, 14, 0.86)"
} as const;

export const RADII = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999
} as const;
