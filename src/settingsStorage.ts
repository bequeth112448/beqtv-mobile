import { File as ExpoFile, Paths } from "expo-file-system";
import type { ThemePresetKey } from "./theme";

const SETTINGS_FILE = new ExpoFile(Paths.document, "beqtv-settings.json");

export type PreferredVideoLang = "all" | "tr" | "en";
export type LiveFailoverTimeoutSeconds = 5 | 10 | 15 | 20 | 30;
export type AutoSourceSwitchTimeoutSeconds = 5 | 8 | 10 | 15 | 20 | 30;
export type LiquidGlassStyleMode = "regular" | "clear" | "prominent";
export type LiquidGlassDropletStyle = "theme-white" | "pure-white" | "clear";
export type LiquidGlassActiveIconMode = "white" | "theme";
export type LiquidGlassTintMode = "none" | "dark" | "theme" | "light";
export type TvFocusScaleSetting = "auto" | 0 | 5 | 8 | 10 | 12 | 15;
export type TvFocusSpeedSetting = "auto" | "very-slow" | "slow" | "normal" | "fast";
export type TvScrollSpeedSetting = "very-slow" | "slow" | "normal" | "fast";

export type LiquidGlassConfig = {
  style: LiquidGlassStyleMode;
  dropletStyle: LiquidGlassDropletStyle;
  centerGlow: number;
  blurRadius: number;
  refraction: boolean;
  refractionStrength: number;
  lensMirror: number;
  dispersion: number;
  rimStrength: number;
  ringPixels: number;
  saturation: number;
  lift: number;
  gain: number;
  fresnelAmount: number;
  tintMode: LiquidGlassTintMode;
  tintOpacity: number;
  barHeight: 56 | 62 | 68;
  iconSize: number;
  labelFontSize: number;
  cornerRadius: 16 | 24 | 999;
  /** Selected tab pill roundness, 0 (square) .. 100 (full capsule). */
  selectionRadius: number;
  /** Tab selection slide transition duration in ms (150 = fast .. 1200 = very slow). */
  transitionDurationMs: number;
  ambientGlow: boolean;
  activeIconMode: LiquidGlassActiveIconMode;
};

export const DEFAULT_LIQUID_GLASS_CONFIG: LiquidGlassConfig = {
  style: "clear",
  dropletStyle: "theme-white",
  centerGlow: 0.65,
  blurRadius: 6,
  refraction: true,
  refractionStrength: 0.32,
  lensMirror: 1.0,
  dispersion: 0.012,
  rimStrength: 0.34,
  ringPixels: 1.4,
  saturation: 1.45,
  lift: 0.08,
  gain: 1.12,
  fresnelAmount: 0.32,
  tintMode: "none",
  tintOpacity: 0.08,
  barHeight: 62,
  iconSize: 21,
  labelFontSize: 10.5,
  cornerRadius: 999,
  selectionRadius: 100,
  transitionDurationMs: 550,
  ambientGlow: true,
  activeIconMode: "white"
};

