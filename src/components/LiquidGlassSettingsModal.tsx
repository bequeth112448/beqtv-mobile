import React, { type ComponentRef, useRef, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
  useWindowDimensions
} from "react-native";
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { CloseIcon, RefreshIcon, SettingsGearIcon } from "./PlayerIcons";
import {
  BottomGlassAmbientGlow,
  MobileGlassTabBar,
  type MobileGlassTab
} from "./MobileGlassTabBar";
import { SafeLiquidGlassBackdrop } from "./SafeLiquidGlass";
import {
  DEFAULT_LIQUID_GLASS_CONFIG,
  LIQUID_GLASS_PRESETS,
  type LiquidGlassActiveIconMode,
  type LiquidGlassConfig,
  type LiquidGlassDropletStyle,
  type LiquidGlassStyleMode,
  type LiquidGlassTintMode
} from "../settingsStorage";
import { COLORS, RADII, useTheme } from "../theme";

type LiquidGlassSettingsModalProps = {
  visible: boolean;
  config: LiquidGlassConfig;
  onChange: (next: LiquidGlassConfig) => void;
  onClose: () => void;
};

type StepperProps = {
  label: string;
  sub?: string;
  valueLabel: string;
  progress: number;
  onDecrement: () => void;
  onIncrement: () => void;
  accent: string;
  borderColor: string;
  cardBg: string;
};

function SectionHeader({ title, accent }: { title: string; accent: string }) {
  return (
    <View style={styles.sectionHeader}>
      <View style={[styles.sectionDot, { backgroundColor: accent }]} />
      <Text style={[styles.sectionTitle, { color: accent }]}>{title}</Text>
    </View>
  );
}

