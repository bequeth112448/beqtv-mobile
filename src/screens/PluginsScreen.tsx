import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Keyboard,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { isNativeCs3Supported } from "../cloudstream/nativeBridge";
import {
  cleanResourceUrl,
  formatFileSize,
  getPluginStatusInfo
} from "../cloudstream/repo";
import type {
  CloudStreamPluginEntry,
  CloudStreamRepo,
  InstalledPlugin
} from "../cloudstream/types";
import { FocusablePressable } from "../components/FocusablePressable";
import { LanguageFlag } from "../components/LanguageFlag";
import { matchesSearchQuery, tokenizeSearchQuery } from "../searchUtils";
import { COLORS, RADII, type ThemePreset, useTheme } from "../theme";

type PluginsScreenProps = {
  repos: CloudStreamRepo[];
  installedPlugins: InstalledPlugin[];
  preferredRepoId?: string | null;
  busy: boolean;
  error: string;
  notice: string;
  onAddRepo: (url: string) => Promise<void>;
  onRefreshRepo: (repo: CloudStreamRepo) => Promise<void>;
  onRemoveRepo: (repoId: string) => void;
  onAddJsProviderUrl: (url: string) => Promise<void>;
  onInstallPlugin: (
    plugin: CloudStreamPluginEntry,
    repoName: string,
    parentRepo?: CloudStreamRepo
  ) => void;
  onUninstallPlugin: (pluginId: string, pluginUrl?: string) => void;
  onOpenInDiscover: (pluginId: string) => void;
};

type PluginRowItem = {
  key: string;
  plugin: CloudStreamPluginEntry;
  repoName: string;
  parentRepo?: CloudStreamRepo;
  isInstalled: boolean;
  canRunInDiscover: boolean;
  runTargetId: string;
};

const INSTALLED_SCOPE = "__installed__";

type PluginCardProps = {
  plugin: CloudStreamPluginEntry;
  repoName: string;
  parentRepo?: CloudStreamRepo;
  isInstalled: boolean;
  canRunInDiscover: boolean;
  runTargetId: string;
  nativeCs3Available: boolean;
  busy: boolean;
  theme: ThemePreset;
  onInstall: (
    plugin: CloudStreamPluginEntry,
    repoName: string,
    parentRepo?: CloudStreamRepo
  ) => void;
  onUninstall: (pluginId: string, pluginUrl?: string) => void;
  onOpenInDiscover: (pluginId: string) => void;
  onShowDexNotice: (pluginName: string) => void;
};

const PluginItemCard = React.memo(function PluginItemCard({
  plugin,
  repoName,
  parentRepo,
  isInstalled,
  canRunInDiscover,
  runTargetId,
  nativeCs3Available,
  busy,
  theme,
  onInstall,
  onUninstall,
  onOpenInDiscover,
  onShowDexNotice
}: PluginCardProps) {
  const isJs = plugin.runtimeType === "js-provider";
  const statusInfo = getPluginStatusInfo(plugin.status);
  const sizeText = formatFileSize(plugin.fileSize);

  return (
    <View style={[styles.pluginCard, { backgroundColor: theme.surfaceElevated }]}>
      <View style={styles.pluginTop}>
        {plugin.iconUrl ? (
          <Image source={{ uri: plugin.iconUrl }} style={styles.pluginIcon} />
        ) : (
          <View style={[styles.pluginIcon, styles.pluginIconFallback]}>
            <Text style={[styles.pluginIconText, { color: theme.accent }]}>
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
            {!!plugin.language && <LanguageFlag language={plugin.language} />}
            <View style={[styles.runtimeBadge, isJs ? styles.jsBadge : styles.dexBadge]}>
              <Text
                style={[
                  styles.runtimeBadgeText,
                  isJs ? styles.jsBadgeText : styles.dexBadgeText
                ]}
              >
                {isJs ? "JS" : ".cs3"}
              </Text>
            </View>
            <Text style={styles.statusText}>• {statusInfo.label}</Text>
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
                  <FocusablePressable
                    onPress={() => onOpenInDiscover(runTargetId)}
                    style={styles.runBtn}
                  >
                    <Text style={styles.runBtnText}>Çalıştır</Text>
                  </FocusablePressable>
                ) : (
                  <FocusablePressable
                    disabled={busy}
                    onPress={() => onInstall(plugin, repoName, parentRepo)}
                    style={[
                      styles.installedInfoPill,
                      busy && styles.disabled
                    ]}
                  >
                    <Text style={styles.installedInfoText}>Alt Repoları Kur</Text>
                  </FocusablePressable>
                )}
                <FocusablePressable
                  disabled={busy}
                  onPress={() => onUninstall(plugin.id, plugin.url)}
                  style={styles.removeSmallBtn}
                >
                  <Text style={styles.removeSmallText}>Kaldır</Text>
                </FocusablePressable>
              </>
            ) : (
              <FocusablePressable
                disabled={busy}
                onPress={() => onInstall(plugin, repoName, parentRepo)}
                style={[
                  styles.installBtn,
                  { backgroundColor: theme.accent },
                  busy && styles.disabled
                ]}
              >
                <Text style={styles.installBtnText}>Yükle</Text>
              </FocusablePressable>
            )
          ) : (
            <FocusablePressable
              onPress={() => onShowDexNotice(plugin.name)}
              style={styles.dexInfoBtn}
            >
              <Text style={styles.dexInfoBtnText}>DEX Bilgisi</Text>
            </FocusablePressable>
          )}
        </View>
      </View>
    </View>
  );
});

