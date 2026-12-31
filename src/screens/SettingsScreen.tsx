import React, { useState } from "react";
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { AdminDevicePanel } from "../components/AdminDevicePanel";
import { FocusablePressable } from "../components/FocusablePressable";
import { LiquidGlassSettingsModal } from "../components/LiquidGlassSettingsModal";
import { ScreenBackdrop } from "../components/ScreenBackdrop";
import { CheckIcon, SettingsGearIcon } from "../components/PlayerIcons";
import { verifyAdminPin, type DeviceRegistry } from "../deviceAuthLogic";
import { clearAppErrorLogs, formatAppErrorLogText, getAppErrorLogs } from "../errorLog";
import { deletePersistedLogoCache } from "../logoCacheStorage";
import { clearLogoCache, getLogoCacheSize } from "../logoResolver";
import type { SavedPlaylist } from "../playlistStorage";
import type { AppSettings } from "../settingsStorage";
import { COLORS, RADII, THEME_PRESETS, type ThemePresetKey, useTheme } from "../theme";
import { useAppSafeInsets } from "../safeArea";
import { useTvScale } from "../tvScale";

type SettingsScreenProps = {
  isTvLayout: boolean;
  settings: AppSettings;
  playlists: SavedPlaylist[];
  sourceLabel: string;
  channelCount: number;
  repoCount: number;
  pluginCount: number;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onClearCloudStreamCache: () => void;
  catalogCacheStats?: { pluginCount: number; itemCount: number };
  onRefreshCatalogCache?: () => void;
  onClearCatalogCache?: () => void;
  onClearWatchHistory?: () => void;
  onTogglePlaylist: (playlistId: string) => void;
  onEditPlaylist: (playlist: SavedPlaylist) => void;
  onRemoveSinglePlaylist: (playlistId: string) => void;
  onOpenSourceModal: () => void;
  onRemovePlaylist: () => void;
  onGoToPlugins: () => void;
  updateAvailable?: boolean;
  isUpdating?: boolean;
  onCheckForUpdate?: () => Promise<string>;
  onApplyUpdate?: () => void;
  apkUpdateUrl?: string | null;
  apkUpdateVersion?: string;
  onDownloadApkUpdate?: () => void;
  deviceCode?: string;
  isAdminUnlocked?: boolean;
  deviceRegistry?: DeviceRegistry | null;
  onRefreshDeviceRegistry?: () => Promise<void>;
  onAdminUnlock?: () => void;
  onAdminLogout?: () => void;
  appVersion?: string;
  onUploadCloudSync?: (syncKey: string) => Promise<string>;
  onDownloadCloudSync?: (syncKey: string) => Promise<string>;
};

const SettingToggleRow = React.memo(function SettingToggleRow({
  label,
  sub,
  value,
  onToggle,
  labelStyle,
  subStyle,
  accent,
  accentSoft
}: {
  label: string;
  sub: string;
  value: boolean;
  onToggle: (next: boolean) => void;
  labelStyle?: object;
  subStyle?: object;
  accent: string;
  accentSoft: string;
}) {
  return (
    <FocusablePressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      disableFocusScale
      focusRadius={RADII.md}
      onPress={() => onToggle(!value)}
      style={styles.settingRow}
    >
      <View style={styles.settingCopy}>
        <Text style={[styles.settingLabel, labelStyle]}>{label}</Text>
        <Text style={[styles.settingSub, subStyle]}>{sub}</Text>
      </View>
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
        <Switch
          focusable={false}
          value={value}
          onValueChange={onToggle}
          trackColor={{ false: COLORS.card, true: accentSoft }}
          thumbColor={value ? accent : COLORS.muted}
        />
      </View>
    </FocusablePressable>
  );
});

