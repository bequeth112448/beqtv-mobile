import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { FlashList } from "@shopify/flash-list";
import { getCategoryIcon } from "../categoryIcons";
import { ChannelLogo } from "../components/ChannelLogo";
import { EpgScheduleModal } from "../components/EpgScheduleModal";
import { FocusablePressable } from "../components/FocusablePressable";
import { TvTextInput } from "../components/TvTextInput";
import { ScreenBackdrop } from "../components/ScreenBackdrop";
import {
  CheckIcon,
  ChevronRightIcon,
  CloseIcon,
  FolderIcon,
  PlayIcon,
  SearchIcon,
  StarFilledIcon,
  StarIcon,
  TvIcon
} from "../components/PlayerIcons";
import { useAppSafeInsets } from "../safeArea";
import {
  fetchTurkishEpg,
  formatNowNextBadge,
  getChannelNowNext,
  getEpgProgressPct,
  type EpgProgramme
} from "../epgService";
import type { Channel } from "../playlist";
import type { SavedPlaylist } from "../playlistStorage";
import { COLORS, RADII, useTheme } from "../theme";
import { type TvScale, useTvScale } from "../tvScale";

type LiveTvScreenProps = {
  isTvLayout: boolean;
  playlists: SavedPlaylist[];
  channels: Channel[];
  filteredChannels: Channel[];
  categories: string[];
  selectedCategory: string;
  selectedChannelId?: string;
  favoriteChannelUrls?: string[];
  search: string;
  loadingSavedPlaylist: boolean;
  notice: string;
  error: string;
  onTogglePlaylist: (playlistId: string) => void;
  onToggleFavoriteChannel?: (channel: Channel) => void;
  onMoveChannel?: (channel: Channel, direction: -1 | 1) => void;
  onSelectCategory: (category: string) => void;
  onChangeSearch: (text: string) => void;
  onSelectChannel: (channel: Channel) => void;
  onOpenSourceModal: () => void;
};

type ChannelRowProps = {
  item: Channel;
  channelNumber?: number;
  selected: boolean;
  isFav: boolean;
  epgLabel?: string;
  epgProgress?: number;
  isTvLayout: boolean;
  tv: TvScale;
  preferredFocus?: boolean;
  onItemFocus?: () => void;
  rowHeight: number;
  rowGap: number;
  colGapHalf: number;
  onSelectChannel: (channel: Channel) => void;
  onToggleFavoriteChannel?: (channel: Channel) => void;
  onMoveChannel?: (channel: Channel, direction: -1 | 1) => void;
  editMode?: boolean;
};

