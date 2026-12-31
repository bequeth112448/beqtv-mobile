import { File as ExpoFile, Paths } from "expo-file-system";
import type { ThemePresetKey } from "./theme";

const SETTINGS_FILE = new ExpoFile(Paths.document, "beqtv-settings.json");

export type PreferredVideoLang = "all" | "tr" | "en";
export type LiveFailoverTimeoutSeconds = 5 | 10 | 15 | 20 | 30;
export type AutoSourceSwitchTimeoutSeconds = 5 | 8 | 10 | 15 | 20 | 30;
export type LiquidGlassStyleMode = "regular" | "clear";
export type LiquidGlassDropletStyle = "theme-white" | "pure-white" | "clear";
export type LiquidGlassActiveIconMode = "white" | "theme";

export type LiquidGlassConfig = {
  style: LiquidGlassStyleMode;
  dropletStyle: LiquidGlassDropletStyle;
  centerGlow: number;
  blurRadius: number;
  refraction: boolean;
  refractionStrength: number;
  dispersion: number;
  rimStrength: number;
  tintOpacity: number;
  activeIconMode: LiquidGlassActiveIconMode;
};

export const DEFAULT_LIQUID_GLASS_CONFIG: LiquidGlassConfig = {
  style: "clear",
  dropletStyle: "theme-white",
  centerGlow: 0.6,
  blurRadius: 6,
  refraction: true,
  refractionStrength: 0.32,
  dispersion: 0.01,
  rimStrength: 0.95,
  tintOpacity: 0.08,
  activeIconMode: "white"
};

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  if (typeof v !== "number" || !Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

export function sanitizeLiquidGlassConfig(raw: unknown): LiquidGlassConfig {
  const src = raw && typeof raw === "object" ? (raw as Partial<LiquidGlassConfig>) : {};
  return {
    style: src.style === "regular" || src.style === "clear" ? src.style : DEFAULT_LIQUID_GLASS_CONFIG.style,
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
    dispersion: clampNum(src.dispersion, 0, 0.03, DEFAULT_LIQUID_GLASS_CONFIG.dispersion),
    rimStrength: clampNum(src.rimStrength, 0.2, 1.8, DEFAULT_LIQUID_GLASS_CONFIG.rimStrength),
    tintOpacity: clampNum(src.tintOpacity, 0, 0.55, DEFAULT_LIQUID_GLASS_CONFIG.tintOpacity),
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
  liquidGlassConfig: { ...DEFAULT_LIQUID_GLASS_CONFIG }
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
      liquidGlassConfig: sanitizeLiquidGlassConfig(parsed.liquidGlassConfig)
    };
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

export async function saveAppSettings(settings: AppSettings): Promise<void> {
  await SETTINGS_FILE.write(JSON.stringify(settings));
}
