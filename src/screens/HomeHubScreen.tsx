import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Image,
  type ImageSourcePropType,
  Modal,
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
  StarFilledIcon,
  TvIcon,
  UnlinkIcon,
  WifiIcon
} from "../components/PlayerIcons";
import { ScreenBackdrop } from "../components/ScreenBackdrop";
import type { FavoriteChannelItem, WatchlistItem } from "../libraryLogic";
import type { RemotePeer } from "../remote/remoteBridge";
import { COLORS, RADII, useTheme } from "../theme";
import { useTvScale } from "../tvScale";
import {
  formatEpisodeBadge,
  formatRemainingTime,
  type WatchHistoryItem
} from "../watchHistoryStorage";

export type HubSection = "live" | "discover" | "plugins" | "settings";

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
  remoteSupported?: boolean;
  onRefreshPeers?: () => void;
  onConnectPeer?: (peer: RemotePeer) => void;
  onDisconnectPeer?: () => void;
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
  surfaceColor
}: {
  section: HubSection;
  surfaceColor: string;
}) {
  const isLive = section === "live";
  const isDiscover = section === "discover";
  const bannerSource = isLive ? LIVE_TV_BANNER : isDiscover ? MOVIES_BANNER : null;

  if (!bannerSource) return null;

  const gradId = `card-fade-${section}`;
  const botId = `card-bot-${section}`;

  return (
    <View pointerEvents="none" style={styles.fillLayer}>
      <Image
        source={bannerSource}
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

export function HomeHubScreen({
  isTvLayout,
  channelCount,
  repoCount,
  pluginCount,
  watchHistory,
  watchlist = [],
  favoriteChannels = [],
  remotePeers = [],
  connectedPeer = null,
  remoteSupported = false,
  onRefreshPeers,
  onConnectPeer,
  onDisconnectPeer,
  onResumeHistory,
  onRemoveHistory,
  onOpenWatchlistItem,
  onPlayFavoriteChannel,
  onSelectSection
}: HomeHubScreenProps) {
  const theme = useTheme();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const isCompactLandscape = isLandscape && height < 520;
  const isTvMode = isTvLayout && !isCompactLandscape;
  const isTabletPortrait = !isLandscape && width >= 680;
  const tv = useTvScale(isTvMode);

  const hasHistory = watchHistory.length > 0;
  const hasWatchlist = watchlist.length > 0;
  const hasFavorites = favoriteChannels.length > 0;
  const hasDevices = remoteSupported && !isTvMode;
  const visibleShelfCount =
    (hasHistory ? 1 : 0) + (hasWatchlist ? 1 : 0) + (hasFavorites ? 1 : 0) + (hasDevices ? 1 : 0);

  const [rootHeight, setRootHeight] = useState(0);
  const availH = rootHeight > 120 ? rootHeight : height;

  const sidePad = isTvMode
    ? tv.pad(26, 44)
    : isCompactLandscape
      ? 18
      : isTabletPortrait
        ? 26
        : 16;

  const padTop = isCompactLandscape ? 8 : isTvMode ? 18 : 12;
  const padBottom = isCompactLandscape ? 8 : isTvMode ? 16 : 12;
  const headerH = isCompactLandscape ? 34 : isTvMode ? Math.min(54, Math.round(availH * 0.085)) : 44;
  const headerMB = isCompactLandscape ? 6 : isTvMode ? 12 : 10;
  const bodyGap = isCompactLandscape
    ? 6
    : visibleShelfCount >= 3
      ? 8
      : isTvMode
        ? 14
        : 12;

  const useSideBySideHero = !isLandscape && (isTabletPortrait || visibleShelfCount >= 2 || availH < 760);
  const navBlockCount = isLandscape ? 1 : 2;
  const totalGaps = Math.max(0, navBlockCount + visibleShelfCount - 1);
  const bodyBudget = Math.max(
    180,
    availH - padTop - padBottom - headerH - headerMB - bodyGap * totalGaps
  );

  // Target ideal heights before proportional viewport fitting
  const idealNavPrimaryH = isLandscape
    ? isCompactLandscape
      ? visibleShelfCount >= 3
        ? 70
        : visibleShelfCount >= 2
          ? 84
          : 112
      : visibleShelfCount >= 3
        ? 124
        : visibleShelfCount >= 2
          ? 148
          : tv.dim(168, 214)
    : useSideBySideHero
      ? visibleShelfCount >= 3
        ? 126
        : 156
      : 166;
  const idealNavSecondaryH = isLandscape ? 0 : visibleShelfCount >= 3 ? 58 : 68;
  const idealNavTotal = isLandscape
    ? idealNavPrimaryH
    : (useSideBySideHero ? idealNavPrimaryH : idealNavPrimaryH * 2 + 12) + idealNavSecondaryH;

  const shelfHeaderH = isCompactLandscape ? 16 : isTvMode ? 24 : 20;
  const shelfInnerGap = isCompactLandscape ? 4 : isTvMode ? 9 : 7;

  const idealHistoryCardH = isCompactLandscape ? 48 : isTvMode ? tv.dim(78, 96) : 72;
  const idealWatchlistPosterH = isCompactLandscape ? 46 : isTvMode ? tv.dim(118, 152) : 112;
  const idealWatchlistLabelH = isCompactLandscape ? 0 : 24;
  const idealFavPillH = isCompactLandscape ? 36 : isTvMode ? 50 : 44;
  const hasPeers = Boolean(connectedPeer || remotePeers.length > 0);
  const idealDevicesH = isCompactLandscape ? 40 : hasPeers ? 96 : 62;

  const idealShelvesTotal =
    (hasHistory ? shelfHeaderH + shelfInnerGap + idealHistoryCardH : 0) +
    (hasWatchlist ? shelfHeaderH + shelfInnerGap + idealWatchlistPosterH + idealWatchlistLabelH : 0) +
    (hasFavorites ? shelfHeaderH + shelfInnerGap + idealFavPillH : 0) +
    (hasDevices ? idealDevicesH : 0);

  const idealGrandTotal = idealNavTotal + idealShelvesTotal;
  const fitScale = idealGrandTotal > bodyBudget ? Math.max(0.5, bodyBudget / idealGrandTotal) : 1;

  let scaledShelfHeaderH = Math.max(14, Math.round(shelfHeaderH * fitScale));
  let scaledShelfGap = Math.max(2, Math.round(shelfInnerGap * fitScale));
  let navPrimaryH = Math.max(
    isLandscape ? (isCompactLandscape ? 50 : 88) : useSideBySideHero ? 84 : 104,
    Math.round(idealNavPrimaryH * fitScale)
  );
  let navSecondaryH = isLandscape ? 0 : Math.max(42, Math.round(idealNavSecondaryH * fitScale));

  let historyCardH = Math.max(40, Math.round(idealHistoryCardH * fitScale));
  let watchlistLabelH = isCompactLandscape ? 0 : Math.max(18, Math.round(idealWatchlistLabelH * fitScale));
  let watchlistPosterRawH = Math.round(idealWatchlistPosterH * fitScale);
  let watchlistCompact = isCompactLandscape || watchlistPosterRawH < 66;
  let watchlistCompactH = Math.max(36, Math.min(52, watchlistPosterRawH));
  let watchlistPosterH = watchlistCompact ? watchlistCompactH - 8 : Math.max(66, watchlistPosterRawH);

  let favPillH = Math.max(28, Math.round(idealFavPillH * fitScale));
  const devicesInline = isCompactLandscape;
  let devicesCardH = devicesInline
    ? Math.max(34, Math.round(idealDevicesH * fitScale))
    : Math.max(hasPeers ? 66 : 44, Math.round(idealDevicesH * fitScale));

  // Final strict pass: ensure rendered stack height never overflows bodyBudget.
  const calcTotalH = () =>
    (isLandscape
      ? navPrimaryH
      : (useSideBySideHero ? navPrimaryH : navPrimaryH * 2 + 12) + navSecondaryH) +
    (hasHistory ? scaledShelfHeaderH + scaledShelfGap + historyCardH : 0) +
    (hasWatchlist
      ? scaledShelfHeaderH +
        scaledShelfGap +
        (watchlistCompact ? watchlistCompactH : watchlistPosterH + watchlistLabelH)
      : 0) +
    (hasFavorites ? scaledShelfHeaderH + scaledShelfGap + favPillH : 0) +
    (hasDevices ? devicesCardH : 0);

  let overflow = calcTotalH() - bodyBudget;
  if (overflow > 0 && hasWatchlist && !watchlistCompact) {
    const canTrimPoster = watchlistPosterH - 66;
    const trim = Math.min(overflow, canTrimPoster);
    watchlistPosterH -= trim;
    overflow -= trim;
    if (overflow > 0) {
      const savedByCompact = watchlistPosterH + watchlistLabelH - 40;
      watchlistCompact = true;
      watchlistCompactH = 40;
      watchlistPosterH = watchlistCompactH - 8;
      overflow = calcTotalH() - bodyBudget;
      if (savedByCompact < 0) overflow = Math.max(0, overflow);
    }
  }
  if (overflow > 0) {
    const minNav = isLandscape ? (isCompactLandscape ? 46 : 74) : useSideBySideHero ? 74 : 92;
    const navFactor = !isLandscape && !useSideBySideHero ? 2 : 1;
    const maxTrim = Math.max(0, (navPrimaryH - minNav) * navFactor);
    const trimUnits = Math.min(Math.ceil(overflow / navFactor), Math.floor(maxTrim / navFactor));
    navPrimaryH -= trimUnits;
    overflow = calcTotalH() - bodyBudget;
  }
  if (overflow > 0 && hasWatchlist && watchlistCompact && watchlistCompactH > 34) {
    const trim = Math.min(overflow, watchlistCompactH - 34);
    watchlistCompactH -= trim;
    watchlistPosterH = watchlistCompactH - 8;
    overflow -= trim;
  }
  if (overflow > 0 && hasHistory && historyCardH > 36) {
    const trim = Math.min(overflow, historyCardH - 36);
    historyCardH -= trim;
    overflow -= trim;
  }
  if (overflow > 0 && hasFavorites && favPillH > 26) {
    const trim = Math.min(overflow, favPillH - 26);
    favPillH -= trim;
    overflow -= trim;
  }
  if (overflow > 0 && !isLandscape && navSecondaryH > 38) {
    const trim = Math.min(overflow, navSecondaryH - 38);
    navSecondaryH -= trim;
    overflow -= trim;
  }
  if (overflow > 0 && hasDevices) {
    const minDev = devicesInline ? 30 : hasPeers ? 58 : 40;
    if (devicesCardH > minDev) {
      devicesCardH = Math.max(minDev, devicesCardH - overflow);
      overflow = calcTotalH() - bodyBudget;
    }
  }
  if (overflow > 0) {
    const trimGap = Math.min(scaledShelfGap - 1, Math.ceil(overflow / Math.max(1, visibleShelfCount)));
    if (trimGap > 0) {
      scaledShelfGap -= trimGap;
    }
  }

  const historyPosterH = Math.max(28, historyCardH - (isCompactLandscape ? 8 : 12));
  const historyPosterW = Math.round(historyPosterH * 0.72);
  const watchlistCardW = watchlistCompact
    ? Math.max(138, Math.min(176, Math.round(width * 0.24)))
    : Math.max(72, Math.round(watchlistPosterH * 0.72));
  const favLogoSize = Math.max(18, Math.min(34, favPillH - 10));
  const tightHero = navPrimaryH < 105;
  const devicesTight = !devicesInline && devicesCardH < 88;
  const showDevicesSubtitle = !devicesInline && (hasPeers ? devicesCardH >= 90 : devicesCardH >= 56);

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
  const historyGap = isTvMode ? tv.pad(12, 16) : 10;
  const maxContainerWidth = isTvMode ? width : 1320;
  const effectiveWidth = Math.min(width, maxContainerWidth);
  const historyCardWidth = Math.max(
    isCompactLandscape ? 168 : 148,
    Math.floor(
      (effectiveWidth - sidePad * 2 - historyGap * (historyCols - 1)) /
        (watchHistory.length > historyCols ? historyCols + 0.15 : historyCols)
    )
  );

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const [selectedHistoryItem, setSelectedHistoryItem] =
    useState<WatchHistoryItem | null>(null);

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true
    }).start();
  }, [fadeAnim]);

  const primaryCards: HubCardConfig[] = [
    {
      key: "live",
      title: "Canlı TV",
      eyebrow: "CANLI YAYIN",
      subtitle: channelCount > 0 ? `${channelCount} aktif kanal` : "M3U listesi ekle"
    },
    {
      key: "discover",
      title: "Film ve Diziler",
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
                {selectedHistoryItem.posterUrl ? (
                  <Image
                    source={{ uri: selectedHistoryItem.posterUrl }}
                    style={[
                      styles.historyModalPoster,
                      isTvMode && { width: tv.dim(58, 80), height: tv.dim(84, 114) },
                      { backgroundColor: theme.card }
                    ]}
                    resizeMode="cover"
                  />
                ) : (
                  <View
                    style={[
                      styles.historyModalPoster,
                      isTvMode && { width: tv.dim(58, 80), height: tv.dim(84, 114) },
                      styles.historyPosterFallback,
                      { backgroundColor: theme.card }
                    ]}
                  >
                    <PlayIcon size={isTvMode ? 26 : 18} color={COLORS.textSecondary} />
                  </View>
                )}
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
        containerStyle={inRow ? { flex: 1 } : undefined}
        onPress={() => onSelectSection(card.key)}
        style={[
          styles.heroCard,
          !inRow && styles.heroCardPortrait,
          {
            height: navPrimaryH,
            backgroundColor: theme.surfaceElevated,
            borderColor: theme.borderTint
          }
        ]}
      >
        <CinemaCardBackdrop section={card.key} surfaceColor={theme.surfaceElevated} />

        <View
          style={[
            styles.heroCardInner,
            inRow && { padding: tightHero ? 11 : 14 }
          ]}
        >
          <View style={styles.heroTopRow}>
            <View
              style={[
                styles.eyebrowPill,
                inRow && { paddingHorizontal: 8, paddingVertical: 2.5 },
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
                  inRow && { fontSize: 8.5 },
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
              style={[
                styles.heroTitle,
                inRow && { fontSize: tightHero ? 16 : 19 }
              ]}
            >
              {card.title}
            </Text>
            {!tightHero && (
              <Text
                numberOfLines={1}
                style={[
                  styles.heroSubtitle,
                  inRow && { fontSize: 11 },
                  { color: COLORS.textSecondary }
                ]}
              >
                {card.subtitle}
              </Text>
            )}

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
                    {isLive ? "Şimdi İzle" : "Keşfet"}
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

  return (
    <View
      style={[styles.root, { backgroundColor: theme.background }]}
      onLayout={e => {
        const h = Math.round(e.nativeEvent.layout.height);
        if (h > 0 && Math.abs(h - rootHeight) > 1) {
          setRootHeight(h);
        }
      }}
    >
      <ScreenBackdrop />

      <View
        style={[
          styles.container,
          styles.contentNoScroll,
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
        <View
          style={[
            styles.headerRow,
            {
              height: headerH,
              marginBottom: headerMB
            }
          ]}
        >
          <View style={[styles.brandRow, isTvMode && { gap: tv.pad(12, 16) }]}>
            <View
              style={[
                styles.brandIconFrame,
                {
                  width: Math.max(30, headerH - 6),
                  height: Math.max(30, headerH - 6),
                  borderRadius: isCompactLandscape ? 9 : isTvMode ? 14 : 12,
                  borderColor: theme.borderTint,
                  backgroundColor: theme.surfaceElevated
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
                  isCompactLandscape && styles.brandTitleCompact,
                  isTvMode && { fontSize: tv.font(22, 30) }
                ]}
              >
                Beq<Text style={{ color: theme.accent }}>TV</Text>
              </Text>
              {!isCompactLandscape && (
                <Text
                  numberOfLines={1}
                  style={[
                    styles.brandSubtitle,
                    isTvMode && { fontSize: tv.font(11, 14) },
                    { color: theme.textMuted }
                  ]}
                >
                  {summaryLine}
                </Text>
              )}
            </View>
          </View>

          <View style={styles.headerActionsRow}>
            {connectedPeer && (
              <View
                style={[
                  styles.connectedPill,
                  isCompactLandscape && { paddingHorizontal: 10, paddingVertical: 4 },
                  isTvMode && { paddingHorizontal: 16, paddingVertical: 7, gap: 9 },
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
                    isTvMode && { fontSize: tv.font(11, 15) }
                  ]}
                >
                  {connectedPeer.name}
                </Text>
              </View>
            )}
            {!isLandscape && (
              <FocusablePressable
                disableFocusScale
                accessibilityLabel="Ayarlar"
                onPress={() => onSelectSection("settings")}
                style={[
                  styles.headerCircleBtn,
                  {
                    width: Math.max(34, headerH - 6),
                    height: Math.max(34, headerH - 6),
                    borderRadius: 999,
                    backgroundColor: theme.surfaceElevated,
                    borderColor: theme.borderTint
                  }
                ]}
              >
                <HubVectorIcon section="settings" color={COLORS.textSecondary} size={17} />
              </FocusablePressable>
            )}
          </View>
        </View>

        <Animated.View
          style={[
            styles.bodyNoScroll,
            {
              gap: bodyGap,
              opacity: fadeAnim
            }
          ]}
        >
          {isLandscape ? (
            /* Android TV, Landscape Tablet & Landscape Phone: Balanced 4-Card Row */
            <View style={[styles.landscapeRow, isTvMode && { gap: tv.pad(12, 18) }]}>
              {allCards.map((card, index) => {
                const isLive = card.key === "live";
                const isMedia = card.key === "live" || card.key === "discover";
                const ultraCompactCard = navPrimaryH < 78;
                return (
                  <FocusablePressable
                    key={card.key}
                    hasTVPreferredFocus={isTvMode && index === 0}
                    accessibilityRole="button"
                    containerStyle={{ flex: 1 }}
                    onPress={() => onSelectSection(card.key)}
                    style={[
                      styles.landscapeCard,
                      {
                        height: navPrimaryH,
                        backgroundColor: theme.surfaceElevated,
                        borderColor: theme.borderTint
                      }
                    ]}
                  >
                    {isMedia && (
                      <CinemaCardBackdrop
                        section={card.key}
                        surfaceColor={theme.surfaceElevated}
                      />
                    )}

                    <View
                      style={[
                        styles.landscapeCardInner,
                        ultraCompactCard
                          ? { paddingHorizontal: 10, paddingVertical: 8, flexDirection: "row", alignItems: "center", justifyContent: "flex-start", gap: 9 }
                          : isCompactLandscape
                            ? { padding: 11 }
                            : isTvMode && { padding: tv.pad(14, 22) }
                      ]}
                    >
                      <View style={ultraCompactCard ? undefined : styles.landscapeCardTop}>
                        <View
                          style={[
                            styles.iconBadge,
                            ultraCompactCard
                              ? { width: 32, height: 32, borderRadius: 9 }
                              : isCompactLandscape
                                ? { width: 34, height: 34, borderRadius: 10 }
                                : isTvMode && {
                                    width: tv.dim(38, 52),
                                    height: tv.dim(38, 52),
                                    borderRadius: tv.dim(11, 15)
                                  },
                            {
                              backgroundColor: isLive ? theme.accentSoft : theme.card,
                              borderColor: isLive ? theme.accentBorder : theme.borderTint
                            }
                          ]}
                        >
                          <HubVectorIcon
                            section={card.key}
                            color={isLive ? theme.accent : COLORS.text}
                            size={ultraCompactCard ? 16 : isCompactLandscape ? 17 : tv.dim(19, 25)}
                          />
                        </View>

                        {!isCompactLandscape && isLive && navPrimaryH >= 112 && (
                          <View
                            style={[
                              styles.eyebrowPill,
                              isTvMode && { paddingHorizontal: 9, paddingVertical: 3 },
                              {
                                backgroundColor: theme.accentSoft,
                                borderColor: theme.accentBorder
                              }
                            ]}
                          >
                            <View style={[styles.liveDot, { backgroundColor: theme.accent }]} />
                            <Text
                              style={[
                                styles.eyebrowText,
                                isTvMode && { fontSize: tv.font(9, 11) },
                                { color: theme.accent }
                              ]}
                            >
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
                            ultraCompactCard
                              ? { fontSize: 13.5 }
                              : isCompactLandscape
                                ? { fontSize: 14.5 }
                                : isTvMode && { fontSize: tv.font(16, 24) }
                          ]}
                        >
                          {card.shortTitle || card.title}
                        </Text>
                        {!isCompactLandscape && navPrimaryH >= 116 && (
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.cardSubtitle,
                              isTvMode && { fontSize: tv.font(11, 15) },
                              { color: isMedia ? COLORS.textSecondary : theme.textMuted }
                            ]}
                          >
                            {card.subtitle}
                          </Text>
                        )}
                      </View>
                    </View>
                  </FocusablePressable>
                );
              })}
            </View>
          ) : (
            /* Portrait Phone & Portrait Tablet */
            <>
              <View
                style={useSideBySideHero ? styles.heroRowTablet : styles.heroStackPhone}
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
                        height: navSecondaryH,
                        paddingHorizontal: navSecondaryH < 56 ? 10 : 14,
                        backgroundColor: theme.surfaceElevated,
                        borderColor: theme.borderTint
                      }
                    ]}
                  >
                    <View
                      style={[
                        styles.secondaryIconTile,
                        {
                          width: Math.max(30, navSecondaryH - 22),
                          height: Math.max(30, navSecondaryH - 22),
                          borderRadius: 10,
                          backgroundColor: theme.card,
                          borderColor: theme.borderTint
                        }
                      ]}
                    >
                      <HubVectorIcon
                        section={card.key}
                        color={theme.accent}
                        size={navSecondaryH < 56 ? 16 : 19}
                      />
                    </View>
                    <View style={styles.secondaryCopy}>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.secondaryTitle,
                          navSecondaryH < 56 && { fontSize: 13 }
                        ]}
                      >
                        {card.shortTitle || card.title}
                      </Text>
                      {navSecondaryH >= 54 && (
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.secondarySub,
                            { color: theme.textMuted }
                          ]}
                        >
                          {card.subtitle}
                        </Text>
                      )}
                    </View>
                    <ChevronRightIcon size={15} color={theme.textMuted} />
                  </FocusablePressable>
                ))}
              </View>
            </>
          )}

          {/* Continue Watching Shelf — strictly single horizontal row */}
          {hasHistory && (
            <View style={{ gap: scaledShelfGap, flexShrink: 0 }}>
              <View style={[styles.sectionHeaderRow, { height: scaledShelfHeaderH }]}>
                <View style={[styles.sectionAccentBar, { height: Math.min(15, scaledShelfHeaderH - 2), backgroundColor: theme.accent }]} />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.historyHeading,
                    isCompactLandscape && { fontSize: 12.5 },
                    isTvMode && { fontSize: tv.font(14, 20) }
                  ]}
                >
                  Kaldığın Yerden Devam Et
                </Text>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ flexGrow: 0, height: historyCardH }}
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
                  const compactHistory = historyCardH < 56;
                  return (
                    <View key={item.id} style={{ width: historyCardWidth, height: historyCardH }}>
                      <FocusablePressable
                        disableFocusScale
                        focusRadius={RADII.md}
                        onPress={() => setSelectedHistoryItem(item)}
                        style={[
                          styles.historyCard,
                          {
                            height: historyCardH,
                            padding: compactHistory ? 5 : 7,
                            paddingRight: compactHistory ? 9 : 11,
                            gap: compactHistory ? 8 : 10,
                            backgroundColor: theme.surfaceElevated,
                            borderColor: theme.borderTint
                          }
                        ]}
                      >
                        <View style={styles.historyPosterWrap}>
                          {item.posterUrl ? (
                            <Image
                              source={{ uri: item.posterUrl }}
                              style={{
                                width: historyPosterW,
                                height: historyPosterH,
                                borderRadius: compactHistory ? 6 : 8
                              }}
                              resizeMode="cover"
                            />
                          ) : (
                            <View
                              style={[
                                {
                                  width: historyPosterW,
                                  height: historyPosterH,
                                  borderRadius: compactHistory ? 6 : 8,
                                  backgroundColor: theme.card
                                },
                                styles.historyPosterFallback
                              ]}
                            >
                              <PlayIcon size={compactHistory ? 13 : isTvMode ? 20 : 15} color={COLORS.textSecondary} />
                            </View>
                          )}
                          {!compactHistory && (
                            <View style={styles.historyPlayOverlay}>
                              <PlayIcon size={9} color="#FFFFFF" />
                            </View>
                          )}
                        </View>

                        <View style={styles.historyMeta}>
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.historyTitle,
                              compactHistory && { fontSize: 11.5 },
                              isTvMode && { fontSize: tv.font(12, 16) }
                            ]}
                          >
                            {item.showTitle || item.title}
                          </Text>
                          {!!formatEpisodeBadge(item) && !compactHistory && (
                            <Text
                              numberOfLines={1}
                              style={[
                                styles.historyEpisode,
                                isTvMode && { fontSize: tv.font(9.5, 13) },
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
                              compactHistory && { fontSize: 9.5 },
                              isTvMode && { fontSize: tv.font(9.5, 12.5) },
                              { color: theme.textMuted }
                            ]}
                          >
                            {formatRemainingTime(item.positionSeconds, item.durationSeconds)}
                          </Text>
                          <View style={[styles.progressTrack, { marginTop: compactHistory ? 2 : 3 }, isTvMode && { height: 4 }]}>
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
          )}

          {/* Listem (Watchlist Shelf) — single horizontal row, switches to compact cards when short */}
          {hasWatchlist && (
            <View style={{ gap: scaledShelfGap, flexShrink: 0 }}>
              <View style={[styles.sectionHeaderRow, { height: scaledShelfHeaderH }]}>
                <View style={[styles.sectionAccentBar, { height: Math.min(15, scaledShelfHeaderH - 2), backgroundColor: theme.accent }]} />
                <BookmarkFilledIcon size={isCompactLandscape ? 12 : isTvMode ? 16 : 14} color={theme.accent} />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.historyHeading,
                    isCompactLandscape && { fontSize: 12.5 },
                    isTvMode && { fontSize: tv.font(14, 20) }
                  ]}
                >
                  Listem
                </Text>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{
                  flexGrow: 0,
                  height: watchlistCompact ? watchlistCompactH : watchlistPosterH + watchlistLabelH
                }}
                contentContainerStyle={[styles.shelfRow, { gap: isTvMode ? 12 : 9 }]}
              >
                {watchlist.map(item =>
                  watchlistCompact ? (
                    <FocusablePressable
                      key={item.id}
                      disableFocusScale
                      focusRadius={RADII.md}
                      onPress={() => onOpenWatchlistItem?.(item)}
                      style={[
                        styles.watchlistCompactCard,
                        {
                          width: watchlistCardW,
                          height: watchlistCompactH,
                          backgroundColor: theme.surfaceElevated,
                          borderColor: theme.borderTint
                        }
                      ]}
                    >
                      {item.posterUrl ? (
                        <Image
                          source={{ uri: item.posterUrl, headers: item.posterHeaders }}
                          style={{
                            width: Math.round((watchlistCompactH - 8) * 0.72),
                            height: watchlistCompactH - 8,
                            borderRadius: 6
                          }}
                          resizeMode="cover"
                        />
                      ) : (
                        <View
                          style={[
                            {
                              width: Math.round((watchlistCompactH - 8) * 0.72),
                              height: watchlistCompactH - 8,
                              borderRadius: 6,
                              backgroundColor: theme.card
                            },
                            styles.historyPosterFallback
                          ]}
                        >
                          <PlayIcon size={12} color={COLORS.textSecondary} />
                        </View>
                      )}
                      <Text numberOfLines={1} style={styles.watchlistCompactTitle}>
                        {item.name}
                      </Text>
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
                          width: watchlistCardW,
                          height: watchlistPosterH + watchlistLabelH,
                          backgroundColor: theme.surfaceElevated,
                          borderColor: theme.borderTint
                        }
                      ]}
                    >
                      {item.posterUrl ? (
                        <Image
                          source={{ uri: item.posterUrl, headers: item.posterHeaders }}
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
                          {
                            height: watchlistLabelH,
                            paddingVertical: 0,
                            lineHeight: watchlistLabelH
                          },
                          isTvMode && { fontSize: tv.font(11, 14) }
                        ]}
                      >
                        {item.name}
                      </Text>
                    </FocusablePressable>
                  )
                )}
              </ScrollView>
            </View>
          )}

          {/* Favori Kanallar Shelf — single horizontal row */}
          {hasFavorites && (
            <View style={{ gap: scaledShelfGap, flexShrink: 0 }}>
              <View style={[styles.sectionHeaderRow, { height: scaledShelfHeaderH }]}>
                <View style={[styles.sectionAccentBar, { height: Math.min(15, scaledShelfHeaderH - 2), backgroundColor: COLORS.amber }]} />
                <StarFilledIcon size={isCompactLandscape ? 12 : isTvMode ? 16 : 14} color={COLORS.amber} />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.historyHeading,
                    isCompactLandscape && { fontSize: 12.5 },
                    isTvMode && { fontSize: tv.font(14, 20) }
                  ]}
                >
                  Favori Kanallar
                </Text>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ flexGrow: 0, height: favPillH }}
                contentContainerStyle={[styles.shelfRow, { gap: isTvMode ? 11 : 8 }]}
              >
                {favoriteChannels.map(ch => (
                  <FocusablePressable
                    key={ch.url}
                    disableFocusScale
                    focusRadius={RADII.md}
                    onPress={() => onPlayFavoriteChannel?.(ch)}
                    style={[
                      styles.favChannelPill,
                      {
                        height: favPillH,
                        paddingHorizontal: favPillH < 38 ? 8 : 11,
                        paddingVertical: 0,
                        gap: favPillH < 38 ? 6 : 8,
                        backgroundColor: theme.surfaceElevated,
                        borderColor: theme.borderTint
                      }
                    ]}
                  >
                    <ChannelLogo
                      uri={ch.logo}
                      name={ch.name}
                      size={favLogoSize}
                    />
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.favChannelText,
                        favPillH < 38 && { fontSize: 11 },
                        isTvMode && { fontSize: tv.font(12, 16), maxWidth: 160 }
                      ]}
                    >
                      {ch.name}
                    </Text>
                  </FocusablePressable>
                ))}
              </ScrollView>
            </View>
          )}

          {/* Same-Network Devices (Phone & Tablet only — strictly single row horizontal peers) */}
          {hasDevices && (
            <View
              style={[
                styles.devicesSection,
                devicesInline
                  ? {
                      height: devicesCardH,
                      paddingVertical: 0,
                      paddingHorizontal: 10,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 8
                    }
                  : {
                      height: devicesCardH,
                      paddingHorizontal: devicesTight ? 10 : 12,
                      paddingVertical: devicesCardH < 64 ? 4 : devicesTight ? 6 : 9,
                      justifyContent: hasPeers ? "space-between" : "center",
                      gap: devicesTight ? 4 : 7
                    },
                {
                  flexShrink: 0,
                  overflow: "hidden",
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.borderTint
                }
              ]}
            >
              <View style={devicesInline ? styles.devicesInlineHead : styles.devicesHeader}>
                <View style={devicesInline ? styles.devicesInlineTitleRow : styles.devicesTitleRow}>
                  <View
                    style={[
                      styles.secondaryIconTile,
                      devicesInline || devicesTight
                        ? { width: 24, height: 24, borderRadius: 7 }
                        : { width: 32, height: 32, borderRadius: 9 },
                      { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }
                    ]}
                  >
                    <WifiIcon size={devicesInline || devicesTight ? 13 : 16} color={theme.accent} />
                  </View>
                  <View style={{ minWidth: 0, flexShrink: 1 }}>
                    <Text
                      numberOfLines={1}
                      style={[styles.devicesTitle, (devicesInline || devicesTight) && { fontSize: 12 }]}
                    >
                      Yakındaki Cihazlar
                    </Text>
                    {showDevicesSubtitle && (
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
                      devicesInline || devicesTight
                        ? { height: 24, paddingHorizontal: 9 }
                        : { height: 30, paddingHorizontal: 12 },
                      {
                        backgroundColor: theme.card,
                        borderColor: theme.borderTint
                      }
                    ]}
                  >
                    <RefreshIcon size={devicesInline || devicesTight ? 11 : 12} color={theme.accent} />
                    <Text
                      style={[
                        styles.devicesScanBtnText,
                        (devicesInline || devicesTight) && { fontSize: 10.5 }
                      ]}
                    >
                      Tara
                    </Text>
                  </FocusablePressable>
                )}
              </View>

              {hasPeers && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={devicesInline ? { flex: 1, minWidth: 0 } : { flexGrow: 0 }}
                  contentContainerStyle={[styles.shelfRow, { gap: 8 }]}
                >
                  {connectedPeer && (
                    <View
                      style={[
                        styles.peerPill,
                        (devicesInline || devicesTight) && {
                          height: 24,
                          paddingHorizontal: 8,
                          paddingVertical: 0
                        },
                        {
                          backgroundColor: theme.active,
                          borderColor: theme.accentBorder
                        }
                      ]}
                    >
                      {connectedPeer.deviceType === "tv" ? (
                        <TvIcon size={devicesInline || devicesTight ? 12 : 15} color={theme.accent} />
                      ) : (
                        <PhoneDeviceIcon size={devicesInline || devicesTight ? 12 : 15} color={theme.accent} />
                      )}
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.peerPillName,
                          (devicesInline || devicesTight) && { fontSize: 11 }
                        ]}
                      >
                        {connectedPeer.name}
                      </Text>
                      {onDisconnectPeer && (
                        <FocusablePressable
                          disableFocusScale
                          accessibilityLabel="Bağlantıyı kes"
                          onPress={onDisconnectPeer}
                          style={[
                            styles.peerPillDisconnect,
                            (devicesInline || devicesTight) && { width: 17, height: 17, borderRadius: 9 }
                          ]}
                        >
                          <UnlinkIcon size={devicesInline || devicesTight ? 10 : 12} color={COLORS.error} />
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
                          (devicesInline || devicesTight) && {
                            height: 24,
                            paddingHorizontal: 8,
                            paddingVertical: 0
                          },
                          {
                            backgroundColor: theme.card,
                            borderColor: theme.borderTint
                          }
                        ]}
                      >
                        {peer.deviceType === "tv" ? (
                          <TvIcon size={devicesInline || devicesTight ? 12 : 15} color={COLORS.text} />
                        ) : (
                          <PhoneDeviceIcon size={devicesInline || devicesTight ? 12 : 15} color={COLORS.textSecondary} />
                        )}
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.peerPillName,
                            (devicesInline || devicesTight) && { fontSize: 11 }
                          ]}
                        >
                          {peer.name}
                        </Text>
                        <ChevronRightIcon size={devicesInline || devicesTight ? 11 : 13} color={COLORS.textSecondary} />
                      </FocusablePressable>
                    ))}
                </ScrollView>
              )}
            </View>
          )}
        </Animated.View>

        {historyActionModal}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: "hidden"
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
    height: "100%",
    opacity: 0.9
  },
  container: {
    flex: 1
  },
  contentNoScroll: {
    flex: 1,
    overflow: "hidden",
    justifyContent: "flex-start"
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
    overflow: "hidden",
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
  }
});
