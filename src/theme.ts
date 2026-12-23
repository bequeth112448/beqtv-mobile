import React, { createContext, useContext } from "react";

export type ThemePresetKey = "cyan" | "crimson" | "cobalt" | "emerald" | "violet" | "amber";

export type ThemePreset = {
  key: ThemePresetKey;
  label: string;
  background: string;
  surface: string;
  surfaceElevated: string;
  card: string;
  accent: string;
  accentSoft: string;
  accentBorder: string;
  active: string;
  activeBorder: string;
};

export const THEME_PRESETS: Record<ThemePresetKey, ThemePreset> = {
  cyan: {
    key: "cyan",
    label: "Buz Mavisi",
    background: "#07090e",
    surface: "#0d1118",
    surfaceElevated: "#121823",
    card: "#151c28",
    accent: "#00d2ff",
    accentSoft: "rgba(0, 210, 255, 0.14)",
    accentBorder: "rgba(0, 210, 255, 0.34)",
    active: "#112933",
    activeBorder: "#1f6a78"
  },
  crimson: {
    key: "crimson",
    label: "Kırmızı & Siyah",
    background: "#050506",
    surface: "#0b0809",
    surfaceElevated: "#130c0e",
    card: "#1b1013",
    accent: "#ff2e4c",
    accentSoft: "rgba(255, 46, 76, 0.16)",
    accentBorder: "rgba(255, 46, 76, 0.42)",
    active: "#2b0d12",
    activeBorder: "#9e1c30"
  },
  cobalt: {
    key: "cobalt",
    label: "Kobalt Mavi",
    background: "#050811",
    surface: "#0a1020",
    surfaceElevated: "#0f1830",
    card: "#152242",
    accent: "#3b82f6",
    accentSoft: "rgba(59, 130, 246, 0.16)",
    accentBorder: "rgba(59, 130, 246, 0.42)",
    active: "#12244a",
    activeBorder: "#2563eb"
  },
  emerald: {
    key: "emerald",
    label: "Zümrüt",
    background: "#060a09",
    surface: "#0b1210",
    surfaceElevated: "#101b17",
    card: "#15231e",
    accent: "#4be3b5",
    accentSoft: "rgba(75, 227, 181, 0.14)",
    accentBorder: "rgba(75, 227, 181, 0.34)",
    active: "#102d28",
    activeBorder: "#247060"
  },
  violet: {
    key: "violet",
    label: "Mor Neon",
    background: "#08070d",
    surface: "#0f0d17",
    surfaceElevated: "#151221",
    card: "#1c172c",
    accent: "#a78bfa",
    accentSoft: "rgba(167, 139, 250, 0.15)",
    accentBorder: "rgba(167, 139, 250, 0.36)",
    active: "#1f1a36",
    activeBorder: "#564596"
  },
  amber: {
    key: "amber",
    label: "Altın",
    background: "#0a0907",
    surface: "#12100c",
    surfaceElevated: "#1a1610",
    card: "#221d14",
    accent: "#f5b841",
    accentSoft: "rgba(245, 184, 65, 0.15)",
    accentBorder: "rgba(245, 184, 65, 0.36)",
    active: "#2e2412",
    activeBorder: "#7a5b1e"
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
