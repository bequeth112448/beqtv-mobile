import React, { useState } from "react";
import { ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { FocusablePressable } from "../components/FocusablePressable";
import { ScreenBackdrop } from "../components/ScreenBackdrop";
import { CheckIcon } from "../components/PlayerIcons";
import { deletePersistedLogoCache } from "../logoCacheStorage";
import { clearLogoCache, getLogoCacheSize } from "../logoResolver";
import type { SavedPlaylist } from "../playlistStorage";
import type { AppSettings } from "../settingsStorage";
import { COLORS, RADII, THEME_PRESETS, type ThemePresetKey, useTheme } from "../theme";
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
  onClearSearchCatalogCache?: () => void;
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
};

export function SettingsScreen({
  isTvLayout,
  settings,
  playlists,
  sourceLabel,
  channelCount,
  repoCount,
  pluginCount,
  onUpdateSettings,
  onClearCloudStreamCache,
  onClearSearchCatalogCache,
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
  onDownloadApkUpdate
}: SettingsScreenProps) {
  const theme = useTheme();
  const tv = useTvScale(isTvLayout);
  const [cacheNotice, setCacheNotice] = useState("");
  const [searchCacheNotice, setSearchCacheNotice] = useState("");
  const [updateNotice, setUpdateNotice] = useState("");
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [logoCount, setLogoCount] = useState(() => getLogoCacheSize());

  async function handleManualUpdateCheck() {
    if (!onCheckForUpdate || checkingUpdate) return;
    setCheckingUpdate(true);
    setUpdateNotice("Kontrol ediliyor…");
    try {
      const msg = await onCheckForUpdate();
      setUpdateNotice(msg);
    } finally {
      setCheckingUpdate(false);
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

  function handleClearSearchCache() {
    onClearSearchCatalogCache?.();
    setSearchCacheNotice("Repo arama önbelleği temizlendi. Sonraki aramada yeniden taranacak.");
  }

  const cardTvStyle = isTvLayout
    ? { padding: tv.pad(16, 24), borderRadius: tv.dim(16, 18) }
    : undefined;
  const titleTvStyle = isTvLayout ? { fontSize: tv.font(15, 22) } : undefined;
  const descTvStyle = isTvLayout ? { fontSize: tv.font(12, 16), lineHeight: 22 } : undefined;
  const labelTvStyle = isTvLayout ? { fontSize: tv.font(13, 18) } : undefined;
  const subTvStyle = isTvLayout ? { fontSize: tv.font(11, 15) } : undefined;
  const pillTvStyle = isTvLayout
    ? { paddingHorizontal: tv.pad(14, 20), paddingVertical: tv.pad(8, 12) }
    : undefined;
  const pillTextTvStyle = isTvLayout ? { fontSize: tv.font(12, 16) } : undefined;
  const btnTvStyle = isTvLayout
    ? { paddingHorizontal: tv.pad(14, 22), paddingVertical: tv.pad(10, 14) }
    : undefined;
  const btnTextTvStyle = isTvLayout ? { fontSize: tv.font(12, 16) } : undefined;

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <ScreenBackdrop />
      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.content,
          isTvLayout && { maxWidth: 1280, padding: tv.pad(16, 32), gap: tv.pad(12, 16) }
        ]}
      >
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
          {(Object.keys(THEME_PRESETS) as ThemePresetKey[]).map(key => {
            const preset = THEME_PRESETS[key];
            const active = settings.themeColor === key;
            return (
              <FocusablePressable
                key={key}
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
          Logo önbelleği: {logoCount} öğe • Repo: {repoCount} • Eklenti: {pluginCount}
        </Text>

        <View style={styles.settingRow}>
          <View style={styles.settingCopy}>
            <Text style={[styles.settingLabel, labelTvStyle]}>Otomatik Logo Bulma</Text>
            <Text style={[styles.settingSub, subTvStyle]}>
              M3U içinde logosu olmayan kanallar için internetten logo arar
            </Text>
          </View>
          <Switch
            value={settings.autoResolveLogos}
            onValueChange={value => onUpdateSettings({ autoResolveLogos: value })}
            trackColor={{ false: COLORS.card, true: theme.accentSoft }}
            thumbColor={settings.autoResolveLogos ? theme.accent : COLORS.muted}
          />
        </View>

        <View style={styles.btnRow}>
          <FocusablePressable
            onPress={handleClearLogoCache}
            style={[
              styles.secondaryBtn,
              btnTvStyle,
              { backgroundColor: theme.card, borderColor: theme.accentBorder }
            ]}
          >
            <Text style={[styles.secondaryBtnText, btnTextTvStyle, { color: theme.accent }]}>
              Logo Önbelleğini Temizle
            </Text>
          </FocusablePressable>

          {(repoCount > 0 || pluginCount > 0) && (
            <FocusablePressable onPress={handleClearPluginsCache} style={[styles.dangerBtn, btnTvStyle]}>
              <Text style={[styles.dangerBtnText, btnTextTvStyle]}>Eklenti Önbelleğini Sıfırla</Text>
            </FocusablePressable>
          )}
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

        <View style={styles.settingRow}>
          <View style={styles.settingCopy}>
            <Text style={[styles.settingLabel, labelTvStyle]}>Oynatıcı Yatay Modda Otomatik Başlatılsın</Text>
            <Text style={[styles.settingSub, subTvStyle]}>
              Oynatıcı nereden açılırsa açılsın (Canlı TV, Film, Dizi) otomatik yatay tam ekrana geçer
            </Text>
          </View>
          <Switch
            value={settings.autoLandscapePlayer}
            onValueChange={value => onUpdateSettings({ autoLandscapePlayer: value })}
            trackColor={{ false: COLORS.card, true: theme.accentSoft }}
            thumbColor={settings.autoLandscapePlayer ? theme.accent : COLORS.muted}
          />
        </View>

        <View style={styles.settingRow}>
          <View style={styles.settingCopy}>
            <Text style={[styles.settingLabel, labelTvStyle]}>İlk Kanalı Otomatik Başlat</Text>
            <Text style={[styles.settingSub, subTvStyle]}>
              Canlı TV'ye girildiğinde ilk kanalı otomatik oynatır
            </Text>
          </View>
          <Switch
            value={settings.autoPlayFirstChannel}
            onValueChange={value => onUpdateSettings({ autoPlayFirstChannel: value })}
            trackColor={{ false: COLORS.card, true: theme.accentSoft }}
            thumbColor={settings.autoPlayFirstChannel ? theme.accent : COLORS.muted}
          />
        </View>

        <View style={styles.settingRow}>
          <View style={styles.settingCopy}>
            <Text style={[styles.settingLabel, labelTvStyle]}>Otomatik Kaynak Arama ve Geçiş</Text>
            <Text style={[styles.settingSub, subTvStyle]}>
              Bir kaynak açılmazsa veya hata verirse sıradaki çalışan kaynağı otomatik dener
            </Text>
          </View>
          <Switch
            value={settings.autoSourceSwitch}
            onValueChange={value => onUpdateSettings({ autoSourceSwitch: value })}
            trackColor={{ false: COLORS.card, true: theme.accentSoft }}
            thumbColor={settings.autoSourceSwitch ? theme.accent : COLORS.muted}
          />
        </View>

        <View style={styles.settingRow}>
          <View style={styles.settingCopy}>
            <Text style={[styles.settingLabel, labelTvStyle]}>Canlı Yayında Donma & Kesilme Koruması</Text>
            <Text style={[styles.settingSub, subTvStyle]}>
              Yayın koparsa 3 sn, donarsa veya siyah ekran olursa 5 sn sonra yedek kaynağa geçer
            </Text>
          </View>
          <Switch
            value={settings.liveFailoverEnabled}
            onValueChange={value => onUpdateSettings({ liveFailoverEnabled: value })}
            trackColor={{ false: COLORS.card, true: theme.accentSoft }}
            thumbColor={settings.liveFailoverEnabled ? theme.accent : COLORS.muted}
          />
        </View>

        <View style={styles.timeoutBlock}>
          <Text style={[styles.settingLabel, labelTvStyle]}>Canlı Yayın Önbellek Süresi</Text>
          <Text style={[styles.settingSub, subTvStyle]}>
            Sadece canlı TV yayınlarında uygulanır. Film ve diziler otomatik olarak ileriyi önbelleğe alır.
          </Text>
          <View style={styles.pillRow}>
            {([10, 20, 30, 60] as const).map(sec => {
              const active = settings.bufferDurationSeconds === sec;
              return (
                <FocusablePressable
                  key={sec}
                  onPress={() => onUpdateSettings({ bufferDurationSeconds: sec })}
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
                    {sec} sn
                  </Text>
                </FocusablePressable>
              );
            })}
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

      {/* Keşfet & Arama Ayarları */}
      <View
        style={[
          styles.card,
          cardTvStyle,
          { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
        ]}
      >
        <Text style={[styles.cardTitle, titleTvStyle]}>Keşfet & Arama</Text>

        <View style={styles.settingRow}>
          <View style={styles.settingCopy}>
            <Text style={[styles.settingLabel, labelTvStyle]}>Tüm kaynakları tek bir yerde ara</Text>
            <Text style={[styles.settingSub, subTvStyle]}>
              Açıkken repo/eklenti seçimi gizlenir, yüksek IMDb'li güncel vitrin açılır ve tüm repolardaki kurulu/kurulu olmayan eklentilerde tek liste arama yapılır
            </Text>
          </View>
          <Switch
            value={settings.unifiedSearchEnabled}
            onValueChange={value => onUpdateSettings({ unifiedSearchEnabled: value })}
            trackColor={{ false: COLORS.card, true: theme.accentSoft }}
            thumbColor={settings.unifiedSearchEnabled ? theme.accent : COLORS.muted}
          />
        </View>

        <View style={styles.settingRow}>
          <View style={styles.settingCopy}>
            <Text style={[styles.settingLabel, labelTvStyle]}>Detay ekranında video önizleme</Text>
            <Text style={[styles.settingSub, subTvStyle]}>
              Film ve dizi detayları açıldığında üst kısımda sessiz video kesiti oynatır (kapalıyken daha hızlı açılır ve daha az veri harcar)
            </Text>
          </View>
          <Switch
            value={settings.detailPreviewEnabled}
            onValueChange={value => onUpdateSettings({ detailPreviewEnabled: value })}
            trackColor={{ false: COLORS.card, true: theme.accentSoft }}
            thumbColor={settings.detailPreviewEnabled ? theme.accent : COLORS.muted}
          />
        </View>

        {onClearSearchCatalogCache && (
          <View style={styles.btnRow}>
            <FocusablePressable
              onPress={handleClearSearchCache}
              style={[
                styles.secondaryBtn,
                btnTvStyle,
                { backgroundColor: theme.card, borderColor: theme.accentBorder }
              ]}
            >
              <Text style={[styles.secondaryBtnText, btnTextTvStyle, { color: theme.accent }]}>
                Repo Arama Önbelleğini Temizle
              </Text>
            </FocusablePressable>
          </View>
        )}

        {!!searchCacheNotice && (
          <Text style={[styles.noticeText, subTvStyle]}>{searchCacheNotice}</Text>
        )}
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
            Yeni özellikler ve düzeltmeler için güncellemeleri kontrol et
          </Text>

          <View style={styles.settingRow}>
            <View style={styles.settingCopy}>
              <Text style={[styles.settingLabel, labelTvStyle]}>Otomatik Güncelleme Kontrolü</Text>
              <Text style={[styles.settingSub, subTvStyle]}>
                Uygulama açıkken yeni GitHub OTA ve APK güncellemelerini otomatik kontrol eder
              </Text>
            </View>
            <Switch
              value={settings.autoCheckUpdates}
              onValueChange={value => onUpdateSettings({ autoCheckUpdates: value })}
              trackColor={{ false: COLORS.card, true: theme.accentSoft }}
              thumbColor={settings.autoCheckUpdates ? theme.accent : COLORS.muted}
            />
          </View>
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
            <Text style={styles.cardHint}>
              GitHub üzerinde yeni BeqTV.apk sürümü hazır. İndirip doğrudan kurabilirsin.
            </Text>
          )}
          {!!updateNotice && <Text style={styles.noticeText}>{updateNotice}</Text>}
        </View>
      )}

      {/* CloudStream & Cihaz */}
      <View
        style={[
          styles.card,
          cardTvStyle,
          { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
        ]}
      >
        <Text style={[styles.cardTitle, titleTvStyle]}>Uygulama & Cihaz</Text>
        <Text style={[styles.cardDesc, descTvStyle]}>
          Aktif düzen: {isTvLayout ? "Android TV / Kumanda (D-Pad)" : "Mobil"}
        </Text>
        <Text style={styles.cardHint}>
          Tam ekranda: Geri tuşu kanal listesini açar, Sağ/Sol tuşlar (veya mobilde sağ/sol çift dokunma) 15 sn sarar, Yukarı/Aşağı kanalları değiştirir.
        </Text>
        <View style={styles.btnRow}>
          <FocusablePressable
            onPress={onGoToPlugins}
            style={[styles.secondaryBtn, { backgroundColor: theme.card, borderColor: theme.accentBorder }]}
          >
            <Text style={[styles.secondaryBtnText, { color: theme.accent }]}>
              Eklentileri Yönet
            </Text>
          </FocusablePressable>
        </View>
        </View>
      </ScrollView>
    </View>
  );
}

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
    marginTop: 14,
    paddingTop: 12,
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
  }
});
