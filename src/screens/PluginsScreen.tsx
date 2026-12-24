import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { isNativeCs3Supported } from "../cloudstream/nativeBridge";
import { formatFileSize, getPluginStatusInfo } from "../cloudstream/repo";
import type {
  CloudStreamPluginEntry,
  CloudStreamRepo,
  InstalledPlugin
} from "../cloudstream/types";
import { COLORS, RADII, useTheme } from "../theme";

type PluginsScreenProps = {
  repos: CloudStreamRepo[];
  installedPlugins: InstalledPlugin[];
  busy: boolean;
  error: string;
  notice: string;
  onAddRepo: (url: string) => Promise<void>;
  onRefreshRepo: (repo: CloudStreamRepo) => Promise<void>;
  onRemoveRepo: (repoId: string) => void;
  onAddJsProviderUrl: (url: string) => Promise<void>;
  onInstallPlugin: (plugin: CloudStreamPluginEntry, repoName: string) => void;
  onUninstallPlugin: (pluginId: string) => void;
  onOpenInDiscover: (pluginId: string) => void;
};

type PluginFilter = "all" | "js" | "installed";

export function PluginsScreen({
  repos,
  installedPlugins,
  busy,
  error,
  notice,
  onAddRepo,
  onRefreshRepo,
  onRemoveRepo,
  onAddJsProviderUrl,
  onInstallPlugin,
  onUninstallPlugin,
  onOpenInDiscover
}: PluginsScreenProps) {
  const theme = useTheme();
  const nativeCs3Available = isNativeCs3Supported();
  const [inputUrl, setInputUrl] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<PluginFilter>("all");
  const [selectedPluginNotice, setSelectedPluginNotice] = useState("");

  const installedIds = useMemo(() => {
    const set = new Set<string>();
    for (const p of installedPlugins) {
      set.add(p.id);
      set.add(p.id.split("::")[0]);
    }
    return set;
  }, [installedPlugins]);

  const allRepoPlugins = useMemo(() => {
    const items: Array<{ plugin: CloudStreamPluginEntry; repoName: string }> = [];
    for (const repo of repos) {
      for (const plugin of repo.plugins) {
        items.push({ plugin, repoName: repo.name });
      }
    }
    return items;
  }, [repos]);

  const filteredPlugins = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("tr-TR");
    if (filter === "installed") {
      return installedPlugins
        .filter(p => !q || p.name.toLocaleLowerCase("tr-TR").includes(q))
        .map(p => ({ plugin: p as CloudStreamPluginEntry, repoName: p.repoName }));
    }

    return allRepoPlugins.filter(({ plugin }) => {
      if (filter === "js" && plugin.runtimeType !== "js-provider" && !nativeCs3Available) {
        return false;
      }
      if (!q) return true;
      return (
        plugin.name.toLocaleLowerCase("tr-TR").includes(q) ||
        (plugin.language || "").toLocaleLowerCase("tr-TR").includes(q) ||
        plugin.tvTypes.some(t => t.toLocaleLowerCase("tr-TR").includes(q))
      );
    });
  }, [allRepoPlugins, installedPlugins, filter, search]);

  async function handleSubmitRepo() {
    Keyboard.dismiss();
    setSelectedPluginNotice("");
    await onAddRepo(inputUrl);
    setInputUrl("");
  }

  async function handleSubmitJsProvider() {
    Keyboard.dismiss();
    setSelectedPluginNotice("");
    await onAddJsProviderUrl(inputUrl);
    setInputUrl("");
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {/* Add Repo / JS Provider Card */}
      <View style={[styles.card, { backgroundColor: theme.surfaceElevated }]}>
        <Text style={styles.cardTitle}>CloudStream Repo & Eklenti Ekle</Text>
        <Text style={styles.cardSubtitle}>
          repo.json, GitHub repo adresi, cloudstreamrepo://, cs.repo bağlantısı, kısa kod (!turksinema) veya .js sağlayıcı gir
        </Text>
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          onChangeText={setInputUrl}
          placeholder="https://.../repo.json, github.com/... veya !kısakod"
          placeholderTextColor={COLORS.muted}
          style={[styles.input, { backgroundColor: theme.surface }]}
          value={inputUrl}
        />
        <View style={styles.actionRow}>
          <Pressable
            disabled={busy}
            onPress={() => void handleSubmitRepo()}
            style={({ pressed }) => [
              styles.primaryBtn,
              { backgroundColor: theme.accent },
              pressed && styles.pressed,
              busy && styles.disabled
            ]}
          >
            {busy ? (
              <ActivityIndicator color={COLORS.background} size="small" />
            ) : (
              <Text style={styles.primaryBtnText}>Repo Ekle</Text>
            )}
          </Pressable>
          <Pressable
            disabled={busy}
            onPress={() => void handleSubmitJsProvider()}
            style={({ pressed }) => [
              styles.secondaryBtn,
              { backgroundColor: theme.card, borderColor: theme.accentBorder },
              pressed && styles.pressed,
              busy && styles.disabled
            ]}
          >
            <Text style={[styles.secondaryBtnText, { color: theme.accent }]}>JS Sağlayıcı Ekle</Text>
          </Pressable>
        </View>

        {!!notice && <Text style={styles.noticeText}>{notice}</Text>}
        {!!error && <Text style={styles.errorText}>{error}</Text>}
      </View>

      {/* Runtime compatibility info */}
      <View style={[styles.infoBox, { backgroundColor: theme.surfaceElevated }]}>
        <Text style={styles.infoTitle}>Çalışma Ortamı Bilgisi</Text>
        <Text style={styles.infoBody}>
          • <Text style={styles.infoHighlight}>JS Sağlayıcı (.js / .json)</Text>: Doğrudan Keşfet sekmesinde çalışır, içerik arar ve video akışlarını oynatır.{"\n"}
          • <Text style={styles.infoWarn}>Android DEX (.cs3)</Text>:{" "}
          {nativeCs3Available
            ? "Native Android DEX motoru aktif; .cs3 eklentilerini yükleyip Film ve Diziler sekmesinde çalıştırabilirsin."
            : "Derlenmiş Kotlin DEX dosyalarını çalıştırmak için derlenmiş BeqTV APK gerekir (Expo Go'da yalnızca JS sağlayıcılar çalışır)."}
        </Text>
      </View>

      {/* Added Repositories */}
      {repos.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Ekli Repolar ({repos.length})</Text>
          {repos.map(repo => (
            <View key={repo.id} style={[styles.repoCard, { backgroundColor: theme.surfaceElevated }]}>
              <View style={styles.repoInfo}>
                <Text style={styles.repoName}>{repo.name}</Text>
                <Text numberOfLines={1} style={styles.repoUrl}>
                  {repo.plugins.length} eklenti • {repo.url}
                </Text>
              </View>
              <Pressable
                disabled={busy}
                onPress={() => void onRefreshRepo(repo)}
                style={styles.iconBtn}
              >
                <Text style={styles.iconBtnText}>↻</Text>
              </Pressable>
              <Pressable
                onPress={() => onRemoveRepo(repo.id)}
                style={[styles.iconBtn, styles.deleteBtn]}
              >
                <Text style={styles.deleteBtnText}>Sil</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}

      {/* Filter & Search */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Eklentiler ({filteredPlugins.length})</Text>
        </View>

        <View style={styles.filterRow}>
          {(
            [
              { key: "all", label: "Tümü" },
              {
                key: "js",
                label: nativeCs3Available ? "Çalıştırılabilir" : "Çalıştırılabilir (JS)"
              },
              { key: "installed", label: `Yüklü (${installedPlugins.length})` }
            ] as const
          ).map(tab => {
            const active = filter === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => setFilter(tab.key)}
                style={[
                  styles.filterChip,
                  { backgroundColor: theme.surfaceElevated },
                  active && { borderColor: theme.accentBorder, backgroundColor: theme.active }
                ]}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    active && { color: theme.accent, fontWeight: "800" }
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <TextInput
          onChangeText={setSearch}
          placeholder="Eklenti, dil (tr) veya tür (Movie) ara…"
          placeholderTextColor={COLORS.muted}
          style={[styles.searchInput, { backgroundColor: theme.surfaceElevated }]}
          value={search}
        />

        {!!selectedPluginNotice && (
          <View style={styles.warnBanner}>
            <Text style={styles.warnBannerText}>{selectedPluginNotice}</Text>
          </View>
        )}

        {filteredPlugins.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>
              {repos.length === 0 && filter !== "installed"
                ? "Henüz CloudStream reposu eklemedin. Yukarıdan repo.json bağlantısı ekleyebilirsin."
                : "Seçili filtreye uygun eklenti bulunamadı."}
            </Text>
          </View>
        ) : (
          filteredPlugins.map(({ plugin, repoName }) => {
            const isInstalled = installedIds.has(plugin.id);
            const baseId = plugin.id.split("::")[0];
            const installedEntry = isInstalled
              ? installedPlugins.find(
                  p => p.id === plugin.id || p.id === baseId || p.id.startsWith(`${baseId}::`)
                )
              : undefined;
            const canRunInDiscover = installedEntry?.hasMainApi !== false;
            const isJs = plugin.runtimeType === "js-provider";
            const statusInfo = getPluginStatusInfo(plugin.status);
            const sizeText = formatFileSize(plugin.fileSize);

            return (
              <View key={`${repoName}-${plugin.id}`} style={[styles.pluginCard, { backgroundColor: theme.surfaceElevated }]}>
                <View style={styles.pluginTop}>
                  {plugin.iconUrl ? (
                    <Image source={{ uri: plugin.iconUrl }} style={styles.pluginIcon} />
                  ) : (
                    <View style={[styles.pluginIcon, styles.pluginIconFallback]}>
                      <Text style={styles.pluginIconText}>
                        {plugin.name.slice(0, 2).toUpperCase()}
                      </Text>
                    </View>
                  )}
                  <View style={styles.pluginMeta}>
                    <View style={styles.pluginTitleRow}>
                      <Text numberOfLines={1} style={styles.pluginName}>
                        {plugin.name}
                      </Text>
                      <Text style={styles.pluginVersion}>v{plugin.version}</Text>
                    </View>
                    <View style={styles.badgeRow}>
                      <View style={[styles.runtimeBadge, isJs ? styles.jsBadge : styles.dexBadge]}>
                        <Text
                          style={[
                            styles.runtimeBadgeText,
                            isJs ? styles.jsBadgeText : styles.dexBadgeText
                          ]}
                        >
                          {isJs ? "JS Sağlayıcı" : ".cs3 DEX"}
                        </Text>
                      </View>
                      <Text style={styles.statusText}>• {statusInfo.label}</Text>
                      {!!plugin.language && (
                        <Text style={styles.langText}>• {plugin.language.toUpperCase()}</Text>
                      )}
                      {!!sizeText && <Text style={styles.langText}>• {sizeText}</Text>}
                    </View>
                  </View>
                </View>

                {!!plugin.description && (
                  <Text numberOfLines={2} style={styles.pluginDesc}>
                    {plugin.description}
                  </Text>
                )}

                <View style={styles.pluginFooter}>
                  <Text numberOfLines={1} style={styles.repoTag}>
                    {repoName}
                    {plugin.tvTypes.length ? ` • ${plugin.tvTypes.join(", ")}` : ""}
                  </Text>

                  <View style={styles.pluginActions}>
                    {isJs || nativeCs3Available ? (
                      isInstalled ? (
                        <>
                          {canRunInDiscover ? (
                            <Pressable
                              onPress={() => onOpenInDiscover(installedEntry?.id || plugin.id)}
                              style={styles.runBtn}
                            >
                              <Text style={styles.runBtnText}>Çalıştır</Text>
                            </Pressable>
                          ) : (
                            <View style={styles.installedInfoPill}>
                              <Text style={styles.installedInfoText}>Kuruldu ✓</Text>
                            </View>
                          )}
                          <Pressable
                            onPress={() => onUninstallPlugin(plugin.id)}
                            style={styles.removeSmallBtn}
                          >
                            <Text style={styles.removeSmallText}>Kaldır</Text>
                          </Pressable>
                        </>
                      ) : (
                        <Pressable
                          disabled={busy}
                          onPress={() => onInstallPlugin(plugin, repoName)}
                          style={[styles.installBtn, { backgroundColor: theme.accent }]}
                        >
                          <Text style={styles.installBtnText}>Yükle</Text>
                        </Pressable>
                      )
                    ) : (
                      <Pressable
                        onPress={() =>
                          setSelectedPluginNotice(
                            `${plugin.name} bir .cs3 (Android Kotlin DEX) eklentisidir. Expo Go'da çalıştırılamaz; derlenmiş BeqTV APK ile çalıştırılabilir.`
                          )
                        }
                        style={styles.dexInfoBtn}
                      >
                        <Text style={styles.dexInfoBtnText}>DEX Bilgisi</Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              </View>
            );
          })
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1
  },
  content: {
    padding: 16,
    paddingBottom: 32,
    gap: 14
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
    fontSize: 16,
    fontWeight: "800"
  },
  cardSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 4
  },
  input: {
    height: 46,
    marginTop: 12,
    paddingHorizontal: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    color: COLORS.text,
    fontSize: 12
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 10
  },
  primaryBtn: {
    flex: 1,
    height: 44,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.accent
  },
  primaryBtnText: {
    color: COLORS.background,
    fontSize: 12,
    fontWeight: "800"
  },
  secondaryBtn: {
    flex: 1,
    height: 44,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.accentBorder
  },
  secondaryBtnText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: "800"
  },
  pressed: {
    opacity: 0.8
  },
  disabled: {
    opacity: 0.55
  },
  noticeText: {
    color: COLORS.green,
    fontSize: 11,
    marginTop: 10
  },
  errorText: {
    color: COLORS.error,
    fontSize: 11,
    marginTop: 10
  },
  infoBox: {
    padding: 13,
    borderRadius: RADII.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  infoTitle: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "800",
    marginBottom: 4
  },
  infoBody: {
    color: COLORS.textSecondary,
    fontSize: 11,
    lineHeight: 17
  },
  infoHighlight: {
    color: COLORS.green,
    fontWeight: "700"
  },
  infoWarn: {
    color: COLORS.amber,
    fontWeight: "700"
  },
  section: {
    gap: 10
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800"
  },
  repoCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: RADII.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8
  },
  repoInfo: {
    flex: 1,
    minWidth: 0
  },
  repoName: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700"
  },
  repoUrl: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 2
  },
  iconBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.card
  },
  iconBtnText: {
    color: COLORS.accent,
    fontSize: 14,
    fontWeight: "800"
  },
  deleteBtn: {
    backgroundColor: COLORS.errorSoft
  },
  deleteBtnText: {
    color: COLORS.error,
    fontSize: 11,
    fontWeight: "700"
  },
  filterRow: {
    flexDirection: "row",
    gap: 8
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceElevated
  },
  filterChipActive: {
    borderColor: COLORS.accentBorder,
    backgroundColor: COLORS.active
  },
  filterChipText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "600"
  },
  filterChipTextActive: {
    color: COLORS.accent,
    fontWeight: "800"
  },
  searchInput: {
    height: 42,
    paddingHorizontal: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceElevated,
    color: COLORS.text,
    fontSize: 12
  },
  warnBanner: {
    padding: 11,
    borderRadius: RADII.md,
    backgroundColor: COLORS.amberSoft,
    borderWidth: 1,
    borderColor: "rgba(245, 184, 65, 0.35)"
  },
  warnBannerText: {
    color: COLORS.amber,
    fontSize: 11,
    lineHeight: 16
  },
  emptyBox: {
    padding: 20,
    borderRadius: RADII.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center"
  },
  pluginCard: {
    padding: 13,
    borderRadius: RADII.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  pluginTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11
  },
  pluginIcon: {
    width: 42,
    height: 42,
    borderRadius: 11,
    backgroundColor: COLORS.card
  },
  pluginIconFallback: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  pluginIconText: {
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: "800"
  },
  pluginMeta: {
    flex: 1,
    minWidth: 0
  },
  pluginTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6
  },
  pluginName: {
    flex: 1,
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "800"
  },
  pluginVersion: {
    color: COLORS.muted,
    fontSize: 11
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 4
  },
  runtimeBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6
  },
  jsBadge: {
    backgroundColor: COLORS.greenSoft
  },
  dexBadge: {
    backgroundColor: COLORS.amberSoft
  },
  runtimeBadgeText: {
    fontSize: 10,
    fontWeight: "800"
  },
  jsBadgeText: {
    color: COLORS.green
  },
  dexBadgeText: {
    color: COLORS.amber
  },
  statusText: {
    color: COLORS.textSecondary,
    fontSize: 10
  },
  langText: {
    color: COLORS.muted,
    fontSize: 10
  },
  pluginDesc: {
    color: COLORS.textSecondary,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 9
  },
  pluginFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 11,
    gap: 8
  },
  repoTag: {
    flex: 1,
    color: COLORS.muted,
    fontSize: 10
  },
  pluginActions: {
    flexDirection: "row",
    gap: 8
  },
  installBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.accent
  },
  installBtnText: {
    color: COLORS.background,
    fontSize: 11,
    fontWeight: "800"
  },
  runBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.green
  },
  runBtnText: {
    color: COLORS.background,
    fontSize: 11,
    fontWeight: "800"
  },
  installedInfoPill: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.greenSoft
  },
  installedInfoText: {
    color: COLORS.green,
    fontSize: 11,
    fontWeight: "800"
  },
  removeSmallBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.errorSoft
  },
  removeSmallText: {
    color: COLORS.error,
    fontSize: 11,
    fontWeight: "700"
  },
  dexInfoBtn: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  dexInfoBtnText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "700"
  }
});
