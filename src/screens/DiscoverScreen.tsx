import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { createNativeCs3Provider, isNativeCs3Supported } from "../cloudstream/nativeBridge";
import { createCloudStreamBridge, loadProviderFromPlugin } from "../cloudstream/runtime";
import type {
  CloudStreamJsProvider,
  EpisodeItem,
  ExtractorLink,
  HomePageList,
  InstalledPlugin,
  LoadResponse,
  SearchResponseItem
} from "../cloudstream/types";
import type { PlaybackSource } from "../components/VideoPlayerBar";
import { COLORS, RADII, useTheme } from "../theme";

type DiscoverScreenProps = {
  installedPlugins: InstalledPlugin[];
  activePluginId: string | null;
  onSelectPlugin: (pluginId: string) => void;
  onPlayStream: (source: PlaybackSource) => void;
  onGoToPlugins: () => void;
};

const bridge = createCloudStreamBridge();

export function DiscoverScreen({
  installedPlugins,
  activePluginId,
  onSelectPlugin,
  onPlayStream,
  onGoToPlugins
}: DiscoverScreenProps) {
  const theme = useTheme();
  const nativeCs3Available = isNativeCs3Supported();
  const runnablePlugins = installedPlugins.filter(
    p =>
      p.enabled &&
      p.hasMainApi !== false &&
      (p.runtimeType === "js-provider" || (nativeCs3Available && p.runtimeType === "cs3-dex"))
  );
  const activePlugin =
    runnablePlugins.find(p => p.id === activePluginId) || runnablePlugins[0] || null;

  const [provider, setProvider] = useState<CloudStreamJsProvider | null>(null);
  const [homeLists, setHomeLists] = useState<HomePageList[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResponseItem[] | null>(null);
  const [loadingHome, setLoadingHome] = useState(false);
  const [homeError, setHomeError] = useState("");

  // Detail modal state
  const [detailVisible, setDetailVisible] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailData, setDetailData] = useState<LoadResponse | null>(null);
  const [detailError, setDetailError] = useState("");
  const [links, setLinks] = useState<ExtractorLink[]>([]);
  const [loadingLinks, setLoadingLinks] = useState(false);
  const [selectedEpisodeName, setSelectedEpisodeName] = useState<string>("");

  useEffect(() => {
    let cancelled = false;

    async function initProvider() {
      if (!activePlugin) {
        setProvider(null);
        setHomeLists([]);
        return;
      }

      setLoadingHome(true);
      setHomeError("");
      setSearchResults(null);
      setSearchQuery("");

      try {
        const compiled =
          activePlugin.runtimeType === "cs3-dex"
            ? createNativeCs3Provider(activePlugin)
            : await loadProviderFromPlugin(activePlugin);
        const pages = await compiled.getMainPage(bridge);
        if (!cancelled) {
          setProvider(compiled);
          setHomeLists(pages);
        }
      } catch (err) {
        if (!cancelled) {
          setProvider(null);
          setHomeLists([]);
          setHomeError(
            err instanceof Error ? err.message : "Eklenti içeriği yüklenemedi."
          );
        }
      } finally {
        if (!cancelled) setLoadingHome(false);
      }
    }

    void initProvider();
    return () => {
      cancelled = true;
    };
  }, [activePlugin?.id, activePlugin?.url]);

  async function handleSearch() {
    if (!provider) return;
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults(null);
      return;
    }

    setLoadingHome(true);
    setHomeError("");
    try {
      const results = await provider.search(q, bridge);
      setSearchResults(results);
    } catch (err) {
      setHomeError(err instanceof Error ? err.message : "Arama sırasında hata oluştu.");
    } finally {
      setLoadingHome(false);
    }
  }

  async function openItemDetail(item: SearchResponseItem) {
    if (!provider) return;
    setDetailVisible(true);
    setLoadingDetail(true);
    setDetailData(null);
    setDetailError("");
    setLinks([]);
    setSelectedEpisodeName("");

    try {
      const loaded = await provider.load(item.url, bridge);
      setDetailData(loaded);

      // If movie / live without episodes, automatically fetch links if dataUrl is present
      if ((!loaded.episodes || loaded.episodes.length === 0) && loaded.dataUrl) {
        setLoadingLinks(true);
        try {
          const extracted = await provider.loadLinks(loaded.dataUrl, bridge);
          setLinks(extracted);
        } finally {
          setLoadingLinks(false);
        }
      }
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : "İçerik detayları alınamadı.");
    } finally {
      setLoadingDetail(false);
    }
  }

  async function handleSelectEpisode(episode: EpisodeItem) {
    if (!provider) return;
    setSelectedEpisodeName(episode.name);
    setLoadingLinks(true);
    setDetailError("");
    try {
      const extracted = await provider.loadLinks(episode.data, bridge);
      setLinks(extracted);
      if (extracted.length === 0) {
        setDetailError("Bu bölüm için oynatılabilir akış bulunamadı.");
      }
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : "Akış bağlantıları alınamadı.");
    } finally {
      setLoadingLinks(false);
    }
  }

  function playExtractorLink(link: ExtractorLink) {
    if (!detailData) return;
    const title = selectedEpisodeName
      ? `${detailData.name} • ${selectedEpisodeName}`
      : detailData.name;
    setDetailVisible(false);
    onPlayStream({
      id: `${detailData.url}-${link.url}`,
      title,
      subtitle: `${link.source}${link.quality ? ` (${link.quality})` : ""}`,
      url: link.url,
      isLive: detailData.type === "Live",
      headers: link.headers
    });
  }

  if (runnablePlugins.length === 0) {
    return (
      <View style={styles.emptyState}>
        <View style={styles.emptyBadge}>
          <Text style={styles.emptyBadgeText}>CS</Text>
        </View>
        <Text style={styles.emptyTitle}>Yüklü içerik eklentisi yok</Text>
        <Text style={styles.emptyDesc}>
          CloudStream repo ve eklentilerini (.cs3 veya JS/JSON) yükleyerek film, dizi ve canlı yayınları doğrudan buradan izleyebilirsin.
        </Text>
        <Pressable onPress={onGoToPlugins} style={[styles.ctaBtn, { backgroundColor: theme.accent }]}>
          <Text style={styles.ctaBtnText}>Eklentilere Git</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Active provider selector */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.providerBar}
        >
          {runnablePlugins.map(plugin => {
            const active = activePlugin?.id === plugin.id;
            return (
              <Pressable
                key={plugin.id}
                onPress={() => onSelectPlugin(plugin.id)}
                style={[
                  styles.providerChip,
                  { backgroundColor: theme.surfaceElevated },
                  active && { borderColor: theme.accentBorder, backgroundColor: theme.active }
                ]}
              >
                <Text
                  style={[
                    styles.providerChipText,
                    active && { color: theme.accent, fontWeight: "800" }
                  ]}
                >
                  {plugin.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Search box */}
        <View style={styles.searchRow}>
          <View style={[styles.searchBox, { backgroundColor: theme.surfaceElevated }]}>
            <Text style={styles.searchGlyph}>⌕</Text>
            <TextInput
              onChangeText={text => {
                setSearchQuery(text);
                if (!text.trim()) setSearchResults(null);
              }}
              onSubmitEditing={() => void handleSearch()}
              placeholder={`${activePlugin?.name || "Eklenti"} içinde ara…`}
              placeholderTextColor={COLORS.muted}
              returnKeyType="search"
              style={styles.searchInput}
              value={searchQuery}
            />
            {!!searchQuery && (
              <Pressable
                onPress={() => {
                  setSearchQuery("");
                  setSearchResults(null);
                }}
              >
                <Text style={styles.clearText}>×</Text>
              </Pressable>
            )}
          </View>
          <Pressable onPress={() => void handleSearch()} style={[styles.searchBtn, { backgroundColor: theme.accent }]}>
            <Text style={styles.searchBtnText}>Ara</Text>
          </Pressable>
        </View>

        {!!homeError && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>{homeError}</Text>
          </View>
        )}

        {loadingHome ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={COLORS.accent} size="large" />
            <Text style={styles.loadingText}>İçerikler yükleniyor…</Text>
          </View>
        ) : searchResults !== null ? (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Arama Sonuçları ({searchResults.length})</Text>
              <Pressable onPress={() => setSearchResults(null)}>
                <Text style={styles.linkText}>Ana Sayfaya Dön</Text>
              </Pressable>
            </View>
            {searchResults.length === 0 ? (
              <Text style={styles.emptySearchText}>Eşleşen içerik bulunamadı.</Text>
            ) : (
              <View style={styles.grid}>
                {searchResults.map((item, idx) => (
                  <PosterCard key={`${item.url}-${idx}`} item={item} onPress={() => void openItemDetail(item)} />
                ))}
              </View>
            )}
          </View>
        ) : (
          homeLists.map((category, catIdx) => (
            <View key={`${category.name}-${catIdx}`} style={styles.section}>
              <Text style={styles.sectionTitle}>{category.name}</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.carousel}
              >
                {category.list.map((item, idx) => (
                  <PosterCard
                    key={`${item.url}-${idx}`}
                    item={item}
                    onPress={() => void openItemDetail(item)}
                  />
                ))}
              </ScrollView>
            </View>
          ))
        )}
      </ScrollView>

      {/* Content Detail Modal */}
      <Modal
        animationType="slide"
        transparent
        visible={detailVisible}
        onRequestClose={() => setDetailVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.detailSheet, { backgroundColor: theme.surfaceElevated }]}>
            <View style={styles.modalHandle} />
            <Pressable onPress={() => setDetailVisible(false)} style={styles.detailCloseBtn}>
              <Text style={styles.detailCloseText}>×</Text>
            </Pressable>

            {loadingDetail ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator color={COLORS.accent} size="large" />
                <Text style={styles.loadingText}>Detaylar getiriliyor…</Text>
              </View>
            ) : detailError && !detailData ? (
              <View style={styles.loadingBox}>
                <Text style={styles.errorBannerText}>{detailError}</Text>
              </View>
            ) : detailData ? (
              <ScrollView contentContainerStyle={styles.detailScroll}>
                <View style={styles.detailHeader}>
                  {detailData.posterUrl ? (
                    <Image
                      source={{
                        uri: detailData.posterUrl,
                        headers: detailData.posterHeaders
                      }}
                      style={styles.detailPoster}
                    />
                  ) : (
                    <View style={[styles.detailPoster, styles.posterFallback]}>
                      <Text style={styles.posterFallbackText}>CS</Text>
                    </View>
                  )}
                  <View style={styles.detailMeta}>
                    <Text style={styles.detailTitle}>{detailData.name}</Text>
                    <View style={styles.badgesRow}>
                      <View style={styles.typeBadge}>
                        <Text style={styles.typeBadgeText}>{detailData.type}</Text>
                      </View>
                      {!!detailData.year && (
                        <Text style={styles.metaText}>{detailData.year}</Text>
                      )}
                      {!!detailData.rating && (
                        <Text style={styles.ratingText}>★ {detailData.rating}</Text>
                      )}
                    </View>
                    {!!detailData.tags?.length && (
                      <Text style={styles.tagsText} numberOfLines={2}>
                        {detailData.tags.join(" • ")}
                      </Text>
                    )}
                  </View>
                </View>

                {!!detailData.plot && <Text style={styles.plotText}>{detailData.plot}</Text>}

                {/* Episodes list for TvSeries / Anime */}
                {!!detailData.episodes?.length && (
                  <View style={styles.subSection}>
                    <Text style={styles.subSectionTitle}>Bölümler ({detailData.episodes.length})</Text>
                    {detailData.episodes.map((ep, idx) => {
                      const activeEp = selectedEpisodeName === ep.name;
                      return (
                        <Pressable
                          key={`${ep.name}-${idx}`}
                          onPress={() => void handleSelectEpisode(ep)}
                          style={[styles.episodeCard, activeEp && styles.episodeCardActive]}
                        >
                          <View style={styles.episodeNum}>
                            <Text style={styles.episodeNumText}>
                              {ep.episode ?? idx + 1}
                            </Text>
                          </View>
                          <View style={styles.episodeCopy}>
                            <Text style={styles.episodeTitle} numberOfLines={1}>
                              {ep.season ? `S${ep.season} ` : ""}
                              {ep.name}
                            </Text>
                            {!!ep.description && (
                              <Text style={styles.episodeDesc} numberOfLines={2}>
                                {ep.description}
                              </Text>
                            )}
                          </View>
                          <Text style={styles.playChevron}>▶</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )}

                {/* Stream Links */}
                <View style={styles.subSection}>
                  <Text style={styles.subSectionTitle}>
                    {selectedEpisodeName ? `${selectedEpisodeName} • Kaynaklar` : "Oynatma Kaynakları"}
                  </Text>
                  {loadingLinks ? (
                    <ActivityIndicator color={COLORS.accent} style={{ marginTop: 12 }} />
                  ) : links.length > 0 ? (
                    links.map((link, idx) => (
                      <Pressable
                        key={`${link.url}-${idx}`}
                        onPress={() => playExtractorLink(link)}
                        style={styles.linkCard}
                      >
                        <View style={styles.linkInfo}>
                          <Text style={styles.linkName}>{link.name}</Text>
                          <Text style={styles.linkMeta}>
                            {link.source} {link.quality ? `• ${link.quality}` : ""}{" "}
                            {link.isM3u8 ? "• HLS" : ""}
                          </Text>
                        </View>
                        <View style={styles.playPill}>
                          <Text style={styles.playPillText}>İzle ▶</Text>
                        </View>
                      </Pressable>
                    ))
                  ) : detailData.episodes?.length && !selectedEpisodeName ? (
                    <Text style={styles.hintText}>Kaynakları görmek için yukarıdan bir bölüm seç.</Text>
                  ) : (
                    <Text style={styles.hintText}>
                      {detailError || "Henüz oynatılabilir kaynak bulunamadı."}
                    </Text>
                  )}
                </View>
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}

function PosterCard({
  item,
  onPress
}: {
  item: SearchResponseItem;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.posterCard, pressed && { opacity: 0.8 }]}>
      <View style={styles.posterImageWrap}>
        {item.posterUrl ? (
          <Image
            source={{
              uri: item.posterUrl,
              headers: item.posterHeaders
            }}
            style={styles.posterImage}
          />
        ) : (
          <View style={[styles.posterImage, styles.posterFallback]}>
            <Text style={styles.posterFallbackText}>{item.type}</Text>
          </View>
        )}
        {!!item.quality && (
          <View style={styles.qualityBadge}>
            <Text style={styles.qualityBadgeText}>{item.quality}</Text>
          </View>
        )}
        {!!item.rating && (
          <View style={styles.ratingBadge}>
            <Text style={styles.ratingBadgeText}>★ {item.rating}</Text>
          </View>
        )}
      </View>
      <Text numberOfLines={2} style={styles.posterTitle}>
        {item.name}
      </Text>
      <Text style={styles.posterMeta}>
        {item.type}
        {item.year ? ` • ${item.year}` : ""}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1
  },
  scrollContent: {
    paddingBottom: 28
  },
  providerBar: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 8
  },
  providerChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceElevated
  },
  providerChipActive: {
    borderColor: COLORS.accentBorder,
    backgroundColor: COLORS.active
  },
  providerChipText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "600"
  },
  providerChipTextActive: {
    color: COLORS.accent,
    fontWeight: "800"
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 6,
    gap: 8
  },
  searchBox: {
    flex: 1,
    height: 44,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.md,
    backgroundColor: COLORS.surfaceElevated
  },
  searchGlyph: {
    color: COLORS.muted,
    fontSize: 19,
    marginRight: 6
  },
  searchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 13
  },
  clearText: {
    color: COLORS.muted,
    fontSize: 20,
    paddingHorizontal: 4
  },
  searchBtn: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.accent
  },
  searchBtnText: {
    color: COLORS.background,
    fontSize: 12,
    fontWeight: "800"
  },
  section: {
    marginTop: 18
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingRight: 16
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
    paddingHorizontal: 16,
    marginBottom: 10
  },
  linkText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 10
  },
  carousel: {
    paddingHorizontal: 16,
    gap: 12
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 16,
    gap: 12
  },
  posterCard: {
    width: 126
  },
  posterImageWrap: {
    width: 126,
    height: 178,
    borderRadius: RADII.md,
    overflow: "hidden",
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  posterImage: {
    width: "100%",
    height: "100%"
  },
  posterFallback: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.card
  },
  posterFallbackText: {
    color: COLORS.muted,
    fontSize: 13,
    fontWeight: "800"
  },
  qualityBadge: {
    position: "absolute",
    top: 6,
    left: 6,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: COLORS.overlay
  },
  qualityBadgeText: {
    color: COLORS.accent,
    fontSize: 9,
    fontWeight: "800"
  },
  ratingBadge: {
    position: "absolute",
    bottom: 6,
    right: 6,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: COLORS.overlay
  },
  ratingBadgeText: {
    color: COLORS.amber,
    fontSize: 10,
    fontWeight: "800"
  },
  posterTitle: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700",
    marginTop: 7
  },
  posterMeta: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 2
  },
  loadingBox: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 48,
    gap: 10
  },
  loadingText: {
    color: COLORS.textSecondary,
    fontSize: 12
  },
  errorBanner: {
    marginHorizontal: 16,
    marginTop: 12,
    padding: 12,
    borderRadius: RADII.md,
    backgroundColor: COLORS.errorSoft,
    borderWidth: 1,
    borderColor: "rgba(255,107,132,0.3)"
  },
  errorBannerText: {
    color: COLORS.error,
    fontSize: 12
  },
  emptySearchText: {
    color: COLORS.muted,
    fontSize: 12,
    paddingHorizontal: 16,
    paddingTop: 8
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28
  },
  emptyBadge: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    marginBottom: 16
  },
  emptyBadgeText: {
    color: COLORS.accent,
    fontSize: 18,
    fontWeight: "900"
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: "800",
    textAlign: "center"
  },
  emptyDesc: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 8
  },
  ctaBtn: {
    marginTop: 18,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: RADII.md,
    backgroundColor: COLORS.accent
  },
  ctaBtnText: {
    color: COLORS.background,
    fontSize: 13,
    fontWeight: "800"
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.76)"
  },
  detailSheet: {
    maxHeight: "88%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: COLORS.surfaceElevated,
    borderTopWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingTop: 10
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.muted,
    alignSelf: "center",
    marginBottom: 8
  },
  detailCloseBtn: {
    position: "absolute",
    top: 14,
    right: 16,
    zIndex: 10,
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.card
  },
  detailCloseText: {
    color: COLORS.text,
    fontSize: 22,
    lineHeight: 24
  },
  detailScroll: {
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 32
  },
  detailHeader: {
    flexDirection: "row",
    gap: 14,
    paddingRight: 36
  },
  detailPoster: {
    width: 96,
    height: 138,
    borderRadius: RADII.md,
    backgroundColor: COLORS.card
  },
  detailMeta: {
    flex: 1,
    justifyContent: "center"
  },
  detailTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "800"
  },
  badgesRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 8
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: COLORS.accentSoft
  },
  typeBadgeText: {
    color: COLORS.accent,
    fontSize: 10,
    fontWeight: "800"
  },
  metaText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "600"
  },
  ratingText: {
    color: COLORS.amber,
    fontSize: 12,
    fontWeight: "800"
  },
  tagsText: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 8
  },
  plotText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 14
  },
  subSection: {
    marginTop: 20
  },
  subSectionTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
    marginBottom: 10
  },
  episodeCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    marginBottom: 8,
    borderRadius: RADII.md,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  episodeCardActive: {
    borderColor: COLORS.accentBorder,
    backgroundColor: COLORS.active
  },
  episodeNum: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.surface,
    marginRight: 10
  },
  episodeNumText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: "800"
  },
  episodeCopy: {
    flex: 1
  },
  episodeTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700"
  },
  episodeDesc: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 2
  },
  playChevron: {
    color: COLORS.accent,
    fontSize: 12,
    marginLeft: 8
  },
  linkCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 12,
    marginBottom: 8,
    borderRadius: RADII.md,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  linkInfo: {
    flex: 1,
    paddingRight: 10
  },
  linkName: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700"
  },
  linkMeta: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 3
  },
  playPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.accent
  },
  playPillText: {
    color: COLORS.background,
    fontSize: 11,
    fontWeight: "800"
  },
  hintText: {
    color: COLORS.muted,
    fontSize: 12
  }
});
