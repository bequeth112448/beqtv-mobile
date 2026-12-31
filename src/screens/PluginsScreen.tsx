import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Keyboard,
  Modal,
  Platform,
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
import { AnimatedModalCard } from "../components/AnimatedModalCard";
import { FocusablePressable } from "../components/FocusablePressable";
import { TvTextInput } from "../components/TvTextInput";
import { LanguageFlag } from "../components/LanguageFlag";
import { ScreenBackdrop } from "../components/ScreenBackdrop";
import { CloseIcon, RefreshIcon, SearchIcon } from "../components/PlayerIcons";
import { matchesSearchQuery, tokenizeSearchQuery } from "../searchUtils";
import { COLORS, RADII, type ThemePreset, useTheme } from "../theme";
import { useAppSafeInsets } from "../safeArea";
import { type TvScale, useTvScale } from "../tvScale";

type PluginsScreenProps = {
  isTvLayout?: boolean;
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
  tv: TvScale;
  onInstall: (
    plugin: CloudStreamPluginEntry,
    repoName: string,
    parentRepo?: CloudStreamRepo
  ) => void;
  onUninstall: (pluginId: string, pluginUrl?: string) => void;
  onOpenInDiscover: (pluginId: string) => void;
  onShowDexNotice: (pluginName: string) => void;
};

