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
 * Glass-harmonious deep cinema palette (5 presets paired with neutral Apple Liquid Glass).
 * - Deep atmospheric obsidian/slate canvases that let translucent glass refraction shine
 * - Crisp frosted crystal hairline borders and luminous elevated glass-compatible cards
 * - Refined single accent per preset for CTAs, badges, and TV D-pad focus
 */
export const THEME_PRESETS: Record<ThemePresetKey, ThemePreset> = {
  "neon-night": {
    key: "neon-night",
    label: "Okyanus Gece",
    background: "#0B111B",
    surface: "#111927",
    surfaceElevated: "#182336",
    card: "#1E2C43",
    cardHighlight: "#263754",
    accent: "#5AC8FA",
    accentSecondary: "#8AD8FF",
    accentTertiary: "#34D399",
    accentSoft: "rgba(90, 200, 250, 0.16)",
    accentBorder: "rgba(90, 200, 250, 0.46)",
    secondarySoft: "rgba(138, 216, 255, 0.14)",
    secondaryBorder: "rgba(138, 216, 255, 0.34)",
    tertiarySoft: "rgba(52, 211, 153, 0.16)",
    tertiaryBorder: "rgba(52, 211, 153, 0.38)",
    active: "rgba(90, 200, 250, 0.20)",
    activeBorder: "#5AC8FA",
    borderTint: "rgba(255, 255, 255, 0.12)",
    focusWash: "rgba(90, 200, 250, 0.17)",
    glowPrimary: "rgba(90, 200, 250, 0.18)",
    glowSecondary: "rgba(255, 255, 255, 0.08)",
    textMuted: "#98AAC4",
    onAccent: "#041624"
  },
  "netflix-crimson": {
    key: "netflix-crimson",
    label: "Sinema Kırmızı",
    background: "#0E1016",
    surface: "#151821",
    surfaceElevated: "#1D212E",
    card: "#252A3A",
    cardHighlight: "#2F354A",
    accent: "#FF4D5E",
    accentSecondary: "#FF808C",
    accentTertiary: "#34D399",
    accentSoft: "rgba(255, 77, 94, 0.16)",
    accentBorder: "rgba(255, 77, 94, 0.46)",
    secondarySoft: "rgba(255, 128, 140, 0.14)",
    secondaryBorder: "rgba(255, 128, 140, 0.34)",
    tertiarySoft: "rgba(52, 211, 153, 0.16)",
    tertiaryBorder: "rgba(52, 211, 153, 0.38)",
    active: "rgba(255, 77, 94, 0.20)",
    activeBorder: "#FF4D5E",
    borderTint: "rgba(255, 255, 255, 0.12)",
    focusWash: "rgba(255, 77, 94, 0.17)",
    glowPrimary: "rgba(255, 77, 94, 0.17)",
    glowSecondary: "rgba(255, 255, 255, 0.07)",
    textMuted: "#9FA8BA",
    onAccent: "#FFFFFF"
  },
  "cyber-violet": {
    key: "cyber-violet",
    label: "Ametist",
    background: "#0F0D1B",
    surface: "#161326",
    surfaceElevated: "#1F1B34",
    card: "#282342",
    cardHighlight: "#322C52",
    accent: "#A88BFF",
    accentSecondary: "#C6B4FF",
    accentTertiary: "#34D399",
    accentSoft: "rgba(168, 139, 255, 0.17)",
    accentBorder: "rgba(168, 139, 255, 0.48)",
    secondarySoft: "rgba(198, 180, 255, 0.14)",
    secondaryBorder: "rgba(198, 180, 255, 0.34)",
    tertiarySoft: "rgba(52, 211, 153, 0.16)",
    tertiaryBorder: "rgba(52, 211, 153, 0.38)",
    active: "rgba(168, 139, 255, 0.21)",
    activeBorder: "#A88BFF",
    borderTint: "rgba(255, 255, 255, 0.12)",
    focusWash: "rgba(168, 139, 255, 0.18)",
    glowPrimary: "rgba(168, 139, 255, 0.18)",
    glowSecondary: "rgba(255, 255, 255, 0.07)",
    textMuted: "#ABA3C7",
    onAccent: "#0D0820"
  },
  "emerald-pulse": {
    key: "emerald-pulse",
    label: "Zümrüt",
    background: "#0A1514",
    surface: "#101F1D",
    surfaceElevated: "#162B28",
    card: "#1D3733",
    cardHighlight: "#264641",
    accent: "#3AD6A3",
    accentSecondary: "#78E8C2",
    accentTertiary: "#5AC8FA",
    accentSoft: "rgba(58, 214, 163, 0.16)",
    accentBorder: "rgba(58, 214, 163, 0.46)",
    secondarySoft: "rgba(120, 232, 194, 0.14)",
    secondaryBorder: "rgba(120, 232, 194, 0.34)",
    tertiarySoft: "rgba(90, 200, 250, 0.16)",
    tertiaryBorder: "rgba(90, 200, 250, 0.38)",
    active: "rgba(58, 214, 163, 0.20)",
    activeBorder: "#3AD6A3",
    borderTint: "rgba(255, 255, 255, 0.12)",
    focusWash: "rgba(58, 214, 163, 0.17)",
    glowPrimary: "rgba(58, 214, 163, 0.17)",
    glowSecondary: "rgba(255, 255, 255, 0.07)",
    textMuted: "#95B8AF",
    onAccent: "#041B14"
  },
  "sapphire-ice": {
    key: "sapphire-ice",
    label: "Kehribar",
    background: "#13100E",
    surface: "#1B1714",
    surfaceElevated: "#25201B",
    card: "#302A23",
    cardHighlight: "#3D352D",
    accent: "#F5BE58",
    accentSecondary: "#FAD689",
    accentTertiary: "#34D399",
    accentSoft: "rgba(245, 190, 88, 0.16)",
    accentBorder: "rgba(245, 190, 88, 0.46)",
    secondarySoft: "rgba(250, 214, 137, 0.14)",
    secondaryBorder: "rgba(250, 214, 137, 0.34)",
    tertiarySoft: "rgba(52, 211, 153, 0.16)",
    tertiaryBorder: "rgba(52, 211, 153, 0.38)",
    active: "rgba(245, 190, 88, 0.20)",
    activeBorder: "#F5BE58",
    borderTint: "rgba(255, 255, 255, 0.12)",
    focusWash: "rgba(245, 190, 88, 0.17)",
    glowPrimary: "rgba(245, 190, 88, 0.16)",
    glowSecondary: "rgba(255, 255, 255, 0.07)",
    textMuted: "#B8AD9E",
    onAccent: "#1B1203"
  }
};