function StepperRow({
  label,
  sub,
  valueLabel,
  progress,
  onDecrement,
  onIncrement,
  accent,
  borderColor,
  cardBg
}: StepperProps) {
  const clamped = Math.max(0, Math.min(1, progress));
  return (
    <View style={[styles.controlBlock, { borderBottomColor: borderColor }]}>
      <View style={styles.controlHeader}>
        <View style={{ flex: 1, paddingRight: 8 }}>
          <Text style={styles.controlLabel}>{label}</Text>
          {sub ? <Text style={styles.controlSub}>{sub}</Text> : null}
        </View>
        <Text style={[styles.valueBadge, { color: accent }]}>{valueLabel}</Text>
      </View>
      <View style={styles.stepperRow}>
        <Pressable
          onPress={onDecrement}
          style={({ pressed }) => [
            styles.stepBtn,
            { backgroundColor: cardBg, borderColor },
            pressed && { opacity: 0.7 }
          ]}
        >
          <Text style={styles.stepBtnText}>−</Text>
        </Pressable>
        <View style={[styles.trackOuter, { backgroundColor: cardBg, borderColor }]}>
          <View
            style={[
              styles.trackFill,
              { width: `${Math.round(clamped * 100)}%`, backgroundColor: accent }
            ]}
          />
        </View>
        <Pressable
          onPress={onIncrement}
          style={({ pressed }) => [
            styles.stepBtn,
            { backgroundColor: cardBg, borderColor },
            pressed && { opacity: 0.7 }
          ]}
        >
          <Text style={styles.stepBtnText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

type ChoiceChipProps<T extends string | number> = {
  label: string;
  sub?: string;
  value: T;
  options: Array<{ label: string; value: T }>;
  onSelect: (value: T) => void;
  accent: string;
  activeBg: string;
  accentBorder: string;
  borderColor: string;
  cardBg: string;
};

function ChoiceRow<T extends string | number>({
  label,
  sub,
  value,
  options,
  onSelect,
  accent,
  activeBg,
  accentBorder,
  borderColor,
  cardBg
}: ChoiceChipProps<T>) {
  return (
    <View style={[styles.controlBlock, { borderBottomColor: borderColor }]}>
      <Text style={styles.controlLabel}>{label}</Text>
      {sub ? <Text style={styles.controlSub}>{sub}</Text> : null}
      <View style={styles.chipsWrap}>
        {options.map(opt => {
          const active = opt.value === value;
          return (
            <Pressable
              key={String(opt.value)}
              onPress={() => onSelect(opt.value)}
              style={[
                styles.choiceChip,
                {
                  backgroundColor: active ? activeBg : cardBg,
                  borderColor: active ? accentBorder : borderColor
                }
              ]}
            >
              <Text
                style={[
                  styles.choiceChipText,
                  { color: active ? accent : COLORS.textSecondary },
                  active && { fontWeight: "800" }
                ]}
              >
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export const LiquidGlassSettingsModal = React.memo(function LiquidGlassSettingsModal({
  visible,
  config,
  onChange,
  onClose
}: LiquidGlassSettingsModalProps) {
  const theme = useTheme();
  const { width, height } = useWindowDimensions();
  const [previewTab, setPreviewTab] = useState<MobileGlassTab>("discover");
  const [previewScene, setPreviewScene] = useState<"posters" | "dark">("posters");
  const previewBlurRef = useRef<ComponentRef<typeof View>>(null);

  const modalWidth = Math.min(468, width - 20);
  const previewBarWidth = Math.max(250, modalWidth - 32);

  const patch = (partial: Partial<LiquidGlassConfig>) => {
    onChange({ ...config, ...partial });
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            {
              width: modalWidth,
              maxHeight: Math.min(760, height - 38),
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.borderTint
            }
          ]}
        >
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: theme.borderTint }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <SettingsGearIcon size={18} color={theme.accent} />
              <Text style={styles.title}>Liquid Glass Stüdyosu</Text>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              style={[styles.closeBtn, { backgroundColor: theme.card, borderColor: theme.borderTint }]}
            >
              <CloseIcon size={16} color={COLORS.textSecondary} />
            </Pressable>
          </View>

          {/* Pinned 1:1 Live Interactive Preview Stage */}
          <View style={[styles.previewOuter, { borderBottomColor: theme.borderTint }]}>
            <View style={[styles.previewStage, { borderColor: theme.borderTint, height: Math.max(120, config.barHeight + 58) }]}>
              <SafeLiquidGlassBackdrop
                sourceName="glass-preview"
                enabled={visible}
                blurTargetRef={previewBlurRef}
                style={[styles.previewCanvas, { backgroundColor: theme.background }]}
              >
                {previewScene === "posters" ? (
                  <Svg
                    width="100%"
                    height="100%"
                    viewBox="0 0 360 124"
                    preserveAspectRatio="none"
                    style={StyleSheet.absoluteFill}
                  >
                    <Defs>
                      <LinearGradient id="lgp-bg" x1="0" y1="0" x2="1" y2="1">
                        <Stop offset="0%" stopColor="#090D16" />
                        <Stop offset="38%" stopColor={theme.accent} stopOpacity="0.58" />
                        <Stop offset="72%" stopColor="#1D4ED8" stopOpacity="0.55" />
                        <Stop offset="100%" stopColor="#059669" stopOpacity="0.50" />
                      </LinearGradient>
                      <LinearGradient id="lgp-card1" x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0%" stopColor="#F59E0B" />
                        <Stop offset="100%" stopColor="#B91C1C" />
                      </LinearGradient>
                      <LinearGradient id="lgp-card2" x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0%" stopColor="#38BDF8" />
                        <Stop offset="100%" stopColor="#4F46E5" />
                      </LinearGradient>
                      <LinearGradient id="lgp-card3" x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0%" stopColor="#34D399" />
                        <Stop offset="100%" stopColor="#0F766E" />
                      </LinearGradient>
                      <LinearGradient id="lgp-card4" x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0%" stopColor="#F472B6" />
                        <Stop offset="100%" stopColor="#7C3AED" />
                      </LinearGradient>
                    </Defs>
                    <Rect x="0" y="0" width="360" height="124" fill="url(#lgp-bg)" />
                    <Circle cx="52" cy="30" r="46" fill={theme.accent} fillOpacity="0.45" />
                    <Circle cx="305" cy="92" r="54" fill="#38BDF8" fillOpacity="0.35" />
                    <Rect x="14" y="20" width="72" height="90" rx="10" fill="url(#lgp-card1)" fillOpacity="0.92" />
                    <Rect x="98" y="20" width="72" height="90" rx="10" fill="url(#lgp-card2)" fillOpacity="0.92" />
                    <Rect x="182" y="20" width="72" height="90" rx="10" fill="url(#lgp-card3)" fillOpacity="0.92" />
                    <Rect x="266" y="20" width="78" height="90" rx="10" fill="url(#lgp-card4)" fillOpacity="0.92" />
                    <Rect x="24" y="78" width="52" height="6" rx="3" fill="#FFFFFF" fillOpacity="0.85" />
                    <Rect x="108" y="78" width="48" height="6" rx="3" fill="#FFFFFF" fillOpacity="0.85" />
                    <Rect x="192" y="78" width="54" height="6" rx="3" fill="#FFFFFF" fillOpacity="0.85" />
                    <Rect x="276" y="78" width="56" height="6" rx="3" fill="#FFFFFF" fillOpacity="0.85" />
                  </Svg>
                ) : (
                  <View style={{ flex: 1, backgroundColor: theme.background, padding: 14, justifyContent: "center" }}>
                    <View style={{ flexDirection: "row", gap: 8, opacity: 0.72 }}>
                      <View style={{ flex: 1, height: 42, borderRadius: 10, backgroundColor: theme.surfaceElevated, borderWidth: 1, borderColor: theme.borderTint }} />
                      <View style={{ flex: 1, height: 42, borderRadius: 10, backgroundColor: theme.card, borderWidth: 1, borderColor: theme.borderTint }} />
                    </View>
                  </View>
                )}

                {config.ambientGlow && (
                  <BottomGlassAmbientGlow visible={true} height={config.barHeight + 34} />
                )}

                <View style={styles.previewTopRow}>
                  <View style={styles.previewBadge}>
                    <Text style={styles.previewBadgeText}>CANLI 1:1 ÖNİZLEME</Text>
                  </View>
                  <View style={styles.sceneSwitch}>
                    <Pressable
                      onPress={() => setPreviewScene("posters")}
                      style={[
                        styles.sceneBtn,
                        previewScene === "posters" && { backgroundColor: theme.accent }
                      ]}
                    >
                      <Text
                        style={[
                          styles.sceneBtnText,
                          previewScene === "posters" && { color: theme.onAccent }
                        ]}
                      >
                        Afişler
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setPreviewScene("dark")}
                      style={[
                        styles.sceneBtn,
                        previewScene === "dark" && { backgroundColor: theme.accent }
                      ]}
                    >
                      <Text
                        style={[
                          styles.sceneBtnText,
                          previewScene === "dark" && { color: theme.onAccent }
                        ]}
                      >
                        Koyu
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </SafeLiquidGlassBackdrop>

              {/* Direct sibling live 6-tab Liquid Glass bar */}
              <View pointerEvents="box-none" style={styles.previewBarOverlay}>
                <MobileGlassTabBar
                  activeScreen={previewTab}
                  onSelectScreen={setPreviewTab}
                  blurTargetRef={previewBlurRef}
                  liquidGlassEnabled={true}
                  liquidGlassConfig={config}
                  backdropSourceName="glass-preview"
                  embeddedPreview={true}
                  previewWidth={previewBarWidth}
                />
              </View>
            </View>
          </View>

          {/* Scrollable Fine-Tuning Controls */}
          <ScrollView
            style={{ flexShrink: 1 }}
            contentContainerStyle={styles.controlsContent}
            showsVerticalScrollIndicator={false}
          >
            {/* 1-Tap Presets */}
            <SectionHeader title="HAZIR PROFİLLER" accent={theme.accent} />
            <View style={[styles.controlBlock, { borderBottomColor: theme.borderTint, paddingTop: 2 }]}>
              <View style={styles.chipsWrap}>
                {LIQUID_GLASS_PRESETS.map(preset => (
                  <Pressable
                    key={preset.key}
                    onPress={() => onChange({ ...preset.config })}
                    style={({ pressed }) => [
                      styles.presetChip,
                      {
                        backgroundColor: theme.card,
                        borderColor: theme.accentBorder
                      },
                      pressed && { opacity: 0.72 }
                    ]}
                  >
                    <Text style={[styles.presetChipText, { color: COLORS.text }]}>
                      {preset.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {/* Surface & Shape */}
            <SectionHeader title="YÜZEY & BOYUT" accent={theme.accent} />

            <ChoiceRow<LiquidGlassStyleMode>
              label="Cam Yüzey Stili"
              sub="Şeffaf: berrak cam • Buzlu: yumuşak mat • Belirgin: belirgin parlak cam"
              value={config.style}
              options={[
                { label: "Şeffaf", value: "clear" },
                { label: "Buzlu", value: "regular" },
                { label: "Belirgin", value: "prominent" }
              ]}
              onSelect={style => patch({ style })}
              accent={theme.accent}
              activeBg={theme.active}
              accentBorder={theme.accentBorder}
              borderColor={theme.borderTint}
              cardBg={theme.card}
            />

            <ChoiceRow<LiquidGlassTintMode>
              label="Cam Renk Tonu"
              sub="Barın genel cam gövdesine uygulanacak hafif renk katmanı"
              value={config.tintMode}
              options={[
                { label: "Şeffaf", value: "none" },
                { label: "Koyu", value: "dark" },
                { label: "Tema", value: "theme" },
                { label: "Buz", value: "light" }
              ]}
              onSelect={tintMode =>
                patch({
                  tintMode,
                  tintOpacity: tintMode === "none" ? 0 : Math.max(0.12, config.tintOpacity)
                })
              }
              accent={theme.accent}
              activeBg={theme.active}
              accentBorder={theme.accentBorder}
              borderColor={theme.borderTint}
              cardBg={theme.card}
            />

            {config.tintMode !== "none" && (
              <StepperRow
                label="Renk Tonu Yoğunluğu"
                valueLabel={`%${Math.round(config.tintOpacity * 100)}`}
                progress={config.tintOpacity / 0.5}
                onDecrement={() =>
                  patch({ tintOpacity: Math.max(0.05, Number((config.tintOpacity - 0.05).toFixed(2))) })
                }
                onIncrement={() =>
                  patch({ tintOpacity: Math.min(0.5, Number((config.tintOpacity + 0.05).toFixed(2))) })
                }
                accent={theme.accent}
                borderColor={theme.borderTint}
                cardBg={theme.card}
              />
            )}

            <ChoiceRow<56 | 62 | 68>
              label="Alt Bar Yüksekliği"
              value={config.barHeight}
              options={[
                { label: "Kompakt (56)", value: 56 },
                { label: "Standart (62)", value: 62 },
                { label: "Geniş (68)", value: 68 }
              ]}
              onSelect={barHeight => patch({ barHeight })}
              accent={theme.accent}
              activeBg={theme.active}
              accentBorder={theme.accentBorder}
              borderColor={theme.borderTint}
              cardBg={theme.card}
            />

            <StepperRow
              label="Logo / Simge Boyutu"
              sub="Alt bardaki sekme simgelerinin boyutu"
              valueLabel={`${Math.round(config.iconSize)} px`}
              progress={(config.iconSize - 16) / 10}
              onDecrement={() =>
                patch({ iconSize: Math.max(16, Math.round(config.iconSize) - 1) })
              }
              onIncrement={() =>
                patch({ iconSize: Math.min(26, Math.round(config.iconSize) + 1) })
              }
              accent={theme.accent}
              borderColor={theme.borderTint}
              cardBg={theme.card}
            />

            <StepperRow
              label="Yazı Boyutu"
              sub="Sekme isimlerinin font büyüklüğü"
              valueLabel={`${config.labelFontSize.toFixed(1)} pt`}
              progress={(config.labelFontSize - 8.5) / 4.5}
              onDecrement={() =>
                patch({
                  labelFontSize: Math.max(8.5, Number((config.labelFontSize - 0.5).toFixed(1)))
                })
              }
              onIncrement={() =>
                patch({
                  labelFontSize: Math.min(13, Number((config.labelFontSize + 0.5).toFixed(1)))
                })
              }
              accent={theme.accent}
              borderColor={theme.borderTint}
              cardBg={theme.card}
            />

            <StepperRow
              label="Seçili Kutu Yuvarlaklığı"
              sub="Alt barda seçili sekmenin köşe yuvarlaklığı (0 = köşeli, 100 = tam kapsül)"
              valueLabel={`%${Math.round(config.selectionRadius)}`}
              progress={config.selectionRadius / 100}
              onDecrement={() =>
                patch({ selectionRadius: Math.max(0, Math.round(config.selectionRadius / 10) * 10 - 10) })
              }
              onIncrement={() =>
                patch({ selectionRadius: Math.min(100, Math.round(config.selectionRadius / 10) * 10 + 10) })
              }
              accent={theme.accent}
              borderColor={theme.borderTint}
              cardBg={theme.card}
            />

            <StepperRow
              label="Geçiş Hızı"
              sub="Alt barda seçili sekmenin kayma süresi (düşük = hızlı, yüksek = yavaş)"
              valueLabel={`${Math.round(config.transitionDurationMs)} ms`}
              progress={(config.transitionDurationMs - 150) / (1200 - 150)}
              onDecrement={() =>
                patch({
                  transitionDurationMs: Math.max(
                    150,
                    Math.round(config.transitionDurationMs / 50) * 50 - 50
                  )
                })
              }
              onIncrement={() =>
                patch({
                  transitionDurationMs: Math.min(
                    1200,
                    Math.round(config.transitionDurationMs / 50) * 50 + 50
                  )
                })
              }
              accent={theme.accent}
              borderColor={theme.borderTint}
              cardBg={theme.card}
            />

            <ChoiceRow<16 | 24 | 999>
              label="Köşe Yuvarlaklığı"
              value={config.cornerRadius}
              options={[
                { label: "Kapsül", value: 999 },
                { label: "Yumuşak", value: 24 },
                { label: "Modern", value: 16 }
              ]}
              onSelect={cornerRadius => patch({ cornerRadius })}
              accent={theme.accent}
              activeBg={theme.active}
              accentBorder={theme.accentBorder}
              borderColor={theme.borderTint}
              cardBg={theme.card}
            />

            <View style={[styles.controlBlock, { borderBottomColor: theme.borderTint }]}>
              <View style={styles.switchRow}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={styles.controlLabel}>Alt Ortam Işığı</Text>
                  <Text style={styles.controlSub}>
                    Koyu sayfalarda alt barın arkasında tema ışığı oluşturup önizlemedeki canlı kırılmayı korur
                  </Text>
                </View>
                <Switch
                  value={config.ambientGlow}
                  onValueChange={ambientGlow => patch({ ambientGlow })}
                  trackColor={{ false: "#334155", true: theme.accentSoft }}
                  thumbColor={config.ambientGlow ? theme.accent : "#CBD5E1"}
                />
              </View>
            </View>

            {/* Selected Droplet */}
            <SectionHeader title="SEÇİLİ SEKME CAMI" accent={theme.accent} />

            <ChoiceRow<LiquidGlassDropletStyle>
              label="Seçili Cam Çekirdeği"
              sub="Seçili sekmedeki saydam camın merkez parıltısı"
              value={config.dropletStyle}
              options={[
                { label: "Tema + Beyaz", value: "theme-white" },
                { label: "Saf Beyaz", value: "pure-white" },
                { label: "Saf Şeffaf", value: "clear" }
              ]}
              onSelect={dropletStyle => patch({ dropletStyle })}
              accent={theme.accent}
              activeBg={theme.active}
              accentBorder={theme.accentBorder}
              borderColor={theme.borderTint}
              cardBg={theme.card}
            />

            {config.dropletStyle !== "clear" && (
              <StepperRow
                label="Seçili Merkez Parlaklığı"
                sub="Beyaz + tema renkli şeffaf çekirdek yoğunluğu"
                valueLabel={`%${Math.round(config.centerGlow * 100)}`}
                progress={config.centerGlow}
                onDecrement={() =>
                  patch({ centerGlow: Math.max(0.1, Number((config.centerGlow - 0.1).toFixed(2))) })
                }
                onIncrement={() =>
                  patch({ centerGlow: Math.min(1, Number((config.centerGlow + 0.1).toFixed(2))) })
                }
                accent={theme.accent}
                borderColor={theme.borderTint}
                cardBg={theme.card}
              />
            )}

            <ChoiceRow<LiquidGlassActiveIconMode>
              label="Seçili Simge & Yazı Rengi"
              value={config.activeIconMode}
              options={[
                { label: "Beyaz", value: "white" },
                { label: "Tema Rengi", value: "theme" }
              ]}
              onSelect={activeIconMode => patch({ activeIconMode })}
              accent={theme.accent}
              activeBg={theme.active}
              accentBorder={theme.accentBorder}
              borderColor={theme.borderTint}
              cardBg={theme.card}
            />

            {/* Optical AGSL Effects */}
            <SectionHeader title="OPTİK & IŞIK (AGSL GPU)" accent={theme.accent} />

            <StepperRow
              label="Bulanıklık (Blur)"
              sub="Arka planın cam altında ne kadar bulanıklaşacağı"
              valueLabel={`${Math.round(config.blurRadius)} px`}
              progress={config.blurRadius / 20}
              onDecrement={() => patch({ blurRadius: Math.max(0, config.blurRadius - 2) })}
              onIncrement={() => patch({ blurRadius: Math.min(20, config.blurRadius + 2) })}
              accent={theme.accent}
              borderColor={theme.borderTint}
              cardBg={theme.card}
            />

            <View style={[styles.controlBlock, { borderBottomColor: theme.borderTint }]}>
              <View style={styles.switchRow}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={styles.controlLabel}>Optik Işık Kırılması</Text>
                  <Text style={styles.controlSub}>
                    Android 13+ GPU AGSL lens bükülmesi efekti
                  </Text>
                </View>
                <Switch
                  value={config.refraction}
                  onValueChange={refraction => patch({ refraction })}
                  trackColor={{ false: "#334155", true: theme.accentSoft }}
                  thumbColor={config.refraction ? theme.accent : "#CBD5E1"}
                />
              </View>
            </View>

            {config.refraction && (
              <>
                <ChoiceRow<number>
                  label="Kırılma Şiddeti"
                  value={
                    config.refractionStrength <= 0.24
                      ? 0.18
                      : config.refractionStrength >= 0.42
                        ? 0.48
                        : 0.32
                  }
                  options={[
                    { label: "Hafif", value: 0.18 },
                    { label: "Orta", value: 0.32 },
                    { label: "Güçlü", value: 0.48 }
                  ]}
                  onSelect={refractionStrength => patch({ refractionStrength })}
                  accent={theme.accent}
                  activeBg={theme.active}
                  accentBorder={theme.accentBorder}
                  borderColor={theme.borderTint}
                  cardBg={theme.card}
                />

                <ChoiceRow<number>
                  label="Kenar Aynası (iOS Yansıma)"
                  sub="Camın üst ve alt kenarındaki iOS ayna bükülmesi"
                  value={
                    config.lensMirror <= 0.2
                      ? 0
                      : config.lensMirror >= 0.8
                        ? 1
                        : 0.5
                  }
                  options={[
                    { label: "Kapalı", value: 0 },
                    { label: "Orta", value: 0.5 },
                    { label: "iOS Tam", value: 1 }
                  ]}
                  onSelect={lensMirror => patch({ lensMirror })}
                  accent={theme.accent}
                  activeBg={theme.active}
                  accentBorder={theme.accentBorder}
                  borderColor={theme.borderTint}
                  cardBg={theme.card}
                />

                <ChoiceRow<number>
                  label="Renk Saçılımı (RGB Prizma)"
                  sub="Cam kenarlarında kırmızı/mavi ışık kırılması"
                  value={
                    config.dispersion <= 0.002
                      ? 0
                      : config.dispersion >= 0.017
                        ? 0.024
                        : 0.012
                  }
                  options={[
                    { label: "Kapalı", value: 0 },
                    { label: "Hafif", value: 0.012 },
                    { label: "Belirgin", value: 0.024 }
                  ]}
                  onSelect={dispersion => patch({ dispersion })}
                  accent={theme.accent}
                  activeBg={theme.active}
                  accentBorder={theme.accentBorder}
                  borderColor={theme.borderTint}
                  cardBg={theme.card}
                />
              </>
            )}

            <ChoiceRow<number>
              label="Kenar Işıltısı"
              value={
                config.rimStrength <= 0.25
                  ? 0.18
                  : config.rimStrength >= 0.46
                    ? 0.56
                    : 0.34
              }
              options={[
                { label: "İnce", value: 0.18 },
                { label: "Orta", value: 0.34 },
                { label: "Parlak", value: 0.56 }
              ]}
              onSelect={rimStrength => patch({ rimStrength })}
              accent={theme.accent}
              activeBg={theme.active}
              accentBorder={theme.accentBorder}
              borderColor={theme.borderTint}
              cardBg={theme.card}
            />

            <ChoiceRow<number>
              label="Kenar Çizgi Kalınlığı"
              value={
                config.ringPixels <= 1.15
                  ? 1.0
                  : config.ringPixels >= 1.8
                    ? 2.1
                    : 1.4
              }
              options={[
                { label: "İnce", value: 1.0 },
                { label: "Normal", value: 1.4 },
                { label: "Kalın", value: 2.1 }
              ]}
              onSelect={ringPixels => patch({ ringPixels })}
              accent={theme.accent}
              activeBg={theme.active}
              accentBorder={theme.accentBorder}
              borderColor={theme.borderTint}
              cardBg={theme.card}
            />

            <StepperRow
              label="Renk Canlılığı (Saturation)"
              sub="Cam arkasından geçen afiş ve tema renklerinin canlılığı"
              valueLabel={`%${Math.round(config.saturation * 100)}`}
              progress={(config.saturation - 0.6) / 1.6}
              onDecrement={() =>
                patch({ saturation: Math.max(0.6, Number((config.saturation - 0.2).toFixed(2))) })
              }
              onIncrement={() =>
                patch({ saturation: Math.min(2.2, Number((config.saturation + 0.2).toFixed(2))) })
              }
              accent={theme.accent}
              borderColor={theme.borderTint}
              cardBg={theme.card}
            />

            <StepperRow
              label="Cam İç Aydınlığı (Lift)"
              sub="Koyu ekranlarda camın iç parlaklığını dengeler"
              valueLabel={`%${Math.round(config.lift * 100)}`}
              progress={config.lift / 0.22}
              onDecrement={() =>
                patch({ lift: Math.max(0, Number((config.lift - 0.02).toFixed(2))) })
              }
              onIncrement={() =>
                patch({ lift: Math.min(0.22, Number((config.lift + 0.02).toFixed(2))) })
              }
              accent={theme.accent}
              borderColor={theme.borderTint}
              cardBg={theme.card}
            />

            <StepperRow
              label="Işık Kazancı (Gain)"
              sub="Cam arkasındaki parlak alanların ışık vurgusu"
              valueLabel={`%${Math.round(config.gain * 100)}`}
              progress={(config.gain - 0.85) / 0.6}
              onDecrement={() =>
                patch({ gain: Math.max(0.85, Number((config.gain - 0.08).toFixed(2))) })
              }
              onIncrement={() =>
                patch({ gain: Math.min(1.45, Number((config.gain + 0.08).toFixed(2))) })
              }
              accent={theme.accent}
              borderColor={theme.borderTint}
              cardBg={theme.card}
            />

            <ChoiceRow<number>
              label="Fresnel Cam Parlaması"
              sub="Cam kenar açısında oluşan optik parlaklık"
              value={
                config.fresnelAmount <= 0.22
                  ? 0.15
                  : config.fresnelAmount >= 0.48
                    ? 0.58
                    : 0.32
              }
              options={[
                { label: "Hafif", value: 0.15 },
                { label: "Orta", value: 0.32 },
                { label: "Güçlü", value: 0.58 }
              ]}
              onSelect={fresnelAmount => patch({ fresnelAmount })}
              accent={theme.accent}
              activeBg={theme.active}
              accentBorder={theme.accentBorder}
              borderColor={theme.borderTint}
              cardBg={theme.card}
            />
          </ScrollView>

          {/* Footer */}
          <View style={[styles.footer, { borderTopColor: theme.borderTint }]}>
            <Pressable
              onPress={() => onChange({ ...DEFAULT_LIQUID_GLASS_CONFIG })}
              style={[
                styles.resetBtn,
                { backgroundColor: theme.card, borderColor: theme.borderTint }
              ]}
            >
              <RefreshIcon size={14} color={COLORS.textSecondary} />
              <Text style={styles.resetBtnText}>Varsayılan</Text>
            </Pressable>
            <Pressable
              onPress={onClose}
              style={[styles.doneBtn, { backgroundColor: theme.accent }]}
            >
              <Text style={[styles.doneBtnText, { color: theme.onAccent }]}>Tamam</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(4, 6, 10, 0.78)",
    alignItems: "center",
    justifyContent: "center",
    padding: 10
  },
  sheet: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: "hidden"
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1
  },
  title: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800"
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  previewOuter: {
    padding: 10,
    borderBottomWidth: 1
  },
  previewStage: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
    position: "relative"
  },
  previewCanvas: {
    flex: 1
  },
  previewTopRow: {
    position: "absolute",
    top: 8,
    left: 10,
    right: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  previewBadge: {
    backgroundColor: "rgba(0, 0, 0, 0.46)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8
  },
  previewBadgeText: {
    color: "rgba(255, 255, 255, 0.88)",
    fontSize: 9.5,
    fontWeight: "800",
    letterSpacing: 0.4
  },
  sceneSwitch: {
    flexDirection: "row",
    backgroundColor: "rgba(0, 0, 0, 0.50)",
    borderRadius: 10,
    padding: 2,
    gap: 2
  },
  sceneBtn: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8
  },
  sceneBtnText: {
    color: "rgba(255, 255, 255, 0.82)",
    fontSize: 10,
    fontWeight: "700"
  },
  previewBarOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 10,
    alignItems: "center",
    justifyContent: "center"
  },
  controlsContent: {
    paddingHorizontal: 16,
    paddingBottom: 14
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 14,
    marginBottom: 4
  },
  sectionDot: {
    width: 6,
    height: 6,
    borderRadius: 3
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.8
  },
  controlBlock: {
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 7
  },
  controlHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  controlLabel: {
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: "700"
  },
  controlSub: {
    color: COLORS.muted,
    fontSize: 11.2,
    marginTop: 2
  },
  valueBadge: {
    fontSize: 13,
    fontWeight: "800"
  },
  chipsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7
  },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    borderWidth: 1
  },
  presetChipText: {
    fontSize: 12.5,
    fontWeight: "700"
  },
  choiceChip: {
    paddingHorizontal: 12,
    paddingVertical: 6.5,
    borderRadius: RADII.pill,
    borderWidth: 1
  },
  choiceChipText: {
    fontSize: 12.2,
    fontWeight: "600"
  },
  stepperRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  stepBtnText: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "800",
    lineHeight: 20
  },
  trackOuter: {
    flex: 1,
    height: 10,
    borderRadius: 5,
    borderWidth: 1,
    overflow: "hidden"
  },
  trackFill: {
    height: "100%",
    borderRadius: 5
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderTopWidth: 1,
    gap: 10
  },
  resetBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADII.pill,
    borderWidth: 1
  },
  resetBtnText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: "700"
  },
  doneBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: RADII.pill
  },
  doneBtnText: {
    fontSize: 14,
    fontWeight: "800"
  }
});