const PluginModalRow = React.memo(function PluginModalRow({
  plugin,
  repoName,
  parentRepo,
  isInstalled,
  canRunInDiscover,
  runTargetId,
  nativeCs3Available,
  busy,
  theme,
  tv,
  onInstall,
  onUninstall,
  onOpenInDiscover,
  onShowDexNotice
}: PluginCardProps) {
  const isJs = plugin.runtimeType === "js-provider";
  const statusInfo = getPluginStatusInfo(plugin.status);
  const sizeText = formatFileSize(plugin.fileSize);

  return (
    <View
      style={[
        styles.pluginCard,
        tv.isTv && { padding: tv.pad(12, 18), gap: 10 },
        { backgroundColor: theme.card }
      ]}
    >
      <View style={styles.pluginTop}>
        {plugin.iconUrl ? (
          <Image
            source={{ uri: plugin.iconUrl }}
            fadeDuration={tv.isTv ? 0 : 120}
            resizeMethod={Platform.OS === "android" ? "resize" : undefined}
            style={[
              styles.pluginIcon,
              tv.isTv && { width: tv.dim(40, 56), height: tv.dim(40, 56), borderRadius: 12 }
            ]}
          />
        ) : (
          <View
            style={[
              styles.pluginIcon,
              tv.isTv && { width: tv.dim(40, 56), height: tv.dim(40, 56), borderRadius: 12 },
              styles.pluginIconFallback
            ]}
          >
            <Text style={[styles.pluginIconText, tv.isTv && { fontSize: tv.font(13, 18) }, { color: theme.accent }]}>
              {plugin.name.slice(0, 2).toUpperCase()}
            </Text>
          </View>
        )}

        <View style={styles.pluginMeta}>
          <View style={styles.pluginTitleRow}>
            <Text
              numberOfLines={1}
              style={[styles.pluginName, tv.isTv && { fontSize: tv.font(14, 20) }]}
            >
              {plugin.name}
            </Text>
            <Text style={[styles.pluginVersion, tv.isTv && { fontSize: tv.font(11, 14) }]}>
              v{plugin.version}
            </Text>
          </View>
          <View style={styles.badgeRow}>
            {!!plugin.language && <LanguageFlag language={plugin.language} />}
            <View style={[styles.runtimeBadge, isJs ? styles.jsBadge : styles.dexBadge]}>
              <Text
                style={[
                  styles.runtimeBadgeText,
                  tv.isTv && { fontSize: tv.font(9, 12) },
                  isJs ? styles.jsBadgeText : styles.dexBadgeText
                ]}
              >
                {isJs ? "JS" : ".cs3"}
              </Text>
            </View>
            <Text style={[styles.statusText, tv.isTv && { fontSize: tv.font(10, 14) }]}>
              • {statusInfo.label}
            </Text>
            {!!sizeText && (
              <Text style={[styles.langText, tv.isTv && { fontSize: tv.font(10, 14) }]}>
                • {sizeText}
              </Text>
            )}
          </View>
        </View>
      </View>

      {!!plugin.description && (
        <Text
          numberOfLines={2}
          style={[
            styles.pluginDesc,
            tv.isTv && {
              fontSize: tv.font(11, 15),
              lineHeight: Math.round(tv.font(11, 15) * 1.42)
            }
          ]}
        >
          {plugin.description}
        </Text>
      )}

      <View style={styles.pluginFooter}>
        <Text
          numberOfLines={1}
          style={[styles.repoTag, tv.isTv && { fontSize: tv.font(10, 14) }]}
        >
          {plugin.tvTypes.length ? plugin.tvTypes.join(", ") : repoName}
        </Text>

        <View style={styles.pluginActions}>
          {isJs || nativeCs3Available ? (
            isInstalled ? (
              <>
                {canRunInDiscover ? (
                  <FocusablePressable
                    disableFocusScale
                    onPress={() => onOpenInDiscover(runTargetId)}
                    style={[
                      styles.runBtn,
                      tv.isTv && { paddingHorizontal: tv.pad(14, 20), paddingVertical: tv.pad(7, 10) }
                    ]}
                  >
                    <Text style={[styles.runBtnText, tv.isTv && { fontSize: tv.font(11, 15) }]}>
                      Aç
                    </Text>
                  </FocusablePressable>
                ) : (
                  <FocusablePressable
                    disableFocusScale
                    disabled={!tv.isTv && busy}
                    onPress={() => {
                      if (busy) return;
                      onInstall(plugin, repoName, parentRepo);
                    }}
                    style={[
                      styles.installedInfoPill,
                      tv.isTv && { paddingHorizontal: tv.pad(12, 16), paddingVertical: tv.pad(7, 10) },
                      busy && styles.disabled
                    ]}
                  >
                    <Text style={[styles.installedInfoText, tv.isTv && { fontSize: tv.font(11, 15) }]}>
                      Alt Repoları Kur
                    </Text>
                  </FocusablePressable>
                )}
                <FocusablePressable
                  disableFocusScale
                  disabled={!tv.isTv && busy}
                  onPress={() => {
                    if (busy) return;
                    onUninstall(plugin.id, plugin.url);
                  }}
                  style={[
                    styles.removeSmallBtn,
                    tv.isTv && { paddingHorizontal: tv.pad(12, 16), paddingVertical: tv.pad(7, 10) },
                    busy && styles.disabled
                  ]}
                >
                  <Text style={[styles.removeSmallText, tv.isTv && { fontSize: tv.font(11, 15) }]}>
                    Kaldır
                  </Text>
                </FocusablePressable>
              </>
            ) : (
              <FocusablePressable
                disableFocusScale
                disabled={!tv.isTv && busy}
                onPress={() => {
                  if (busy) return;
                  onInstall(plugin, repoName, parentRepo);
                }}
                style={[
                  styles.installBtn,
                  tv.isTv && { paddingHorizontal: tv.pad(14, 20), paddingVertical: tv.pad(7, 10) },
                  { backgroundColor: theme.accent },
                  busy && styles.disabled
                ]}
              >
                <Text
                  style={[
                    styles.installBtnText,
                    { color: theme.onAccent },
                    tv.isTv && { fontSize: tv.font(11, 15) }
                  ]}
                >
                  Yükle
                </Text>
              </FocusablePressable>
            )
          ) : (
            <FocusablePressable
              disableFocusScale
              onPress={() => onShowDexNotice(plugin.name)}
              style={[
                styles.dexInfoBtn,
                tv.isTv && { paddingHorizontal: tv.pad(14, 18), paddingVertical: tv.pad(7, 10) }
              ]}
            >
              <Text style={[styles.dexInfoBtnText, tv.isTv && { fontSize: tv.font(11, 15) }]}>
                Bilgi
              </Text>
            </FocusablePressable>
          )}
        </View>
      </View>
    </View>
  );
});

