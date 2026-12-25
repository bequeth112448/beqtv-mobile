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
    label: "Gece Mavisi",
    background: "#07090E",
    surface: "#0B0F17",
    surfaceElevated: "#101622",
    surfaceGlass: "rgba(16, 22, 34, 0.88)",
    card: "#141B29",
    cardHighlight: "#1B2436",
    accent: "#4BA3D8",
    accentSecondary: "#8576C4",
    accentTertiary: "#46A085",
    accentSoft: "rgba(75, 163, 216, 0.12)",
    accentBorder: "rgba(75, 163, 216, 0.30)",
    secondarySoft: "rgba(133, 118, 196, 0.12)",
    secondaryBorder: "rgba(133, 118, 196, 0.28)",
    tertiarySoft: "rgba(70, 160, 133, 0.12)",
    tertiaryBorder: "rgba(70, 160, 133, 0.28)",
    active: "#142235",
    activeBorder: "#4BA3D8",
    borderTint: "rgba(255, 255, 255, 0.09)",
    focusWash: "rgba(75, 163, 216, 0.14)",
    glowPrimary: "rgba(75, 163, 216, 0.10)",
    glowSecondary: "rgba(133, 118, 196, 0.08)",
    textMuted: "#8793A6",
    onAccent: "#050B12"
  },
  "cyber-violet": {
    key: "cyber-violet",
    label: "Dumanlı Mor",
    background: "#09070E",
    surface: "#0F0C17",
    surfaceElevated: "#151121",
    surfaceGlass: "rgba(21, 17, 33, 0.88)",
    card: "#1B1629",
    cardHighlight: "#241D36",
    accent: "#9B7AD6",
    accentSecondary: "#B878A0",
    accentTertiary: "#5C9EC9",
    accentSoft: "rgba(155, 122, 214, 0.12)",
    accentBorder: "rgba(155, 122, 214, 0.30)",
    secondarySoft: "rgba(184, 120, 160, 0.12)",
    secondaryBorder: "rgba(184, 120, 160, 0.28)",
    tertiarySoft: "rgba(92, 158, 201, 0.12)",
    tertiaryBorder: "rgba(92, 158, 201, 0.28)",
    active: "#211936",
    activeBorder: "#9B7AD6",
    borderTint: "rgba(255, 255, 255, 0.09)",
    focusWash: "rgba(155, 122, 214, 0.14)",
    glowPrimary: "rgba(155, 122, 214, 0.10)",
    glowSecondary: "rgba(184, 120, 160, 0.08)",
    textMuted: "#968FA6",
    onAccent: "#10081A"
  },
  "emerald-pulse": {
    key: "emerald-pulse",
    label: "Adaçayı Zümrüt",
    background: "#060B09",
    surface: "#0A120F",
    surfaceElevated: "#0F1A16",
    surfaceGlass: "rgba(15, 26, 22, 0.88)",
    card: "#14221D",
    cardHighlight: "#1B2E27",
    accent: "#46A888",
    accentSecondary: "#4B9DB0",
    accentTertiary: "#7D7BB8",
    accentSoft: "rgba(70, 168, 136, 0.12)",
    accentBorder: "rgba(70, 168, 136, 0.30)",
    secondarySoft: "rgba(75, 157, 176, 0.12)",
    secondaryBorder: "rgba(75, 157, 176, 0.28)",
    tertiarySoft: "rgba(125, 123, 184, 0.12)",
    tertiaryBorder: "rgba(125, 123, 184, 0.28)",
    active: "#12261F",
    activeBorder: "#46A888",
    borderTint: "rgba(255, 255, 255, 0.09)",
    focusWash: "rgba(70, 168, 136, 0.14)",
    glowPrimary: "rgba(70, 168, 136, 0.10)",
    glowSecondary: "rgba(75, 157, 176, 0.08)",
    textMuted: "#849A93",
    onAccent: "#04120D"
  },
  "crimson-flare": {
    key: "crimson-flare",
    label: "Bordo Gül",
    background: "#0B0709",
    surface: "#120B0E",
    surfaceElevated: "#1A1014",
    surfaceGlass: "rgba(26, 16, 20, 0.88)",
    card: "#23151B",
    cardHighlight: "#2E1C24",
    accent: "#D46374",
    accentSecondary: "#C98562",
    accentTertiary: "#8E78BA",
    accentSoft: "rgba(212, 99, 116, 0.12)",
    accentBorder: "rgba(212, 99, 116, 0.30)",
    secondarySoft: "rgba(201, 133, 98, 0.12)",
    secondaryBorder: "rgba(201, 133, 98, 0.28)",
    tertiarySoft: "rgba(142, 120, 186, 0.12)",
    tertiaryBorder: "rgba(142, 120, 186, 0.28)",
    active: "#2B151D",
    activeBorder: "#D46374",
    borderTint: "rgba(255, 255, 255, 0.09)",
    focusWash: "rgba(212, 99, 116, 0.14)",
    glowPrimary: "rgba(212, 99, 116, 0.10)",
    glowSecondary: "rgba(201, 133, 98, 0.08)",
    textMuted: "#A28D94",
    onAccent: "#180609"
  },
  "sapphire-ice": {
    key: "sapphire-ice",
    label: "Çelik Safir",
    background: "#070A10",
    surface: "#0B1019",
    surfaceElevated: "#111824",
    surfaceGlass: "rgba(17, 24, 36, 0.88)",
    card: "#161F2E",
    cardHighlight: "#1D293C",
    accent: "#5C9AD6",
    accentSecondary: "#7A82C9",
    accentTertiary: "#4DA39B",
    accentSoft: "rgba(92, 154, 214, 0.12)",
    accentBorder: "rgba(92, 154, 214, 0.30)",
    secondarySoft: "rgba(122, 130, 201, 0.12)",
    secondaryBorder: "rgba(122, 130, 201, 0.28)",
    tertiarySoft: "rgba(77, 163, 155, 0.12)",
    tertiaryBorder: "rgba(77, 163, 155, 0.28)",
    active: "#142236",
    activeBorder: "#5C9AD6",
    borderTint: "rgba(255, 255, 255, 0.09)",
    focusWash: "rgba(92, 154, 214, 0.14)",
    glowPrimary: "rgba(92, 154, 214, 0.10)",
    glowSecondary: "rgba(122, 130, 201, 0.08)",
    textMuted: "#8796AB",
    onAccent: "#050C16"
  }
};

export const ThemeContext = createContext<ThemePreset>(THEME_PRESETS["neon-night"]);

export function useTheme(): ThemePreset {
  return useContext(ThemeContext);
}

export const COLORS = {
  background: "#07090E",
  surface: "#0B0F17",
  surfaceElevated: "#101622",
  card: "#141B29",
  cardPressed: "#1B2436",
  active: "#142235",
  activeBorder: "#4BA3D8",
  accent: "#4BA3D8",
  accentSoft: "rgba(75, 163, 216, 0.12)",
  accentBorder: "rgba(75, 163, 216, 0.28)",
  text: "#F2F5FA",
  textSecondary: "#AAB6C8",
  muted: "#7B879B",
  error: "#D96678",
  errorSoft: "rgba(217, 102, 120, 0.14)",
  green: "#46A888",
  greenSoft: "rgba(70, 168, 136, 0.14)",
  amber: "#D9A84E",
  amberSoft: "rgba(217, 168, 78, 0.14)",
  border: "rgba(255, 255, 255, 0.08)",
  borderStrong: "rgba(255, 255, 255, 0.15)",
  overlay: "rgba(5, 7, 12, 0.88)"
} as const;

export const RADII = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999
} as const;