export const ThemeContext = createContext<ThemePreset>(THEME_PRESETS["neon-night"]);

export function useTheme(): ThemePreset {
  return useContext(ThemeContext);
}

export const COLORS = {
  background: "#0B111B",
  surface: "#111927",
  surfaceElevated: "#182336",
  card: "#1E2C43",
  cardPressed: "#263754",
  active: "rgba(90, 200, 250, 0.20)",
  activeBorder: "#5AC8FA",
  accent: "#5AC8FA",
  accentSoft: "rgba(90, 200, 250, 0.16)",
  accentBorder: "rgba(90, 200, 250, 0.46)",
  text: "#F7FAFF",
  textSecondary: "#CBD6E6",
  muted: "#94A4BC",
  error: "#FF5C6E",
  errorSoft: "rgba(255, 92, 110, 0.16)",
  green: "#34D399",
  greenSoft: "rgba(52, 211, 153, 0.16)",
  amber: "#F5BE58",
  amberSoft: "rgba(245, 190, 88, 0.16)",
  border: "rgba(255, 255, 255, 0.12)",
  borderStrong: "rgba(255, 255, 255, 0.20)",
  overlay: "rgba(8, 12, 20, 0.84)"
} as const;

export const RADII = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 22,
  pill: 999
} as const;
