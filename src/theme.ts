import React, { createContext, useContext } from "react";

export type ThemePresetKey = "cyan" | "crimson" | "cobalt" | "emerald" | "violet" | "amber";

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
  accentSoft: string;
  accentBorder: string;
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
  cyan: {
    key: "cyan",
    label: "Buz Mavisi",
    background: "#090a0d",
    surface: "#101216",
    surfaceElevated: "#15181e",
    surfaceGlass: "rgba(21, 24, 30, 0.90)",
    card: "#1b1f26",
    cardHighlight: "#232831",
    accent: "#38bdf8",
    accentSoft: "rgba(56, 189, 248, 0.12)",
    accentBorder: "rgba(56, 189, 248, 0.36)",
    active: "#16222c",
    activeBorder: "#38bdf8",
    borderTint: "rgba(56, 189, 248, 0.18)",
    focusWash: "rgba(56, 189, 248, 0.16)",
    glowPrimary: "rgba(56, 189, 248, 0.06)",
    glowSecondary: "rgba(255, 255, 255, 0.03)",
    textMuted: "#868e9c",
    onAccent: "#071118"
  },
  crimson: {
    key: "crimson",
    label: "Kırmızı & Siyah",
    background: "#0a090a",
    surface: "#121011",
    surfaceElevated: "#181517",
    surfaceGlass: "rgba(24, 21, 23, 0.90)",
    card: "#201c1f",
    cardHighlight: "#292327",
    accent: "#e5485d",
    accentSoft: "rgba(229, 72, 93, 0.12)",
    accentBorder: "rgba(229, 72, 93, 0.36)",
    active: "#26181c",
    activeBorder: "#e5485d",
    borderTint: "rgba(229, 72, 93, 0.20)",
    focusWash: "rgba(255, 118, 136, 0.22)",
    glowPrimary: "rgba(229, 72, 93, 0.06)",
    glowSecondary: "rgba(255, 255, 255, 0.03)",
    textMuted: "#938a8e",
    onAccent: "#18060a"
  },
  cobalt: {
    key: "cobalt",
    label: "Kobalt Mavi",
    background: "#090a0e",
    surface: "#101218",
    surfaceElevated: "#161922",
    surfaceGlass: "rgba(22, 25, 34, 0.90)",
    card: "#1d212c",
    cardHighlight: "#252b39",
    accent: "#60a5fa",
    accentSoft: "rgba(96, 165, 250, 0.12)",
    accentBorder: "rgba(96, 165, 250, 0.36)",
    active: "#172030",
    activeBorder: "#60a5fa",
    borderTint: "rgba(96, 165, 250, 0.18)",
    focusWash: "rgba(96, 165, 250, 0.17)",
    glowPrimary: "rgba(96, 165, 250, 0.06)",
    glowSecondary: "rgba(255, 255, 255, 0.03)",
    textMuted: "#878fa0",
    onAccent: "#070e1c"
  },
  emerald: {
    key: "emerald",
    label: "Zümrüt",
    background: "#090b0a",
    surface: "#101412",
    surfaceElevated: "#151a18",
    surfaceGlass: "rgba(21, 26, 24, 0.90)",
    card: "#1c221f",
    cardHighlight: "#242c28",
    accent: "#34d399",
    accentSoft: "rgba(52, 211, 153, 0.12)",
    accentBorder: "rgba(52, 211, 153, 0.36)",
    active: "#15251f",
    activeBorder: "#34d399",
    borderTint: "rgba(52, 211, 153, 0.17)",
    focusWash: "rgba(52, 211, 153, 0.16)",
    glowPrimary: "rgba(52, 211, 153, 0.06)",
    glowSecondary: "rgba(255, 255, 255, 0.03)",
    textMuted: "#84928c",
    onAccent: "#061510"
  },
  violet: {
    key: "violet",
    label: "Mor",
    background: "#0a090d",
    surface: "#111016",
    surfaceElevated: "#17151d",
    surfaceGlass: "rgba(23, 21, 29, 0.90)",
    card: "#1f1c27",
    cardHighlight: "#282433",
    accent: "#a78bfa",
    accentSoft: "rgba(167, 139, 250, 0.12)",
    accentBorder: "rgba(167, 139, 250, 0.36)",
    active: "#201b2e",
    activeBorder: "#a78bfa",
    borderTint: "rgba(167, 139, 250, 0.18)",
    focusWash: "rgba(167, 139, 250, 0.17)",
    glowPrimary: "rgba(167, 139, 250, 0.06)",
    glowSecondary: "rgba(255, 255, 255, 0.03)",
    textMuted: "#8e899c",
    onAccent: "#100920"
  },
  amber: {
    key: "amber",
    label: "Altın",
    background: "#0b0a08",
    surface: "#13110e",
    surfaceElevated: "#191713",
    surfaceGlass: "rgba(25, 23, 19, 0.90)",
    card: "#211e18",
    cardHighlight: "#2b271f",
    accent: "#e8b44c",
    accentSoft: "rgba(232, 180, 76, 0.12)",
    accentBorder: "rgba(232, 180, 76, 0.36)",
    active: "#272116",
    activeBorder: "#e8b44c",
    borderTint: "rgba(232, 180, 76, 0.18)",
    focusWash: "rgba(232, 180, 76, 0.16)",
    glowPrimary: "rgba(232, 180, 76, 0.06)",
    glowSecondary: "rgba(255, 255, 255, 0.03)",
    textMuted: "#948d80",
    onAccent: "#181104"
  }
};

export const ThemeContext = createContext<ThemePreset>(THEME_PRESETS.cyan);

export function useTheme(): ThemePreset {
  return useContext(ThemeContext);
}

export const COLORS = {
  background: "#07090e",
  surface: "#0d1118",
  surfaceElevated: "#121823",
  card: "#151c28",
  cardPressed: "#1b2434",
  active: "#112933",
  activeBorder: "#1f6a78",
  accent: "#00d2ff",
  accentSoft: "rgba(0, 210, 255, 0.14)",
  accentBorder: "rgba(0, 210, 255, 0.34)",
  text: "#f4f7fb",
  textSecondary: "#a7b4c8",
  muted: "#707e94",
  error: "#ff6b84",
  errorSoft: "rgba(255, 107, 132, 0.14)",
  green: "#4be3b5",
  greenSoft: "rgba(75, 227, 181, 0.14)",
  amber: "#f5b841",
  amberSoft: "rgba(245, 184, 65, 0.14)",
  border: "rgba(255, 255, 255, 0.08)",
  borderStrong: "rgba(255, 255, 255, 0.15)",
  overlay: "rgba(5, 8, 13, 0.82)"
} as const;

export const RADII = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999
} as const;