const ChannelRow = React.memo(function ChannelRow({
  item,
  channelNumber,
  selected,
  isFav,
  epgLabel,
  epgProgress = 0,
  isTvLayout,
  tv,
  preferredFocus = false,
  onItemFocus,
  rowHeight,
  rowGap,
  colGapHalf,
  onSelectChannel,
  onToggleFavoriteChannel,
  onMoveChannel,
  editMode = false
}: ChannelRowProps) {
  const theme = useTheme();

  return (
    <View style={isTvLayout ? { flex: 1, paddingHorizontal: colGapHalf, marginBottom: rowGap } : { marginBottom: rowGap }}>
    <View
      style={[
        styles.channelRow,
        {
          height: rowHeight,
          marginBottom: 0,
          paddingHorizontal: 0,
          paddingVertical: 0,
          backgroundColor: theme.surfaceElevated,
          borderColor: theme.borderTint
        },
        selected && {
          borderColor: theme.activeBorder,
          backgroundColor: theme.active
        }
      ]}
    >
      <FocusablePressable
        hasTVPreferredFocus={preferredFocus}
        onFocus={onItemFocus}
        containerStyle={{ flex: 1, minWidth: 0 }}
        disableFocusScale
        focusRadius={RADII.md}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        onPress={() => onSelectChannel(item)}
        style={[
          styles.channelMainTouch,
          isTvLayout && {
            paddingHorizontal: tv.pad(11, 16),
            paddingVertical: tv.pad(8, 12)
          }
        ]}
      >
        {isTvLayout && typeof channelNumber === "number" && (
          <Text
            style={{
              width: tv.dim(30, 42),
              textAlign: "right",
              marginRight: 2,
              color: selected ? theme.accent : COLORS.muted,
              fontSize: tv.font(12, 16),
              fontWeight: "800",
              fontVariant: ["tabular-nums"]
            }}
          >
            {String(channelNumber).padStart(2, "0")}
          </Text>
        )}
        <ChannelLogo
          uri={item.logo}
          name={item.name}
          selected={selected}
          size={isTvLayout ? tv.dim(44, 62) : 44}
        />
        <View style={styles.channelText}>
          <Text
            numberOfLines={1}
            style={[
              styles.channelName,
              isTvLayout && { fontSize: tv.font(13, 20) }
            ]}
          >
            {item.name}
          </Text>
          <View style={styles.channelMetaRow}>
            <Text
              numberOfLines={1}
              style={[
                styles.channelCategory,
                isTvLayout && { fontSize: tv.font(11, 15) },
                epgLabel ? { color: "#93C5FD", fontWeight: "700" } : undefined
              ]}
            >
              {epgLabel ? `● ${epgLabel}` : item.category}
            </Text>
            {selected && (
              <View
                style={[
                  styles.playingPill,
                  {
                    backgroundColor: "rgba(239, 68, 68, 0.2)",
                    borderColor: "rgba(239, 68, 68, 0.55)",
                    borderWidth: 1
                  }
                ]}
              >
                <View style={[styles.playingDot, { backgroundColor: "#EF4444" }]} />
                <Text
                  style={[
                    styles.playingTag,
                    isTvLayout && { fontSize: tv.font(9, 11) },
                    { color: "#FCA5A5", letterSpacing: 0.4 }
                  ]}
                >
                  CANLI
                </Text>
              </View>
            )}
          </View>
          {!!epgLabel && epgProgress > 0 && (
            <View
              style={{
                height: 2.5,
                borderRadius: 2,
                marginTop: 4,
                backgroundColor: "rgba(148,163,184,0.22)",
                overflow: "hidden",
                maxWidth: 260
              }}
            >
              <View
                style={{
                  height: "100%",
                  width: `${epgProgress}%`,
                  backgroundColor: theme.accent
                }}
              />
            </View>
          )}
        </View>
        <View
          style={[
            styles.channelPlay,
            isTvLayout && {
              width: tv.dim(32, 48),
              height: tv.dim(32, 48),
              borderRadius: tv.dim(10, 14)
            },
            { backgroundColor: theme.card },
            selected && { backgroundColor: theme.accent, borderColor: theme.accent }
          ]}
        >
          {selected ? (
            <View
              style={{
                width: isTvLayout ? tv.dim(10, 14) : 10,
                height: isTvLayout ? tv.dim(10, 14) : 10,
                borderRadius: isTvLayout ? tv.dim(5, 7) : 5,
                backgroundColor: theme.onAccent
              }}
            />
          ) : (
            <View style={{ marginLeft: 1.5 }}>
              <PlayIcon size={isTvLayout ? tv.dim(12, 18) : 12} color={COLORS.textSecondary} />
            </View>
          )}
        </View>
      </FocusablePressable>

      {editMode && onMoveChannel && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 2, marginRight: 4 }}>
          <FocusablePressable
            disableFocusScale
            focusRadius={8}
            accessibilityLabel="Yukarı taşı"
            onPress={() => onMoveChannel(item, -1)}
            style={{ width: isTvLayout ? 36 : 30, height: isTvLayout ? 40 : 32, alignItems: "center", justifyContent: "center" }}
          >
            <Text style={{ color: COLORS.text, fontSize: 13, fontWeight: "900" }}>▲</Text>
          </FocusablePressable>
          <FocusablePressable
            disableFocusScale
            focusRadius={8}
            accessibilityLabel="Aşağı taşı"
            onPress={() => onMoveChannel(item, 1)}
            style={{ width: isTvLayout ? 36 : 30, height: isTvLayout ? 40 : 32, alignItems: "center", justifyContent: "center" }}
          >
            <Text style={{ color: COLORS.text, fontSize: 13, fontWeight: "900" }}>▼</Text>
          </FocusablePressable>
        </View>
      )}
      {onToggleFavoriteChannel && (
        <FocusablePressable
          disableFocusScale
          focusRadius={10}
          accessibilityLabel={isFav ? "Favorilerden çıkar" : "Favorilere ekle"}
          onPress={() => onToggleFavoriteChannel(item)}
          style={[
            styles.channelFavBtn,
            isTvLayout && {
              width: tv.dim(38, 52),
              height: tv.dim(38, 52),
              marginRight: tv.pad(10, 16)
            },
            {
              backgroundColor: isFav ? theme.accentSoft : "transparent",
              borderColor: isFav ? theme.accentBorder : "transparent"
            }
          ]}
        >
          {isFav ? (
            <StarFilledIcon size={isTvLayout ? tv.dim(17, 22) : 17} color={COLORS.amber} />
          ) : (
            <StarIcon size={isTvLayout ? tv.dim(17, 22) : 17} color={COLORS.muted} />
          )}
        </FocusablePressable>
      )}
    </View>
    </View>
  );
});

