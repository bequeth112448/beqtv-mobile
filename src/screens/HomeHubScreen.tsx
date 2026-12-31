import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  FlatList,
  Image,
  type ImageSourcePropType,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions
} from "react-native";
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Polygon,
  Polyline,
  Rect,
  Stop
} from "react-native-svg";
import { APP_ICON_DATA_URI } from "../assets/appIconData";
import {
  LIVE_TV_BANNER_DATA_URI,
  MOVIES_BANNER_DATA_URI
} from "../assets/hubBanners";
import { AnimatedModalCard } from "../components/AnimatedModalCard";
import { ChannelLogo } from "../components/ChannelLogo";
import { FocusablePressable } from "../components/FocusablePressable";
import {
  BookmarkFilledIcon,
  ChevronRightIcon,
  PhoneDeviceIcon,
  PlayIcon,
  RefreshIcon,
  SearchIcon,
  StarFilledIcon,
  TvIcon,
  UnlinkIcon,
  WifiIcon
} from "../components/PlayerIcons";
import { ScreenBackdrop } from "../components/ScreenBackdrop";
import { SmartPosterImage } from "../components/SmartPosterImage";
import type { FavoriteChannelItem, WatchlistItem } from "../libraryLogic";
import type { RemotePeer } from "../remote/remoteBridge";
import { COLORS, RADII, useTheme } from "../theme";
import { useTvScale } from "../tvScale";
import {
  formatEpisodeBadge,
  formatRemainingTime,
  type WatchHistoryItem
} from "../watchHistoryStorage";

export type HubSection = "live" | "discover" | "search" | "plugins" | "settings";

type HomeHubScreenProps = {
  isTvLayout: boolean;
  channelCount: number;
  repoCount: number;
  pluginCount: number;
  sourceLabel: string;
  watchHistory: WatchHistoryItem[];
  watchlist?: WatchlistItem[];
  favoriteChannels?: FavoriteChannelItem[];
  remotePeers?: RemotePeer[];
  connectedPeer?: RemotePeer | null;
  incomingPeers?: RemotePeer[];
  remoteSupported?: boolean;
  onRefreshPeers?: () => void;
  onConnectPeer?: (peer: RemotePeer) => void;
  onDisconnectPeer?: () => void;
  onDismissIncomingPeer?: (peerId: string) => void;
  onResumeHistory: (item: WatchHistoryItem) => void;
  onRemoveHistory: (id: string) => void;
  onOpenWatchlistItem?: (item: WatchlistItem) => void;
  onPlayFavoriteChannel?: (channel: FavoriteChannelItem) => void;
  onSelectSection: (section: HubSection) => void;
};

type HubCardConfig = {
  key: HubSection;
  title: string;
  shortTitle?: string;
  eyebrow: string;
  subtitle: string;
};

const APP_ICON: ImageSourcePropType = { uri: APP_ICON_DATA_URI };
const LIVE_TV_BANNER: ImageSourcePropType = { uri: LIVE_TV_BANNER_DATA_URI };
const MOVIES_BANNER: ImageSourcePropType = { uri: MOVIES_BANNER_DATA_URI };

function HubVectorIcon({
  section,
  color,
  size = 21
}: {
  section: HubSection;
  color: string;
  size?: number;
}) {
  switch (section) {
    case "live":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect x="2" y="7" width="20" height="15" rx="2.5" stroke={color} strokeWidth="1.9" />
          <Polyline
            points="17 2 12 7 7 2"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Polygon points="10 11.5 15.5 14.5 10 17.5" fill={color} />
        </Svg>
      );
    case "discover":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect x="3" y="9" width="18" height="12" rx="2.5" stroke={color} strokeWidth="1.9" />
          <Path
            d="M3.5 9L20.5 5.2L19.6 2.8C19.3 2 18.4 1.6 17.6 1.8L4.2 4.8C3.4 5 2.9 5.8 3.1 6.6L3.5 9Z"
            stroke={color}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <Line x1="8" y1="4.1" x2="10.2" y2="7.5" stroke={color} strokeWidth="1.7" />
          <Line x1="13" y1="3" x2="15.2" y2="6.4" stroke={color} strokeWidth="1.7" />
        </Svg>
      );
    case "search":
      return <SearchIcon size={size} color={color} />;
    case "plugins":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect x="3" y="3" width="7.5" height="7.5" rx="2" stroke={color} strokeWidth="1.9" />
          <Rect x="13.5" y="3" width="7.5" height="7.5" rx="2" stroke={color} strokeWidth="1.9" />
          <Rect x="3" y="13.5" width="7.5" height="7.5" rx="2" stroke={color} strokeWidth="1.9" />
          <Rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2" stroke={color} strokeWidth="1.9" />
        </Svg>
      );
    case "settings":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Line x1="4" y1="7" x2="20" y2="7" stroke={color} strokeWidth="1.9" strokeLinecap="round" />
          <Circle cx="9" cy="7" r="2.2" fill={color} />
          <Line x1="4" y1="12" x2="20" y2="12" stroke={color} strokeWidth="1.9" strokeLinecap="round" />
          <Circle cx="15" cy="12" r="2.2" fill={color} />
          <Line x1="4" y1="17" x2="20" y2="17" stroke={color} strokeWidth="1.9" strokeLinecap="round" />
          <Circle cx="11" cy="17" r="2.2" fill={color} />
        </Svg>
      );
  }
}

/**
 * Editorial cinema card backdrop: crisp photorealistic artwork for Live TV and Movies
 * with a clean left-edge readability fade using the active theme's elevated surface hue.
 */
