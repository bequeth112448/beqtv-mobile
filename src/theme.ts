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
  glowPrimary: string;
  glowSecondary: string;
  textMuted: string;
  onAccent: string;
};

export const THEME_PRESETS: Record<ThemePresetKey, ThemePreset> = {
  cyan: {
    key: "cyan",
    label: "Buz Mavisi",
    background: "#050911",
    surface: "#0b121e",
    surfaceElevated: "#101a2a",
    surfaceGlass: "rgba(16, 26, 42, 0.84)",
    card: "#152338",
    cardHighlight: "#1c2f4a",
    accent: "#00d4ff",
    accentSoft: "rgba(0, 212, 255, 0.16)",
    accentBorder: "rgba(0, 212, 255, 0.42)",
    active: "#0d2b3c",
    activeBorder: "#00b4d8",
    borderTint: "rgba(125, 211, 252, 0.16)",
    glowPrimary: "rgba(0, 212, 255, 0.24)",
    glowSecondary: "rgba(37, 99, 235, 0.20)",
    textMuted: "#7d93ae",
    onAccent: "#041018"
  },
  crimson: {
    key: "crimson",
    label: "Kırmızı & Siyah",
    background: "#080406",
    surface: "#12080b",
    surfaceElevated: "#1b0d12",
    surfaceGlass: "rgba(27, 13, 18, 0.86)",
    card: "#261219",
    cardHighlight: "#341822",
    accent: "#ff3352",
    accentSoft: "rgba(255, 51, 82, 0.18)",
    accentBorder: "rgba(255, 51, 82, 0.46)",
    active: "#380f18",
    activeBorder: "#e11d48",
    borderTint: "rgba(251, 113, 133, 0.18)",
    glowPrimary: "rgba(255, 51, 82, 0.25)",
    glowSecondary: "rgba(234, 88, 12, 0.16)",
    textMuted: "#9e7c85",
    onAccent: "#180408"
  },
  cobalt: {
    key: "cobalt",
    label: "Kobalt Mavi",
    background: "#040712",
    surface: "#091024",
    surfaceElevated: "#0e1936",
    surfaceGlass: "rgba(14, 25, 54, 0.86)",
    card: "#14234a",
    cardHighlight: "#1b2f61",
    accent: "#3b82f6",
    accentSoft: "rgba(59, 130, 246, 0.18)",
    accentBorder: "rgba(59, 130, 246, 0.48)",
    active: "#132957",
    activeBorder: "#60a5fa",
    borderTint: "rgba(147, 197, 253, 0.18)",
    glowPrimary: "rgba(59, 130, 246, 0.28)",
    glowSecondary: "rgba(99, 102, 241, 0.22)",
    textMuted: "#7f92b8",
    onAccent: "#040c1f"
  },
  emerald: {
    key: "emerald",
    label: "Zümrüt",
    background: "#040b09",
    surface: "#091612",
    surfaceElevated: "#0f211b",
    surfaceGlass: "rgba(15, 33, 27, 0.86)",
    card: "#152d25",
    cardHighlight: "#1c3d32",
    accent: "#2ee5a8",
    accentSoft: "rgba(46, 229, 168, 0.16)",
    accentBorder: "rgba(46, 229, 168, 0.42)",
    active: "#10382c",
    activeBorder: "#10b981",
    borderTint: "rgba(110, 231, 183, 0.16)",
    glowPrimary: "rgba(46, 229, 168, 0.22)",
    glowSecondary: "rgba(6, 182, 212, 0.18)",
    textMuted: "#789e90",
    onAccent: "#041610"
  },
  violet: {
    key: "violet",
    label: "Mor Neon",
    background: "#070511",
    surface: "#100c20",
    surfaceElevated: "#18122f",
    surfaceGlass: "rgba(24, 18, 47, 0.86)",
    card: "#211940",
    cardHighlight: "#2c2254",
    accent: "#b26bff",
    accentSoft: "rgba(178, 107, 255, 0.18)",
    accentBorder: "rgba(178, 107, 255, 0.44)",
    active: "#2b1c4f",
    activeBorder: "#a855f7",
    borderTint: "rgba(216, 180, 254, 0.17)",
    glowPrimary: "rgba(178, 107, 255, 0.26)",
    glowSecondary: "rgba(236, 72, 153, 0.18)",
    textMuted: "#9183b0",
    onAccent: "#120624"
  },
  amber: {
    key: "amber",
    label: "Altın",
    background: "#0a0804",
    surface: "#151008",
    surfaceElevated: "#1f180c",
    surfaceGlass: "rgba(31, 24, 12, 0.86)",
    card: "#2b2111",
    cardHighlight: "#382b17",
    accent: "#f7bc45",
    accentSoft: "rgba(247, 188, 69, 0.17)",
    accentBorder: "rgba(247, 188, 69, 0.44)",
    active: "#3b2a0f",
    activeBorder: "#d99b1e",
    borderTint: "rgba(252, 211, 77, 0.16)",
    glowPrimary: "rgba(247, 188, 69, 0.24)",
    glowSecondary: "rgba(234, 88, 12, 0.17)",
    textMuted: "#a39478",
    onAccent: "#181002"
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
