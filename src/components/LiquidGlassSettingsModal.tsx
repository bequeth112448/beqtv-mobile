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
import { MobileGlassTabBar, type MobileGlassTab } from "./MobileGlassTabBar";
import { SafeLiquidGlassBackdrop } from "./SafeLiquidGlass";
import {
  DEFAULT_LIQUID_GLASS_CONFIG,
  type LiquidGlassActiveIconMode,
  type LiquidGlassConfig,
  type LiquidGlassDropletStyle,
  type LiquidGlassStyleMode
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
  const previewBlurRef = useRef<ComponentRef<typeof View>>(null);

  const modalWidth = Math.min(460, width - 24);
  const previewBarWidth = Math.max(240, modalWidth - 40);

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
              maxHeight: Math.min(720, height - 44),
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.borderTint
            }
          ]}
        >
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: theme.borderTint }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <SettingsGearIcon size={18} color={theme.accent} />
              <Text style={styles.title}>Liquid Glass Ayarları</Text>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              style={[styles.closeBtn, { backgroundColor: theme.card, borderColor: theme.borderTint }]}
            >
              <CloseIcon size={16} color={COLORS.textSecondary} />
            </Pressable>
          </View>

          {/* Pinned Live Interactive Preview Stage */}
          <View style={[styles.previewOuter, { borderBottomColor: theme.borderTint }]}>
            <View style={[styles.previewStage, { borderColor: theme.borderTint }]}>
              <SafeLiquidGlassBackdrop
                sourceName="glass-preview"
                enabled={visible}
                blurTargetRef={previewBlurRef}
                style={styles.previewCanvas}
              >
                {/* Colorful cinema cards & high-contrast patterns behind the glass so refraction/blur show vividly */}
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
                  <Rect x="14" y="18" width="72" height="92" rx="10" fill="url(#lgp-card1)" fillOpacity="0.92" />
                  <Rect x="98" y="18" width="72" height="92" rx="10" fill="url(#lgp-card2)" fillOpacity="0.92" />
                  <Rect x="182" y="18" width="72" height="92" rx="10" fill="url(#lgp-card3)" fillOpacity="0.92" />
                  <Rect x="266" y="18" width="78" height="92" rx="10" fill="url(#lgp-card4)" fillOpacity="0.92" />
                  <Rect x="24" y="76" width="52" height="6" rx="3" fill="#FFFFFF" fillOpacity="0.85" />
                  <Rect x="108" y="76" width="48" height="6" rx="3" fill="#FFFFFF" fillOpacity="0.85" />
                  <Rect x="192" y="76" width="54" height="6" rx="3" fill="#FFFFFF" fillOpacity="0.85" />
                  <Rect x="276" y="76" width="56" height="6" rx="3" fill="#FFFFFF" fillOpacity="0.85" />
                </Svg>
                <View style={styles.previewBadgeRow}>
                  <Text style={styles.previewBadgeText}>CANLI ÖNİZLEME • DOKUN / SÜRÜKLE</Text>
                </View>
              </SafeLiquidGlassBackdrop>

              {/* Direct sibling live Liquid Glass bar */}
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

          {/* Controls */}
          <ScrollView
            style={{ flexShrink: 1 }}
            contentContainerStyle={styles.controlsContent}
            showsVerticalScrollIndicator={false}
          >
            <ChoiceRow<LiquidGlassStyleMode>
              label="Cam Yüzey Stili"
              sub="Şeffaf daha berrak cam görünümü, Buzlu daha yumuşak mat etki verir"
              value={config.style}
              options={[
                { label: "Şeffaf", value: "clear" },
                { label: "Buzlu", value: "regular" }
              ]}
              onSelect={style => patch({ style })}
              accent={theme.accent}
              activeBg={theme.active}
              accentBorder={theme.accentBorder}
              borderColor={theme.borderTint}
              cardBg={theme.card}
            />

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
                  label="Renk Saçılımı (RGB Prizma)"
                  sub="Cam kenarlarında kırmızı/mavi ışık kırılması"
                  value={
                    config.dispersion <= 0.002
                      ? 0
                      : config.dispersion >= 0.016
                        ? 0.022
                        : 0.01
                  }
                  options={[
                    { label: "Kapalı", value: 0 },
                    { label: "Hafif", value: 0.01 },
                    { label: "Belirgin", value: 0.022 }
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
                config.rimStrength <= 0.65
                  ? 0.45
                  : config.rimStrength >= 1.2
                    ? 1.45
                    : 0.95
              }
              options={[
                { label: "İnce", value: 0.45 },
                { label: "Orta", value: 0.95 },
                { label: "Parlak", value: 1.45 }
              ]}
              onSelect={rimStrength => patch({ rimStrength })}
              accent={theme.accent}
              activeBg={theme.active}
              accentBorder={theme.accentBorder}
              borderColor={theme.borderTint}
              cardBg={theme.card}
            />

            <StepperRow
              label="Bar Karartma Tonu"
              sub="0% tamamen şeffaf, yüksek değerler daha koyu füme cam"
              valueLabel={`%${Math.round(config.tintOpacity * 100)}`}
              progress={config.tintOpacity / 0.5}
              onDecrement={() =>
                patch({ tintOpacity: Math.max(0, Number((config.tintOpacity - 0.05).toFixed(2))) })
              }
              onIncrement={() =>
                patch({ tintOpacity: Math.min(0.5, Number((config.tintOpacity + 0.05).toFixed(2))) })
              }
              accent={theme.accent}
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
    padding: 12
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
    paddingVertical: 13,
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
    padding: 12,
    borderBottomWidth: 1
  },
  previewStage: {
    height: 118,
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
    position: "relative"
  },
  previewCanvas: {
    flex: 1
  },
  previewBadgeRow: {
    position: "absolute",
    top: 8,
    left: 10,
    backgroundColor: "rgba(0, 0, 0, 0.42)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8
  },
  previewBadgeText: {
    color: "rgba(255, 255, 255, 0.86)",
    fontSize: 9.5,
    fontWeight: "800",
    letterSpacing: 0.4
  },
  previewBarOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 12,
    alignItems: "center",
    justifyContent: "center"
  },
  controlsContent: {
    paddingHorizontal: 16,
    paddingBottom: 12
  },
  controlBlock: {
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8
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
    fontSize: 11.5,
    marginTop: 2
  },
  valueBadge: {
    fontSize: 13,
    fontWeight: "800"
  },
  chipsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  choiceChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    borderWidth: 1
  },
  choiceChipText: {
    fontSize: 12.5,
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
    paddingVertical: 12,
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
