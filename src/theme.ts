import React, { createContext, useContext } from "react";

export type ThemePresetKey =
  | "liquid-glass"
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
  glassBorderWidth: number;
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
 * Apple Liquid Glass (default) + 5 airy frosted glass companion themes.
 * Crisp translucent lens borders (1.5px), bright specular rims, and breathable
 * slate/midnight backgrounds so UI elements read as true floating glass.
 */
export const THEME_PRESETS: Record<ThemePresetKey, ThemePreset> = {
  "liquid-glass": {
    key: "liquid-glass",
    label: "Apple Liquid Glass",
    background: "#131824",
    surface: "#1B2232",
    surfaceElevated: "#232C40",
    surfaceGlass: "rgba(255, 255, 255, 0.11)",
    glassFill: "rgba(255, 255, 255, 0.13)",
    glassFillStrong: "rgba(255, 255, 255, 0.21)",
    glassSpecular: "rgba(255, 255, 255, 0.78)",
    glassEdge: "rgba(255, 255, 255, 0.34)",
    glassBorderWidth: 1.5,
    card: "rgba(255, 255, 255, 0.10)",
    cardHighlight: "rgba(255, 255, 255, 0.18)",
    accent: "#64D2FF",
    accentSecondary: "#BF5AF2",
    accentTertiary: "#30D158",
    accentSoft: "rgba(100, 210, 255, 0.20)",
    accentBorder: "rgba(100, 210, 255, 0.56)",
    secondarySoft: "rgba(191, 90, 242, 0.18)",
    secondaryBorder: "rgba(191, 90, 242, 0.44)",
    tertiarySoft: "rgba(48, 209, 88, 0.18)",
    tertiaryBorder: "rgba(48, 209, 88, 0.44)",
    active: "rgba(100, 210, 255, 0.22)",
    activeBorder: "#64D2FF",
    borderTint: "rgba(255, 255, 255, 0.26)",
    focusWash: "rgba(100, 210, 255, 0.22)",
    glowPrimary: "rgba(100, 210, 255, 0.28)",
    glowSecondary: "rgba(191, 90, 242, 0.20)",
    textMuted: "#B8C4D9",
    onAccent: "#051420"
  },
  "netflix-crimson": {
    key: "netflix-crimson",
    label: "Sinema Kırmızı",
    background: "#161922",
    surface: "#1D212D",
    surfaceElevated: "#242A38",
    surfaceGlass: "rgba(255, 255, 255, 0.095)",
    glassFill: "rgba(255, 255, 255, 0.12)",
    glassFillStrong: "rgba(255, 255, 255, 0.18)",
    glassSpecular: "rgba(255, 255, 255, 0.68)",
    glassEdge: "rgba(255, 255, 255, 0.28)",
    glassBorderWidth: 1.5,
    card: "#2A3142",
    cardHighlight: "#343D52",
    accent: "#F04452",
    accentSecondary: "#FF6B78",
    accentTertiary: "#34D399",
    accentSoft: "rgba(240, 68, 82, 0.18)",
    accentBorder: "rgba(240, 68, 82, 0.50)",
    secondarySoft: "rgba(255, 107, 120, 0.16)",
    secondaryBorder: "rgba(255, 107, 120, 0.36)",
    tertiarySoft: "rgba(52, 211, 153, 0.18)",
    tertiaryBorder: "rgba(52, 211, 153, 0.40)",
    active: "rgba(240, 68, 82, 0.22)",
    activeBorder: "#F04452",
    borderTint: "rgba(255, 255, 255, 0.22)",
    focusWash: "rgba(240, 68, 82, 0.20)",
    glowPrimary: "rgba(240, 68, 82, 0.22)",
    glowSecondary: "rgba(120, 148, 220, 0.18)",
    textMuted: "#A8B3C7",
    onAccent: "#FFFFFF"
  },
  "neon-night": {
    key: "neon-night",
    label: "Buzul Mavi",
    background: "#131C2B",
    surface: "#1A2639",
    surfaceElevated: "#213047",
    surfaceGlass: "rgba(210, 232, 255, 0.10)",
    glassFill: "rgba(210, 232, 255, 0.12)",
    glassFillStrong: "rgba(210, 232, 255, 0.18)",
    glassSpecular: "rgba(235, 246, 255, 0.70)",
    glassEdge: "rgba(205, 230, 255, 0.30)",
    glassBorderWidth: 1.5,
    card: "#273854",
    cardHighlight: "#314669",
    accent: "#38BDF8",
    accentSecondary: "#60A5FA",
    accentTertiary: "#34D399",
    accentSoft: "rgba(56, 189, 248, 0.18)",
    accentBorder: "rgba(56, 189, 248, 0.50)",
    secondarySoft: "rgba(96, 165, 250, 0.16)",
    secondaryBorder: "rgba(96, 165, 250, 0.36)",
    tertiarySoft: "rgba(52, 211, 153, 0.18)",
    tertiaryBorder: "rgba(52, 211, 153, 0.40)",
    active: "rgba(56, 189, 248, 0.22)",
    activeBorder: "#38BDF8",
    borderTint: "rgba(210, 230, 255, 0.22)",
    focusWash: "rgba(56, 189, 248, 0.20)",
    glowPrimary: "rgba(56, 189, 248, 0.24)",
    glowSecondary: "rgba(129, 140, 248, 0.18)",
    textMuted: "#A2B6CF",
    onAccent: "#061421"
  },
  "cyber-violet": {
    key: "cyber-violet",
    label: "İndigo Mor",
    background: "#191628",
    surface: "#211E35",
    surfaceElevated: "#2A2643",
    surfaceGlass: "rgba(230, 220, 255, 0.10)",
    glassFill: "rgba(230, 220, 255, 0.12)",
    glassFillStrong: "rgba(230, 220, 255, 0.18)",
    glassSpecular: "rgba(246, 240, 255, 0.70)",
    glassEdge: "rgba(225, 212, 255, 0.30)",
    glassBorderWidth: 1.5,
    card: "#322D4F",
    cardHighlight: "#3E3862",
    accent: "#A78BFA",
    accentSecondary: "#C4B5FD",
    accentTertiary: "#34D399",
    accentSoft: "rgba(167, 139, 250, 0.20)",
    accentBorder: "rgba(167, 139, 250, 0.50)",
    secondarySoft: "rgba(196, 181, 253, 0.16)",
    secondaryBorder: "rgba(196, 181, 253, 0.36)",
    tertiarySoft: "rgba(52, 211, 153, 0.18)",
    tertiaryBorder: "rgba(52, 211, 153, 0.40)",
    active: "rgba(167, 139, 250, 0.22)",
    activeBorder: "#A78BFA",
    borderTint: "rgba(225, 214, 255, 0.22)",
    focusWash: "rgba(167, 139, 250, 0.20)",
    glowPrimary: "rgba(167, 139, 250, 0.24)",
    glowSecondary: "rgba(96, 165, 250, 0.18)",
    textMuted: "#B4ACCF",
    onAccent: "#120A24"
  },
  "emerald-pulse": {
    key: "emerald-pulse",
    label: "Zümrüt",
    background: "#12211E",
    surface: "#182C28",
    surfaceElevated: "#1F3732",
    surfaceGlass: "rgba(205, 245, 232, 0.10)",
    glassFill: "rgba(205, 245, 232, 0.12)",
    glassFillStrong: "rgba(205, 245, 232, 0.18)",
    glassSpecular: "rgba(235, 255, 248, 0.70)",
    glassEdge: "rgba(195, 245, 228, 0.30)",
    glassBorderWidth: 1.5,
    card: "#25423C",
    cardHighlight: "#2F534C",
    accent: "#34D399",
    accentSecondary: "#6EE7B7",
    accentTertiary: "#38BDF8",
    accentSoft: "rgba(52, 211, 153, 0.18)",
    accentBorder: "rgba(52, 211, 153, 0.50)",
    secondarySoft: "rgba(110, 231, 183, 0.16)",
    secondaryBorder: "rgba(110, 231, 183, 0.36)",
    tertiarySoft: "rgba(56, 189, 248, 0.18)",
    tertiaryBorder: "rgba(56, 189, 248, 0.40)",
    active: "rgba(52, 211, 153, 0.22)",
    activeBorder: "#34D399",
    borderTint: "rgba(195, 242, 226, 0.22)",
    focusWash: "rgba(52, 211, 153, 0.20)",
    glowPrimary: "rgba(52, 211, 153, 0.24)",
    glowSecondary: "rgba(56, 189, 248, 0.16)",
    textMuted: "#A0C3B9",
    onAccent: "#052017"
  },
  "sapphire-ice": {
    key: "sapphire-ice",
    label: "Şampanya Altın",
    background: "#1C1916",
    surface: "#25211D",
    surfaceElevated: "#2E2924",
    surfaceGlass: "rgba(255, 238, 208, 0.10)",
    glassFill: "rgba(255, 238, 208, 0.12)",
    glassFillStrong: "rgba(255, 238, 208, 0.18)",
    glassSpecular: "rgba(255, 248, 232, 0.70)",
    glassEdge: "rgba(255, 232, 195, 0.30)",
    glassBorderWidth: 1.5,
    card: "#37312B",
    cardHighlight: "#453E36",
    accent: "#F5B841",
    accentSecondary: "#FCD34D",
    accentTertiary: "#34D399",
    accentSoft: "rgba(245, 184, 65, 0.18)",
    accentBorder: "rgba(245, 184, 65, 0.50)",
    secondarySoft: "rgba(252, 211, 77, 0.16)",
    secondaryBorder: "rgba(252, 211, 77, 0.36)",
    tertiarySoft: "rgba(52, 211, 153, 0.18)",
    tertiaryBorder: "rgba(52, 211, 153, 0.40)",
    active: "rgba(245, 184, 65, 0.22)",
    activeBorder: "#F5B841",
    borderTint: "rgba(255, 232, 195, 0.22)",
    focusWash: "rgba(245, 184, 65, 0.20)",
    glowPrimary: "rgba(245, 184, 65, 0.22)",
    glowSecondary: "rgba(200, 165, 120, 0.16)",
    textMuted: "#BBB1A3",
    onAccent: "#1B1204"
  }
};