export const LIQUID_GLASS_PRESETS: Array<{
  key: string;
  label: string;
  config: LiquidGlassConfig;
}> = [
  {
    key: "ios-crystal",
    label: "iOS Kristal",
    config: { ...DEFAULT_LIQUID_GLASS_CONFIG }
  },
  {
    key: "theme-glow",
    label: "Tema Camı",
    config: {
      ...DEFAULT_LIQUID_GLASS_CONFIG,
      style: "clear",
      dropletStyle: "theme-white",
      centerGlow: 0.8,
      blurRadius: 8,
      tintMode: "theme",
      tintOpacity: 0.16,
      saturation: 1.6,
      lift: 0.1,
      gain: 1.18,
      rimStrength: 0.42,
      ringPixels: 1.5,
      ambientGlow: true
    }
  },
  {
    key: "frosted-lux",
    label: "Buzlu Lüks",
    config: {
      ...DEFAULT_LIQUID_GLASS_CONFIG,
      style: "regular",
      dropletStyle: "pure-white",
      centerGlow: 0.55,
      blurRadius: 12,
      refractionStrength: 0.24,
      lensMirror: 0.5,
      dispersion: 0.006,
      tintMode: "dark",
      tintOpacity: 0.18,
      saturation: 1.35,
      lift: 0.06,
      gain: 1.05,
      rimStrength: 0.24,
      ringPixels: 1.2,
      ambientGlow: true
    }
  },
  {
    key: "prism-pro",
    label: "Prizma Pro",
    config: {
      ...DEFAULT_LIQUID_GLASS_CONFIG,
      style: "clear",
      dropletStyle: "theme-white",
      centerGlow: 0.7,
      blurRadius: 4,
      refractionStrength: 0.48,
      lensMirror: 1.0,
      dispersion: 0.024,
      rimStrength: 0.56,
      ringPixels: 2.0,
      saturation: 1.8,
      lift: 0.12,
      gain: 1.25,
      fresnelAmount: 0.52,
      tintMode: "none",
      tintOpacity: 0,
      ambientGlow: true
    }
  }
];

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  if (typeof v !== "number" || !Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

export function sanitizeLiquidGlassConfig(raw: unknown): LiquidGlassConfig {
  const src = raw && typeof raw === "object" ? (raw as Partial<LiquidGlassConfig>) : {};
  const rawRim = clampNum(src.rimStrength, 0.1, 1.8, DEFAULT_LIQUID_GLASS_CONFIG.rimStrength);
  // Migrate older uncalibrated rimStrength (> 0.75) down into smooth continuous range
  const normalizedRim = rawRim > 0.75 ? Number((rawRim * 0.4).toFixed(2)) : rawRim;
  return {
    style:
      src.style === "regular" || src.style === "clear" || src.style === "prominent"
        ? src.style
        : DEFAULT_LIQUID_GLASS_CONFIG.style,
    dropletStyle:
      src.dropletStyle === "theme-white" ||
      src.dropletStyle === "pure-white" ||
      src.dropletStyle === "clear"
        ? src.dropletStyle
        : DEFAULT_LIQUID_GLASS_CONFIG.dropletStyle,
    centerGlow: clampNum(src.centerGlow, 0, 1, DEFAULT_LIQUID_GLASS_CONFIG.centerGlow),
    blurRadius: clampNum(src.blurRadius, 0, 20, DEFAULT_LIQUID_GLASS_CONFIG.blurRadius),
    refraction: typeof src.refraction === "boolean" ? src.refraction : DEFAULT_LIQUID_GLASS_CONFIG.refraction,
    refractionStrength: clampNum(
      src.refractionStrength,
      0.12,
      0.6,
      DEFAULT_LIQUID_GLASS_CONFIG.refractionStrength
    ),
    lensMirror: clampNum(src.lensMirror, 0, 1, DEFAULT_LIQUID_GLASS_CONFIG.lensMirror),
    dispersion: clampNum(src.dispersion, 0, 0.03, DEFAULT_LIQUID_GLASS_CONFIG.dispersion),
    rimStrength: normalizedRim,
    ringPixels: clampNum(src.ringPixels, 0.9, 2.8, DEFAULT_LIQUID_GLASS_CONFIG.ringPixels),
    saturation: clampNum(src.saturation, 0.6, 2.2, DEFAULT_LIQUID_GLASS_CONFIG.saturation),
    lift: clampNum(src.lift, 0, 0.24, DEFAULT_LIQUID_GLASS_CONFIG.lift),
    gain: clampNum(src.gain, 0.85, 1.5, DEFAULT_LIQUID_GLASS_CONFIG.gain),
    fresnelAmount: clampNum(src.fresnelAmount, 0.05, 0.7, DEFAULT_LIQUID_GLASS_CONFIG.fresnelAmount),
    tintMode:
      src.tintMode === "none" ||
      src.tintMode === "dark" ||
      src.tintMode === "theme" ||
      src.tintMode === "light"
        ? src.tintMode
        : DEFAULT_LIQUID_GLASS_CONFIG.tintMode,
    tintOpacity: clampNum(src.tintOpacity, 0, 0.55, DEFAULT_LIQUID_GLASS_CONFIG.tintOpacity),
    barHeight:
      src.barHeight === 56 || src.barHeight === 62 || src.barHeight === 68
        ? src.barHeight
        : DEFAULT_LIQUID_GLASS_CONFIG.barHeight,
    iconSize: clampNum(src.iconSize, 16, 26, DEFAULT_LIQUID_GLASS_CONFIG.iconSize),
    labelFontSize: clampNum(
      src.labelFontSize,
      8.5,
      13,
      DEFAULT_LIQUID_GLASS_CONFIG.labelFontSize
    ),
    cornerRadius:
      src.cornerRadius === 16 || src.cornerRadius === 24 || src.cornerRadius === 999
        ? src.cornerRadius
        : DEFAULT_LIQUID_GLASS_CONFIG.cornerRadius,
    selectionRadius: clampNum(
      src.selectionRadius,
      0,
      100,
      DEFAULT_LIQUID_GLASS_CONFIG.selectionRadius
    ),
    transitionDurationMs: clampNum(
      src.transitionDurationMs,
      150,
      1200,
      DEFAULT_LIQUID_GLASS_CONFIG.transitionDurationMs
    ),
    ambientGlow:
      typeof src.ambientGlow === "boolean"
        ? src.ambientGlow
        : DEFAULT_LIQUID_GLASS_CONFIG.ambientGlow,
    activeIconMode:
      src.activeIconMode === "white" || src.activeIconMode === "theme"
        ? src.activeIconMode
        : DEFAULT_LIQUID_GLASS_CONFIG.activeIconMode
  };
}

export type AppSettings = {
  autoLandscapePlayer: boolean;
  autoPlayFirstChannel: boolean;
  autoSourceSwitch: boolean;
  autoSourceSwitchTimeoutSeconds: AutoSourceSwitchTimeoutSeconds;
  liveFailoverEnabled: boolean;
  liveFailoverTimeoutSeconds: LiveFailoverTimeoutSeconds;
  autoResolveLogos: boolean;
  autoCheckUpdates: boolean;
  unifiedSearchEnabled: boolean;
  catalogCacheEnabled: boolean;
  detailPreviewEnabled: boolean;
  preferredVideoLang: PreferredVideoLang;
  preferredSubtitleLang: string;
  hudTimeoutSeconds: 3 | 4 | 6;
  bufferDurationSeconds: 10 | 20 | 30 | 60;
  themeColor: ThemePresetKey;
  liquidGlassEnabled: boolean;
  liquidGlassConfig: LiquidGlassConfig;
  tvFocusScale: TvFocusScaleSetting;
  tvFocusSpeed: TvFocusSpeedSetting;
  tvScrollSpeed: TvScrollSpeedSetting;
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  autoLandscapePlayer: true,
  autoPlayFirstChannel: true,
  autoSourceSwitch: true,
  autoSourceSwitchTimeoutSeconds: 10,
  liveFailoverEnabled: true,
  liveFailoverTimeoutSeconds: 10,
  autoResolveLogos: true,
  autoCheckUpdates: true,
  unifiedSearchEnabled: true,
  catalogCacheEnabled: true,
  detailPreviewEnabled: false,
  preferredVideoLang: "tr",
  preferredSubtitleLang: "",
  hudTimeoutSeconds: 4,
  bufferDurationSeconds: 20,
  themeColor: "obsidian-crimson",
  liquidGlassEnabled: true,
  liquidGlassConfig: { ...DEFAULT_LIQUID_GLASS_CONFIG },
  tvFocusScale: "auto",
  tvFocusSpeed: "auto",
  tvScrollSpeed: "very-slow"
};

function migrateThemeKey(raw: unknown): ThemePresetKey {
  switch (raw) {
    case "obsidian-crimson":
    case "carbon-platinum":
    case "midnight-cobalt":
    case "noir-emerald":
    case "noir-gold":
      return raw;
    case "netflix-crimson":
    case "crimson-flare":
    case "crimson":
      return "obsidian-crimson";
    case "cyber-violet":
    case "violet":
    case "liquid-glass":
      return "carbon-platinum";
    case "neon-night":
    case "cobalt":
      return "midnight-cobalt";
    case "emerald-pulse":
    case "emerald":
      return "noir-emerald";
    case "sapphire-ice":
      return "noir-gold";
    default:
      return DEFAULT_APP_SETTINGS.themeColor;
  }
}

export async function loadAppSettings(): Promise<AppSettings> {
  try {
    if (!SETTINGS_FILE.exists) {
      return DEFAULT_APP_SETTINGS;
    }
    const raw = await SETTINGS_FILE.text();
    const parsed = JSON.parse(raw) as Partial<AppSettings> & {
      autoLandscapeLiveTv?: boolean;
    };
    return {
      autoLandscapePlayer:
        typeof parsed.autoLandscapePlayer === "boolean"
          ? parsed.autoLandscapePlayer
          : typeof parsed.autoLandscapeLiveTv === "boolean"
            ? parsed.autoLandscapeLiveTv
            : DEFAULT_APP_SETTINGS.autoLandscapePlayer,
      autoPlayFirstChannel:
        typeof parsed.autoPlayFirstChannel === "boolean"
          ? parsed.autoPlayFirstChannel
          : DEFAULT_APP_SETTINGS.autoPlayFirstChannel,
      autoSourceSwitch:
        typeof parsed.autoSourceSwitch === "boolean"
          ? parsed.autoSourceSwitch
          : DEFAULT_APP_SETTINGS.autoSourceSwitch,
      autoSourceSwitchTimeoutSeconds:
        parsed.autoSourceSwitchTimeoutSeconds === 5 ||
        parsed.autoSourceSwitchTimeoutSeconds === 8 ||
        parsed.autoSourceSwitchTimeoutSeconds === 10 ||
        parsed.autoSourceSwitchTimeoutSeconds === 15 ||
        parsed.autoSourceSwitchTimeoutSeconds === 20 ||
        parsed.autoSourceSwitchTimeoutSeconds === 30
          ? parsed.autoSourceSwitchTimeoutSeconds
          : DEFAULT_APP_SETTINGS.autoSourceSwitchTimeoutSeconds,
      liveFailoverEnabled:
        typeof parsed.liveFailoverEnabled === "boolean"
          ? parsed.liveFailoverEnabled
          : DEFAULT_APP_SETTINGS.liveFailoverEnabled,
      liveFailoverTimeoutSeconds:
        parsed.liveFailoverTimeoutSeconds === 5 ||
        parsed.liveFailoverTimeoutSeconds === 10 ||
        parsed.liveFailoverTimeoutSeconds === 15 ||
        parsed.liveFailoverTimeoutSeconds === 20 ||
        parsed.liveFailoverTimeoutSeconds === 30
          ? parsed.liveFailoverTimeoutSeconds
          : DEFAULT_APP_SETTINGS.liveFailoverTimeoutSeconds,
      autoResolveLogos: true,
      autoCheckUpdates: true,
      unifiedSearchEnabled:
        typeof parsed.unifiedSearchEnabled === "boolean"
          ? parsed.unifiedSearchEnabled
          : DEFAULT_APP_SETTINGS.unifiedSearchEnabled,
      catalogCacheEnabled: true,
      detailPreviewEnabled:
        typeof parsed.detailPreviewEnabled === "boolean"
          ? parsed.detailPreviewEnabled
          : DEFAULT_APP_SETTINGS.detailPreviewEnabled,
      preferredVideoLang:
        parsed.preferredVideoLang === "all" ||
        parsed.preferredVideoLang === "tr" ||
        parsed.preferredVideoLang === "en"
          ? parsed.preferredVideoLang
          : DEFAULT_APP_SETTINGS.preferredVideoLang,
      preferredSubtitleLang:
        typeof parsed.preferredSubtitleLang === "string"
          ? parsed.preferredSubtitleLang
          : DEFAULT_APP_SETTINGS.preferredSubtitleLang,
      hudTimeoutSeconds:
        parsed.hudTimeoutSeconds === 3 ||
        parsed.hudTimeoutSeconds === 4 ||
        parsed.hudTimeoutSeconds === 6
          ? parsed.hudTimeoutSeconds
          : DEFAULT_APP_SETTINGS.hudTimeoutSeconds,
      bufferDurationSeconds:
        parsed.bufferDurationSeconds === 10 ||
        parsed.bufferDurationSeconds === 20 ||
        parsed.bufferDurationSeconds === 30 ||
        parsed.bufferDurationSeconds === 60
          ? parsed.bufferDurationSeconds
          : DEFAULT_APP_SETTINGS.bufferDurationSeconds,
      themeColor: migrateThemeKey(parsed.themeColor),
      liquidGlassEnabled:
        typeof parsed.liquidGlassEnabled === "boolean"
          ? parsed.liquidGlassEnabled
          : DEFAULT_APP_SETTINGS.liquidGlassEnabled,
      liquidGlassConfig: sanitizeLiquidGlassConfig(parsed.liquidGlassConfig),
      tvFocusScale:
        parsed.tvFocusScale === "auto" ||
        parsed.tvFocusScale === 0 ||
        parsed.tvFocusScale === 5 ||
        parsed.tvFocusScale === 8 ||
        parsed.tvFocusScale === 10 ||
        parsed.tvFocusScale === 12 ||
        parsed.tvFocusScale === 15
          ? parsed.tvFocusScale
          : DEFAULT_APP_SETTINGS.tvFocusScale,
      tvFocusSpeed:
        parsed.tvFocusSpeed === "auto" ||
        parsed.tvFocusSpeed === "very-slow" ||
        parsed.tvFocusSpeed === "slow" ||
        parsed.tvFocusSpeed === "normal" ||
        parsed.tvFocusSpeed === "fast"
          ? parsed.tvFocusSpeed
          : DEFAULT_APP_SETTINGS.tvFocusSpeed,
      tvScrollSpeed:
        parsed.tvScrollSpeed === "very-slow" ||
        parsed.tvScrollSpeed === "slow" ||
        parsed.tvScrollSpeed === "normal" ||
        parsed.tvScrollSpeed === "fast"
          ? parsed.tvScrollSpeed
          : DEFAULT_APP_SETTINGS.tvScrollSpeed
    };
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

export async function saveAppSettings(settings: AppSettings): Promise<void> {
  await SETTINGS_FILE.write(JSON.stringify(settings));
}