export const SettingsScreen = React.memo(function SettingsScreen({
  isTvLayout,
  settings,
  playlists,
  sourceLabel,
  channelCount,
  repoCount,
  pluginCount,
  onUpdateSettings,
  onClearCloudStreamCache,
  catalogCacheStats,
  onRefreshCatalogCache,
  onClearCatalogCache,
  onClearWatchHistory,
  onTogglePlaylist,
  onEditPlaylist,
  onRemoveSinglePlaylist,
  onOpenSourceModal,
  onRemovePlaylist,
  onGoToPlugins,
  updateAvailable = false,
  isUpdating = false,
  onCheckForUpdate,
  onApplyUpdate,
  apkUpdateUrl,
  apkUpdateVersion,
  onDownloadApkUpdate,
  deviceCode = "",
  isAdminUnlocked = false,
  deviceRegistry,
  onRefreshDeviceRegistry,
  onAdminUnlock,
  onAdminLogout,
  appVersion = "1.6.0",
  onUploadCloudSync,
  onDownloadCloudSync
}: SettingsScreenProps) {
  const theme = useTheme();
  const tv = useTvScale(isTvLayout);
  const [cacheNotice, setCacheNotice] = useState("");
  const [updateNotice, setUpdateNotice] = useState("");
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [logoCount, setLogoCount] = useState(() => getLogoCacheSize());
  const [syncKeyInput, setSyncKeyInput] = useState(deviceCode || "");
  const [syncNotice, setSyncNotice] = useState("");
  const [syncBusy, setSyncBusy] = useState(false);
  const [showErrorLogs, setShowErrorLogs] = useState(false);
  const [errorLogTick, setErrorLogTick] = useState(0);
  const [adminPinVisible, setAdminPinVisible] = useState(false);
  const [adminPinInput, setAdminPinInput] = useState("");
  const [adminPinError, setAdminPinError] = useState("");
  const mountedRef = React.useRef(true);
  const didGrantInitialFocusRef = React.useRef(false);
  const scrollViewRef = React.useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const versionTapCountRef = React.useRef(0);
  const lastVersionTapAtRef = React.useRef(0);

  const [timeoutPickerKind, setTimeoutPickerKind] = useState<"none" | "vod" | "live">("none");
  const [cacheModalVisible, setCacheModalVisible] = useState(false);
  const [liquidGlassModalVisible, setLiquidGlassModalVisible] = useState(false);

  const handleVersionTap = () => {
    const now = Date.now();
    if (now - lastVersionTapAtRef.current > 2200) {
      versionTapCountRef.current = 0;
    }
    lastVersionTapAtRef.current = now;
    versionTapCountRef.current += 1;
    if (versionTapCountRef.current >= 5) {
      versionTapCountRef.current = 0;
      if (isAdminUnlocked) {
        scrollViewRef.current?.scrollTo({ y: 0, animated: true });
        return;
      }
      setAdminPinInput("");
      setAdminPinError("");
      setAdminPinVisible(true);
    }
  };

  const handleAdminPinSubmit = () => {
    if (verifyAdminPin(adminPinInput)) {
      setAdminPinVisible(false);
      setAdminPinInput("");
      setAdminPinError("");
      onAdminUnlock?.();
      setTimeout(() => {
        scrollViewRef.current?.scrollTo({ y: 0, animated: true });
      }, 150);
    } else {
      setAdminPinError("Yönetici şifresi hatalı.");
    }
  };

  React.useEffect(() => {
    mountedRef.current = true;
    setLogoCount(getLogoCacheSize());
    return () => {
      mountedRef.current = false;
    };
  }, []);

  async function handleManualUpdateCheck() {
    if (!onCheckForUpdate || checkingUpdate) return;
    setCheckingUpdate(true);
    setUpdateNotice("Kontrol ediliyor…");
    try {
      const msg = await onCheckForUpdate();
      if (mountedRef.current) setUpdateNotice(msg);
    } finally {
      if (mountedRef.current) setCheckingUpdate(false);
    }
  }

  function handleClearLogoCache() {
    clearLogoCache();
    void deletePersistedLogoCache();
    setLogoCount(0);
    setCacheNotice("Logo önbelleği temizlendi.");
  }

  function handleClearPluginsCache() {
    onClearCloudStreamCache();
    setCacheNotice("CloudStream repo ve eklenti önbelleği temizlendi.");
  }

  const cardTvStyle = isTvLayout
    ? { padding: tv.pad(16, 24), borderRadius: tv.dim(16, 18) }
    : undefined;
  const titleTvStyle = isTvLayout ? { fontSize: tv.font(15, 22) } : undefined;
  const descTvStyle = isTvLayout
    ? { fontSize: tv.font(12, 16), lineHeight: Math.round(tv.font(12, 16) * 1.42) }
    : undefined;
  const labelTvStyle = isTvLayout ? { fontSize: tv.font(13, 18) } : undefined;
  const subTvStyle = isTvLayout
    ? { fontSize: tv.font(11, 15), lineHeight: Math.round(tv.font(11, 15) * 1.42) }
    : undefined;
  const pillTvStyle = isTvLayout
    ? { paddingHorizontal: tv.pad(14, 20), paddingVertical: tv.pad(8, 12) }
    : undefined;
  const pillTextTvStyle = isTvLayout ? { fontSize: tv.font(12, 16) } : undefined;
  const btnTvStyle = isTvLayout
    ? { paddingHorizontal: tv.pad(14, 22), paddingVertical: tv.pad(10, 14) }
    : undefined;
  const btnTextTvStyle = isTvLayout ? { fontSize: tv.font(12, 16) } : undefined;
  const safeInsets = useAppSafeInsets(isTvLayout, false);

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <ScreenBackdrop />
      <ScrollView
        ref={scrollViewRef}
        style={styles.container}
        contentContainerStyle={[
          styles.content,
          !isTvLayout && { paddingBottom: 92 + safeInsets.bottom },
          isTvLayout && { maxWidth: 1280, paddingHorizontal: tv.pad(24, 48), paddingVertical: tv.pad(16, 26), gap: tv.pad(12, 16) }
        ]}
      >
        {isAdminUnlocked &&
          deviceRegistry &&
          onRefreshDeviceRegistry &&
          onAdminLogout && (
            <AdminDevicePanel
              isTvLayout={isTvLayout}
              deviceCode={deviceCode}
              registry={deviceRegistry}
              onRefreshRegistry={onRefreshDeviceRegistry}
              onAdminLogout={onAdminLogout}
            />
          )}

        {/* Renk Temaları */}
        <View
          style={[
            styles.card,
            cardTvStyle,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
          ]}
        >
        <Text style={[styles.cardTitle, titleTvStyle]}>Renk Teması</Text>
        <Text style={[styles.cardDesc, descTvStyle, { color: theme.textMuted }]}>
          Vurgu ve odak rengini seç
        </Text>
        <View style={[styles.pillRow, isTvLayout && { gap: tv.pad(8, 12) }]}>
          {(Object.keys(THEME_PRESETS) as ThemePresetKey[]).map((key, idx) => {
            const preset = THEME_PRESETS[key];
            const active = settings.themeColor === key;
            return (
              <FocusablePressable
                key={key}
                hasTVPreferredFocus={isTvLayout && idx === 0 && !didGrantInitialFocusRef.current}
                onFocus={() => {
                  didGrantInitialFocusRef.current = true;
                }}
                disableFocusScale
                onPress={() => onUpdateSettings({ themeColor: key })}
                style={[
                  styles.themePill,
                  pillTvStyle,
                  {
                    backgroundColor: active ? preset.active : theme.card,
                    borderColor: active ? preset.accent : theme.borderTint
                  }
                ]}
              >
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <View
                    style={[
                      styles.themeDot,
                      isTvLayout && { width: 13, height: 13, borderRadius: 7 },
                      { backgroundColor: preset.accent }
                    ]}
                  />
                  <View
                    style={[
                      styles.themeDot,
                      isTvLayout && { width: 11, height: 11, borderRadius: 6 },
                      {
                        backgroundColor: preset.accentSecondary,
                        marginLeft: -4,
                        borderWidth: 1,
                        borderColor: active ? preset.active : theme.card
                      }
                    ]}
                  />
                </View>
                <Text
                  style={[
                    styles.choicePillText,
                    pillTextTvStyle,
                    { color: active ? preset.accent : COLORS.textSecondary },
                    active && { fontWeight: "700" }
                  ]}
                >
                  {preset.label}
                </Text>
                {active && <CheckIcon size={isTvLayout ? 16 : 13} color={preset.accent} />}
              </FocusablePressable>
            );
          })}
        </View>
        {!isTvLayout && (
          <View
            style={{
              marginTop: 14,
              paddingTop: 10,
              borderTopWidth: 1,
              borderTopColor: theme.borderTint
            }}
          >
            <View style={styles.toggleRow}>
              <View style={styles.settingText}>
                <Text style={[styles.settingLabel, labelTvStyle]}>Liquid Glass Alt Bar</Text>
                <Text style={[styles.settingSub, subTvStyle]}>
                  Gerçek zamanlı cam kırılması ve bulanıklık efekti. Düşük donanımlı telefonlarda kapatmak akıcılığı artırır
                </Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                {settings.liquidGlassEnabled && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Liquid Glass ayarlarını aç"
                    onPress={() => setLiquidGlassModalVisible(true)}
                    style={({ pressed }) => [
                      {
                        width: 36,
                        height: 36,
                        borderRadius: 18,
                        borderWidth: 1,
                        backgroundColor: theme.card,
                        borderColor: theme.accentBorder,
                        alignItems: "center",
                        justifyContent: "center"
                      },
                      pressed && { opacity: 0.72, transform: [{ scale: 0.94 }] }
                    ]}
                  >
                    <SettingsGearIcon size={17} color={theme.accent} />
                  </Pressable>
                )}
                <Switch
                  value={settings.liquidGlassEnabled}
                  onValueChange={value => onUpdateSettings({ liquidGlassEnabled: value })}
                  trackColor={{ false: "#334155", true: theme.accentSoft }}
                  thumbColor={settings.liquidGlassEnabled ? theme.accent : "#CBD5E1"}
                />
              </View>
            </View>
            <LiquidGlassSettingsModal
              visible={liquidGlassModalVisible}
              config={settings.liquidGlassConfig}
              onChange={next => onUpdateSettings({ liquidGlassConfig: next })}
              onClose={() => setLiquidGlassModalVisible(false)}
            />
          </View>
        )}
      </View>

      {/* Önbellek & Depolama */}
      <View
        style={[
          styles.card,
          cardTvStyle,
          { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
        ]}
      >
        <Text style={[styles.cardTitle, titleTvStyle]}>Önbellek & Depolama</Text>
        <Text style={[styles.cardDesc, descTvStyle]}>
          Logo: {logoCount} öğe • Repo: {repoCount} • Eklenti: {pluginCount}
          {catalogCacheStats
            ? ` • Katalog: ${catalogCacheStats.itemCount} başlık`
            : ""}
        </Text>
        <Text style={[styles.cardHint, subTvStyle]}>
          Akıllı katalog önbelleği her zaman açıktır. Temizleme işlemi yüklü eklentilere, repolara ve canlı TV kanal listesine dokunmaz.
        </Text>

        <View style={{ flexDirection: "row", gap: 8, marginTop: 4 }}>
          {onRefreshCatalogCache && (
            <FocusablePressable
              disableFocusScale
              containerStyle={{ flex: 1 }}
              onPress={() => {
                onRefreshCatalogCache();
                setCacheNotice("Katalog önbelleği arka planda yenileniyor…");
              }}
              style={[
                styles.secondaryBtn,
                btnTvStyle,
                {
                  width: "100%",
                  backgroundColor: theme.card,
                  borderColor: theme.accentBorder,
                  alignItems: "center",
                  justifyContent: "center"
                }
              ]}
            >
              <Text style={[styles.secondaryBtnText, btnTextTvStyle, { color: theme.accent }]}>
                Önbelleği Yenile
              </Text>
            </FocusablePressable>
          )}

          <FocusablePressable
            disableFocusScale
            containerStyle={{ flex: 1 }}
            onPress={() => setCacheModalVisible(true)}
            style={[
              styles.secondaryBtn,
              btnTvStyle,
              {
                width: "100%",
                backgroundColor: theme.card,
                borderColor: theme.borderTint,
                alignItems: "center",
                justifyContent: "center"
              }
            ]}
          >
            <Text style={[styles.secondaryBtnText, btnTextTvStyle, { color: COLORS.text }]}>
              Önbelleği Temizle
            </Text>
          </FocusablePressable>
        </View>

        {!!cacheNotice && <Text style={[styles.noticeText, subTvStyle]}>{cacheNotice}</Text>}
      </View>

      {/* Yayın & Oynatıcı Ayarları */}
      <View
        style={[
          styles.card,
          cardTvStyle,
          { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
        ]}
      >
        <Text style={[styles.cardTitle, titleTvStyle]}>Yayın & Oynatıcı Ayarları</Text>

        <SettingToggleRow
          label="Videoya göre oynatıcıyı kilitle"
          sub="Yatay videolar yatay tam ekranda, dikey videolar dikey tam ekranda otomatik kilitlenir"
          value={settings.autoLandscapePlayer}
          onToggle={value => onUpdateSettings({ autoLandscapePlayer: value })}
          labelStyle={labelTvStyle}
          subStyle={subTvStyle}
          accent={theme.accent}
          accentSoft={theme.accentSoft}
        />

        <View style={styles.toggleRow}>
          <View style={styles.settingText}>
            <Text style={[styles.settingLabel, labelTvStyle]}>
              Otomatik Kaynak Arama ve Geçiş
            </Text>
            <Text style={[styles.settingSub, subTvStyle]}>
              Yanıt alınamazsa veya hata verirse sıradaki çalışan kaynağı dener
            </Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            {settings.autoSourceSwitch && (
              <FocusablePressable
                disableFocusScale
                focusRadius={8}
                onPress={() => setTimeoutPickerKind("vod")}
                style={[
                  styles.inlineComboBtn,
                  { backgroundColor: theme.card, borderColor: theme.accentBorder }
                ]}
              >
                <Text style={[styles.inlineComboText, { color: theme.accent }]}>
                  {settings.autoSourceSwitchTimeoutSeconds} sn ▾
                </Text>
              </FocusablePressable>
            )}
            <Switch
              value={settings.autoSourceSwitch}
              onValueChange={value => onUpdateSettings({ autoSourceSwitch: value })}
              trackColor={{ false: "#334155", true: theme.accentSoft }}
              thumbColor={settings.autoSourceSwitch ? theme.accent : "#CBD5E1"}
            />
          </View>
        </View>

        <View style={styles.toggleRow}>
          <View style={styles.settingText}>
            <Text style={[styles.settingLabel, labelTvStyle]}>
              Canlı Yayında Donma & Kesilme Koruması
            </Text>
            <Text style={[styles.settingSub, subTvStyle]}>
              Yayın koparsa veya donarsa belirlenen süre sonunda yedek kaynağa geçer
            </Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            {settings.liveFailoverEnabled && (
              <FocusablePressable
                disableFocusScale
                focusRadius={8}
                onPress={() => setTimeoutPickerKind("live")}
                style={[
                  styles.inlineComboBtn,
                  { backgroundColor: theme.card, borderColor: theme.accentBorder }
                ]}
              >
                <Text style={[styles.inlineComboText, { color: theme.accent }]}>
                  {settings.liveFailoverTimeoutSeconds} sn ▾
                </Text>
              </FocusablePressable>
            )}
            <Switch
              value={settings.liveFailoverEnabled}
              onValueChange={value => onUpdateSettings({ liveFailoverEnabled: value })}
              trackColor={{ false: "#334155", true: theme.accentSoft }}
              thumbColor={settings.liveFailoverEnabled ? theme.accent : "#CBD5E1"}
            />
          </View>
        </View>

        <View style={styles.timeoutBlock}>
          <Text style={[styles.settingLabel, labelTvStyle]}>Tam Ekran Kontrol Gizlenme Süresi</Text>
          <View style={styles.pillRow}>
            {([3, 4, 6] as const).map(sec => {
              const active = settings.hudTimeoutSeconds === sec;
              return (
                <FocusablePressable
                  key={sec}
                  onPress={() => onUpdateSettings({ hudTimeoutSeconds: sec })}
                  style={[
                    styles.choicePill,
                    pillTvStyle,
                    { backgroundColor: theme.card },
                    active && { backgroundColor: theme.active, borderColor: theme.accentBorder }
                  ]}
                >
                  <Text
                    style={[
                      styles.choicePillText,
                      pillTextTvStyle,
                      active && { color: theme.accent, fontWeight: "700" }
                    ]}
                  >
                    {sec} saniye
                  </Text>
                </FocusablePressable>
              );
            })}
          </View>
        </View>
      </View>

      {/* İçerikler & Arama Ayarları */}
      <View
        style={[
          styles.card,
          cardTvStyle,
          { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
        ]}
      >
        <Text style={[styles.cardTitle, titleTvStyle]}>İçerikler & Arama</Text>

        <View style={styles.timeoutBlock}>
          <Text style={[styles.settingLabel, labelTvStyle]}>Tercih edilen video dili</Text>
          <Text style={[styles.settingSub, subTvStyle]}>
            Türkçe veya İngilizce seçildiğinde yalnızca o dildeki eklenti ve kaynaklar gösterilir (uyumlu yoksa yedek kaynaklara düşülür)
          </Text>
          <View style={styles.pillRow}>
            {([
              { key: "all", label: "Hepsi" },
              { key: "tr", label: "Türkçe" },
              { key: "en", label: "İngilizce" }
            ] as const).map(opt => {
              const active = settings.preferredVideoLang === opt.key;
              return (
                <FocusablePressable
                  key={opt.key}
                  onPress={() => onUpdateSettings({ preferredVideoLang: opt.key })}
                  style={[
                    styles.choicePill,
                    pillTvStyle,
                    { backgroundColor: theme.card },
                    active && { backgroundColor: theme.active, borderColor: theme.accentBorder }
                  ]}
                >
                  <Text
                    style={[
                      styles.choicePillText,
                      pillTextTvStyle,
                      active && { color: theme.accent, fontWeight: "700" }
                    ]}
                  >
                    {opt.label}
                  </Text>
                </FocusablePressable>
              );
            })}
          </View>
        </View>

        <SettingToggleRow
          label="Detay ekranında video önizleme"
          sub="Film ve dizi detayları açıldığında üst kısımda sessiz video kesiti oynatır (kapalıyken daha hızlı açılır ve daha az veri harcar)"
          value={settings.detailPreviewEnabled}
          onToggle={value => onUpdateSettings({ detailPreviewEnabled: value })}
          labelStyle={labelTvStyle}
          subStyle={subTvStyle}
          accent={theme.accent}
          accentSoft={theme.accentSoft}
        />
      </View>

      {/* Android TV Odak & Kaydırma Ayarları */}
      <View
        style={[
          styles.card,
          cardTvStyle,
          { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
        ]}
      >
        <Text style={[styles.cardTitle, titleTvStyle]}>Android TV Odak & Kaydırma</Text>
        <Text style={[styles.cardDesc, descTvStyle]}>
          Kumandayla gezerken seçili nesnenin büyüme oranını, geçiş hızını ve ekran kaydırma hızını kademeli olarak ayarlayın
        </Text>

        <View style={styles.timeoutBlock}>
          <Text style={[styles.settingLabel, labelTvStyle]}>Seçili nesne büyüme oranı</Text>
          <Text style={[styles.settingSub, subTvStyle]}>
            Otomatik mod her öğe için taşmayan güvenli oranı kullanır. Sabit yüzde tüm TV öğelerine uygulanır.
          </Text>
          <View style={styles.pillRow}>
            {([
              { key: "auto", label: "Otomatik" },
              { key: 0, label: "%0" },
              { key: 5, label: "%5" },
              { key: 8, label: "%8" },
              { key: 10, label: "%10" },
              { key: 12, label: "%12" },
              { key: 15, label: "%15" }
            ] as const).map(opt => {
              const active = settings.tvFocusScale === opt.key;
              return (
                <FocusablePressable
                  key={String(opt.key)}
                  onPress={() => onUpdateSettings({ tvFocusScale: opt.key })}
                  style={[
                    styles.choicePill,
                    pillTvStyle,
                    { backgroundColor: theme.card },
                    active && { backgroundColor: theme.active, borderColor: theme.accentBorder }
                  ]}
                >
                  <Text
                    style={[
                      styles.choicePillText,
                      pillTextTvStyle,
                      active && { color: theme.accent, fontWeight: "700" }
                    ]}
                  >
                    {opt.label}
                  </Text>
                </FocusablePressable>
              );
            })}
          </View>
        </View>

        <View style={styles.timeoutBlock}>
          <Text style={[styles.settingLabel, labelTvStyle]}>Seçim geçiş hızı</Text>
          <View style={styles.pillRow}>
            {([
              { key: "auto", label: "Otomatik" },
              { key: "very-slow", label: "Çok Yavaş" },
              { key: "slow", label: "Yavaş" },
              { key: "normal", label: "Normal" },
              { key: "fast", label: "Hızlı" }
            ] as const).map(opt => {
              const active = settings.tvFocusSpeed === opt.key;
              return (
                <FocusablePressable
                  key={opt.key}
                  onPress={() => onUpdateSettings({ tvFocusSpeed: opt.key })}
                  style={[
                    styles.choicePill,
                    pillTvStyle,
                    { backgroundColor: theme.card },
                    active && { backgroundColor: theme.active, borderColor: theme.accentBorder }
                  ]}
                >
                  <Text
                    style={[
                      styles.choicePillText,
                      pillTextTvStyle,
                      active && { color: theme.accent, fontWeight: "700" }
                    ]}
                  >
                    {opt.label}
                  </Text>
                </FocusablePressable>
              );
            })}
          </View>
        </View>

        <View style={styles.timeoutBlock}>
          <Text style={[styles.settingLabel, labelTvStyle]}>Ekran kaydırma hızı</Text>
          <View style={styles.pillRow}>
            {([
              { key: "very-slow", label: "Çok Yavaş" },
              { key: "slow", label: "Yavaş" },
              { key: "normal", label: "Normal" },
              { key: "fast", label: "Hızlı" }
            ] as const).map(opt => {
              const active = settings.tvScrollSpeed === opt.key;
              return (
                <FocusablePressable
                  key={opt.key}
                  onPress={() => onUpdateSettings({ tvScrollSpeed: opt.key })}
                  style={[
                    styles.choicePill,
                    pillTvStyle,
                    { backgroundColor: theme.card },
                    active && { backgroundColor: theme.active, borderColor: theme.accentBorder }
                  ]}
                >
                  <Text
                    style={[
                      styles.choicePillText,
                      pillTextTvStyle,
                      active && { color: theme.accent, fontWeight: "700" }
                    ]}
                  >
                    {opt.label}
                  </Text>
                </FocusablePressable>
              );
            })}
          </View>
        </View>
      </View>

      {/* M3U Kanal Listeleri */}
      <View
        style={[
          styles.card,
          cardTvStyle,
          { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
        ]}
      >
        <Text style={[styles.cardTitle, titleTvStyle]}>M3U Kanal Listeleri ({playlists.length})</Text>
        <Text style={[styles.cardDesc, descTvStyle]}>
          {channelCount > 0
            ? `Aktif: ${sourceLabel || "İnternet M3U"} (${channelCount} kanal)`
            : "Henüz aktif M3U kanalı yok."}
        </Text>

        {playlists.length > 0 && (
          <View style={styles.playlistList}>
            {playlists.map(pl => (
              <View
                key={pl.id}
                style={[
                  styles.playlistRow,
                  isTvLayout && { padding: tv.pad(10, 14) },
                  { backgroundColor: theme.card, borderColor: theme.borderTint },
                  pl.enabled && { borderColor: theme.accentBorder }
                ]}
              >
                <FocusablePressable
                  disableFocusScale
                  focusRadius={10}
                  containerStyle={styles.playlistToggleWrap}
                  onPress={() => onTogglePlaylist(pl.id)}
                  style={styles.playlistToggleTouch}
                >
                  <View
                    style={[
                      styles.checkbox,
                      isTvLayout && { width: 26, height: 26 },
                      pl.enabled && {
                        backgroundColor: theme.accent,
                        borderColor: theme.accent
                      }
                    ]}
                  >
                    {pl.enabled && <CheckIcon size={isTvLayout ? 16 : 12} color={theme.onAccent} />}
                  </View>
                  <View style={styles.playlistInfo}>
                    <Text numberOfLines={1} style={[styles.playlistName, labelTvStyle]}>
                      {pl.name}
                    </Text>
                    <Text style={[styles.playlistMeta, subTvStyle]}>
                      {pl.channels.length} kanal •{" "}
                      {pl.sourceType === "local" ? "Yerel Dosya" : "İnternet"}
                    </Text>
                  </View>
                </FocusablePressable>

                <FocusablePressable
                  onPress={() => onEditPlaylist(pl)}
                  style={[styles.editBtn, btnTvStyle, { borderColor: theme.accentBorder }]}
                >
                  <Text style={[styles.editBtnText, btnTextTvStyle, { color: theme.accent }]}>Düzenle</Text>
                </FocusablePressable>

                <FocusablePressable
                  onPress={() => onRemoveSinglePlaylist(pl.id)}
                  style={[styles.dangerBtn, btnTvStyle]}
                >
                  <Text style={[styles.dangerBtnText, btnTextTvStyle]}>Sil</Text>
                </FocusablePressable>
              </View>
            ))}
          </View>
        )}

        <View style={styles.btnRow}>
          <FocusablePressable
            onPress={onOpenSourceModal}
            style={[styles.primaryBtn, btnTvStyle, { backgroundColor: theme.accent }]}
          >
            <Text style={[styles.primaryBtnText, btnTextTvStyle, { color: theme.onAccent }]}>+ Yeni M3U Listesi Ekle</Text>
          </FocusablePressable>
          {playlists.length > 0 && (
            <FocusablePressable onPress={onRemovePlaylist} style={[styles.dangerBtn, btnTvStyle]}>
              <Text style={[styles.dangerBtnText, btnTextTvStyle]}>Tümünü Kaldır</Text>
            </FocusablePressable>
          )}
        </View>
      </View>

      {/* Uygulama Güncellemesi */}
      {onCheckForUpdate && (
        <View
          style={[
            styles.card,
            cardTvStyle,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
          ]}
        >
          <Text style={[styles.cardTitle, titleTvStyle]}>Uygulama Güncellemesi</Text>
          <Text style={[styles.cardDesc, descTvStyle]}>
            Güncellemeler otomatik kontrol edilir ve zorunlu olarak uygulanır.
          </Text>
          <View style={styles.btnRow}>
            <FocusablePressable
              disabled={checkingUpdate || isUpdating}
              onPress={() => void handleManualUpdateCheck()}
              style={[
                styles.secondaryBtn,
                btnTvStyle,
                { backgroundColor: theme.card, borderColor: theme.accentBorder }
              ]}
            >
              <Text style={[styles.secondaryBtnText, btnTextTvStyle, { color: theme.accent }]}>
                {checkingUpdate ? "Kontrol ediliyor…" : "Güncellemeleri Kontrol Et"}
              </Text>
            </FocusablePressable>

            {updateAvailable && onApplyUpdate && (
              <FocusablePressable
                disabled={isUpdating}
                onPress={onApplyUpdate}
                style={[styles.primaryBtn, btnTvStyle, { backgroundColor: theme.accent }]}
              >
                <Text style={[styles.primaryBtnText, btnTextTvStyle, { color: theme.onAccent }]}>
                  {isUpdating ? "Güncelleniyor…" : "Hemen Güncelle"}
                </Text>
              </FocusablePressable>
            )}

            {!!apkUpdateUrl && onDownloadApkUpdate && (
              <FocusablePressable
                onPress={onDownloadApkUpdate}
                style={[styles.primaryBtn, btnTvStyle, { backgroundColor: theme.accent }]}
              >
                <Text style={[styles.primaryBtnText, btnTextTvStyle, { color: theme.onAccent }]}>
                  Yeni APK İndir {apkUpdateVersion ? `(${apkUpdateVersion})` : ""}
                </Text>
              </FocusablePressable>
            )}
          </View>
          {!!apkUpdateUrl && (
            <Text style={[styles.cardHint, subTvStyle]}>
              GitHub üzerinde yeni BeqTV.apk sürümü hazır. İndirip doğrudan kurabilirsin.
            </Text>
          )}
          {!!updateNotice && <Text style={[styles.noticeText, subTvStyle]}>{updateNotice}</Text>}
        </View>
      )}

        {/* Bulut Yedekleme & Senkronizasyon (Telefon ↔ TV) */}
        {(onUploadCloudSync || onDownloadCloudSync) && (
          <View
            style={[
              styles.card,
              cardTvStyle,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
            ]}
          >
            <Text style={[styles.cardTitle, titleTvStyle]}>
              Bulut Yedekleme & Senkronizasyon
            </Text>
            <Text style={[styles.cardDesc, subTvStyle]}>
              Favori kanallarını ve izleme listeni aynı kodla telefon ve TV arasında aktar.
            </Text>
            <TextInput
              value={syncKeyInput}
              onChangeText={setSyncKeyInput}
              autoCapitalize="characters"
              autoCorrect={false}
              placeholder={deviceCode || "Ör. BTV-XXXX-XX veya ortak kod"}
              placeholderTextColor={COLORS.muted}
              style={[
                styles.pinInput,
                {
                  marginTop: 10,
                  fontSize: 14,
                  letterSpacing: 1.5,
                  textAlign: "left",
                  backgroundColor: theme.card,
                  borderColor: theme.borderTint,
                  color: "#F8FAFC"
                }
              ]}
            />
            <View style={styles.btnRow}>
              {onUploadCloudSync && (
                <FocusablePressable
                  disabled={syncBusy}
                  onPress={() => {
                    const key = (syncKeyInput || deviceCode || "").trim();
                    if (key.length < 6) {
                      setSyncNotice("En az 6 karakterli bir senkron kodu gir.");
                      return;
                    }
                    setSyncBusy(true);
                    setSyncNotice("Buluta yedekleniyor…");
                    void onUploadCloudSync(key)
                      .then(msg => setSyncNotice(msg))
                      .catch(err => setSyncNotice(err instanceof Error ? err.message : "Yedekleme başarısız."))
                      .finally(() => setSyncBusy(false));
                  }}
                  style={[styles.primaryBtn, btnTvStyle, { backgroundColor: theme.accent }]}
                >
                  <Text style={[styles.primaryBtnText, btnTextTvStyle, { color: theme.onAccent }]}>
                    Buluta Yedekle
                  </Text>
                </FocusablePressable>
              )}
              {onDownloadCloudSync && (
                <FocusablePressable
                  disabled={syncBusy}
                  onPress={() => {
                    const key = (syncKeyInput || deviceCode || "").trim();
                    if (key.length < 6) {
                      setSyncNotice("En az 6 karakterli bir senkron kodu gir.");
                      return;
                    }
                    setSyncBusy(true);
                    setSyncNotice("Buluttan alınıyor…");
                    void onDownloadCloudSync(key)
                      .then(msg => setSyncNotice(msg))
                      .catch(err => setSyncNotice(err instanceof Error ? err.message : "Geri yükleme başarısız."))
                      .finally(() => setSyncBusy(false));
                  }}
                  style={[styles.secondaryBtn, btnTvStyle, { backgroundColor: theme.card, borderColor: theme.accentBorder }]}
                >
                  <Text style={[styles.secondaryBtnText, btnTextTvStyle, { color: theme.accent }]}>
                    Buluttan Geri Yükle
                  </Text>
                </FocusablePressable>
              )}
            </View>
            {!!syncNotice && <Text style={styles.noticeText}>{syncNotice}</Text>}
          </View>
        )}

        {/* Hata Günlüğü */}
        <View
          style={[
            styles.card,
            cardTvStyle,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
          ]}
        >
          <Text style={[styles.cardTitle, titleTvStyle]}>
            Hata Günlüğü ({errorLogTick >= 0 ? getAppErrorLogs().length : 0})
          </Text>
          <Text style={[styles.cardDesc, subTvStyle]}>
            Oynatıcı veya güncelleme sorunlarını kopyalayıp incelemek için son teknik kayıtlar.
          </Text>
          <View style={styles.btnRow}>
            <FocusablePressable
              onPress={() => {
                setErrorLogTick(t => t + 1);
                setShowErrorLogs(v => !v);
              }}
              style={[styles.secondaryBtn, btnTvStyle, { backgroundColor: theme.card, borderColor: theme.borderTint }]}
            >
              <Text style={[styles.secondaryBtnText, btnTextTvStyle, { color: "#F8FAFC" }]}>
                {showErrorLogs ? "Gizle" : "Kayıtları Göster"}
              </Text>
            </FocusablePressable>
            <FocusablePressable
              onPress={() => {
                clearAppErrorLogs();
                setErrorLogTick(t => t + 1);
              }}
              style={[styles.dangerBtn, btnTvStyle]}
            >
              <Text style={[styles.dangerBtnText, btnTextTvStyle]}>Temizle</Text>
            </FocusablePressable>
          </View>
          {showErrorLogs && (
            <Text
              selectable
              style={{
                marginTop: 10,
                padding: 10,
                borderRadius: 10,
                backgroundColor: "rgba(15,23,42,0.75)",
                color: "#CBD5E1",
                fontSize: 11,
                lineHeight: 16
              }}
            >
              {formatAppErrorLogText()}
            </Text>
          )}
        </View>

        {/* Uygulama Sürüm Bilgileri (5 kez bas → Yönetici Girişi) */}
        <Pressable
          onPress={handleVersionTap}
          hitSlop={10}
          style={[
            styles.versionFooter,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
          ]}
        >
          <Text style={[styles.versionTitle, isTvLayout && { fontSize: tv.font(14, 17) }]}>
            BeqTV
          </Text>
          <Text style={[styles.versionSub, isTvLayout && { fontSize: tv.font(12, 15) }]}>
            Sürüm v{appVersion} • {isTvLayout ? "Android TV" : "Mobil"}
            {deviceCode ? ` • Cihaz: ${deviceCode}` : ""}
          </Text>
        </Pressable>
      </ScrollView>

      <Modal
        visible={cacheModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCacheModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.accentBorder }
            ]}
          >
            <Text style={styles.modalTitle}>Önbelleği Temizle</Text>
            <Text style={styles.modalSub}>
              Yüklü eklentiler, repolar ve canlı TV kanal listesi kesinlikle silinmez.
            </Text>

            <View style={{ gap: 8 }}>
              {onClearCatalogCache && (
                <FocusablePressable
                  disableFocusScale
                  onPress={() => {
                    onClearCatalogCache();
                    setCacheNotice("Katalog önbelleği temizlendi.");
                    setCacheModalVisible(false);
                  }}
                  style={[
                    styles.secondaryBtn,
                    {
                      width: "100%",
                      backgroundColor: theme.card,
                      borderColor: theme.accentBorder,
                      alignItems: "center"
                    }
                  ]}
                >
                  <Text style={[styles.secondaryBtnText, { color: theme.accent }]}>
                    Katalog Önbelleğini Temizle
                  </Text>
                </FocusablePressable>
              )}

              <FocusablePressable
                disableFocusScale
                onPress={() => {
                  void handleClearLogoCache();
                  setCacheModalVisible(false);
                }}
                style={[
                  styles.secondaryBtn,
                  {
                    width: "100%",
                    backgroundColor: theme.card,
                    borderColor: theme.accentBorder,
                    alignItems: "center"
                  }
                ]}
              >
                <Text style={[styles.secondaryBtnText, { color: theme.accent }]}>
                  Logo Önbelleğini Temizle
                </Text>
              </FocusablePressable>

              {onClearWatchHistory && (
                <FocusablePressable
                  disableFocusScale
                  onPress={() => {
                    setCacheModalVisible(false);
                    Alert.alert(
                      "İzleme Geçmişini Temizle",
                      "Tüm \"Kaldığın Yerden Devam Et\" kayıtları ve bölüm ilerlemeleri silinsin mi?",
                      [
                        { text: "Vazgeç", style: "cancel" },
                        {
                          text: "Temizle",
                          style: "destructive",
                          onPress: () => {
                            onClearWatchHistory();
                            setCacheNotice("İzleme geçmişi ve kaldığım yer kayıtları temizlendi.");
                          }
                        }
                      ]
                    );
                  }}
                  style={[styles.dangerBtn, { width: "100%", alignItems: "center" }]}
                >
                  <Text style={styles.dangerBtnText}>İzleme Geçmişini Temizle</Text>
                </FocusablePressable>
              )}
            </View>

            <FocusablePressable
              disableFocusScale
              onPress={() => setCacheModalVisible(false)}
              style={[
                styles.secondaryBtn,
                {
                  width: "100%",
                  backgroundColor: theme.card,
                  borderColor: theme.borderTint,
                  alignItems: "center"
                }
              ]}
            >
              <Text style={[styles.secondaryBtnText, { color: COLORS.text }]}>Kapat</Text>
            </FocusablePressable>
          </View>
        </View>
      </Modal>

      <Modal
        visible={timeoutPickerKind !== "none"}
        transparent
        animationType="fade"
        onRequestClose={() => setTimeoutPickerKind("none")}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.accentBorder }
            ]}
          >
            <Text style={styles.modalTitle}>
              {timeoutPickerKind === "live"
                ? "Donma & Kesilme Koruma Süresi"
                : "Kaynak Geçiş Bekleme Süresi"}
            </Text>
            <Text style={styles.modalSub}>
              {timeoutPickerKind === "live"
                ? "Canlı yayın bu süre boyunca donarsa veya koparsa yedek kaynağa geçer."
                : "Bu süre boyunca yanıt alınamazsa otomatik olarak sonraki kaynak denenir."}
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {(timeoutPickerKind === "live"
                ? ([5, 10, 15, 20, 30] as const)
                : ([5, 8, 10, 15, 20, 30] as const)
              ).map(sec => {
                const active =
                  timeoutPickerKind === "live"
                    ? settings.liveFailoverTimeoutSeconds === sec
                    : settings.autoSourceSwitchTimeoutSeconds === sec;
                return (
                  <FocusablePressable
                    key={sec}
                    onPress={() => {
                      if (timeoutPickerKind === "live") {
                        onUpdateSettings({
                          liveFailoverTimeoutSeconds: sec as 5 | 10 | 15 | 20 | 30
                        });
                      } else {
                        onUpdateSettings({
                          autoSourceSwitchTimeoutSeconds: sec as 5 | 8 | 10 | 15 | 20 | 30
                        });
                      }
                      setTimeoutPickerKind("none");
                    }}
                    style={[
                      styles.choicePill,
                      pillTvStyle,
                      { backgroundColor: theme.card, borderColor: theme.borderTint },
                      active && { backgroundColor: theme.active, borderColor: theme.accentBorder }
                    ]}
                  >
                    <Text
                      style={[
                        styles.choicePillText,
                        pillTextTvStyle,
                        active && { color: theme.accent, fontWeight: "800" }
                      ]}
                    >
                      {sec} sn
                    </Text>
                  </FocusablePressable>
                );
              })}
            </View>
            <FocusablePressable
              onPress={() => setTimeoutPickerKind("none")}
              style={[
                styles.secondaryBtn,
                { backgroundColor: theme.card, borderColor: theme.borderTint, alignItems: "center" }
              ]}
            >
              <Text style={[styles.secondaryBtnText, { color: COLORS.text }]}>Kapat</Text>
            </FocusablePressable>
          </View>
        </View>
      </Modal>

      <Modal
        visible={adminPinVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAdminPinVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.borderTint
              }
            ]}
          >
            <Text style={styles.modalTitle}>Yönetici Girişi</Text>
            <Text style={styles.modalSub}>
              Uygulama içi cihaz onay panelini açmak için yönetici şifresini girin.
            </Text>
            <TextInput
              value={adminPinInput}
              onChangeText={text => {
                setAdminPinInput(text);
                if (adminPinError) setAdminPinError("");
              }}
              secureTextEntry
              keyboardType="number-pad"
              placeholder="Yönetici şifresi"
              placeholderTextColor={theme.textMuted}
              onSubmitEditing={handleAdminPinSubmit}
              autoFocus
              style={[
                styles.pinInput,
                {
                  backgroundColor: theme.card,
                  borderColor: adminPinError ? "#EF4444" : theme.borderTint,
                  color: "#F8FAFC"
                }
              ]}
            />
            {!!adminPinError && <Text style={styles.pinErrorText}>{adminPinError}</Text>}
            <View style={styles.modalActions}>
              <FocusablePressable
                onPress={() => setAdminPinVisible(false)}
                style={[
                  styles.modalBtnSecondary,
                  { backgroundColor: theme.card, borderColor: theme.borderTint }
                ]}
              >
                <Text style={styles.modalBtnSecondaryText}>Vazgeç</Text>
              </FocusablePressable>
              <FocusablePressable
                onPress={handleAdminPinSubmit}
                style={[styles.modalBtnPrimary, { backgroundColor: theme.accent }]}
              >
                <Text style={styles.modalBtnPrimaryText}>Giriş Yap</Text>
              </FocusablePressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1
  },
  content: {
    padding: 16,
    paddingBottom: 32,
    gap: 12,
    width: "100%",
    maxWidth: 960,
    alignSelf: "center"
  },
  card: {
    padding: 16,
    borderRadius: RADII.lg,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  cardTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800"
  },
  cardDesc: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 5
  },
  cardHint: {
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 6
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginTop: 12,
    paddingTop: 12,
    paddingBottom: 10,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border
  },
  settingCopy: {
    flex: 1
  },
  settingLabel: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700"
  },
  settingSub: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 2
  },
  timeoutBlock: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border
  },
  pillRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 10
  },
  themePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  themeSwatchGroup: {
    flexDirection: "row",
    alignItems: "center",
    marginRight: 1
  },
  themeDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
    zIndex: 2
  },
  themeDotSecondary: {
    width: 9,
    height: 9,
    borderRadius: 5,
    marginLeft: -4,
    opacity: 0.85
  },
  choicePill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  choicePillActive: {
    backgroundColor: COLORS.active,
    borderColor: COLORS.accentBorder
  },
  choicePillText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "600"
  },
  choicePillTextActive: {
    color: COLORS.accent,
    fontWeight: "800"
  },
  btnRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 14
  },
  primaryBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: RADII.md,
    backgroundColor: COLORS.accent
  },
  primaryBtnText: {
    color: COLORS.background,
    fontSize: 12,
    fontWeight: "800"
  },
  secondaryBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADII.md,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.accentBorder
  },
  secondaryBtnText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: "800"
  },
  dangerBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADII.md,
    backgroundColor: COLORS.errorSoft
  },
  dangerBtnText: {
    color: COLORS.error,
    fontSize: 12,
    fontWeight: "700"
  },
  editBtn: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    backgroundColor: "transparent"
  },
  editBtnText: {
    fontSize: 12,
    fontWeight: "700"
  },
  noticeText: {
    color: COLORS.green,
    fontSize: 11,
    marginTop: 10
  },
  playlistList: {
    marginTop: 12,
    gap: 8
  },
  playlistRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10
  },
  playlistToggleWrap: {
    flex: 1,
    minWidth: 0
  },
  playlistToggleTouch: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: COLORS.muted,
    alignItems: "center",
    justifyContent: "center"
  },
  checkmark: {
    color: "#050506",
    fontSize: 13,
    fontWeight: "900"
  },
  playlistInfo: {
    flex: 1,
    minWidth: 0
  },
  playlistName: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700"
  },
  playlistMeta: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 2
  },
  versionFooter: {
    marginTop: 6,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: RADII.lg,
    borderWidth: 1,
    alignItems: "center",
    gap: 3
  },
  versionTitle: {
    color: "#F8FAFC",
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 0.3
  },
  versionSub: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "600"
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingVertical: 6
  },
  settingText: {
    flex: 1,
    minWidth: 0
  },
  inlineComboBtn: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
    minWidth: 58,
    alignItems: "center",
    justifyContent: "center"
  },
  inlineComboText: {
    fontSize: 12,
    fontWeight: "800"
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.72)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20
  },
  modalCard: {
    width: "100%",
    maxWidth: 360,
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 20,
    gap: 12
  },
  modalTitle: {
    color: "#F8FAFC",
    fontSize: 17,
    fontWeight: "800"
  },
  modalSub: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 18
  },
  pinInput: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: 4,
    textAlign: "center"
  },
  pinErrorText: {
    color: "#F87171",
    fontSize: 12,
    fontWeight: "700"
  },
  modalActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4
  },
  modalBtnSecondary: {
    flex: 1,
    height: 42,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  modalBtnSecondaryText: {
    color: "#F8FAFC",
    fontSize: 13,
    fontWeight: "700"
  },
  modalBtnPrimary: {
    flex: 1,
    height: 42,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center"
  },
  modalBtnPrimaryText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800"
  }
});