function CinemaCardBackdrop({
  section,
  surfaceColor,
  isTvMode = false
}: {
  section: HubSection;
  surfaceColor: string;
  isTvMode?: boolean;
}) {
  const isLive = section === "live";
  const isDiscover = section === "discover";
  const bannerSource = isLive ? LIVE_TV_BANNER : isDiscover ? MOVIES_BANNER : null;

  if (!bannerSource) return null;

  const gradId = `card-fade-${section}`;
  const botId = `card-bot-${section}`;
  const useLiteTv = isTvMode || Platform.isTV;

  return (
    <View
      pointerEvents="none"
      style={[styles.fillLayer, { borderRadius: RADII.xl - 1, overflow: "hidden" }]}
    >
      <Image
        source={bannerSource}
        fadeDuration={useLiteTv ? 0 : 120}
        style={[styles.fillLayer, styles.bannerImg]}
        resizeMode="cover"
      />
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 380 190"
        preserveAspectRatio="none"
        style={styles.fillLayer}
      >
        <Defs>
          <LinearGradient id={gradId} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0%" stopColor={surfaceColor} stopOpacity="0.96" />
            <Stop offset="36%" stopColor={surfaceColor} stopOpacity="0.72" />
            <Stop offset="66%" stopColor={surfaceColor} stopOpacity="0.16" />
            <Stop offset="100%" stopColor={surfaceColor} stopOpacity="0.02" />
          </LinearGradient>
          <LinearGradient id={botId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={surfaceColor} stopOpacity="0" />
            <Stop offset="65%" stopColor={surfaceColor} stopOpacity="0.08" />
            <Stop offset="100%" stopColor={surfaceColor} stopOpacity="0.62" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="380" height="190" fill={`url(#${gradId})`} />
        <Rect x="0" y="0" width="380" height="190" fill={`url(#${botId})`} />
      </Svg>
    </View>
  );
}

export const HomeHubScreen = React.memo(function HomeHubScreen({
  isTvLayout,
  channelCount,
  repoCount,
  pluginCount,
  watchHistory,
  watchlist = [],
  favoriteChannels = [],
  remotePeers = [],
  connectedPeer = null,
  incomingPeers = [],
  remoteSupported = false,
  onRefreshPeers,
  onConnectPeer,
  onDisconnectPeer,
  onDismissIncomingPeer,
  onResumeHistory,
  onRemoveHistory,
  onOpenWatchlistItem,
  onPlayFavoriteChannel,
  onSelectSection
}: HomeHubScreenProps) {
  const theme = useTheme();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const isCompactLandscape = !isTvLayout && isLandscape && height < 520;
  const isTvMode = isTvLayout;
  const isTabletPortrait = !isLandscape && width >= 680;
  const tv = useTvScale(isTvMode);

  const hasHistory = watchHistory.length > 0;
  const hasWatchlist = watchlist.length > 0;
  const hasFavorites = favoriteChannels.length > 0;
  const hasDevices = remoteSupported && !isTvMode;
  const visibleShelfCount =
    (hasHistory ? 1 : 0) + (hasWatchlist ? 1 : 0) + (hasFavorites ? 1 : 0) + (hasDevices ? 1 : 0);

  const sidePad = isTvMode
    ? tv.pad(28, 46)
    : isCompactLandscape
      ? 18
      : isTabletPortrait
        ? 28
        : 16;

  const padTop = isCompactLandscape ? 8 : isTvMode ? tv.pad(16, 26) : 12;
  const padBottom = isCompactLandscape ? 8 : isTvMode ? tv.pad(16, 24) : 12;
  const headerMB = isCompactLandscape ? 8 : isTvMode ? tv.pad(14, 22) : 12;
  const bodyGap = isCompactLandscape ? 8 : isTvMode ? tv.pad(12, 18) : visibleShelfCount >= 3 ? 10 : 14;

  // Keep full-width stacked hero cards whenever space comfortably allows.
  const useSideBySideHero =
    !isLandscape && (isTabletPortrait || visibleShelfCount >= 3 || (height < 720 && visibleShelfCount >= 2));

  // Pair History + Listem side-by-side on compact landscape phones, short TVs, or tight portrait phones with all 4 shelves
  const pairMediaShelves =
    hasHistory &&
    hasWatchlist &&
    (isCompactLandscape || (isTvMode && height < 620) || (!isLandscape && height < 720 && visibleShelfCount >= 4));

  // Pair Favori Kanallar + Yakındaki Cihazlar inline on compact landscape phones
  const pairBottomRow = isCompactLandscape && hasFavorites && hasDevices;
  const compactWatchlistCards = pairMediaShelves || isCompactLandscape || (!isLandscape && height < 720 && visibleShelfCount >= 3);
  const inlineDevicesBar = isCompactLandscape;
  const compactPortraitDevices = !isLandscape && visibleShelfCount >= 3;

  const maxContainerWidth = isTvMode ? width : 1320;
  const effectiveWidth = Math.min(width, maxContainerWidth);
  const innerWidth = Math.max(240, effectiveWidth - sidePad * 2);
  const pairGap = isTvMode ? tv.pad(12, 18) : 10;
  const historyGap = isTvMode ? tv.pad(12, 16) : 10;

  const historyCols = isTvMode
    ? width >= 1440
      ? 4
      : width >= 880
        ? 3
        : 2
    : isLandscape
      ? width >= 900
        ? 4
        : width >= 640
          ? 3
          : 2
      : width >= 840
        ? 4
        : width >= 640
          ? 3
          : 2;

  const historyCardWidth = pairMediaShelves
    ? Math.max(140, Math.min(260, Math.floor(((innerWidth - pairGap) / 2) * (watchHistory.length > 1 ? 0.88 : 1))))
    : Math.max(
        156,
        Math.floor(
          (innerWidth - historyGap * (historyCols - 1)) /
            (watchHistory.length > historyCols ? historyCols + 0.16 : historyCols)
        )
      );

  const watchlistCompactCardW = pairMediaShelves
    ? Math.max(136, Math.min(230, Math.floor(((innerWidth - pairGap) / 2) * (watchlist.length > 1 ? 0.86 : 1))))
    : isCompactLandscape
      ? 168
      : 158;

  const compactMediaCardH = isCompactLandscape ? 60 : isTvMode ? tv.dim(72, 86) : 64;
  const fullHistoryCardH = isCompactLandscape ? 62 : isTvMode ? tv.dim(84, 108) : 76;
  const activeHistoryCardH = pairMediaShelves ? compactMediaCardH : fullHistoryCardH;
  const historyPosterH = activeHistoryCardH - (isCompactLandscape ? 12 : 14);
  const historyPosterW = Math.round(historyPosterH * 0.72);

  const watchlistPosterW = isTvMode ? tv.dim(114, 148) : isTabletPortrait ? 108 : 90;
  const watchlistPosterH = isTvMode ? tv.dim(152, 196) : isTabletPortrait ? 148 : 122;

  const fadeAnim = useRef(new Animated.Value(isTvMode || Platform.isTV ? 1 : 0)).current;
  const [selectedHistoryItem, setSelectedHistoryItem] =
    useState<WatchHistoryItem | null>(null);

  useEffect(() => {
    if (isTvMode || Platform.isTV) {
      fadeAnim.setValue(1);
      return;
    }
    const anim = Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true
    });
    anim.start();
    return () => anim.stop();
  }, [fadeAnim, isTvMode]);

  const primaryCards: HubCardConfig[] = [
    {
      key: "live",
      title: "Canlı TV",
      eyebrow: "CANLI YAYIN",
      subtitle: channelCount > 0 ? `${channelCount} aktif kanal` : "M3U listesi ekle"
    },
    {
      key: "discover",
      title: "İçerikler",
      eyebrow: "SİNEMA & DİZİ",
      subtitle: pluginCount > 0 ? `${pluginCount} kurulu eklenti` : "Eklenti keşfet"
    }
  ];

  const secondaryCards: HubCardConfig[] = [
    {
      key: "plugins",
      title: "Eklentiler ve Repolar",
      shortTitle: "Eklentiler",
      eyebrow: "KAYNAKLAR",
      subtitle: repoCount > 0 ? `${repoCount} aktif repo` : "Repo yönet"
    },
    {
      key: "settings",
      title: "Ayarlar",
      eyebrow: "SİSTEM",
      subtitle: "Tema ve sistem"
    }
  ];

  const allCards = [...primaryCards, ...secondaryCards];

  const summaryBits: string[] = [];
  if (channelCount > 0) summaryBits.push(`${channelCount} kanal`);
  if (pluginCount > 0) summaryBits.push(`${pluginCount} eklenti`);
  if (repoCount > 0) summaryBits.push(`${repoCount} repo`);
  const summaryLine =
    summaryBits.length > 0 ? summaryBits.join("  •  ") : "Sinema, Dizi ve Canlı TV";

  const historyActionModal = (
    <Modal
      transparent
      animationType="fade"
      visible={Boolean(selectedHistoryItem)}
      onRequestClose={() => setSelectedHistoryItem(null)}
    >
      <View style={styles.historyModalBackdrop}>
        <Pressable
          accessible={false}
          focusable={false}
          accessibilityLabel="Kapat"
          onPress={() => setSelectedHistoryItem(null)}
          style={StyleSheet.absoluteFill}
        />
        <AnimatedModalCard
          visible={Boolean(selectedHistoryItem)}
          style={[
            styles.historyModalCard,
            isTvMode && { maxWidth: tv.dim(390, 510), padding: tv.pad(20, 26), gap: 14 },
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.borderTint
            }
          ]}
        >
          {selectedHistoryItem && (
            <>
              <View style={styles.historyModalHeader}>
                <SmartPosterImage
                  uri={selectedHistoryItem.posterUrl}
                  pageUrl={selectedHistoryItem.seriesUrl || selectedHistoryItem.url}
                  title={selectedHistoryItem.showTitle || selectedHistoryItem.title}
                  contentType={selectedHistoryItem.showTitle ? "TvSeries" : "Movie"}
                  style={[
                    styles.historyModalPoster,
                    isTvMode && { width: tv.dim(58, 80), height: tv.dim(84, 114) },
                    { backgroundColor: theme.card }
                  ]}
                  fallbackStyle={[
                    styles.historyModalPoster,
                    isTvMode && { width: tv.dim(58, 80), height: tv.dim(84, 114) },
                    styles.historyPosterFallback,
                    { backgroundColor: theme.card }
                  ]}
                  fallbackLabel={selectedHistoryItem.showTitle || selectedHistoryItem.title}
                  resizeMode="cover"
                />
                <View style={styles.historyModalCopy}>
                  <Text
                    numberOfLines={2}
                    style={[
                      styles.historyModalTitle,
                      isTvMode && { fontSize: tv.font(16, 23) }
                    ]}
                  >
                    {selectedHistoryItem.showTitle || selectedHistoryItem.title}
                  </Text>
                  {!!formatEpisodeBadge(selectedHistoryItem) && (
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.historyEpisode,
                        isTvMode && { fontSize: tv.font(11, 16) },
                        { color: theme.accent }
                      ]}
                    >
                      {formatEpisodeBadge(selectedHistoryItem)}
                      {selectedHistoryItem.episodeName &&
                      (typeof selectedHistoryItem.season === "number" ||
                        typeof selectedHistoryItem.episode === "number")
                        ? ` • ${selectedHistoryItem.episodeName}`
                        : ""}
                    </Text>
                  )}
                  <Text
                    style={[
                      styles.historySub,
                      isTvMode && { fontSize: tv.font(11, 15) },
                      { color: theme.textMuted }
                    ]}
                  >
                    {formatRemainingTime(
                      selectedHistoryItem.positionSeconds,
                      selectedHistoryItem.durationSeconds
                    )}
                  </Text>
                  {!!(selectedHistoryItem.serverName || selectedHistoryItem.pluginName) && (
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.historySub,
                        isTvMode && { fontSize: tv.font(10.5, 14) },
                        { color: theme.accent, opacity: 0.9 }
                      ]}
                    >
                      Kaynak:{" "}
                      {selectedHistoryItem.serverName || selectedHistoryItem.pluginName}
                    </Text>
                  )}
                </View>
              </View>

              <FocusablePressable
                disableFocusScale
                hasTVPreferredFocus={isTvMode}
                onPress={() => {
                  const target = selectedHistoryItem;
                  setSelectedHistoryItem(null);
                  onResumeHistory(target);
                }}
                style={[
                  styles.historyModalPrimaryBtn,
                  isTvMode && { height: tv.dim(48, 58) },
                  { backgroundColor: theme.accent }
                ]}
              >
                <PlayIcon size={isTvMode ? 18 : 15} color={theme.onAccent} />
                <Text
                  style={[
                    styles.historyModalPrimaryText,
                    isTvMode && { fontSize: tv.font(14, 19) },
                    { color: theme.onAccent }
                  ]}
                >
                  Oynatmaya Devam Et
                </Text>
              </FocusablePressable>

              <FocusablePressable
                onPress={() => {
                  const removeId = selectedHistoryItem.id;
                  setSelectedHistoryItem(null);
                  onRemoveHistory(removeId);
                }}
                style={[
                  styles.historyModalRemoveBtn,
                  isTvMode && { height: tv.dim(44, 54) }
                ]}
              >
                <Text
                  style={[
                    styles.historyModalRemoveText,
                    isTvMode && { fontSize: tv.font(13, 17) }
                  ]}
                >
                  Listeden Kaldır
                </Text>
              </FocusablePressable>
            </>
          )}
        </AnimatedModalCard>
      </View>
    </Modal>
  );

  const renderHeroCard = (card: HubCardConfig, index: number, inRow: boolean) => {
    const isLive = card.key === "live";
    return (
      <FocusablePressable
        key={card.key}
        hasTVPreferredFocus={isTvMode && index === 0}
        accessibilityRole="button"
        containerStyle={inRow ? { flex: 1 } : { width: "100%" }}
        onPress={() => onSelectSection(card.key)}
        style={[
          styles.heroCard,
          !inRow && styles.heroCardPortrait,
          inRow
            ? {
                width: "100%",
                height: isTabletPortrait ? 152 : 124,
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.borderTint
              }
            : {
                width: "100%",
                height: 144,
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.borderTint
              }
        ]}
      >
        <CinemaCardBackdrop section={card.key} surfaceColor={theme.surfaceElevated} isTvMode={isTvMode} />

        <View style={[styles.heroCardInner, inRow ? { padding: 14 } : { padding: 16 }]}>
          <View style={styles.heroTopRow}>
            <View
              style={[
                styles.eyebrowPill,
                {
                  backgroundColor: isLive ? theme.accentSoft : "rgba(16, 23, 34, 0.72)",
                  borderColor: isLive ? theme.accentBorder : theme.borderTint
                }
              ]}
            >
              {isLive && (
                <View style={[styles.liveDot, { backgroundColor: theme.accent }]} />
              )}
              <Text
                numberOfLines={1}
                style={[
                  styles.eyebrowText,
                  { color: isLive ? theme.accent : COLORS.textSecondary }
                ]}
              >
                {isLive && inRow ? "CANLI" : card.eyebrow}
              </Text>
            </View>
          </View>

          <View style={styles.heroContentBlock}>
            <Text
              numberOfLines={1}
              style={[styles.heroTitle, inRow && { fontSize: 19 }]}
            >
              {card.title}
            </Text>
            <Text
              numberOfLines={1}
              style={[
                styles.heroSubtitle,
                inRow && { fontSize: 12 },
                { color: COLORS.textSecondary }
              ]}
            >
              {card.subtitle}
            </Text>

            {!inRow && (
              <View style={styles.heroCtaRow}>
                <View
                  style={[
                    styles.heroCtaPill,
                    isLive
                      ? { backgroundColor: theme.accent }
                      : {
                          backgroundColor: theme.card,
                          borderWidth: 1,
                          borderColor: theme.borderTint
                        }
                  ]}
                >
                  {isLive && <PlayIcon size={12} color={theme.onAccent} />}
                  <Text
                    style={[
                      styles.heroCtaText,
                      { color: isLive ? theme.onAccent : COLORS.text }
                    ]}
                  >
                    {isLive ? "Şimdi İzle" : "İçerikler"}
                  </Text>
                  <ChevronRightIcon
                    size={13}
                    color={isLive ? theme.onAccent : COLORS.textSecondary}
                  />
                </View>
              </View>
            )}
          </View>
        </View>
      </FocusablePressable>
    );
  };

  const renderHistoryShelf = (flexFill = false) => (
    <View style={[flexFill ? { flex: 1, minWidth: 0 } : { width: "100%" }, { gap: isCompactLandscape ? 5 : 8 }]}>
      <View style={styles.sectionHeaderRow}>
        <View style={[styles.sectionAccentBar, { backgroundColor: theme.accent }]} />
        <Text
          numberOfLines={1}
          style={[
            styles.historyHeading,
            isCompactLandscape && { fontSize: 13.5 },
            isTvMode && { fontSize: tv.font(15, 22) }
          ]}
        >
          Kaldığın Yerden Devam Et
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={[styles.shelfRow, { gap: historyGap }]}
      >
        {watchHistory.map(item => {
          const progress = Math.min(
            1,
            Math.max(
              0.05,
              item.durationSeconds > 0
                ? item.positionSeconds / item.durationSeconds
                : 0
            )
          );
          return (
            <View key={item.id} style={{ width: historyCardWidth }}>
              <FocusablePressable
                disableFocusScale
                focusRadius={RADII.md}
                onPress={() => setSelectedHistoryItem(item)}
                style={[
                  styles.historyCard,
                  {
                    height: activeHistoryCardH,
                    padding: isCompactLandscape ? 6 : 7,
                    paddingRight: isCompactLandscape ? 10 : 12,
                    gap: isCompactLandscape ? 8 : 10,
                    backgroundColor: theme.surfaceElevated,
                    borderColor: theme.borderTint
                  }
                ]}
              >
                <View style={styles.historyPosterWrap}>
                  <SmartPosterImage
                    uri={item.posterUrl}
                    pageUrl={item.seriesUrl || item.url}
                    title={item.showTitle || item.title}
                    contentType={item.showTitle ? "TvSeries" : "Movie"}
                    style={{
                      width: historyPosterW,
                      height: historyPosterH,
                      borderRadius: 7
                    }}
                    fallbackStyle={[
                      {
                        width: historyPosterW,
                        height: historyPosterH,
                        borderRadius: 7,
                        backgroundColor: theme.card
                      },
                      styles.historyPosterFallback
                    ]}
                    fallbackLabel={item.showTitle || item.title}
                    resizeMode="cover"
                  />
                  <View style={styles.historyPlayOverlay}>
                    <PlayIcon size={9} color="#FFFFFF" />
                  </View>
                </View>

                <View style={styles.historyMeta}>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.historyTitle,
                      isCompactLandscape && { fontSize: 12 },
                      isTvMode && { fontSize: tv.font(13, 17) }
                    ]}
                  >
                    {item.showTitle || item.title}
                  </Text>
                  {!!formatEpisodeBadge(item) && !isCompactLandscape && (
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.historyEpisode,
                        isTvMode && { fontSize: tv.font(10, 13.5) },
                        { color: theme.accent }
                      ]}
                    >
                      {formatEpisodeBadge(item)}
                    </Text>
                  )}
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.historySub,
                      isCompactLandscape && { fontSize: 10 },
                      isTvMode && { fontSize: tv.font(10, 13) },
                      { color: theme.textMuted }
                    ]}
                  >
                    {formatRemainingTime(item.positionSeconds, item.durationSeconds)}
                  </Text>
                  <View style={[styles.progressTrack, isTvMode && { height: 4 }]}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${Math.round(progress * 100)}%`,
                          backgroundColor: theme.accent
                        }
                      ]}
                    />
                  </View>
                </View>
              </FocusablePressable>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );

  const renderWatchlistShelf = (flexFill = false) => (
    <View style={[flexFill ? { flex: 1, minWidth: 0 } : { width: "100%" }, { gap: isCompactLandscape ? 5 : 8 }]}>
      <View style={styles.sectionHeaderRow}>
        <View style={[styles.sectionAccentBar, { backgroundColor: theme.accent }]} />
        <BookmarkFilledIcon size={isCompactLandscape ? 13 : isTvMode ? 17 : 14} color={theme.accent} />
        <Text
          numberOfLines={1}
          style={[
            styles.historyHeading,
            isCompactLandscape && { fontSize: 13.5 },
            isTvMode && { fontSize: tv.font(15, 22) }
          ]}
        >
          Listem
        </Text>
      </View>

      <FlatList
        horizontal
        data={watchlist}
        keyExtractor={item => item.id}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={5}
        removeClippedSubviews={false}
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={[styles.shelfRow, { gap: isTvMode ? 12 : 10 }]}
        renderItem={({ item }) =>
          compactWatchlistCards ? (
            <FocusablePressable
              key={item.id}
              disableFocusScale
              focusRadius={RADII.md}
              onPress={() => onOpenWatchlistItem?.(item)}
              style={[
                styles.watchlistCompactCard,
                {
                  width: watchlistCompactCardW,
                  height: activeHistoryCardH,
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.borderTint
                }
              ]}
            >
              {item.posterUrl ? (
                <Image
                  source={{ uri: item.posterUrl, headers: item.posterHeaders }}
                  fadeDuration={isTvMode ? 0 : 120}
                  resizeMethod={Platform.OS === "android" ? "resize" : undefined}
                  style={{
                    width: historyPosterW,
                    height: historyPosterH,
                    borderRadius: 7
                  }}
                  resizeMode="cover"
                />
              ) : (
                <View
                  style={[
                    {
                      width: historyPosterW,
                      height: historyPosterH,
                      borderRadius: 7,
                      backgroundColor: theme.card
                    },
                    styles.historyPosterFallback
                  ]}
                >
                  <PlayIcon size={14} color={COLORS.textSecondary} />
                </View>
              )}
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text
                  numberOfLines={2}
                  style={[
                    styles.watchlistCompactTitle,
                    isTvMode && { fontSize: tv.font(12, 16) }
                  ]}
                >
                  {item.name}
                </Text>
                {!!item.year && (
                  <Text
                    style={[
                      styles.historySub,
                      isTvMode && { fontSize: tv.font(10, 13.5) },
                      { color: theme.textMuted }
                    ]}
                  >
                    {item.year}
                  </Text>
                )}
              </View>
            </FocusablePressable>
          ) : (
            <FocusablePressable
              key={item.id}
              disableFocusScale
              focusRadius={RADII.md}
              onPress={() => onOpenWatchlistItem?.(item)}
              style={[
                styles.watchlistCard,
                {
                  width: watchlistPosterW,
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.borderTint
                }
              ]}
            >
              {item.posterUrl ? (
                <Image
                  source={{ uri: item.posterUrl, headers: item.posterHeaders }}
                  fadeDuration={isTvMode ? 0 : 120}
                  resizeMethod={Platform.OS === "android" ? "resize" : undefined}
                  style={{ width: "100%", height: watchlistPosterH }}
                  resizeMode="cover"
                />
              ) : (
                <View
                  style={[
                    {
                      width: "100%",
                      height: watchlistPosterH,
                      backgroundColor: theme.card
                    },
                    styles.historyPosterFallback
                  ]}
                >
                  <PlayIcon size={18} color={COLORS.textSecondary} />
                </View>
              )}
              <Text
                numberOfLines={1}
                style={[
                  styles.watchlistTitle,
                  isTvMode && { fontSize: tv.font(12, 15) }
                ]}
              >
                {item.name}
              </Text>
            </FocusablePressable>
          )
        }
      />
    </View>
  );

  const renderFavoritesShelf = (compactInline = false) => (
    <View
      style={[
        compactInline
          ? { flex: 1.15, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 8 }
          : { width: "100%", gap: isCompactLandscape ? 5 : 8 }
      ]}
    >
      {compactInline ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 0 }}>
          <StarFilledIcon size={14} color={COLORS.amber} />
          <Text style={[styles.historyHeading, { fontSize: 13 }]}>Favori</Text>
        </View>
      ) : (
        <View style={styles.sectionHeaderRow}>
          <View style={[styles.sectionAccentBar, { backgroundColor: COLORS.amber }]} />
          <StarFilledIcon size={isTvMode ? 17 : 14} color={COLORS.amber} />
          <Text
            numberOfLines={1}
            style={[
              styles.historyHeading,
              isTvMode && { fontSize: tv.font(15, 22) }
            ]}
          >
            Favori Kanallar
          </Text>
        </View>
      )}

      <FlatList
        horizontal
        data={favoriteChannels}
        keyExtractor={ch => ch.url}
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={5}
        removeClippedSubviews={false}
        showsHorizontalScrollIndicator={false}
        style={compactInline ? { flex: 1, minWidth: 0 } : { flexGrow: 0 }}
        contentContainerStyle={[styles.shelfRow, { gap: isTvMode ? 11 : 8 }]}
        renderItem={({ item: ch }) => (
          <FocusablePressable
            disableFocusScale
            focusRadius={RADII.md}
            onPress={() => onPlayFavoriteChannel?.(ch)}
            style={[
              styles.favChannelPill,
              compactInline
                ? { height: 40, paddingHorizontal: 10, paddingVertical: 0, gap: 7 }
                : isTvMode
                  ? { height: tv.dim(46, 56), paddingHorizontal: 14, paddingVertical: 0 }
                  : { height: 42, paddingHorizontal: 11, paddingVertical: 0 },
              {
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.borderTint
              }
            ]}
          >
            <ChannelLogo
              uri={ch.logo}
              name={ch.name}
              size={compactInline ? 22 : isTvMode ? tv.dim(26, 34) : 25}
            />
            <Text
              numberOfLines={1}
              style={[
                styles.favChannelText,
                compactInline && { fontSize: 12, maxWidth: 116 },
                isTvMode && { fontSize: tv.font(12, 16), maxWidth: 165 }
              ]}
            >
              {ch.name}
            </Text>
          </FocusablePressable>
        )}
      />
    </View>
  );

  const hasPeers = Boolean(connectedPeer || remotePeers.length > 0);
  const renderDevicesCard = (inlineHalf = false) => (
    <View
      style={[
        styles.devicesSection,
        inlineDevicesBar
          ? {
              flex: inlineHalf ? 1 : undefined,
              minWidth: inlineHalf ? 0 : undefined,
              height: 40,
              paddingVertical: 0,
              paddingHorizontal: 10,
              flexDirection: "row",
              alignItems: "center",
              gap: 8
            }
          : {
              paddingHorizontal: 12,
              paddingVertical: compactPortraitDevices ? 8 : 11,
              gap: compactPortraitDevices ? 6 : 9
            },
        {
          flexShrink: 0,
          backgroundColor: theme.surfaceElevated,
          borderColor: theme.borderTint
        }
      ]}
    >
      <View style={inlineDevicesBar ? styles.devicesInlineHead : styles.devicesHeader}>
        <View style={inlineDevicesBar ? styles.devicesInlineTitleRow : styles.devicesTitleRow}>
          <View
            style={[
              styles.secondaryIconTile,
              inlineDevicesBar
                ? { width: 26, height: 26, borderRadius: 8 }
                : { width: 32, height: 32, borderRadius: 10 },
              { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }
            ]}
          >
            <WifiIcon size={inlineDevicesBar ? 14 : 16} color={theme.accent} />
          </View>
          <View style={{ minWidth: 0, flexShrink: 1 }}>
            <Text
              numberOfLines={1}
              style={[styles.devicesTitle, inlineDevicesBar && { fontSize: 12.5 }]}
            >
              {inlineHalf ? "Cihazlar" : "Yakındaki Cihazlar"}
            </Text>
            {!inlineDevicesBar && !compactPortraitDevices && (
              <Text
                numberOfLines={1}
                style={[styles.devicesSubtitle, { color: theme.textMuted }]}
              >
                {hasPeers
                  ? "Uzaktan kontrol etmek için seç"
                  : "Aynı Wi-Fi'daki açık BeqTV cihazları burada görünür"}
              </Text>
            )}
          </View>
        </View>

        {onRefreshPeers && (
          <FocusablePressable
            disableFocusScale
            accessibilityLabel="Ağdaki cihazları yenile"
            onPress={onRefreshPeers}
            style={[
              styles.devicesScanBtn,
              inlineDevicesBar
                ? { height: 28, paddingHorizontal: 10 }
                : { height: 32, paddingHorizontal: 13 },
              {
                backgroundColor: theme.card,
                borderColor: theme.borderTint
              }
            ]}
          >
            <RefreshIcon size={12} color={theme.accent} />
            <Text style={[styles.devicesScanBtnText, inlineDevicesBar && { fontSize: 11 }]}>
              Tara
            </Text>
          </FocusablePressable>
        )}
      </View>

      {hasPeers && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={inlineDevicesBar ? { flex: 1, minWidth: 0 } : { flexGrow: 0 }}
          contentContainerStyle={[styles.shelfRow, { gap: 8 }]}
        >
          {connectedPeer && (
            <View
              style={[
                styles.peerPill,
                inlineDevicesBar && { height: 28, paddingVertical: 0, paddingHorizontal: 9 },
                {
                  backgroundColor: theme.active,
                  borderColor: theme.accentBorder
                }
              ]}
            >
              {connectedPeer.deviceType === "tv" ? (
                <TvIcon size={14} color={theme.accent} />
              ) : (
                <PhoneDeviceIcon size={14} color={theme.accent} />
              )}
              <Text numberOfLines={1} style={styles.peerPillName}>
                {connectedPeer.name}
              </Text>
              {onDisconnectPeer && (
                <FocusablePressable
                  disableFocusScale
                  hitSlop={8}
                  accessibilityLabel="Bağlantıyı kes"
                  onPress={onDisconnectPeer}
                  style={styles.peerPillDisconnect}
                >
                  <UnlinkIcon size={11} color={COLORS.error} />
                </FocusablePressable>
              )}
            </View>
          )}

          {remotePeers
            .filter(p => !connectedPeer || p.id !== connectedPeer.id)
            .map(peer => (
              <FocusablePressable
                key={peer.id}
                disableFocusScale
                onPress={() => onConnectPeer?.(peer)}
                style={[
                  styles.peerPill,
                  inlineDevicesBar && { height: 28, paddingVertical: 0, paddingHorizontal: 9 },
                  {
                    backgroundColor: theme.card,
                    borderColor: theme.borderTint
                  }
                ]}
              >
                {peer.deviceType === "tv" ? (
                  <TvIcon size={14} color={COLORS.text} />
                ) : (
                  <PhoneDeviceIcon size={14} color={COLORS.textSecondary} />
                )}
                <Text numberOfLines={1} style={styles.peerPillName}>
                  {peer.name}
                </Text>
                <ChevronRightIcon size={13} color={COLORS.textSecondary} />
              </FocusablePressable>
            ))}
        </ScrollView>
      )}
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <ScreenBackdrop />

      <View
        key={isLandscape ? "home-layout-landscape" : "home-layout-portrait"}
        style={[
          styles.container,
          {
            paddingHorizontal: sidePad,
            paddingTop: padTop,
            paddingBottom: padBottom,
            maxWidth: maxContainerWidth,
            width: "100%",
            alignSelf: "center"
          }
        ]}
      >
        {/* Clean, open brand header */}
        <View style={[styles.headerRow, { marginBottom: headerMB }]}>
          <View style={[styles.brandRow, isTvMode && { gap: tv.pad(14, 18) }]}>
            <View
              style={[
                styles.brandIconFrame,
                {
                  borderColor: theme.borderTint,
                  backgroundColor: theme.surfaceElevated
                },
                isCompactLandscape && { width: 38, height: 38, borderRadius: 11 },
                isTvMode && {
                  width: tv.dim(46, 62),
                  height: tv.dim(46, 62),
                  borderRadius: tv.dim(13, 18)
                }
              ]}
            >
              <Image source={APP_ICON} style={styles.brandLogoImg} resizeMode="cover" />
            </View>
            <View style={{ minWidth: 0, flexShrink: 1 }}>
              <Text
                numberOfLines={1}
                style={[
                  styles.brandTitle,
                  isCompactLandscape && { fontSize: 19 },
                  isTvMode && { fontSize: tv.font(24, 34) }
                ]}
              >
                Beq<Text style={{ color: theme.accent }}>TV</Text>
              </Text>
              <Text
                numberOfLines={1}
                style={[
                  styles.brandSubtitle,
                  isCompactLandscape && { fontSize: 11 },
                  isTvMode && { fontSize: tv.font(12, 16) },
                  { color: theme.textMuted }
                ]}
              >
                {summaryLine}
              </Text>
            </View>
          </View>

          <View style={styles.headerActionsRow}>
            {connectedPeer && (
              <View
                style={[
                  styles.connectedPill,
                  isTvMode && { paddingHorizontal: 16, paddingVertical: 8, gap: 9 },
                  {
                    backgroundColor: theme.surfaceElevated,
                    borderColor: theme.borderTint
                  }
                ]}
              >
                <View
                  style={[
                    styles.connectedDot,
                    isTvMode && { width: 9, height: 9, borderRadius: 5 },
                    { backgroundColor: COLORS.green }
                  ]}
                />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.connectedText,
                    isTvMode && { fontSize: tv.font(11, 16) }
                  ]}
                >
                  {connectedPeer.name}
                </Text>
              </View>
            )}
          </View>
        </View>

        <Animated.View
          style={[
            styles.bodyNoScroll,
            { opacity: fadeAnim }
          ]}
        >
          <ScrollView
            bounces={false}
            showsVerticalScrollIndicator={false}
            scrollEnabled
            style={{ flex: 1 }}
            contentContainerStyle={{
              gap: bodyGap,
              paddingBottom: isTvMode ? 28 : 96
            }}
          >
          {isTvMode ? (
            /* Android TV Living-Room Dashboard: 2 Cinematic Hero Cards + 3 Quick Action Pills */
            <View style={{ gap: tv.pad(12, 16) }}>
              <View
                style={[
                  styles.landscapeRow,
                  {
                    height: tv.dim(156, 206),
                    gap: tv.pad(14, 20),
                    paddingHorizontal: 4
                  }
                ]}
              >
                {primaryCards.map((card, index) => {
                  const isLive = card.key === "live";
                  return (
                    <FocusablePressable
                      key={`tv-hero-${card.key}`}
                      hasTVPreferredFocus={index === 0}
                      disableFocusScale
                      focusRadius={RADII.xl}
                      accessibilityRole="button"
                      containerStyle={{ flex: 1 }}
                      onPress={() => onSelectSection(card.key)}
                      style={[
                        styles.landscapeCard,
                        {
                          flex: 1,
                          height: "100%",
                          backgroundColor: theme.surfaceElevated,
                          borderColor: theme.borderTint
                        }
                      ]}
                    >
                      <CinemaCardBackdrop
                        section={card.key}
                        surfaceColor={theme.surfaceElevated}
                        isTvMode
                      />
                      <View style={[styles.landscapeCardInner, { padding: tv.pad(18, 24) }]}>
                        <View style={styles.landscapeCardTop}>
                          <View
                            style={[
                              styles.iconBadge,
                              {
                                width: tv.dim(44, 56),
                                height: tv.dim(44, 56),
                                borderRadius: tv.dim(13, 16),
                                backgroundColor: isLive ? theme.accentSoft : theme.card,
                                borderColor: isLive ? theme.accentBorder : theme.borderTint
                              }
                            ]}
                          >
                            <HubVectorIcon
                              section={card.key}
                              color={isLive ? theme.accent : COLORS.text}
                              size={tv.dim(22, 27)}
                            />
                          </View>
                          {isLive && (
                            <View
                              style={[
                                styles.eyebrowPill,
                                {
                                  paddingHorizontal: 10,
                                  paddingVertical: 4,
                                  backgroundColor: theme.accentSoft,
                                  borderColor: theme.accentBorder
                                }
                              ]}
                            >
                              <View style={[styles.liveDot, { backgroundColor: theme.accent }]} />
                              <Text style={[styles.eyebrowText, { fontSize: tv.font(9, 12), color: theme.accent }]}>
                                CANLI
                              </Text>
                            </View>
                          )}
                        </View>
                        <View style={styles.cardCopy}>
                          <Text numberOfLines={1} style={[styles.landscapeTitle, { fontSize: tv.font(20, 28) }]}>
                            {card.title}
                          </Text>
                          <Text
                            numberOfLines={1}
                            style={[styles.cardSubtitle, { fontSize: tv.font(12, 16), color: COLORS.textSecondary }]}
                          >
                            {card.subtitle}
                          </Text>
                        </View>
                      </View>
                    </FocusablePressable>
                  );
                })}
              </View>

              <View style={{ flexDirection: "row", gap: tv.pad(12, 16), paddingHorizontal: 4 }}>
                {(
                  [
                    {
                      key: "search" as HubSection,
                      title: "Film & Dizi Ara",
                      subtitle: "Tüm kaynaklarda hızlı arama"
                    },
                    {
                      key: "plugins" as HubSection,
                      title: "Eklentiler ve Repolar",
                      subtitle: repoCount > 0 ? `${repoCount} repo • ${pluginCount} eklenti` : "Repo ve eklenti yönet"
                    },
                    {
                      key: "settings" as HubSection,
                      title: "Ayarlar",
                      subtitle: "Tema, dil ve sistem"
                    }
                  ]
                ).map(quick => (
                  <FocusablePressable
                    key={`tv-quick-${quick.key}`}
                    disableFocusScale
                    focusRadius={16}
                    accessibilityRole="button"
                    containerStyle={{ flex: 1 }}
                    onPress={() => onSelectSection(quick.key)}
                    style={{
                      height: tv.dim(62, 74),
                      borderRadius: 16,
                      borderWidth: 1,
                      paddingHorizontal: tv.pad(14, 18),
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 12,
                      backgroundColor: theme.surfaceElevated,
                      borderColor: theme.borderTint
                    }}
                  >
                    <View
                      style={{
                        width: tv.dim(38, 44),
                        height: tv.dim(38, 44),
                        borderRadius: 12,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: quick.key === "search" ? theme.accentSoft : theme.card,
                        borderWidth: 1,
                        borderColor: quick.key === "search" ? theme.accentBorder : theme.borderTint
                      }}
                    >
                      <HubVectorIcon
                        section={quick.key}
                        color={quick.key === "search" ? theme.accent : COLORS.text}
                        size={tv.dim(18, 22)}
                      />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text
                        numberOfLines={1}
                        style={{
                          color: COLORS.text,
                          fontSize: tv.font(14, 17),
                          fontWeight: "800"
                        }}
                      >
                        {quick.title}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={{
                          color: theme.textMuted,
                          fontSize: tv.font(11, 13),
                          marginTop: 1
                        }}
                      >
                        {quick.subtitle}
                      </Text>
                    </View>
                  </FocusablePressable>
                ))}
              </View>
            </View>
          ) : isLandscape ? (
            /* Landscape Tablet & Landscape Phone: Bold Full-Height 4-Card Row */
            <View
              style={[
                styles.landscapeRow,
                {
                  width: "100%",
                  height: isCompactLandscape ? 116 : 138
                }
              ]}
            >
              {allCards.map((card, index) => {
                const isLive = card.key === "live";
                const isMedia = card.key === "live" || card.key === "discover";
                return (
                  <FocusablePressable
                    key={card.key}
                    focusRadius={RADII.xl}
                    accessibilityRole="button"
                    containerStyle={{ flex: 1 }}
                    onPress={() => onSelectSection(card.key)}
                    style={[
                      styles.landscapeCard,
                      {
                        width: "100%",
                        height: "100%",
                        backgroundColor: theme.surfaceElevated,
                        borderColor: theme.borderTint
                      }
                    ]}
                  >
                    {isMedia && (
                      <CinemaCardBackdrop
                        section={card.key}
                        surfaceColor={theme.surfaceElevated}
                        isTvMode={false}
                      />
                    )}

                    <View
                      style={[
                        styles.landscapeCardInner,
                        isCompactLandscape && { padding: 13 }
                      ]}
                    >
                      <View style={styles.landscapeCardTop}>
                        <View
                          style={[
                            styles.iconBadge,
                            isCompactLandscape && { width: 38, height: 38, borderRadius: 11 },
                            {
                              backgroundColor: isLive ? theme.accentSoft : theme.card,
                              borderColor: isLive ? theme.accentBorder : theme.borderTint
                            }
                          ]}
                        >
                          <HubVectorIcon
                            section={card.key}
                            color={isLive ? theme.accent : COLORS.text}
                            size={isCompactLandscape ? 19 : 21}
                          />
                        </View>

                        {isLive && (
                          <View
                            style={[
                              styles.eyebrowPill,
                              {
                                backgroundColor: theme.accentSoft,
                                borderColor: theme.accentBorder
                              }
                            ]}
                          >
                            <View style={[styles.liveDot, { backgroundColor: theme.accent }]} />
                            <Text style={[styles.eyebrowText, { color: theme.accent }]}>
                              CANLI
                            </Text>
                          </View>
                        )}
                      </View>

                      <View style={styles.cardCopy}>
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.landscapeTitle,
                            isCompactLandscape && { fontSize: 16 }
                          ]}
                        >
                          {card.shortTitle || card.title}
                        </Text>
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.cardSubtitle,
                            isCompactLandscape && { fontSize: 11.5 },
                            { color: isMedia ? COLORS.textSecondary : theme.textMuted }
                          ]}
                        >
                          {card.subtitle}
                        </Text>
                      </View>
                    </View>
                  </FocusablePressable>
                );
              })}
            </View>
          ) : (
            /* Portrait Phone & Portrait Tablet: Bold Full-Height Cards */
            <>
              <View
                style={[
                  useSideBySideHero ? styles.heroRowTablet : styles.heroStackPhone,
                  { width: "100%" }
                ]}
              >
                {primaryCards.map((card, index) =>
                  renderHeroCard(card, index, useSideBySideHero)
                )}
              </View>

              <View style={styles.secondaryRow}>
                {secondaryCards.map(card => (
                  <FocusablePressable
                    key={card.key}
                    accessibilityRole="button"
                    containerStyle={{ flex: 1 }}
                    onPress={() => onSelectSection(card.key)}
                    style={[
                      styles.secondaryCard,
                      {
                        height: isTabletPortrait ? 84 : visibleShelfCount >= 3 ? 62 : 74,
                        paddingHorizontal: isTabletPortrait ? 18 : 13,
                        backgroundColor: theme.surfaceElevated,
                        borderColor: theme.borderTint
                      }
                    ]}
                  >
                    <View
                      style={[
                        styles.secondaryIconTile,
                        {
                          backgroundColor: theme.card,
                          borderColor: theme.borderTint
                        }
                      ]}
                    >
                      <HubVectorIcon section={card.key} color={theme.accent} size={19} />
                    </View>
                    <View style={styles.secondaryCopy}>
                      <Text numberOfLines={1} style={styles.secondaryTitle}>
                        {card.shortTitle || card.title}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={[styles.secondarySub, { color: theme.textMuted }]}
                      >
                        {card.subtitle}
                      </Text>
                    </View>
                    <ChevronRightIcon size={16} color={theme.textMuted} />
                  </FocusablePressable>
                ))}
              </View>
            </>
          )}

          {/* Media Shelves: Paired Side-by-Side on Compact Landscape / Short TV / Tight Portrait */}
          {pairMediaShelves ? (
            <View style={{ flexDirection: "row", gap: pairGap, flexShrink: 0 }}>
              {renderHistoryShelf(true)}
              {renderWatchlistShelf(true)}
            </View>
          ) : (
            <>
              {hasHistory && renderHistoryShelf(false)}
              {hasWatchlist && renderWatchlistShelf(false)}
            </>
          )}

          {/* Favorites & Nearby Devices: Paired Side-by-Side Inline on Compact Landscape */}
          {pairBottomRow ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: pairGap, flexShrink: 0 }}>
              {renderFavoritesShelf(true)}
              {renderDevicesCard(true)}
            </View>
          ) : (
            <>
              {hasFavorites && renderFavoritesShelf(false)}
              {hasDevices && renderDevicesCard(false)}
            </>
          )}

          {/* Incoming Connected Device(s) Bar — always at the very bottom when another device connects */}
          {incomingPeers.length > 0 && (
            <View
              style={[
                styles.incomingBar,
                {
                  height: isTvMode ? tv.dim(44, 52) : isCompactLandscape ? 36 : 42,
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.accentBorder
                }
              ]}
            >
              <View style={styles.incomingLabelRow}>
                <View style={[styles.connectedDot, { backgroundColor: COLORS.green }]} />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.incomingLabelText,
                    isCompactLandscape && { fontSize: 11.5 },
                    isTvMode && { fontSize: tv.font(12, 15) }
                  ]}
                >
                  {incomingPeers.length > 1 ? "Bağlı Cihazlar:" : "Bağlı Cihaz:"}
                </Text>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ flex: 1, minWidth: 0 }}
                contentContainerStyle={[styles.shelfRow, { gap: 8 }]}
              >
                {incomingPeers.map(peer => (
                  <View
                    key={`incoming-${peer.id}`}
                    style={[
                      styles.peerPill,
                      {
                        height: isTvMode ? tv.dim(30, 36) : isCompactLandscape ? 26 : 28,
                        paddingVertical: 0,
                        paddingHorizontal: 10,
                        backgroundColor: theme.active,
                        borderColor: theme.accentBorder
                      }
                    ]}
                  >
                    {peer.deviceType === "tv" ? (
                      <TvIcon size={isTvMode ? 15 : 13} color={theme.accent} />
                    ) : (
                      <PhoneDeviceIcon size={isTvMode ? 15 : 13} color={theme.accent} />
                    )}
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.peerPillName,
                        isCompactLandscape && { fontSize: 11.5 },
                        isTvMode && { fontSize: tv.font(12, 15), maxWidth: 220 }
                      ]}
                    >
                      {peer.name}
                    </Text>
                    {onDismissIncomingPeer && (
                      <FocusablePressable
                        disableFocusScale
                        focusRadius={16}
                        accessibilityLabel={`${peer.name} bildirimini kapat`}
                        onPress={() => onDismissIncomingPeer(peer.id)}
                        hitSlop={8}
                        style={[
                          styles.peerPillDisconnect,
                          isTvMode && { width: 28, height: 28, borderRadius: 14 }
                        ]}
                      >
                        <UnlinkIcon size={isTvMode ? 13 : 11} color={COLORS.error} />
                      </FocusablePressable>
                    )}
                  </View>
                ))}
              </ScrollView>
            </View>
          )}
          </ScrollView>
        </Animated.View>

        {historyActionModal}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  root: {
    flex: 1
  },
  fillLayer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0
  },
  bannerImg: {
    width: "100%",
    height: "100%"
  },
  container: {
    flex: 1
  },
  contentNoScroll: {
    flex: 1
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 32,
    justifyContent: "flex-start"
  },
  contentCompactLandscape: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 18
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
    gap: 12
  },
  headerRowCompact: {
    marginBottom: 12
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
    minWidth: 0
  },
  brandIconFrame: {
    width: 44,
    height: 44,
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1
  },
  brandIconFrameCompact: {
    width: 36,
    height: 36,
    borderRadius: 10
  },
  brandLogoImg: {
    width: "100%",
    height: "100%"
  },
  brandTitle: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.4
  },
  brandTitleCompact: {
    fontSize: 18
  },
  brandSubtitle: {
    fontSize: 12,
    fontWeight: "500",
    marginTop: 1
  },
  brandSubtitleCompact: {
    fontSize: 10.5,
    marginTop: 0
  },
  headerActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  headerCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  connectedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    borderWidth: 1,
    maxWidth: 230
  },
  connectedDot: {
    width: 7,
    height: 7,
    borderRadius: 4
  },
  connectedText: {
    color: COLORS.text,
    fontSize: 11.5,
    fontWeight: "700"
  },
  body: {
    gap: 16
  },
  bodyNoScroll: {
    flex: 1,
    minHeight: 0,
    justifyContent: "flex-start"
  },
  bodyCompact: {
    gap: 10
  },
  landscapeRow: {
    flexDirection: "row",
    width: "100%",
    gap: 14
  },
  landscapeCard: {
    width: "100%",
    borderRadius: RADII.xl,
    borderWidth: 1,
    overflow: "hidden"
  },
  landscapeCardInner: {
    flex: 1,
    padding: 16,
    justifyContent: "space-between"
  },
  landscapeCardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8
  },
  iconBadge: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  cardCopy: {
    gap: 3,
    flexShrink: 1
  },
  landscapeTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: "800",
    letterSpacing: -0.3
  },
  cardSubtitle: {
    fontSize: 12,
    fontWeight: "500"
  },
  heroStackPhone: {
    flexDirection: "column",
    gap: 14
  },
  heroRowTablet: {
    flexDirection: "row",
    gap: 14
  },
  heroCard: {
    flex: 1,
    borderRadius: RADII.xl,
    borderWidth: 1,
    overflow: "hidden"
  },
  heroCardPortrait: {
    flex: undefined,
    width: "100%"
  },
  heroCardInner: {
    flex: 1,
    padding: 20,
    justifyContent: "space-between"
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start"
  },
  eyebrowPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    borderWidth: 1
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3
  },
  eyebrowText: {
    fontSize: 9.5,
    fontWeight: "800",
    letterSpacing: 0.8
  },
  heroContentBlock: {
    gap: 4
  },
  heroTitle: {
    color: COLORS.text,
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -0.5
  },
  heroSubtitle: {
    fontSize: 13,
    fontWeight: "500"
  },
  heroCtaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 10
  },
  heroCtaPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: RADII.pill
  },
  heroCtaText: {
    fontSize: 13,
    fontWeight: "800"
  },
  secondaryRow: {
    flexDirection: "row",
    gap: 12
  },
  secondaryCard: {
    width: "100%",
    height: 76,
    paddingHorizontal: 14,
    borderRadius: RADII.lg,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  secondaryIconTile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  secondaryCopy: {
    flex: 1,
    minWidth: 0
  },
  secondaryTitle: {
    color: COLORS.text,
    fontSize: 14.5,
    fontWeight: "700"
  },
  secondarySub: {
    fontSize: 11.5,
    fontWeight: "500",
    marginTop: 2
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9
  },
  sectionAccentBar: {
    width: 3.5,
    height: 16,
    borderRadius: 2
  },
  historySection: {
    marginTop: 6,
    gap: 12
  },
  historySectionCompact: {
    marginTop: 2,
    gap: 8
  },
  historyHeading: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: -0.2
  },
  historyWrapGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12
  },
  shelfRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 0
  },
  watchlistCard: {
    width: 104,
    borderRadius: RADII.md,
    borderWidth: 1,
    overflow: "hidden"
  },
  watchlistCompactCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 4,
    paddingRight: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    overflow: "hidden"
  },
  watchlistCompactTitle: {
    flex: 1,
    minWidth: 0,
    color: COLORS.text,
    fontSize: 11.5,
    fontWeight: "700"
  },
  watchlistPoster: {
    width: "100%",
    height: 142
  },
  watchlistTitle: {
    color: COLORS.text,
    fontSize: 11.5,
    fontWeight: "700",
    paddingHorizontal: 8,
    paddingVertical: 7
  },
  favChannelPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: RADII.md,
    borderWidth: 1
  },
  favChannelText: {
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: "700",
    maxWidth: 132
  },
  historyCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 8,
    paddingRight: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    gap: 10
  },
  historyCardCompact: {
    padding: 6,
    gap: 8
  },
  historyPosterWrap: {
    position: "relative"
  },
  historyPoster: {
    width: 48,
    height: 68,
    borderRadius: 8
  },
  historyPosterCompact: {
    width: 38,
    height: 54
  },
  historyPosterFallback: {
    alignItems: "center",
    justifyContent: "center"
  },
  historyPlayOverlay: {
    position: "absolute",
    right: 4,
    bottom: 4,
    width: 19,
    height: 19,
    borderRadius: 10,
    backgroundColor: "rgba(10, 14, 22, 0.78)",
    alignItems: "center",
    justifyContent: "center"
  },
  historyMeta: {
    flex: 1,
    minWidth: 0,
    gap: 3
  },
  historyTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700"
  },
  historyEpisode: {
    fontSize: 10.5,
    fontWeight: "700"
  },
  historySub: {
    fontSize: 10.5,
    fontWeight: "500"
  },
  progressTrack: {
    height: 3.5,
    borderRadius: 2,
    backgroundColor: "rgba(255, 255, 255, 0.12)",
    overflow: "hidden",
    marginTop: 4
  },
  progressFill: {
    height: "100%",
    borderRadius: 2
  },
  historyModalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(6, 10, 16, 0.80)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20
  },
  historyModalCard: {
    width: "100%",
    maxWidth: 380,
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 18,
    gap: 11
  },
  historyModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 4
  },
  historyModalPoster: {
    width: 56,
    height: 80,
    borderRadius: 10
  },
  historyModalCopy: {
    flex: 1,
    minWidth: 0,
    gap: 4
  },
  historyModalTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800"
  },
  historyModalPrimaryBtn: {
    height: 46,
    borderRadius: RADII.md,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center"
  },
  historyModalPrimaryText: {
    fontSize: 14,
    fontWeight: "800"
  },
  historyModalRemoveBtn: {
    height: 44,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.errorSoft
  },
  historyModalRemoveText: {
    color: COLORS.error,
    fontSize: 13,
    fontWeight: "700"
  },
  devicesSection: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 14,
    gap: 10
  },
  devicesHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10
  },
  devicesInlineHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 0
  },
  devicesTitleRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    minWidth: 0
  },
  devicesInlineTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    flexShrink: 0
  },
  devicesTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700"
  },
  devicesSubtitle: {
    fontSize: 11,
    marginTop: 1
  },
  devicesScanBtn: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: RADII.pill,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1
  },
  devicesScanBtnText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700"
  },
  peerPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    borderWidth: 1
  },
  peerPillName: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700",
    maxWidth: 130
  },
  peerPillDisconnect: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.errorSoft
  },
  peerRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 11,
    borderRadius: RADII.md,
    borderWidth: 1,
    gap: 10
  },
  peerIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center"
  },
  peerCopy: {
    flex: 1,
    minWidth: 0
  },
  peerName: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700"
  },
  peerMeta: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 1
  },
  peerDisconnectBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.errorSoft
  },
  incomingBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    flexShrink: 0
  },
  incomingLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    flexShrink: 0
  },
  incomingLabelText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "700"
  }
});