export const LiveTvScreen = React.memo(function LiveTvScreen({
  isTvLayout,
  playlists,
  channels,
  filteredChannels,
  categories,
  selectedCategory,
  selectedChannelId,
  favoriteChannelUrls = [],
  search,
  loadingSavedPlaylist,
  notice,
  error,
  onTogglePlaylist,
  onToggleFavoriteChannel,
  onMoveChannel,
  onSelectCategory,
  onChangeSearch,
  onSelectChannel,
  onOpenSourceModal
}: LiveTvScreenProps) {
  const theme = useTheme();
  const tv = useTvScale(isTvLayout);
  const safeInsets = useAppSafeInsets(isTvLayout, false);
  const [searchFocused, setSearchFocused] = useState(false);
  const didGrantInitialFocusRef = React.useRef(false);

  const rowHeight = isTvLayout ? tv.dim(74, 106) : 72;
  const rowGap = isTvLayout ? tv.pad(8, 12) : 8;
  const colGapHalf = isTvLayout ? Math.round(tv.pad(10, 14) / 2) : 0;

  const favoriteSet = useMemo(() => new Set(favoriteChannelUrls), [favoriteChannelUrls]);
  const favoriteKey = useMemo(
    () => (favoriteChannelUrls.length === 0 ? "" : `${favoriteChannelUrls.length}:${favoriteChannelUrls[0] || ""}:${favoriteChannelUrls[favoriteChannelUrls.length - 1] || ""}`),
    [favoriteChannelUrls]
  );

  const keyExtractor = useCallback((item: Channel) => item.id, []);
  const handleInitialItemFocus = useCallback(() => {
    didGrantInitialFocusRef.current = true;
  }, []);

  const [epgMap, setEpgMap] = useState<Record<string, EpgProgramme[]>>({});
  const [epgVersion, setEpgVersion] = useState(0);
  const [epgModalVisible, setEpgModalVisible] = useState(false);
  const [playlistModalVisible, setPlaylistModalVisible] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [epgLoading, setEpgLoading] = useState(false);

  const loadEpg = useCallback(async (force = false) => {
    setEpgLoading(true);
    try {
      const map = await fetchTurkishEpg(force);
      if (map && Object.keys(map).length > 0) {
        setEpgMap(map);
        setEpgVersion(v => v + 1);
      }
    } finally {
      setEpgLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      if (!active) return;
      setEpgLoading(true);
      void fetchTurkishEpg()
        .then(map => {
          if (!active || !map) return;
          if (Object.keys(map).length > 0) {
            setEpgMap(map);
            setEpgVersion(v => v + 1);
          }
        })
        .finally(() => {
          if (active) setEpgLoading(false);
        });
    }, 600);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);

  const renderChannel = useCallback(
    ({ item, index }: { item: Channel; index: number }) => {
      const nn = epgVersion > 0 ? getChannelNowNext(item.name, epgMap) : { current: null, next: null };
      const epgLabel = epgVersion > 0 ? formatNowNextBadge(nn) : "";
      const epgProgress = nn.current ? getEpgProgressPct(nn.current) : 0;
      return (
        <ChannelRow
          item={item}
          channelNumber={index + 1}
          selected={selectedChannelId === item.id}
          isFav={favoriteSet.has(item.url)}
          epgLabel={epgLabel}
          epgProgress={epgProgress}
          isTvLayout={isTvLayout}
          tv={tv}
          preferredFocus={isTvLayout && index === 0 && !didGrantInitialFocusRef.current}
          onItemFocus={handleInitialItemFocus}
          rowHeight={rowHeight}
          rowGap={rowGap}
          colGapHalf={colGapHalf}
          onSelectChannel={onSelectChannel}
          onToggleFavoriteChannel={onToggleFavoriteChannel}
          onMoveChannel={onMoveChannel}
          editMode={editMode}
        />
      );
    },
    [colGapHalf, epgMap, epgVersion, favoriteSet, handleInitialItemFocus, isTvLayout, onSelectChannel, onToggleFavoriteChannel, rowGap, rowHeight, selectedChannelId, tv]
  );

  if (playlists.length === 0 && channels.length === 0) {
    return (
      <View style={styles.emptyLibrary}>
        {loadingSavedPlaylist ? (
          <View style={styles.restoreState}>
            <ActivityIndicator color={theme.accent} />
            <Text style={[styles.helperText, isTvLayout && { fontSize: tv.font(12, 17) }]}>
              Kanal listen kontrol ediliyor…
            </Text>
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
                isTvLayout && { width: tv.dim(68, 92), height: tv.dim(68, 92) },
                { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
              ]}
            >
              <TvIcon size={isTvLayout ? tv.dim(30, 42) : 30} color={theme.accent} />
            </View>
            <Text style={[styles.emptyTitle, isTvLayout && { fontSize: tv.font(18, 26) }]}>
              Canlı TV listeni ekle
            </Text>
            <Text
              style={[
                styles.emptyDescription,
                isTvLayout && {
                  fontSize: tv.font(12, 17),
                  maxWidth: 520,
                  lineHeight: Math.round(tv.font(12, 17) * 1.42)
                }
              ]}
            >
              HTTPS M3U bağlantısı ekle ya da cihazından .m3u/.m3u8 dosyası seç.
            </Text>
            <FocusablePressable
              accessibilityRole="button"
              hasTVPreferredFocus={isTvLayout}
              onPress={onOpenSourceModal}
              style={[
                styles.emptyAction,
                isTvLayout && { maxWidth: 380, height: tv.dim(48, 58) },
                { backgroundColor: theme.accent }
              ]}
            >
              <Text
                style={[
                  styles.emptyActionText,
                  { color: theme.onAccent },
                  isTvLayout && { fontSize: tv.font(13, 18) }
                ]}
              >
                M3U Kanal Listesi Ekle
              </Text>
              <View style={styles.emptyActionArrowWrap}>
                <ChevronRightIcon size={isTvLayout ? 22 : 18} color={theme.onAccent} />
              </View>
            </FocusablePressable>
          </>
        )}
      </View>
    );
  }

  if (isTvLayout) {
    return (
      <View style={[styles.screenRoot, { backgroundColor: theme.background, flexDirection: "row" }]}>
        <ScreenBackdrop />

        {/* Left Vertical Categories Sidebar (TiviMate / StreamVault TV Pattern) */}
        <View
          style={{
            width: tv.dim(196, 228),
            borderRightWidth: 1,
            borderRightColor: theme.borderTint,
            backgroundColor: theme.surface,
            paddingTop: tv.pad(10, 14),
            paddingBottom: tv.pad(10, 14),
            paddingHorizontal: tv.pad(8, 12),
            gap: 8
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 2 }}>
          <View
            style={[
              styles.searchBox,
              {
                flex: 1,
                height: tv.dim(36, 42),
                paddingHorizontal: 10,
                backgroundColor: theme.surfaceElevated,
                borderColor: searchFocused ? theme.accent : theme.borderTint
              }
            ]}
          >
            <View style={styles.searchIconWrap}>
              <SearchIcon size={tv.dim(14, 17)} color={searchFocused ? theme.accent : COLORS.muted} />
            </View>
            <TvTextInput
              isTvLayout
              accessibilityLabel="Kanal ara"
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              onChangeText={onChangeSearch}
              placeholder="Kanal ara…"
              placeholderTextColor={COLORS.muted}
              returnKeyType="search"
              style={[styles.searchInput, { fontSize: tv.font(12, 14) }]}
              value={search}
            />
            {!!search && (
              <FocusablePressable
                disableFocusScale
                focusRadius={8}
                accessibilityLabel="Aramayı temizle"
                onPress={() => onChangeSearch("")}
                style={{ width: 28, height: 28, alignItems: "center", justifyContent: "center" }}
              >
                <CloseIcon size={15} color={COLORS.muted} />
              </FocusablePressable>
            )}
          </View>
          {playlists.length > 0 && (
            <FocusablePressable
              disableFocusScale
              focusRadius={10}
              accessibilityLabel="Kanal listesi seç"
              onPress={() => setPlaylistModalVisible(true)}
              style={{
                width: tv.dim(36, 42),
                height: tv.dim(36, 42),
                borderRadius: 10,
                borderWidth: 1,
                borderColor: theme.borderTint,
                backgroundColor: theme.surfaceElevated,
                alignItems: "center",
                justifyContent: "center"
              }}
            >
              <FolderIcon size={tv.dim(15, 18)} color={theme.accent} />
            </FocusablePressable>
          )}
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ gap: 5, paddingBottom: 16 }}
          >
            {categories.map(category => {
              const active = selectedCategory === category;
              return (
                <FocusablePressable
                  key={`tv-cat-${category}`}
                  disableFocusScale={isTvLayout}
                  focusScale={1.04}
                  focusRadius={12}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => onSelectCategory(category)}
                  style={{
                    minHeight: tv.dim(38, 44),
                    paddingHorizontal: 12,
                    borderRadius: 12,
                    borderWidth: 1,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                    backgroundColor: active ? theme.active : "transparent",
                    borderColor: active ? theme.accentBorder : "transparent"
                  }}
                >
                  {category === "Favoriler" ? (
                    <StarFilledIcon
                      size={tv.dim(14, 16)}
                      color={active ? theme.accent : COLORS.amber}
                    />
                  ) : (
                    <Text style={{ fontSize: tv.font(12, 14) }}>{getCategoryIcon(category)}</Text>
                  )}
                  <Text
                    numberOfLines={1}
                    style={{
                      flex: 1,
                      color: active ? theme.accent : COLORS.text,
                      fontSize: tv.font(12, 15),
                      fontWeight: active ? "800" : "600"
                    }}
                  >
                    {category}
                  </Text>
                </FocusablePressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Right Channel Grid Pane */}
        <View style={{ flex: 1, minWidth: 0 }}>
          <View
            style={{
              paddingHorizontal: tv.pad(14, 24),
              paddingTop: tv.pad(10, 14),
              paddingBottom: tv.pad(6, 8),
              gap: 6
            }}
          >
            {!!notice && <Text style={[styles.notice, { fontSize: tv.font(11, 13) }]}>{notice}</Text>}
            {!!error && (
              <Text accessibilityRole="alert" style={[styles.error, { fontSize: tv.font(11, 13) }]}>
                {error}
              </Text>
            )}
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1, minWidth: 0 }}>
                <Text
                  numberOfLines={1}
                  style={[styles.sectionTitle, { fontSize: tv.font(17, 22) }]}
                >
                  {selectedCategory}
                </Text>
                <View
                  style={[
                    styles.countBadge,
                    { height: tv.dim(24, 30), paddingHorizontal: 10, backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
                  ]}
                >
                  <Text style={[styles.countBadgeText, { fontSize: tv.font(11, 14), color: theme.accent }]}>
                    {filteredChannels.length}
                  </Text>
                </View>
                <Text
                  numberOfLines={1}
                  style={{
                    color: COLORS.muted,
                    fontSize: tv.font(10, 12),
                    fontWeight: "600",
                    marginLeft: 6
                  }}
                >
                  OK: İzle  •  ▲▼◀▶: Gez  •  Geri: Menü
                </Text>
              </View>

              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              {onMoveChannel && (
                <FocusablePressable
                  disableFocusScale
                  focusRadius={RADII.pill}
                  onPress={() => setEditMode(v => !v)}
                  style={[
                    styles.countBadge,
                    {
                      height: tv.dim(30, 36),
                      paddingHorizontal: tv.pad(12, 14),
                      backgroundColor: editMode ? theme.active : theme.surfaceElevated,
                      borderColor: editMode ? theme.accent : theme.borderTint
                    }
                  ]}
                >
                  <Text style={[styles.countBadgeText, { fontSize: tv.font(11, 13), color: editMode ? theme.accent : COLORS.text }]}>
                    {editMode ? "Bitti" : "Sırala"}
                  </Text>
                </FocusablePressable>
              )}
              <FocusablePressable
                disableFocusScale
                focusRadius={RADII.pill}
                onPress={() => {
                  setEpgModalVisible(true);
                  if (Object.keys(epgMap).length === 0) {
                    void loadEpg(false);
                  }
                }}
                style={[
                  styles.countBadge,
                  {
                    height: tv.dim(30, 36),
                    paddingHorizontal: tv.pad(12, 16),
                    backgroundColor: theme.accentSoft,
                    borderColor: theme.accentBorder
                  }
                ]}
              >
                <Text style={[styles.countBadgeText, { fontSize: tv.font(11, 14), color: theme.accent }]}>
                  Yayın Akışı
                </Text>
              </FocusablePressable>
              </View>
            </View>

            {selectedChannelId && (() => {
              const activeCh = channels.find(c => c.id === selectedChannelId);
              if (!activeCh) return null;
              const nn = epgVersion > 0 ? getChannelNowNext(activeCh.name, epgMap) : { current: null, next: null };
              const progPct = nn.current ? getEpgProgressPct(nn.current) : 0;
              const badge = formatNowNextBadge(nn);
              return (
                <FocusablePressable
                  disableFocusScale={isTvLayout}
                  focusScale={1.02}
                  focusRadius={14}
                  onPress={() => onSelectChannel(activeCh)}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: tv.pad(12, 16),
                    paddingHorizontal: tv.pad(12, 16),
                    paddingVertical: tv.pad(9, 12),
                    borderRadius: 14,
                    borderWidth: 1,
                    borderColor: theme.accentBorder,
                    backgroundColor: theme.active,
                    marginTop: 2
                  }}
                >
                  <ChannelLogo uri={activeCh.logo} name={activeCh.name} selected size={tv.dim(40, 48)} />
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 5,
                          paddingHorizontal: 7,
                          paddingVertical: 2,
                          borderRadius: RADII.pill,
                          backgroundColor: "rgba(255, 46, 76, 0.22)",
                          borderWidth: 1,
                          borderColor: "rgba(255, 59, 92, 0.55)"
                        }}
                      >
                        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: "#ff3b5c" }} />
                        <Text style={{ color: "#ff5c77", fontSize: tv.font(9, 10), fontWeight: "900", letterSpacing: 0.6 }}>
                          ŞU AN CANLI
                        </Text>
                      </View>
                      <Text numberOfLines={1} style={{ color: COLORS.text, fontSize: tv.font(14, 17), fontWeight: "800", flex: 1 }}>
                        {activeCh.name}
                      </Text>
                    </View>
                    {!!badge && (
                      <Text numberOfLines={1} style={{ color: "#CBD5E1", fontSize: tv.font(11, 13), fontWeight: "600" }}>
                        {badge}
                        {nn.next ? `  •  Sonraki: ${nn.next.t}` : ""}
                      </Text>
                    )}
                    {progPct > 0 && (
                      <View
                        style={{
                          height: 3,
                          borderRadius: 2,
                          marginTop: 3,
                          backgroundColor: "rgba(255,255,255,0.14)",
                          overflow: "hidden"
                        }}
                      >
                        <View style={{ height: "100%", width: `${progPct}%`, backgroundColor: theme.accent }} />
                      </View>
                    )}
                  </View>
                  <View
                    style={{
                      paddingHorizontal: tv.pad(12, 16),
                      paddingVertical: tv.pad(7, 9),
                      borderRadius: RADII.pill,
                      backgroundColor: theme.accent
                    }}
                  >
                    <Text style={{ color: theme.onAccent, fontSize: tv.font(11, 13), fontWeight: "800" }}>
                      İzle
                    </Text>
                  </View>
                </FocusablePressable>
              );
            })()}

            {playlists.length > 1 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.horizontalRowScroll}
                contentContainerStyle={{ gap: 8, paddingVertical: 6, paddingHorizontal: 6 }}
              >
                {playlists.map(pl => (
                  <FocusablePressable
                    key={pl.id}
                    disableFocusScale
                    focusRadius={RADII.pill}
                    onPress={() => onTogglePlaylist(pl.id)}
                    style={[
                      styles.playlistChip,
                      {
                        paddingHorizontal: 12,
                        paddingVertical: 5,
                        gap: 6,
                        backgroundColor: pl.enabled ? theme.active : theme.surfaceElevated,
                        borderColor: pl.enabled ? theme.accentBorder : theme.borderTint
                      }
                    ]}
                  >
                    <View
                      style={[
                        styles.playlistCheck,
                        { width: 16, height: 16 },
                        pl.enabled && { backgroundColor: theme.accent, borderColor: theme.accent }
                      ]}
                    >
                      {pl.enabled && <CheckIcon size={10} color={theme.onAccent} />}
                    </View>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.playlistChipText,
                        { fontSize: tv.font(11, 13) },
                        pl.enabled && { color: theme.accent, fontWeight: "700" }
                      ]}
                    >
                      {pl.name} ({pl.channels.length})
                    </Text>
                  </FocusablePressable>
                ))}
              </ScrollView>
            )}
          </View>

          <FlashList
            key="tv-grid-2-pane"
            numColumns={2}
            data={filteredChannels}
            extraData={`${selectedChannelId || ""}|${favoriteKey}|${epgVersion}`}
            keyExtractor={keyExtractor}
            renderItem={renderChannel}
            drawDistance={450}
            maxItemsInRecyclePool={24}
            style={styles.channelListContainer}
            contentContainerStyle={[
              styles.channelList,
              {
                paddingHorizontal: Math.max(0, tv.pad(14, 24) - colGapHalf),
                paddingTop: 4,
                paddingBottom: 24
              }
            ]}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <View style={styles.noResults}>
                <Text style={[styles.noResultsTitle, { fontSize: tv.font(15, 20) }]}>
                  Kanal bulunamadı
                </Text>
                <Text style={[styles.emptyText, { fontSize: tv.font(12, 16) }]}>
                  Arama kelimesini veya sol taraftan kategoriyi değiştir.
                </Text>
                {!!search && (
                  <FocusablePressable
                    disableFocusScale
                    focusRadius={RADII.pill}
                    onPress={() => onChangeSearch("")}
                    style={{
                      marginTop: 14,
                      paddingHorizontal: 20,
                      paddingVertical: 10,
                      borderRadius: RADII.pill,
                      backgroundColor: theme.accent
                    }}
                  >
                    <Text style={{ color: theme.onAccent, fontSize: tv.font(12, 15), fontWeight: "800" }}>
                      Aramayı Temizle
                    </Text>
                  </FocusablePressable>
                )}
              </View>
            }
          />
        </View>

        <Modal
        visible={playlistModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPlaylistModalVisible(false)}
      >
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.68)", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setPlaylistModalVisible(false)} />
          <View
            style={{
              width: "100%",
              maxWidth: 420,
              maxHeight: "75%",
              borderRadius: 18,
              backgroundColor: theme.surfaceElevated,
              borderWidth: 1,
              borderColor: theme.borderTint,
              padding: 16,
              gap: 10
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text style={{ color: "#FFFFFF", fontSize: 17, fontWeight: "800" }}>
                Kanal Listeleri
              </Text>
              <FocusablePressable
                disableFocusScale
                focusRadius={10}
                accessibilityLabel="Kapat"
                onPress={() => setPlaylistModalVisible(false)}
                style={{ padding: 6 }}
              >
                <CloseIcon size={18} color={COLORS.muted} />
              </FocusablePressable>
            </View>
            <ScrollView contentContainerStyle={{ gap: 8 }}>
              {playlists.map(pl => (
                <FocusablePressable
                  key={pl.id}
                  disableFocusScale
                  focusRadius={12}
                  onPress={() => onTogglePlaylist(pl.id)}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 10,
                    paddingHorizontal: 14,
                    paddingVertical: 12,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: pl.enabled ? theme.accentBorder : theme.borderTint,
                    backgroundColor: pl.enabled ? theme.active : theme.card
                  }}
                >
                  <FolderIcon size={16} color={pl.enabled ? theme.accent : COLORS.muted} />
                  <Text numberOfLines={1} style={{ flex: 1, color: "#FFFFFF", fontSize: 14, fontWeight: "700" }}>
                    {pl.name}
                  </Text>
                  <Text style={{ color: COLORS.muted, fontSize: 12, fontWeight: "700" }}>
                    {pl.channels.length}
                  </Text>
                  {pl.enabled && <CheckIcon size={16} color={theme.accent} />}
                </FocusablePressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <EpgScheduleModal
          visible={epgModalVisible}
          isTvLayout
          channels={channels}
          epgMap={epgMap}
          loading={epgLoading}
          onRefresh={() => void loadEpg(true)}
          onSelectChannel={onSelectChannel}
          onClose={() => setEpgModalVisible(false)}
        />
      </View>
    );
  }

  return (
    <View style={[styles.screenRoot, { backgroundColor: theme.background }]}>
      <ScreenBackdrop />
      <View
        style={[
          styles.browseHeader
        ]}
      >
        {!!notice && <Text style={styles.notice}>{notice}</Text>}
        {!!error && (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        )}
        <View style={styles.listHeading}>
          <View>
            <Text style={styles.sectionTitle}>
              Kanallar
            </Text>
            <Text style={styles.sectionSubtitle}>
              İzlemek için bir kanal seç
            </Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <FocusablePressable
              disableFocusScale
              focusRadius={RADII.pill}
              onPress={() => {
                setEpgModalVisible(true);
                if (Object.keys(epgMap).length === 0) {
                  void loadEpg(false);
                }
              }}
              style={[
                styles.countBadge,
                { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }
              ]}
            >
              <Text style={[styles.countBadgeText, { color: theme.accent }]}>
                Yayın Akışı
              </Text>
            </FocusablePressable>
            <View
              style={[
                styles.countBadge,
                { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
              ]}
            >
              <Text style={[styles.countBadgeText, { color: theme.accent }]}>
                {filteredChannels.length}
              </Text>
            </View>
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
                    pl.enabled && { color: theme.accent, fontWeight: "700" }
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
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: searchFocused ? theme.accent : theme.borderTint
            }
          ]}
        >
          <View style={styles.searchIconWrap}>
            <SearchIcon size={16} color={searchFocused ? theme.accent : COLORS.muted} />
          </View>
          <TvTextInput
            isTvLayout={false}
            accessibilityLabel="Kanal ara"
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            onChangeText={onChangeSearch}
            placeholder="Kanal veya yayın ara…"
            placeholderTextColor={COLORS.muted}
            returnKeyType="search"
            style={styles.searchInput}
            value={search}
          />
          {!!search && (
            <FocusablePressable
              disableFocusScale
              focusRadius={10}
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
                  {category === "Favoriler" ? (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <StarFilledIcon size={13} color={active ? theme.accent : COLORS.amber} />
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.categoryText,
                          active && { color: theme.accent, fontWeight: "700" }
                        ]}
                      >
                        {category}
                      </Text>
                    </View>
                  ) : (
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.categoryText,
                        active && { color: theme.accent, fontWeight: "700" }
                      ]}
                    >
                      {getCategoryIcon(category)} {category}
                    </Text>
                  )}
                </FocusablePressable>
              );
            })}
          </ScrollView>
        )}
      </View>

      <FlashList
        key="mobile-list"
        numColumns={1}
        data={filteredChannels}
        extraData={`${selectedChannelId || ""}|${favoriteKey}|${epgVersion}`}
        keyExtractor={keyExtractor}
        renderItem={renderChannel}
        drawDistance={450}
        maxItemsInRecyclePool={24}
        style={styles.channelListContainer}
        contentContainerStyle={[
          styles.channelList,
          !isTvLayout && { paddingBottom: 92 + safeInsets.bottom }
        ]}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <View style={styles.noResults}>
            <Text style={styles.noResultsTitle}>
              Kanal bulunamadı
            </Text>
            <Text style={styles.emptyText}>
              Arama kelimesini veya seçili kategoriyi değiştir.
            </Text>
            {!!search && (
              <FocusablePressable
                disableFocusScale
                focusRadius={RADII.pill}
                onPress={() => onChangeSearch("")}
                style={{
                  marginTop: 14,
                  paddingHorizontal: 16,
                  paddingVertical: 8,
                  borderRadius: RADII.pill,
                  backgroundColor: theme.accent
                }}
              >
                <Text
                  style={{
                    color: theme.onAccent,
                    fontSize: 13,
                    fontWeight: "800"
                  }}
                >
                  Aramayı Temizle
                </Text>
              </FocusablePressable>
            )}
          </View>
        }
      />

      <EpgScheduleModal
        visible={epgModalVisible}
        isTvLayout={false}
        channels={channels}
        epgMap={epgMap}
        loading={epgLoading}
        onRefresh={() => void loadEpg(true)}
        onSelectChannel={onSelectChannel}
        onClose={() => setEpgModalVisible(false)}
      />
    </View>
  );
});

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
  channelMainTouch: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 11,
    paddingVertical: 9
  },
  channelFavBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 9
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