export function PluginsScreen({
  repos,
  installedPlugins,
  preferredRepoId,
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
  const nativeCs3Available = useMemo(() => isNativeCs3Supported(), []);
  const [inputUrl, setInputUrl] = useState("");
  const [showAddForm, setShowAddForm] = useState(() => repos.length === 0);
  const [selectedScope, setSelectedScope] = useState<string>(() =>
    repos[0]?.id ?? INSTALLED_SCOPE
  );
  const [search, setSearch] = useState("");
  const [searchAllRepos, setSearchAllRepos] = useState(false);
  const [selectedPluginNotice, setSelectedPluginNotice] = useState("");

  useEffect(() => {
    if (preferredRepoId && repos.some(r => r.id === preferredRepoId)) {
      setSelectedScope(preferredRepoId);
    }
  }, [preferredRepoId, repos]);

  useEffect(() => {
    if (repos.length === 0) {
      setShowAddForm(true);
      if (selectedScope !== INSTALLED_SCOPE) {
        setSelectedScope(INSTALLED_SCOPE);
      }
      return;
    }
    if (
      selectedScope !== INSTALLED_SCOPE &&
      !repos.some(r => r.id === selectedScope)
    ) {
      setSelectedScope(repos[0].id);
    }
  }, [repos, selectedScope]);

  const installedLookup = useMemo(() => {
    const map = new Map<string, InstalledPlugin>();
    for (const p of installedPlugins) {
      map.set(p.id, p);
      const baseId = p.id.split("::")[0];
      if (!map.has(baseId)) {
        map.set(baseId, p);
      }
      const cleanUrl = cleanResourceUrl(p.url);
      if (cleanUrl && !map.has(`url:${cleanUrl}`)) {
        map.set(`url:${cleanUrl}`, p);
      }
    }
    return map;
  }, [installedPlugins]);

  const selectedRepo = useMemo(
    () => repos.find(r => r.id === selectedScope) || null,
    [repos, selectedScope]
  );

  const visibleItems = useMemo<PluginRowItem[]>(() => {
    const tokens = tokenizeSearchQuery(search);

    const matchesEntry = (plugin: CloudStreamPluginEntry, repoName: string) => {
      if (tokens.length === 0) return true;
      const combined = `${plugin.name} ${plugin.description || ""} ${plugin.language || ""} ${plugin.tvTypes.join(" ")} ${repoName}`;
      return matchesSearchQuery(combined, search, tokens);
    };

    const buildRow = (
      keyPrefix: string,
      plugin: CloudStreamPluginEntry,
      repoName: string,
      parentRepo?: CloudStreamRepo
    ): PluginRowItem => {
      const baseId = plugin.id.split("::")[0];
      const cleanUrl = cleanResourceUrl(plugin.url);
      const installedEntry =
        installedLookup.get(plugin.id) ||
        installedLookup.get(baseId) ||
        (cleanUrl ? installedLookup.get(`url:${cleanUrl}`) : undefined);
      const isInstalled = Boolean(installedEntry);
      const canRunInDiscover = installedEntry?.hasMainApi !== false;
      const runTargetId = installedEntry?.id || plugin.id;

      return {
        key: `${keyPrefix}-${plugin.id}`,
        plugin,
        repoName,
        parentRepo,
        isInstalled,
        canRunInDiscover,
        runTargetId
      };
    };

    if (selectedScope === INSTALLED_SCOPE && !(tokens.length > 0 && searchAllRepos)) {
      return installedPlugins
        .filter(p => matchesEntry(p, p.repoName))
        .map(p =>
          buildRow(
            "inst",
            p,
            p.repoName,
            repos.find(r => r.id === p.repoId || r.name === p.repoName)
          )
        );
    }

    if (tokens.length > 0 && searchAllRepos) {
      const results: PluginRowItem[] = [];
      for (const repo of repos) {
        for (const plugin of repo.plugins) {
          if (matchesEntry(plugin, repo.name)) {
            results.push(buildRow(repo.id, plugin, repo.name, repo));
          }
        }
      }
      return results;
    }

    if (!selectedRepo) return [];
    return selectedRepo.plugins
      .filter(plugin => matchesEntry(plugin, selectedRepo.name))
      .map(plugin =>
        buildRow(selectedRepo.id, plugin, selectedRepo.name, selectedRepo)
      );
  }, [
    installedLookup,
    installedPlugins,
    repos,
    search,
    searchAllRepos,
    selectedRepo,
    selectedScope
  ]);

  async function handleSubmitRepo() {
    if (!inputUrl.trim()) return;
    Keyboard.dismiss();
    setSelectedPluginNotice("");
    await onAddRepo(inputUrl);
    setInputUrl("");
  }

  async function handleSubmitJsProvider() {
    if (!inputUrl.trim()) return;
    Keyboard.dismiss();
    setSelectedPluginNotice("");
    await onAddJsProviderUrl(inputUrl);
    setInputUrl("");
  }

  const handleShowDexNotice = useCallback((pluginName: string) => {
    setSelectedPluginNotice(
      `${pluginName} bir .cs3 (Android Kotlin DEX) eklentisidir. Expo Go'da çalıştırılamaz; derlenmiş BeqTV APK ile çalıştırılabilir.`
    );
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: PluginRowItem }) => (
      <PluginItemCard
        plugin={item.plugin}
        repoName={item.repoName}
        parentRepo={item.parentRepo}
        isInstalled={item.isInstalled}
        canRunInDiscover={item.canRunInDiscover}
        runTargetId={item.runTargetId}
        nativeCs3Available={nativeCs3Available}
        busy={busy}
        theme={theme}
        onInstall={onInstallPlugin}
        onUninstall={onUninstallPlugin}
        onOpenInDiscover={onOpenInDiscover}
        onShowDexNotice={handleShowDexNotice}
      />
    ),
    [
      busy,
      handleShowDexNotice,
      nativeCs3Available,
      onInstallPlugin,
      onOpenInDiscover,
      onUninstallPlugin,
      theme
    ]
  );

  const keyExtractor = useCallback((item: PluginRowItem) => item.key, []);

  const headerElement = (
    <View style={styles.headerBlock}>
      {/* Compact / Collapsible Repo & JS Provider Add Card */}
      <View style={[styles.card, { backgroundColor: theme.surfaceElevated }]}>
        <View style={styles.cardHeaderRow}>
          <View style={styles.cardTitleWrap}>
            <Text style={styles.cardTitle}>CloudStream Repo & Eklenti</Text>
            {!showAddForm && repos.length > 0 && (
              <Text style={styles.cardSubtitleCompact}>
                {repos.length} repo ekli • {installedPlugins.length} eklenti kurulu
              </Text>
            )}
          </View>
          {repos.length > 0 && (
            <FocusablePressable
              onPress={() => setShowAddForm(prev => !prev)}
              style={[
                styles.toggleFormBtn,
                { backgroundColor: theme.card, borderColor: theme.accentBorder }
              ]}
            >
              <Text style={[styles.toggleFormText, { color: theme.accent }]}>
                {showAddForm ? "Gizle" : "+ Yeni Repo Ekle"}
              </Text>
            </FocusablePressable>
          )}
        </View>

        {showAddForm && (
          <>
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
              <FocusablePressable
                disabled={busy}
                onPress={() => void handleSubmitRepo()}
                style={[
                  styles.primaryBtn,
                  { backgroundColor: theme.accent },
                  busy && styles.disabled
                ]}
              >
                {busy ? (
                  <ActivityIndicator color={COLORS.background} size="small" />
                ) : (
                  <Text style={styles.primaryBtnText}>Repo Ekle</Text>
                )}
              </FocusablePressable>
              <FocusablePressable
                disabled={busy}
                onPress={() => void handleSubmitJsProvider()}
                style={[
                  styles.secondaryBtn,
                  { backgroundColor: theme.card, borderColor: theme.accentBorder },
                  busy && styles.disabled
                ]}
              >
                <Text style={[styles.secondaryBtnText, { color: theme.accent }]}>
                  JS Sağlayıcı Ekle
                </Text>
              </FocusablePressable>
            </View>
          </>
        )}

        {!!notice && <Text style={styles.noticeText}>{notice}</Text>}
        {!!error && <Text style={styles.errorText}>{error}</Text>}
      </View>

      {/* Repository Selector Tabs */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Repolar ({repos.length})</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.repoTabsRow}
        >
          {repos.map(repo => {
            const active = selectedScope === repo.id && !(search.trim() && searchAllRepos);
            return (
              <FocusablePressable
                key={repo.id}
                onPress={() => {
                  setSelectedScope(repo.id);
                  setSearchAllRepos(false);
                }}
                style={[
                  styles.repoTabChip,
                  { backgroundColor: theme.surfaceElevated },
                  active && {
                    backgroundColor: theme.active,
                    borderColor: theme.accentBorder
                  }
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    styles.repoTabTitle,
                    active && { color: theme.accent }
                  ]}
                >
                  {repo.name}
                </Text>
                <View
                  style={[
                    styles.repoCountBadge,
                    { backgroundColor: active ? theme.accentSoft : theme.card }
                  ]}
                >
                  <Text
                    style={[
                      styles.repoCountText,
                      active && { color: theme.accent }
                    ]}
                  >
                    {repo.plugins.length}
                  </Text>
                </View>
              </FocusablePressable>
            );
          })}

          <FocusablePressable
            onPress={() => {
              setSelectedScope(INSTALLED_SCOPE);
              setSearchAllRepos(false);
            }}
            style={[
              styles.repoTabChip,
              { backgroundColor: theme.surfaceElevated },
              selectedScope === INSTALLED_SCOPE &&
                !(search.trim() && searchAllRepos) && {
                  backgroundColor: theme.active,
                  borderColor: theme.accentBorder
                }
            ]}
          >
            <Text
              style={[
                styles.repoTabTitle,
                selectedScope === INSTALLED_SCOPE &&
                  !(search.trim() && searchAllRepos) && { color: theme.accent }
              ]}
            >
              Yüklü Eklentiler
            </Text>
            <View style={[styles.repoCountBadge, { backgroundColor: theme.card }]}>
              <Text style={styles.repoCountText}>{installedPlugins.length}</Text>
            </View>
          </FocusablePressable>
        </ScrollView>

        {/* Active Repo Info & Actions Bar */}
        {selectedRepo && selectedScope !== INSTALLED_SCOPE && (
          <View style={[styles.selectedRepoBar, { backgroundColor: theme.surfaceElevated }]}>
            <View style={styles.repoInfo}>
              <Text numberOfLines={1} style={styles.repoName}>
                {selectedRepo.name} ({selectedRepo.plugins.length} eklenti)
              </Text>
              <Text numberOfLines={1} style={styles.repoUrl}>
                {selectedRepo.description || selectedRepo.url}
              </Text>
            </View>
            <FocusablePressable
              disabled={busy}
              onPress={() => void onRefreshRepo(selectedRepo)}
              style={[styles.iconBtn, { backgroundColor: theme.card }]}
            >
              <Text style={[styles.iconBtnText, { color: theme.accent }]}>↻ Yenile</Text>
            </FocusablePressable>
            <FocusablePressable
              onPress={() => onRemoveRepo(selectedRepo.id)}
              style={[styles.iconBtn, styles.deleteBtn]}
            >
              <Text style={styles.deleteBtnText}>Sil</Text>
            </FocusablePressable>
          </View>
        )}
      </View>

      {/* Search within Selected Repo or All Repos */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            {search.trim() && searchAllRepos
              ? `Tüm Repolarda Arama (${visibleItems.length})`
              : selectedScope === INSTALLED_SCOPE
                ? `Yüklü Eklentiler (${visibleItems.length})`
                : `${selectedRepo?.name || "Eklentiler"} (${visibleItems.length})`}
          </Text>

          {repos.length > 1 && (
            <FocusablePressable
              onPress={() => setSearchAllRepos(prev => !prev)}
              style={[
                styles.scopeToggleChip,
                { backgroundColor: theme.surfaceElevated },
                searchAllRepos && {
                  borderColor: theme.accentBorder,
                  backgroundColor: theme.active
                }
              ]}
            >
              <Text
                style={[
                  styles.scopeToggleText,
                  searchAllRepos && { color: theme.accent, fontWeight: "800" }
                ]}
              >
                {searchAllRepos ? "🌐 Tüm Repolarda Ara" : "📁 Seçili Repoda Ara"}
              </Text>
            </FocusablePressable>
          )}
        </View>

        <View style={[styles.searchBox, { backgroundColor: theme.surfaceElevated }]}>
          <Text style={styles.searchGlyph}>⌕</Text>
          <TextInput
            onChangeText={setSearch}
            placeholder={
              searchAllRepos
                ? "Tüm ekli repolardaki eklentilerde ara…"
                : `${selectedRepo?.name || "Liste"} içinde eklenti ara…`
            }
            placeholderTextColor={COLORS.muted}
            style={styles.searchInput}
            value={search}
          />
          {!!search && (
            <FocusablePressable onPress={() => setSearch("")} style={styles.clearBtn}>
              <Text style={styles.clearBtnText}>×</Text>
            </FocusablePressable>
          )}
        </View>

        {!!selectedPluginNotice && (
          <View style={styles.warnBanner}>
            <Text style={styles.warnBannerText}>{selectedPluginNotice}</Text>
          </View>
        )}
      </View>
    </View>
  );

  return (
    <FlatList
      data={visibleItems}
      extraData={busy}
      keyExtractor={keyExtractor}
      renderItem={renderItem}
      ListHeaderComponent={headerElement}
      ListEmptyComponent={
        <View style={[styles.emptyBox, { backgroundColor: theme.surfaceElevated }]}>
          <Text style={styles.emptyText}>
            {repos.length === 0 && selectedScope !== INSTALLED_SCOPE
              ? "Henüz CloudStream reposu eklemedin. Yukarıdan repo.json veya GitHub bağlantısı ekleyebilirsin."
              : selectedScope === INSTALLED_SCOPE && installedPlugins.length === 0
                ? "Henüz kurulu eklenti yok. Yukarıdan bir repo seçip istediğin eklentiyi yükleyebilirsin."
                : "Aramaya uygun eklenti bulunamadı."}
          </Text>
        </View>
      }
      initialNumToRender={10}
      maxToRenderPerBatch={10}
      windowSize={5}
      removeClippedSubviews={Platform.OS === "android"}
      keyboardShouldPersistTaps="handled"
      style={styles.container}
      contentContainerStyle={styles.content}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1
  },
  content: {
    padding: 16,
    paddingBottom: 32,
    gap: 10
  },
  headerBlock: {
    gap: 14,
    marginBottom: 4
  },
  card: {
    padding: 14,
    borderRadius: RADII.lg,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10
  },
  cardTitleWrap: {
    flex: 1
  },
  cardTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800"
  },
  cardSubtitleCompact: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 2
  },
  toggleFormBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADII.sm,
    borderWidth: 1
  },
  toggleFormText: {
    fontSize: 11,
    fontWeight: "800"
  },
  cardSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 6
  },
  input: {
    height: 44,
    marginTop: 10,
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
    height: 42,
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
    height: 42,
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
  section: {
    gap: 9
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
    flexShrink: 1
  },
  repoTabsRow: {
    gap: 8,
    paddingVertical: 2
  },
  repoTabChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    maxWidth: 220
  },
  repoTabTitle: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700",
    flexShrink: 1
  },
  repoCountBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADII.pill
  },
  repoCountText: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: "800"
  },
  selectedRepoBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RADII.md,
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
    fontSize: 12,
    fontWeight: "700"
  },
  repoUrl: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 2
  },
  iconBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.card
  },
  iconBtnText: {
    color: COLORS.accent,
    fontSize: 11,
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
  scopeToggleChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  scopeToggleText: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: "700"
  },
  searchBox: {
    height: 42,
    paddingHorizontal: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: "row",
    alignItems: "center"
  },
  searchGlyph: {
    color: COLORS.muted,
    fontSize: 17,
    marginRight: 6
  },
  searchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 12
  },
  clearBtn: {
    paddingHorizontal: 6,
    paddingVertical: 2
  },
  clearBtnText: {
    color: COLORS.muted,
    fontSize: 19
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
    padding: 12,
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
    width: 40,
    height: 40,
    borderRadius: 10,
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
    fontSize: 12,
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
    marginTop: 5
  },
  runtimeBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5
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
    marginTop: 8
  },
  pluginFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 10,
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
    paddingHorizontal: 13,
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
