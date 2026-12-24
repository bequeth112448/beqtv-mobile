import React from "react";
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { getCategoryIcon } from "../categoryIcons";
import { ChannelLogo } from "../components/ChannelLogo";
import { FocusablePressable } from "../components/FocusablePressable";
import {
  CheckIcon,
  ChevronRightIcon,
  CloseIcon,
  PauseIcon,
  PlayIcon,
  SearchIcon,
  TvIcon
} from "../components/PlayerIcons";
import type { Channel } from "../playlist";
import type { SavedPlaylist } from "../playlistStorage";
import { COLORS, RADII, useTheme } from "../theme";

type LiveTvScreenProps = {
  isTvLayout: boolean;
  playlists: SavedPlaylist[];
  channels: Channel[];
  filteredChannels: Channel[];
  categories: string[];
  selectedCategory: string;
  selectedChannelId?: string;
  search: string;
  loadingSavedPlaylist: boolean;
  notice: string;
  error: string;
  onTogglePlaylist: (playlistId: string) => void;
  onSelectCategory: (category: string) => void;
  onChangeSearch: (text: string) => void;
  onSelectChannel: (channel: Channel) => void;
  onOpenSourceModal: () => void;
};

export function LiveTvScreen({
  isTvLayout,
  playlists,
  channels,
  filteredChannels,
  categories,
  selectedCategory,
  selectedChannelId,
  search,
  loadingSavedPlaylist,
  notice,
  error,
  onTogglePlaylist,
  onSelectCategory,
  onChangeSearch,
  onSelectChannel,
  onOpenSourceModal
}: LiveTvScreenProps) {
  const theme = useTheme();
  function renderChannel({ item }: { item: Channel }) {
    const selected = selectedChannelId === item.id;

    return (
      <FocusablePressable
        containerStyle={isTvLayout ? styles.channelRowTvWrap : undefined}
        disableFocusScale
        accessibilityRole="button"
        accessibilityState={{ selected }}
        onPress={() => onSelectChannel(item)}
        style={[
          styles.channelRow,
          isTvLayout && styles.channelRowTv,
          { backgroundColor: theme.surfaceElevated },
          selected && {
            borderColor: theme.activeBorder,
            backgroundColor: theme.active
          }
        ]}
      >
        <ChannelLogo
          uri={item.logo}
          name={item.name}
          selected={selected}
          size={isTvLayout ? 56 : 44}
        />
        <View style={styles.channelText}>
          <Text
            numberOfLines={1}
            style={[styles.channelName, isTvLayout && { fontSize: 18 }]}
          >
            {item.name}
          </Text>
          <View style={styles.channelMetaRow}>
            <Text
              numberOfLines={1}
              style={[styles.channelCategory, isTvLayout && { fontSize: 14 }]}
            >
              {item.category}
            </Text>
            {selected && (
              <View style={[styles.playingPill, { backgroundColor: theme.accentSoft }]}>
                <View style={[styles.playingDot, { backgroundColor: theme.accent }]} />
                <Text
                  style={[
                    styles.playingTag,
                    isTvLayout && { fontSize: 11 },
                    { color: theme.accent }
                  ]}
                >
                  Oynatılıyor
                </Text>
              </View>
            )}
          </View>
        </View>
        <View
          style={[
            styles.channelPlay,
            isTvLayout && { width: 40, height: 40, borderRadius: 12 },
            { backgroundColor: theme.card },
            selected && { backgroundColor: theme.accent, borderColor: theme.accent }
          ]}
        >
          {selected ? (
            <PauseIcon size={isTvLayout ? 15 : 12} color={COLORS.background} />
          ) : (
            <View style={{ marginLeft: 1.5 }}>
              <PlayIcon size={isTvLayout ? 15 : 12} color={COLORS.textSecondary} />
            </View>
          )}
        </View>
      </FocusablePressable>
    );
  }

  if (playlists.length === 0 && channels.length === 0) {
    return (
      <View style={styles.emptyLibrary}>
        {loadingSavedPlaylist ? (
          <View style={styles.restoreState}>
            <ActivityIndicator color={theme.accent} />
            <Text style={styles.helperText}>Kanal listen kontrol ediliyor…</Text>
          </View>
        ) : (
          <>
            {!!notice && <Text style={styles.notice}>{notice}</Text>}
            {!!error && (
              <Text accessibilityRole="alert" style={styles.error}>
                {error}
              </Text>
            )}
            <View
              style={[
                styles.emptyIllustration,
                { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }
              ]}
            >
              <TvIcon size={30} color={theme.accent} />
            </View>
            <Text style={styles.emptyTitle}>Canlı TV listeni ekle</Text>
            <Text style={styles.emptyDescription}>
              HTTPS M3U bağlantısı ekle ya da cihazından .m3u/.m3u8 dosyası seç.
            </Text>
            <FocusablePressable
              accessibilityRole="button"
              hasTVPreferredFocus
              onPress={onOpenSourceModal}
              style={[styles.emptyAction, { backgroundColor: theme.accent }]}
            >
              <Text style={styles.emptyActionText}>M3U Kanal Listesi Ekle</Text>
              <View style={styles.emptyActionArrowWrap}>
                <ChevronRightIcon size={18} color={COLORS.background} />
              </View>
            </FocusablePressable>
          </>
        )}
      </View>
    );
  }

  return (
    <View style={styles.screenRoot}>
      <View style={[styles.browseHeader, isTvLayout && { paddingHorizontal: 36 }]}>
        {!!notice && <Text style={styles.notice}>{notice}</Text>}
        {!!error && (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        )}
        <View style={styles.listHeading}>
          <View>
            <Text style={styles.sectionTitle}>Kanallar</Text>
            <Text style={styles.sectionSubtitle}>İzlemek için bir kanal seç</Text>
          </View>
          <View
            style={[
              styles.countBadge,
              { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }
            ]}
          >
            <Text style={[styles.countBadgeText, { color: theme.accent }]}>
              {filteredChannels.length}
            </Text>
          </View>
        </View>

        {/* Saved M3U Playlists Toggle Bar */}
        {playlists.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.horizontalRowScroll}
            contentContainerStyle={styles.playlistToggleRow}
          >
            {playlists.map(pl => (
              <FocusablePressable
                key={pl.id}
                disableFocusScale
                onPress={() => onTogglePlaylist(pl.id)}
                style={[
                  styles.playlistChip,
                  { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint },
                  pl.enabled && {
                    backgroundColor: theme.active,
                    borderColor: theme.accentBorder
                  }
                ]}
              >
                <View
                  style={[
                    styles.playlistCheck,
                    pl.enabled && {
                      backgroundColor: theme.accent,
                      borderColor: theme.accent
                    }
                  ]}
                >
                  {pl.enabled && <CheckIcon size={10} color={theme.onAccent} />}
                </View>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.playlistChipText,
                    pl.enabled && { color: theme.accent, fontWeight: "800" }
                  ]}
                >
                  {pl.name} ({pl.channels.length})
                </Text>
              </FocusablePressable>
            ))}
          </ScrollView>
        )}

        <View
          style={[
            styles.searchBox,
            { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
          ]}
        >
          <View style={styles.searchIconWrap}>
            <SearchIcon size={16} color={COLORS.muted} />
          </View>
          <TextInput
            accessibilityLabel="Kanal ara"
            onChangeText={onChangeSearch}
            placeholder="Kanal veya yayın ara…"
            placeholderTextColor={COLORS.muted}
            returnKeyType="search"
            style={styles.searchInput}
            value={search}
          />
          {!!search && (
            <FocusablePressable
              accessibilityLabel="Aramayı temizle"
              onPress={() => onChangeSearch("")}
              style={styles.clearSearchBtn}
            >
              <CloseIcon size={15} color={COLORS.muted} />
            </FocusablePressable>
          )}
        </View>

        {categories.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.horizontalRowScroll}
            contentContainerStyle={styles.categoryList}
          >
            {categories.map(category => {
              const active = selectedCategory === category;
              return (
                <FocusablePressable
                  key={category}
                  disableFocusScale
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => onSelectCategory(category)}
                  style={[
                    styles.categoryChip,
                    { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint },
                    active && {
                      borderColor: theme.accentBorder,
                      backgroundColor: theme.active
                    }
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.categoryText,
                      active && { color: theme.accent, fontWeight: "800" }
                    ]}
                  >
                    {getCategoryIcon(category)} {category}
                  </Text>
                </FocusablePressable>
              );
            })}
          </ScrollView>
        )}
      </View>

      <FlatList
        key={isTvLayout ? "tv-grid-2" : "mobile-list"}
        numColumns={isTvLayout ? 2 : 1}
        columnWrapperStyle={isTvLayout ? styles.tvGridRow : undefined}
        data={filteredChannels}
        keyExtractor={item => item.id}
        renderItem={renderChannel}
        initialNumToRender={16}
        maxToRenderPerBatch={16}
        windowSize={5}
        style={styles.channelListContainer}
        contentContainerStyle={[
          styles.channelList,
          isTvLayout && { paddingHorizontal: 36 }
        ]}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <View style={styles.noResults}>
            <Text style={styles.noResultsTitle}>Kanal bulunamadı</Text>
            <Text style={styles.emptyText}>
              Arama kelimesini veya seçili kategoriyi değiştir.
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1
  },
  horizontalRowScroll: {
    flexGrow: 0,
    flexShrink: 0
  },
  channelListContainer: {
    flex: 1
  },
  channelList: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 24,
    flexGrow: 1
  },
  browseHeader: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  listHeading: {
    paddingHorizontal: 4,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 19,
    fontWeight: "800",
    letterSpacing: -0.3
  },
  sectionSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 2
  },
  countBadge: {
    minWidth: 36,
    height: 28,
    paddingHorizontal: 10,
    borderRadius: RADII.sm,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder
  },
  countBadgeText: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: "800"
  },
  playlistToggleRow: {
    paddingBottom: 10,
    gap: 8
  },
  playlistChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  playlistCheck: {
    width: 16,
    height: 16,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: COLORS.muted,
    alignItems: "center",
    justifyContent: "center"
  },
  playlistCheckMark: {
    color: "#050506",
    fontSize: 10,
    fontWeight: "900"
  },
  playlistChipText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "600"
  },
  searchBox: {
    height: 46,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.md,
    backgroundColor: COLORS.surfaceElevated
  },
  searchIconWrap: {
    width: 24,
    alignItems: "center",
    justifyContent: "center"
  },
  clearSearchBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center"
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    height: "100%",
    paddingHorizontal: 6,
    color: COLORS.text,
    fontSize: 13
  },
  clearSearch: {
    paddingHorizontal: 6,
    color: COLORS.muted,
    fontSize: 22
  },
  categoryList: {
    paddingTop: 12,
    paddingBottom: 10,
    gap: 8
  },
  categoryChip: {
    flexShrink: 0,
    minHeight: 36,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.pill,
    paddingHorizontal: 16,
    backgroundColor: COLORS.surfaceElevated
  },
  categoryChipActive: {
    borderColor: COLORS.accentBorder,
    backgroundColor: COLORS.active
  },
  categoryText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "600"
  },
  categoryTextActive: {
    color: COLORS.accent,
    fontWeight: "800"
  },
  channelRow: {
    minHeight: 62,
    marginBottom: 8,
    paddingHorizontal: 11,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceElevated
  },
  tvGridRow: {
    gap: 10
  },
  channelRowTvWrap: {
    flex: 1,
    minWidth: 0
  },
  channelRowTv: {
    width: "100%",
    minHeight: 88,
    paddingHorizontal: 16
  },
  channelRowSelected: {
    borderColor: COLORS.activeBorder,
    backgroundColor: COLORS.active
  },
  channelRowPressed: {
    backgroundColor: COLORS.cardPressed
  },
  channelLogo: {
    width: 44,
    height: 44,
    marginRight: 12,
    borderRadius: 11,
    backgroundColor: COLORS.card
  },
  channelLogoFallback: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  channelLogoSelected: {
    borderColor: COLORS.accentBorder,
    backgroundColor: COLORS.accentSoft
  },
  channelInitials: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "800"
  },
  channelText: {
    flex: 1,
    minWidth: 0
  },
  channelName: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700"
  },
  channelMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 4
  },
  channelCategory: {
    color: COLORS.muted,
    fontSize: 11
  },
  playingPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: RADII.pill
  },
  playingDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5
  },
  playingTag: {
    fontSize: 9,
    fontWeight: "800"
  },
  channelPlay: {
    width: 32,
    height: 32,
    marginLeft: 8,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card
  },
  channelPlaySelected: {
    backgroundColor: COLORS.accentSoft
  },
  playMark: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "800"
  },
  playMarkSelected: {
    color: COLORS.accent
  },
  noResults: {
    alignItems: "center",
    paddingVertical: 36,
    paddingHorizontal: 24
  },
  noResultsTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700"
  },
  emptyText: {
    color: COLORS.muted,
    textAlign: "center",
    fontSize: 12,
    lineHeight: 18,
    paddingTop: 6
  },
  emptyLibrary: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
    paddingBottom: 24
  },
  emptyIllustration: {
    width: 68,
    height: 68,
    marginBottom: 18,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder
  },
  emptyIllustrationText: {
    color: COLORS.accent,
    fontSize: 17,
    fontWeight: "900",
    letterSpacing: 1
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "800",
    textAlign: "center"
  },
  emptyDescription: {
    maxWidth: 280,
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 8
  },
  emptyAction: {
    width: "100%",
    height: 48,
    marginTop: 20,
    paddingHorizontal: 16,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    backgroundColor: COLORS.accent
  },
  pressed: {
    opacity: 0.82
  },
  emptyActionText: {
    color: COLORS.background,
    fontSize: 13,
    fontWeight: "800"
  },
  emptyActionArrowWrap: {
    position: "absolute",
    right: 16
  },
  restoreState: {
    alignItems: "center",
    gap: 8,
    padding: 20
  },
  helperText: {
    color: COLORS.muted,
    fontSize: 12
  },
  notice: {
    color: COLORS.green,
    fontSize: 11,
    marginBottom: 8
  },
  error: {
    color: COLORS.error,
    fontSize: 11,
    marginBottom: 8
  }
});