export const ThemeContext = createContext<ThemePreset>(THEME_PRESETS["liquid-glass"]);

export function useTheme(): ThemePreset {
  return useContext(ThemeContext);
}

export const COLORS = {
  background: "#131824",
  surface: "#1B2232",
  surfaceElevated: "#232C40",
  card: "#2A344B",
  cardPressed: "#35415E",
  active: "rgba(100, 210, 255, 0.22)",
  activeBorder: "#64D2FF",
  accent: "#64D2FF",
  accentSoft: "rgba(100, 210, 255, 0.20)",
  accentBorder: "rgba(100, 210, 255, 0.54)",
  text: "#F8FAFC",
  textSecondary: "#D2DCEF",
  muted: "#A5B3C9",
  error: "#FB7185",
  errorSoft: "rgba(251, 113, 133, 0.18)",
  green: "#30D158",
  greenSoft: "rgba(48, 209, 88, 0.18)",
  amber: "#F5B841",
  amberSoft: "rgba(245, 184, 65, 0.18)",
  border: "rgba(255, 255, 255, 0.22)",
  borderStrong: "rgba(255, 255, 255, 0.34)",
  overlay: "rgba(15, 20, 32, 0.80)"
} as const;

export const RADII = {
  sm: 12,
  md: 16,
  lg: 22,
  xl: 28,
  pill: 999
} as const;