export const PluginsScreen = React.memo(function PluginsScreen({
  isTvLayout = false,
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
  const tv = useTvScale(isTvLayout);
  const safeInsets = useAppSafeInsets(isTvLayout, false);
  const nativeCs3Available = useMemo(() => isNativeCs3Supported(), []);
  const [inputUrl, setInputUrl] = useState("");
  const [showAddForm, setShowAddForm] = useState(() => repos.length === 0);
  const [activeRepoId, setActiveRepoId] = useState<string | null>(null);
  const [modalSearch, setModalSearch] = useState("");
  const [dexNotice, setDexNotice] = useState("");
  const didGrantInitialFocusRef = React.useRef(false);

  const displayRepos = useMemo<CloudStreamRepo[]>(() => {
    const customJsPlugins = installedPlugins.filter(
      p =>
        p.runtimeType === "js-provider" &&
        (p.repoName === "Özel JS" ||
          !repos.some(r => r.id === p.repoId || r.plugins.some(rp => rp.id.split("::")[0] === p.id.split("::")[0])))
    );
    if (customJsPlugins.length === 0) return repos;
    const customRepo: CloudStreamRepo = {
      id: "__custom_js__",
      url: "custom://js-providers",
      name: "Özel JS Sağlayıcılar",
      description: `${customJsPlugins.length} doğrudan eklenen JS / Nuvio / Stremio sağlayıcısı`,
      manifestVersion: 1,
      pluginLists: [],
      plugins: customJsPlugins,
      updatedAt: customJsPlugins[0]?.installedAt || ""
    };
    return [customRepo, ...repos];
  }, [installedPlugins, repos]);

  const activeRepo = useMemo(
    () => displayRepos.find(r => r.id === activeRepoId) || null,
    [activeRepoId, displayRepos]
  );

  const installedLookup = useMemo(() => {
    const map = new Map<string, InstalledPlugin>();
    for (const p of installedPlugins) {
      map.set(p.id, p);
      const baseId = p.id.split("::")[0];
      if (!map.has(baseId)) map.set(baseId, p);
      const cleanUrl = cleanResourceUrl(p.url);
      if (cleanUrl && !map.has(`url:${cleanUrl}`)) {
        map.set(`url:${cleanUrl}`, p);
      }
    }
    return map;
  }, [installedPlugins]);

  const installedCountByRepo = useMemo(() => {
    const counts = new Map<string, number>();
    for (const repo of displayRepos) {
      let c = 0;
      for (const p of repo.plugins) {
        const baseId = p.id.split("::")[0];
        const cleanUrl = cleanResourceUrl(p.url);
        if (
          installedLookup.has(p.id) ||
          installedLookup.has(baseId) ||
          (cleanUrl ? installedLookup.has(`url:${cleanUrl}`) : false)
        ) {
          c += 1;
        }
      }
      counts.set(repo.id, c);
    }
    return counts;
  }, [displayRepos, installedLookup]);

  const modalPlugins = useMemo(() => {
    if (!activeRepo) return [];
    const tokens = tokenizeSearchQuery(modalSearch);
    return activeRepo.plugins.filter(plugin => {
      if (tokens.length === 0) return true;
      const combined = `${plugin.name} ${plugin.description || ""} ${plugin.language || ""} ${plugin.tvTypes.join(" ")}`;
      return matchesSearchQuery(combined, modalSearch, tokens);
    });
  }, [activeRepo, modalSearch]);

  async function handleSubmitRepo() {
    if (!inputUrl.trim()) return;
    Keyboard.dismiss();
    await onAddRepo(inputUrl);
    setInputUrl("");
    setShowAddForm(false);
  }

  async function handleSubmitJsProvider() {
    if (!inputUrl.trim()) return;
    Keyboard.dismiss();
    await onAddJsProviderUrl(inputUrl);
    setInputUrl("");
    setShowAddForm(false);
  }

  const handleOpenInDiscoverFromModal = useCallback(
    (pluginId: string) => {
      setActiveRepoId(null);
      setModalSearch("");
      setDexNotice("");
      onOpenInDiscover(pluginId);
    },
    [onOpenInDiscover]
  );

  const handleShowDexNotice = useCallback((pluginName: string) => {
    setDexNotice(
      `${pluginName} bir .cs3 (Android Kotlin DEX) eklentisidir. Expo Go'da çalıştırılamaz; BeqTV APK ile çalıştırılabilir.`
    );
  }, []);

  const renderRepoCard = useCallback(
    ({ item: repo, index }: { item: CloudStreamRepo; index: number }) => {
      const installedCount = installedCountByRepo.get(repo.id) || 0;
      const effectiveIcon =
        repo.iconUrl || repo.plugins.find(p => Boolean(p.iconUrl))?.iconUrl;
      return (
        <FocusablePressable
          disableFocusScale
          hasTVPreferredFocus={
            isTvLayout && index === 0 && !showAddForm && !didGrantInitialFocusRef.current
          }
          onFocus={() => {
            didGrantInitialFocusRef.current = true;
          }}
          onPress={() => {
            didGrantInitialFocusRef.current = true;
            setModalSearch("");
            setDexNotice("");
            setActiveRepoId(repo.id);
          }}
          focusedStyle={{
            borderColor: theme.accent
          }}
          style={[
            styles.repoCard,
            isTvLayout && { padding: tv.pad(14, 20), gap: tv.pad(12, 16) },
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.borderTint
            }
          ]}
        >
          <View
            style={[
              styles.repoIconBox,
              isTvLayout && {
                width: tv.dim(46, 62),
                height: tv.dim(46, 62),
                borderRadius: tv.dim(12, 15)
              },
              {
                backgroundColor: theme.card,
                borderColor: installedCount > 0 ? theme.accentBorder : COLORS.border,
                overflow: "hidden"
              }
            ]}
          >
            {effectiveIcon ? (
              <Image
                source={{ uri: effectiveIcon }}
                fadeDuration={isTvLayout ? 0 : 120}
                resizeMethod={Platform.OS === "android" ? "resize" : undefined}
                style={{ width: "100%", height: "100%" }}
                resizeMode="cover"
              />
            ) : (
              <Text
                style={[
                  styles.repoIconText,
                  isTvLayout && { fontSize: tv.font(14, 20) },
                  { color: theme.accent }
                ]}
              >
                {repo.name.slice(0, 2).toUpperCase()}
              </Text>
            )}
          </View>

          <View style={styles.repoCardBody}>
            <Text
              numberOfLines={1}
              style={[styles.repoCardTitle, isTvLayout && { fontSize: tv.font(15, 22) }]}
            >
              {repo.name}
            </Text>
            <Text
              numberOfLines={1}
              style={[styles.repoCardDesc, isTvLayout && { fontSize: tv.font(11, 16) }]}
            >
              {repo.description || repo.url}
            </Text>
            <View style={styles.repoBadgeRow}>
              <View style={[styles.infoBadge, { backgroundColor: theme.card }]}>
                <Text style={[styles.infoBadgeText, isTvLayout && { fontSize: tv.font(10, 14) }]}>
                  {repo.plugins.length} eklenti
                </Text>
              </View>
              {installedCount > 0 && (
                <View style={[styles.infoBadge, { backgroundColor: theme.accentSoft }]}>
                  <Text
                    style={[
                      styles.infoBadgeText,
                      isTvLayout && { fontSize: tv.font(10, 14) },
                      { color: theme.accent }
                    ]}
                  >
                    {installedCount} kurulu
                  </Text>
                </View>
              )}
            </View>
          </View>

          <Text
            style={[
              styles.repoChevron,
              isTvLayout && { fontSize: tv.font(22, 30) },
              { color: COLORS.textSecondary }
            ]}
          >
            ›
          </Text>
        </FocusablePressable>
      );
    },
    [installedCountByRepo, isTvLayout, showAddForm, theme, tv]
  );

  const renderModalPlugin = useCallback(
    ({ item: plugin }: { item: CloudStreamPluginEntry }) => {
      if (!activeRepo) return null;
      const baseId = plugin.id.split("::")[0];
      const cleanUrl = cleanResourceUrl(plugin.url);
      const installedEntry =
        installedLookup.get(plugin.id) ||
        installedLookup.get(baseId) ||
        (cleanUrl ? installedLookup.get(`url:${cleanUrl}`) : undefined);
      const isInstalled = Boolean(installedEntry);
      const canRunInDiscover = installedEntry?.hasMainApi !== false;
      const runTargetId = installedEntry?.id || plugin.id;

      return (
        <PluginModalRow
          plugin={plugin}
          repoName={activeRepo.name}
          parentRepo={activeRepo}
          isInstalled={isInstalled}
          canRunInDiscover={canRunInDiscover}
          runTargetId={runTargetId}
          nativeCs3Available={nativeCs3Available}
          busy={busy}
          theme={theme}
          tv={tv}
          onInstall={onInstallPlugin}
          onUninstall={onUninstallPlugin}
          onOpenInDiscover={handleOpenInDiscoverFromModal}
          onShowDexNotice={handleShowDexNotice}
        />
      );
    },
    [
      activeRepo,
      busy,
      handleOpenInDiscoverFromModal,
      handleShowDexNotice,
      installedLookup,
      nativeCs3Available,
      onInstallPlugin,
      onUninstallPlugin,
      theme,
      tv
    ]
  );

  const listHeader = (
    <View style={styles.headerBlock}>
      <View
        style={[
          styles.topCard,
          isTvLayout && { padding: tv.pad(16, 22) },
          { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
        ]}
      >
        <View style={styles.topRow}>
          <View style={styles.topCopy}>
            <Text style={[styles.topTitle, isTvLayout && { fontSize: tv.font(17, 24) }]}>
              Repolar ({displayRepos.length})
            </Text>
            <Text
              style={[
                styles.topSub,
                isTvLayout && { fontSize: tv.font(11, 16) },
                { color: theme.textMuted }
              ]}
            >
              CloudStream repo, Nuvio manifest.json veya JS sağlayıcı ekle
            </Text>
          </View>
          <FocusablePressable
            disableFocusScale
            focusRadius={RADII.pill}
            hasTVPreferredFocus={isTvLayout && displayRepos.length === 0}
            onPress={() => setShowAddForm(prev => !prev)}
            style={[
              styles.addToggleBtn,
              isTvLayout && { paddingHorizontal: tv.pad(14, 22), height: tv.dim(36, 48) },
              {
                backgroundColor: showAddForm ? theme.card : theme.accent,
                borderColor: showAddForm ? theme.accentBorder : theme.accent
              }
            ]}
          >
            <Text
              style={[
                styles.addToggleText,
                isTvLayout && { fontSize: tv.font(12, 16) },
                { color: showAddForm ? theme.accent : theme.onAccent }
              ]}
            >
              {showAddForm ? "Kapat" : "+ Repo Ekle"}
            </Text>
          </FocusablePressable>
        </View>

        {showAddForm && (
          <View style={styles.addForm}>
            <TvTextInput
              isTvLayout={isTvLayout}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              returnKeyType="go"
              onSubmitEditing={() => void handleSubmitRepo()}
              onChangeText={setInputUrl}
              placeholder="repo.json, Nuvio manifest.json, GitHub URL veya !kısakod"
              placeholderTextColor={COLORS.muted}
              containerStyle={[
                styles.input,
                isTvLayout && { height: tv.dim(44, 52), justifyContent: "center" },
                { backgroundColor: theme.surface, borderColor: theme.borderTint, flex: 0 }
              ]}
              style={[
                styles.input,
                isTvLayout && { height: tv.dim(44, 52), fontSize: tv.font(12, 16) },
                { backgroundColor: theme.surface, borderColor: theme.borderTint }
              ]}
              value={inputUrl}
            />
            <View style={styles.actionRow}>
              <FocusablePressable
                disableFocusScale
                focusRadius={RADII.md}
                containerStyle={styles.actionBtnWrap}
                disabled={busy}
                onPress={() => void handleSubmitRepo()}
                style={[
                  styles.primaryBtn,
                  isTvLayout && { height: tv.dim(42, 50) },
                  { backgroundColor: theme.accent },
                  busy && styles.disabled
                ]}
              >
                {busy ? (
                  <ActivityIndicator color={theme.onAccent} size="small" />
                ) : (
                  <Text style={[styles.primaryBtnText, isTvLayout && { fontSize: tv.font(12, 16) }, { color: theme.onAccent }]}>
                    Repo Ekle
                  </Text>
                )}
              </FocusablePressable>
              <FocusablePressable
                disableFocusScale
                focusRadius={RADII.md}
                containerStyle={styles.actionBtnWrap}
                disabled={busy}
                onPress={() => void handleSubmitJsProvider()}
                style={[
                  styles.secondaryBtn,
                  isTvLayout && { height: tv.dim(42, 50) },
                  { backgroundColor: theme.card, borderColor: theme.accentBorder },
                  busy && styles.disabled
                ]}
              >
                <Text style={[styles.secondaryBtnText, isTvLayout && { fontSize: tv.font(12, 16) }, { color: theme.accent }]}>
                  JS / Nuvio Ekle
                </Text>
              </FocusablePressable>
            </View>
          </View>
        )}

        {!!notice && <Text style={[styles.noticeText, isTvLayout && { fontSize: tv.font(11, 14) }]}>{notice}</Text>}
        {!!error && <Text style={[styles.errorText, isTvLayout && { fontSize: tv.font(11, 14) }]}>{error}</Text>}
      </View>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <ScreenBackdrop />
      <FlatList
        data={displayRepos}
        extraData={installedLookup}
        keyExtractor={item => item.id}
        renderItem={renderRepoCard}
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={5}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          <View
            style={[
              styles.emptyBox,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
            ]}
          >
            <Text style={styles.emptyTitle}>Henüz repo eklenmedi</Text>
            <Text style={styles.emptyText}>
              Yukarıdaki "+ Repo Ekle" alanına bir CloudStream repo, Nuvio manifest.json veya JS sağlayıcı bağlantısı yazarak başlayabilirsin.
            </Text>
          </View>
        }
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          !isTvLayout && { paddingBottom: 92 + safeInsets.bottom }
        ]}
      />

      {/* Repo Plugins Popup / Modal (Simple for Mobile & Android TV) */}
      <Modal
        visible={Boolean(activeRepo)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setActiveRepoId(null);
          setModalSearch("");
          setDexNotice("");
        }}
      >
        <View style={styles.modalBackdrop}>
          <AnimatedModalCard
            visible={Boolean(activeRepo)}
            style={[
              styles.modalCard,
              isTvLayout && { maxWidth: 940, padding: tv.pad(18, 26), gap: tv.pad(12, 16) },
              {
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.borderTint
              }
            ]}
          >
            {activeRepo && (
              <>
                <View style={styles.modalHeader}>
                  <View style={styles.modalTitleWrap}>
                    <Text numberOfLines={1} style={[styles.modalTitle, isTvLayout && { fontSize: tv.font(17, 23) }]}>
                      {activeRepo.name}
                    </Text>
                    <Text numberOfLines={1} style={[styles.modalSub, isTvLayout && { fontSize: tv.font(11, 15) }]}>
                      {activeRepo.plugins.length} eklenti •{" "}
                      {installedCountByRepo.get(activeRepo.id) || 0} kurulu
                    </Text>
                  </View>

                  {activeRepo.id !== "__custom_js__" && (
                    <>
                      <FocusablePressable
                        disableFocusScale
                        hasTVPreferredFocus={isTvLayout}
                        disabled={!isTvLayout && busy}
                        onPress={() => {
                          if (busy) return;
                          void onRefreshRepo(activeRepo);
                        }}
                        style={[
                          styles.modalActionBtn,
                          isTvLayout && { paddingHorizontal: tv.pad(14, 20), paddingVertical: tv.pad(9, 12) },
                          { backgroundColor: theme.card },
                          busy && styles.disabled
                        ]}
                      >
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                          <RefreshIcon size={isTvLayout ? tv.dim(14, 18) : 13} color={theme.accent} />
                          <Text
                            style={[
                              styles.modalActionText,
                              isTvLayout && { fontSize: tv.font(12, 15) },
                              { color: theme.accent }
                            ]}
                          >
                            Yenile
                          </Text>
                        </View>
                      </FocusablePressable>

                      <FocusablePressable
                        disableFocusScale
                        disabled={!isTvLayout && busy}
                        onPress={() => {
                          if (busy) return;
                          const removeId = activeRepo.id;
                          setActiveRepoId(null);
                          setModalSearch("");
                          setDexNotice("");
                          onRemoveRepo(removeId);
                        }}
                        style={[
                          styles.modalActionBtn,
                          styles.deleteBtn,
                          isTvLayout && { paddingHorizontal: tv.pad(14, 20), paddingVertical: tv.pad(9, 12) },
                          busy && styles.disabled
                        ]}
                      >
                        <Text style={[styles.deleteBtnText, isTvLayout && { fontSize: tv.font(12, 15) }]}>
                          Sil
                        </Text>
                      </FocusablePressable>
                    </>
                  )}

                  <FocusablePressable
                    disableFocusScale
                    accessibilityLabel="Kapat"
                    onPress={() => {
                      setActiveRepoId(null);
                      setModalSearch("");
                      setDexNotice("");
                    }}
                    style={[
                      styles.closeBtn,
                      isTvLayout && { width: tv.dim(40, 48), height: tv.dim(40, 48) },
                      { backgroundColor: theme.card }
                    ]}
                  >
                    <CloseIcon size={isTvLayout ? tv.dim(18, 22) : 16} color={COLORS.text} />
                  </FocusablePressable>
                </View>

                <View
                  style={[
                    styles.searchBox,
                    isTvLayout && { height: tv.dim(46, 56), paddingHorizontal: tv.pad(14, 18), gap: 8 },
                    { backgroundColor: theme.surface, borderColor: theme.borderTint }
                  ]}
                >
                  <SearchIcon size={isTvLayout ? tv.dim(16, 20) : 15} color={COLORS.muted} />
                  <TvTextInput
                    isTvLayout={isTvLayout}
                    accessibilityLabel={`${activeRepo.name} içinde eklenti ara`}
                    onChangeText={setModalSearch}
                    placeholder={`${activeRepo.name} içinde eklenti ara…`}
                    placeholderTextColor={COLORS.muted}
                    returnKeyType="search"
                    style={[styles.searchInput, isTvLayout && { fontSize: tv.font(13, 17) }]}
                    value={modalSearch}
                  />
                  {!!modalSearch && (
                    <FocusablePressable
                      disableFocusScale
                      focusRadius={8}
                      accessibilityLabel="Aramayı temizle"
                      onPress={() => setModalSearch("")}
                      style={[
                        styles.clearBtn,
                        isTvLayout && { width: 34, height: 34, alignItems: "center", justifyContent: "center" }
                      ]}
                    >
                      <CloseIcon size={isTvLayout ? 18 : 14} color={COLORS.muted} />
                    </FocusablePressable>
                  )}
                </View>

                {!!notice && (
                  <Text style={[styles.modalNotice, isTvLayout && { fontSize: tv.font(12, 15) }]}>
                    {notice}
                  </Text>
                )}
                {!!error && (
                  <Text style={[styles.modalError, isTvLayout && { fontSize: tv.font(12, 15) }]}>
                    {error}
                  </Text>
                )}
                {!!dexNotice && (
                  <View style={styles.warnBanner}>
                    <Text
                      style={[
                        styles.warnBannerText,
                        isTvLayout && {
                          fontSize: tv.font(12, 15),
                          lineHeight: Math.round(tv.font(12, 15) * 1.42)
                        }
                      ]}
                    >
                      {dexNotice}
                    </Text>
                  </View>
                )}

                <FlatList
                  data={modalPlugins}
                  extraData={busy}
                  keyExtractor={p => `${activeRepo.id}-${p.id}`}
                  renderItem={renderModalPlugin}
                  initialNumToRender={10}
                  maxToRenderPerBatch={10}
                  windowSize={5}
                  removeClippedSubviews={Platform.OS === "android" && !isTvLayout}
                  ListEmptyComponent={
                    <Text style={styles.modalEmptyText}>
                      Aramaya uygun eklenti bulunamadı.
                    </Text>
                  }
                  contentContainerStyle={styles.modalList}
                  style={styles.modalListContainer}
                />
              </>
            )}
          </AnimatedModalCard>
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
    gap: 10,
    width: "100%",
    maxWidth: 960,
    alignSelf: "center"
  },
  headerBlock: {
    marginBottom: 4
  },
  topCard: {
    padding: 14,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10
  },
  topCopy: {
    flex: 1,
    minWidth: 0
  },
  topTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800"
  },
  topSub: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 2
  },
  addToggleBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADII.md,
    borderWidth: 1
  },
  addToggleText: {
    fontSize: 12,
    fontWeight: "800"
  },
  addForm: {
    marginTop: 12
  },
  input: {
    height: 44,
    paddingHorizontal: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    color: COLORS.text,
    fontSize: 12
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 10
  },
  actionBtnWrap: {
    flex: 1,
    minWidth: 0
  },
  primaryBtn: {
    width: "100%",
    height: 42,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center"
  },
  primaryBtnText: {
    color: COLORS.background,
    fontSize: 12,
    fontWeight: "800"
  },
  secondaryBtn: {
    width: "100%",
    height: 42,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1
  },
  secondaryBtnText: {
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
  repoCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: RADII.lg,
    borderWidth: 1,
    gap: 12
  },
  repoIconBox: {
    width: 48,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  repoIconText: {
    fontSize: 15,
    fontWeight: "900"
  },
  repoCardBody: {
    flex: 1,
    minWidth: 0
  },
  repoCardTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800"
  },
  repoCardDesc: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 2
  },
  repoBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 6
  },
  infoBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill
  },
  infoBadgeText: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: "700"
  },
  repoChevron: {
    fontSize: 26,
    fontWeight: "600",
    lineHeight: 28
  },
  emptyBox: {
    padding: 24,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    gap: 6
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800"
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center"
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(3, 4, 7, 0.82)",
    alignItems: "center",
    justifyContent: "center",
    padding: 16
  },
  modalCard: {
    width: "100%",
    maxWidth: 720,
    maxHeight: "88%",
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 14,
    gap: 10
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  modalTitleWrap: {
    flex: 1,
    minWidth: 0
  },
  modalTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800"
  },
  modalSub: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 1
  },
  modalActionBtn: {
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: RADII.sm
  },
  modalActionText: {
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
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: RADII.sm,
    alignItems: "center",
    justifyContent: "center"
  },
  closeBtnText: {
    color: COLORS.text,
    fontSize: 22,
    lineHeight: 24
  },
  searchBox: {
    height: 40,
    paddingHorizontal: 11,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: "row",
    alignItems: "center"
  },
  searchGlyph: {
    color: COLORS.muted,
    fontSize: 16,
    marginRight: 6
  },
  searchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 12
  },
  clearBtn: {
    paddingHorizontal: 6
  },
  clearBtnText: {
    color: COLORS.muted,
    fontSize: 18
  },
  modalNotice: {
    color: COLORS.green,
    fontSize: 11
  },
  modalError: {
    color: COLORS.error,
    fontSize: 11
  },
  warnBanner: {
    padding: 10,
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
  modalListContainer: {
    flexGrow: 0
  },
  modalList: {
    gap: 8,
    paddingHorizontal: 4,
    paddingTop: 4,
    paddingBottom: 6
  },
  modalEmptyText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    textAlign: "center",
    paddingVertical: 20
  },
  pluginCard: {
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  pluginTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  pluginIcon: {
    width: 38,
    height: 38,
    borderRadius: 9,
    backgroundColor: COLORS.surface
  },
  pluginIconFallback: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  pluginIconText: {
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
    marginTop: 4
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
    lineHeight: 15,
    marginTop: 6
  },
  pluginFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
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
    borderRadius: RADII.sm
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
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  dexInfoBtnText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "700"
  }
});
