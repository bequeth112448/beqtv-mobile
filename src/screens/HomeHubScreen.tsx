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
  RadialGradient,
  Rect,
  Stop
} from "react-native-svg";
import { APP_ICON_DATA_URI } from "../assets/appIconData";
import {
  LIVE_TV_BANNER_DATA_URI,
  MOVIES_BANNER_DATA_URI
} from "../assets/hubBanners";
import { AnimatedModalCard } from "../components/AnimatedModalCard";
import { FocusablePressable } from "../components/FocusablePressable";
import { CinemaAmbientBackdrop, LiquidGlassCard } from "../components/LiquidGlass";
import {
  ChevronRightIcon,
  PhoneDeviceIcon,
  PlayIcon,
  RefreshIcon,
  TvIcon,
  UnlinkIcon,
  WifiIcon
} from "../components/PlayerIcons";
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
  remotePeers?: RemotePeer[];
  connectedPeer?: RemotePeer | null;
  remoteSupported?: boolean;
  onRefreshPeers?: () => void;
  onConnectPeer?: (peer: RemotePeer) => void;
  onDisconnectPeer?: () => void;
  onResumeHistory: (item: WatchHistoryItem) => void;
  onRemoveHistory: (id: string) => void;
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
  size = 22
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

function LiquidIconOrb({
  id,
  accent,
  size = 44,
  radius = 14,
  children
}: {
  id: string;
  accent: string;
  size?: number;
  radius?: number;
  children: React.ReactNode;
}) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.20)",
        backgroundColor: "rgba(255, 255, 255, 0.08)",
        alignItems: "center",
        justifyContent: "center"
      }}
    >
      <View pointerEvents="none" style={styles.fillLayer}>
        <Svg width="100%" height="100%" viewBox="0 0 48 48" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id={`orb-grad-${id}`} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
              <Stop offset="48%" stopColor={accent} stopOpacity="0.16" />
              <Stop offset="100%" stopColor="#05060A" stopOpacity="0.68" />
            </LinearGradient>
            <LinearGradient id={`orb-rim-${id}`} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.08" />
              <Stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.62" />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.08" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="48" height="48" fill={`url(#orb-grad-${id})`} />
          <Line x1="8" y1="1.2" x2="40" y2="1.2" stroke={`url(#orb-rim-${id})`} strokeWidth="1.3" />
        </Svg>
      </View>
      {children}
    </View>
  );
}

/**
 * Netflix cinema billboard + Liquid Glass refraction backdrop for hero and utility cards.
 */
function LiquidCinemaCardArt({
  section,
  accent,
  compact = false
}: {
  section: HubSection;
  accent: string;
  compact?: boolean;
}) {
  const uid = `${section}-${compact ? "c" : "f"}`;
  const W = compact ? 220 : 380;
  const H = compact ? 92 : 190;
  const isLive = section === "live";
  const isDiscover = section === "discover";
  const bannerSource = isLive ? LIVE_TV_BANNER : isDiscover ? MOVIES_BANNER : null;

  if (bannerSource && !compact) {
    return (
      <View pointerEvents="none" style={styles.fillLayer}>
        <Image
          source={bannerSource}
          style={[styles.fillLayer, { width: "100%", height: "100%", opacity: 0.94 }]}
          resizeMode="cover"
        />
        <Svg
          width="100%"
          height="100%"
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          fill="none"
          style={styles.fillLayer}
        >
          <Defs>
            {/* Netflix billboard left-to-right cinema vignette */}
            <LinearGradient id={`nf-scrim-${uid}`} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor="#06070A" stopOpacity="0.97" />
              <Stop offset="38%" stopColor="#06070A" stopOpacity="0.82" />
              <Stop offset="66%" stopColor="#06070A" stopOpacity="0.24" />
              <Stop offset="100%" stopColor="#000000" stopOpacity="0.06" />
            </LinearGradient>
            {/* Bottom cinema vignette */}
            <LinearGradient id={`nf-bot-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#000000" stopOpacity="0.05" />
              <Stop offset="62%" stopColor="#000000" stopOpacity="0.12" />
              <Stop offset="100%" stopColor="#050609" stopOpacity="0.88" />
            </LinearGradient>
            {/* Liquid Glass top refraction caustic */}
            <LinearGradient id={`nf-glass-${uid}`} x1="0" y1="0" x2="0.8" y2="0.6">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.12" />
              <Stop offset="35%" stopColor={accent} stopOpacity="0.06" />
              <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
            </LinearGradient>
            <LinearGradient id={`nf-rim-${uid}`} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.04" />
              <Stop offset="28%" stopColor="#FFFFFF" stopOpacity="0.46" />
              <Stop offset="64%" stopColor="#FFFFFF" stopOpacity="0.20" />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.04" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width={W} height={H} fill={`url(#nf-scrim-${uid})`} />
          <Rect x="0" y="0" width={W} height={H} fill={`url(#nf-bot-${uid})`} />
          <Rect x="0" y="0" width={W} height={H} fill={`url(#nf-glass-${uid})`} />
          <Line x1="16" y1="0.9" x2={W - 16} y2="0.9" stroke={`url(#nf-rim-${uid})`} strokeWidth="1.35" />
        </Svg>
      </View>
    );
  }

  return (
    <View pointerEvents="none" style={styles.fillLayer}>
      <Svg
        width="100%"
        height="100%"
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        fill="none"
      >
        <Defs>
          <LinearGradient id={`util-base-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.11" />
            <Stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.04" />
            <Stop offset="100%" stopColor="#05060A" stopOpacity="0.45" />
          </LinearGradient>
          <RadialGradient id={`util-aura-${uid}`} cx="14%" cy="18%" r="68%">
            <Stop offset="0%" stopColor={accent} stopOpacity="0.12" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id={`util-rim-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.03" />
            <Stop offset="32%" stopColor="#FFFFFF" stopOpacity="0.38" />
            <Stop offset="70%" stopColor="#FFFFFF" stopOpacity="0.14" />
            <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.03" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width={W} height={H} fill={`url(#util-base-${uid})`} />
        <Rect x="0" y="0" width={W} height={H} fill={`url(#util-aura-${uid})`} />
        <Line x1="12" y1="0.8" x2={W - 12} y2="0.8" stroke={`url(#util-rim-${uid})`} strokeWidth="1.2" />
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
  remotePeers = [],
  connectedPeer = null,
  remoteSupported = false,
  onRefreshPeers,
  onConnectPeer,
  onDisconnectPeer,
  onResumeHistory,
  onRemoveHistory,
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
  const sidePad = isTvMode
    ? tv.pad(26, 44)
    : isCompactLandscape
      ? 18
      : isTabletPortrait
        ? 28
        : 16;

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
  const historyGap = isTvMode ? tv.pad(12, 16) : 11;
  const maxContainerWidth = isTvMode ? width : 1360;
  const effectiveWidth = Math.min(width, maxContainerWidth);
  const historyCardWidth = Math.max(
    142,
    Math.floor((effectiveWidth - sidePad * 2 - historyGap * (historyCols - 1)) / historyCols)
  );

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const [selectedHistoryItem, setSelectedHistoryItem] =
    useState<WatchHistoryItem | null>(null);

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 240,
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
      eyebrow: "TERCİHLER",
      subtitle: "Tema ve sistem"
    }
  ];

  const allCards = [...primaryCards, ...secondaryCards];

  const summaryBits: string[] = [];
  if (channelCount > 0) summaryBits.push(`${channelCount} kanal`);
  if (pluginCount > 0) summaryBits.push(`${pluginCount} eklenti`);
  if (repoCount > 0) summaryBits.push(`${repoCount} repo`);
  const summaryLine =
    summaryBits.length > 0 ? summaryBits.join("  •  ") : "Sinema, Dizi ve Canlı Yayın";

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
            styles.historyModalShell,
            isTvMode && { maxWidth: tv.dim(380, 500) }
          ]}
        >
          <LiquidGlassCard
            intensity="elevated"
            radius={RADII.xl}
            style={[
              styles.historyModalCard,
              isTvMode && { padding: tv.pad(20, 26), gap: 14 }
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
                        isTvMode && { width: tv.dim(56, 78), height: tv.dim(80, 112) },
                        { backgroundColor: theme.card }
                      ]}
                      resizeMode="cover"
                    />
                  ) : (
                    <View
                      style={[
                        styles.historyModalPoster,
                        isTvMode && { width: tv.dim(56, 78), height: tv.dim(80, 112) },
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

                {/* Netflix Primary Play CTA: Crisp white pill with dark ink */}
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
                    { backgroundColor: "#FFFFFF", flexDirection: "row", gap: 8 }
                  ]}
                >
                  <PlayIcon size={isTvMode ? 18 : 15} color="#090A0E" />
                  <Text
                    style={[
                      styles.historyModalPrimaryText,
                      isTvMode && { fontSize: tv.font(14, 19) },
                      { color: "#090A0E" }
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
          </LiquidGlassCard>
        </AnimatedModalCard>
      </View>
    </Modal>
  );

  const renderHeroBillboardCard = (card: HubCardConfig, index: number, inRow: boolean) => {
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
            height: isTabletPortrait ? 204 : 186,
            backgroundColor: theme.surfaceGlass,
            borderColor: theme.glassEdge
          }
        ]}
      >
        <LiquidCinemaCardArt section={card.key} accent={theme.accent} />

        <View style={styles.heroCardInner}>
          <View style={styles.heroTopRow}>
            <LiquidIconOrb
              id={`hero-${card.key}`}
              accent={theme.accent}
              size={44}
              radius={14}
            >
              <HubVectorIcon section={card.key} color="#FFFFFF" size={21} />
            </LiquidIconOrb>

            <View
              style={[
                styles.eyebrowGlassPill,
                {
                  backgroundColor: isLive
                    ? "rgba(229, 9, 20, 0.24)"
                    : "rgba(255, 255, 255, 0.09)",
                  borderColor: isLive
                    ? "rgba(255, 255, 255, 0.22)"
                    : "rgba(255, 255, 255, 0.16)"
                }
              ]}
            >
              {isLive && (
                <View style={[styles.livePulseDot, { backgroundColor: theme.accent }]} />
              )}
              <Text style={styles.eyebrowText}>{card.eyebrow}</Text>
            </View>
          </View>

          <View style={styles.heroContentBlock}>
            <Text numberOfLines={1} style={styles.heroTitle}>
              {card.title}
            </Text>
            <Text
              numberOfLines={1}
              style={[styles.heroSubtitle, { color: COLORS.textSecondary }]}
            >
              {card.subtitle}
            </Text>

            <View style={styles.heroCtaRow}>
              <View
                style={[
                  styles.heroCtaPill,
                  isLive
                    ? {
                        backgroundColor: "#FFFFFF",
                        borderColor: "rgba(255, 255, 255, 0.95)"
                      }
                    : {
                        backgroundColor: "rgba(255, 255, 255, 0.13)",
                        borderColor: "rgba(255, 255, 255, 0.26)"
                      }
                ]}
              >
                {isLive && <PlayIcon size={12} color="#090A0E" />}
                <Text
                  style={[
                    styles.heroCtaText,
                    isLive && { color: "#090A0E" }
                  ]}
                >
                  {isLive ? "Şimdi İzle" : "Keşfet"}
                </Text>
                <ChevronRightIcon size={13} color={isLive ? "#090A0E" : "#FFFFFF"} />
              </View>
            </View>
          </View>
        </View>
      </FocusablePressable>
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <CinemaAmbientBackdrop />

      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.content,
          {
            paddingHorizontal: sidePad,
            maxWidth: maxContainerWidth,
            width: "100%",
            alignSelf: "center"
          },
          isCompactLandscape && styles.contentCompactLandscape,
          isTvMode && { paddingTop: tv.pad(22, 30), paddingBottom: tv.pad(28, 38) }
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Floating Liquid Glass Navigation Bar */}
        <LiquidGlassCard
          intensity="regular"
          radius={isTvMode ? tv.dim(18, 24) : 20}
          style={[
            styles.glassHeaderBar,
            isCompactLandscape && styles.glassHeaderBarCompact,
            isTvMode && {
              paddingHorizontal: tv.pad(16, 24),
              paddingVertical: tv.pad(11, 16),
              marginBottom: tv.pad(16, 24)
            }
          ]}
        >
          <View style={[styles.brandRow, isTvMode && { gap: tv.pad(12, 16) }]}>
            <View
              style={[
                styles.brandIconFrame,
                {
                  borderColor: "rgba(255, 255, 255, 0.22)",
                  backgroundColor: theme.surfaceElevated
                },
                isCompactLandscape && styles.brandIconFrameCompact,
                isTvMode && {
                  width: tv.dim(46, 62),
                  height: tv.dim(46, 62),
                  borderRadius: tv.dim(13, 18)
                }
              ]}
            >
              <Image source={APP_ICON} style={styles.brandLogoImg} resizeMode="cover" />
            </View>
            <View>
              <View style={styles.brandWordmarkRow}>
                <Text
                  style={[
                    styles.brandTitle,
                    isCompactLandscape && styles.brandTitleCompact,
                    isTvMode && { fontSize: tv.font(22, 32) }
                  ]}
                >
                  BEQ<Text style={{ color: theme.accent }}>TV</Text>
                </Text>
                <View
                  style={[
                    styles.cinemaTagPill,
                    {
                      backgroundColor: theme.accentSoft,
                      borderColor: theme.accentBorder
                    }
                  ]}
                >
                  <Text style={[styles.cinemaTagText, { color: theme.accent }]}>
                    STREAM
                  </Text>
                </View>
              </View>
              <Text
                numberOfLines={1}
                style={[
                  styles.brandSubtitle,
                  isCompactLandscape && styles.brandSubtitleCompact,
                  isTvMode && { fontSize: tv.font(11, 16) },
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
                    backgroundColor: "rgba(255, 255, 255, 0.08)",
                    borderColor: "rgba(255, 255, 255, 0.18)"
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
            {!isLandscape && (
              <FocusablePressable
                disableFocusScale
                accessibilityLabel="Ayarlar"
                onPress={() => onSelectSection("settings")}
                style={[
                  styles.headerCircleBtn,
                  {
                    backgroundColor: "rgba(255, 255, 255, 0.08)",
                    borderColor: "rgba(255, 255, 255, 0.16)"
                  }
                ]}
              >
                <HubVectorIcon section="settings" color={COLORS.text} size={18} />
              </FocusablePressable>
            )}
          </View>
        </LiquidGlassCard>

        <Animated.View
          style={[
            styles.body,
            isCompactLandscape && styles.bodyCompact,
            isTvMode && { gap: tv.pad(16, 24) },
            { opacity: fadeAnim }
          ]}
        >
          {isLandscape ? (
            /* Android TV, Landscape Tablet & Landscape Phone: 4-Column Liquid Cinema Dock */
            <View style={[styles.singleLandscapeRow, isTvMode && { gap: tv.pad(14, 20) }]}>
              {allCards.map((card, index) => {
                const isLive = card.key === "live";
                return (
                  <FocusablePressable
                    key={card.key}
                    hasTVPreferredFocus={isTvMode && index === 0}
                    accessibilityRole="button"
                    containerStyle={{ flex: 1 }}
                    onPress={() => onSelectSection(card.key)}
                    style={[
                      styles.landscapeRowCard,
                      {
                        height: isCompactLandscape ? 124 : tv.dim(168, 224),
                        backgroundColor: theme.surfaceGlass,
                        borderColor: theme.glassEdge
                      }
                    ]}
                  >
                    <LiquidCinemaCardArt section={card.key} accent={theme.accent} />

                    <View
                      style={[
                        styles.landscapeRowInner,
                        isTvMode && { padding: tv.pad(16, 24) }
                      ]}
                    >
                      <View style={styles.landscapeCardTop}>
                        <LiquidIconOrb
                          id={`tv-${card.key}`}
                          accent={theme.accent}
                          size={isTvMode ? tv.dim(42, 56) : 42}
                          radius={isTvMode ? tv.dim(13, 17) : 13}
                        >
                          <HubVectorIcon
                            section={card.key}
                            color="#FFFFFF"
                            size={isCompactLandscape ? 19 : tv.dim(20, 27)}
                          />
                        </LiquidIconOrb>

                        {!isCompactLandscape && (
                          <View
                            style={[
                              styles.eyebrowGlassPill,
                              isTvMode && { paddingHorizontal: 10, paddingVertical: 4 },
                              {
                                backgroundColor: isLive
                                  ? "rgba(229, 9, 20, 0.24)"
                                  : "rgba(255, 255, 255, 0.08)",
                                borderColor: "rgba(255, 255, 255, 0.16)"
                              }
                            ]}
                          >
                            {isLive && (
                              <View
                                style={[
                                  styles.livePulseDot,
                                  { backgroundColor: theme.accent }
                                ]}
                              />
                            )}
                            <Text
                              style={[
                                styles.eyebrowText,
                                isTvMode && { fontSize: tv.font(9, 12) }
                              ]}
                            >
                              {card.eyebrow}
                            </Text>
                          </View>
                        )}
                      </View>

                      <View style={styles.cardCopy}>
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.landscapeRowTitle,
                            isTvMode && { fontSize: tv.font(17, 26) }
                          ]}
                        >
                          {card.shortTitle || card.title}
                        </Text>
                        {!isCompactLandscape && (
                          <View style={styles.dotMetaRow}>
                            <View
                              style={[
                                styles.metaDot,
                                {
                                  backgroundColor: isLive
                                    ? theme.accent
                                    : "rgba(255, 255, 255, 0.45)"
                                }
                              ]}
                            />
                            <Text
                              numberOfLines={1}
                              style={[
                                styles.cardSubtitle,
                                isTvMode && { fontSize: tv.font(11, 16) },
                                { color: COLORS.textSecondary }
                              ]}
                            >
                              {card.subtitle}
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>
                  </FocusablePressable>
                );
              })}
            </View>
          ) : (
            /* Portrait Phone & Portrait Tablet Layout */
            <>
              <View
                style={
                  isTabletPortrait ? styles.heroRowTabletPortrait : styles.heroColumnMobile
                }
              >
                {primaryCards.map((card, index) =>
                  renderHeroBillboardCard(card, index, isTabletPortrait)
                )}
              </View>

              <View style={styles.secondaryRowMobile}>
                {secondaryCards.map(card => (
                  <FocusablePressable
                    key={card.key}
                    accessibilityRole="button"
                    containerStyle={{ flex: 1 }}
                    onPress={() => onSelectSection(card.key)}
                    style={[
                      styles.secondaryCard,
                      isTabletPortrait && { height: 84, paddingHorizontal: 16 },
                      {
                        backgroundColor: theme.surfaceGlass,
                        borderColor: theme.glassEdge
                      }
                    ]}
                  >
                    <LiquidCinemaCardArt
                      section={card.key}
                      accent={theme.accent}
                      compact
                    />
                    <LiquidIconOrb
                      id={`sec-${card.key}`}
                      accent={theme.accent}
                      size={42}
                      radius={13}
                    >
                      <HubVectorIcon section={card.key} color="#FFFFFF" size={19} />
                    </LiquidIconOrb>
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
                    <View style={styles.secondaryChevronOrb}>
                      <ChevronRightIcon size={13} color={COLORS.textSecondary} />
                    </View>
                  </FocusablePressable>
                ))}
              </View>
            </>
          )}

          {/* Netflix-style Continue Watching Liquid Glass Shelf */}
          {hasHistory && (
            <View
              style={[
                styles.historySection,
                isCompactLandscape && styles.historySectionCompact,
                isTvMode && { gap: tv.pad(12, 16) }
              ]}
            >
              <View style={styles.sectionHeaderRow}>
                <View style={[styles.sectionAccentBar, { backgroundColor: theme.accent }]} />
                <Text
                  style={[
                    styles.historyHeading,
                    isTvMode && { fontSize: tv.font(15, 22) }
                  ]}
                >
                  Kaldığın Yerden Devam Et
                </Text>
              </View>

              <View style={[styles.historyWrapGrid, { gap: historyGap }]}>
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
                          isCompactLandscape && styles.historyCardCompact,
                          isTvMode && {
                            padding: tv.pad(9, 12),
                            paddingRight: tv.pad(13, 16),
                            gap: tv.pad(10, 14)
                          },
                          {
                            backgroundColor: theme.surfaceGlass,
                            borderColor: theme.glassEdge
                          }
                        ]}
                      >
                        <View style={styles.historyPosterWrap}>
                          {item.posterUrl ? (
                            <Image
                              source={{ uri: item.posterUrl }}
                              style={[
                                styles.historyPoster,
                                isCompactLandscape && styles.historyPosterCompact,
                                isTvMode && {
                                  width: tv.dim(48, 62),
                                  height: tv.dim(68, 88),
                                  borderRadius: 9
                                }
                              ]}
                              resizeMode="cover"
                            />
                          ) : (
                            <View
                              style={[
                                styles.historyPoster,
                                isCompactLandscape && styles.historyPosterCompact,
                                isTvMode && {
                                  width: tv.dim(48, 62),
                                  height: tv.dim(68, 88),
                                  borderRadius: 9
                                },
                                styles.historyPosterFallback,
                                { backgroundColor: theme.card }
                              ]}
                            >
                              <PlayIcon size={isTvMode ? 22 : 16} color={COLORS.textSecondary} />
                            </View>
                          )}
                          <View style={styles.historyPlayOverlay}>
                            <PlayIcon size={10} color="#FFFFFF" />
                          </View>
                        </View>

                        <View style={styles.historyMeta}>
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.historyTitle,
                              isTvMode && { fontSize: tv.font(13, 18) }
                            ]}
                          >
                            {item.showTitle || item.title}
                          </Text>
                          {!!formatEpisodeBadge(item) && (
                            <Text
                              numberOfLines={1}
                              style={[
                                styles.historyEpisode,
                                isTvMode && { fontSize: tv.font(10, 14) },
                                { color: theme.accent }
                              ]}
                            >
                              {formatEpisodeBadge(item)}
                              {item.episodeName &&
                              (typeof item.season === "number" ||
                                typeof item.episode === "number")
                                ? ` • ${item.episodeName}`
                                : ""}
                            </Text>
                          )}
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.historySub,
                              isTvMode && { fontSize: tv.font(10, 13) },
                              { color: theme.textMuted }
                            ]}
                          >
                            {formatRemainingTime(item.positionSeconds, item.durationSeconds)}
                          </Text>
                          <View style={[styles.progressTrack, isTvMode && { height: 4.5 }]}>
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
              </View>
            </View>
          )}

          {/* Same-Network Devices (Phone & Tablet — hidden on Android TV layout) */}
          {remoteSupported && !isTvMode && (
            <LiquidGlassCard
              intensity="regular"
              radius={RADII.lg}
              style={styles.devicesSection}
            >
              <View style={styles.devicesHeader}>
                <View style={styles.devicesTitleRow}>
                  <LiquidIconOrb
                    id="devices-wifi"
                    accent={theme.accent}
                    size={40}
                    radius={12}
                  >
                    <WifiIcon size={18} color="#FFFFFF" />
                  </LiquidIconOrb>
                  <View style={{ minWidth: 0, flex: 1 }}>
                    <Text numberOfLines={1} style={styles.devicesTitle}>
                      Yakındaki Cihazlar
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[styles.devicesSubtitle, { color: theme.textMuted }]}
                    >
                      {remotePeers.length > 0 || connectedPeer
                        ? "Uzaktan kontrol etmek için bir cihaz seç"
                        : "Aynı Wi-Fi'daki açık BeqTV cihazları burada görünür"}
                    </Text>
                  </View>
                </View>

                {onRefreshPeers && (
                  <View style={styles.devicesScanWrap}>
                    <View style={styles.devicesDivider} />
                    <FocusablePressable
                      disableFocusScale
                      accessibilityLabel="Ağdaki cihazları yenile"
                      onPress={onRefreshPeers}
                      style={[
                        styles.devicesMiniBtn,
                        {
                          backgroundColor: "rgba(255, 255, 255, 0.08)",
                          borderColor: "rgba(255, 255, 255, 0.18)"
                        }
                      ]}
                    >
                      <RefreshIcon size={13} color={COLORS.textSecondary} />
                      <Text style={styles.devicesMiniBtnText}>Tara</Text>
                    </FocusablePressable>
                  </View>
                )}
              </View>

              {connectedPeer && (
                <View
                  style={[
                    styles.peerRow,
                    {
                      backgroundColor: theme.active,
                      borderColor: theme.accentBorder
                    }
                  ]}
                >
                  <View
                    style={[
                      styles.peerIconWrap,
                      { backgroundColor: "rgba(255, 255, 255, 0.09)" }
                    ]}
                  >
                    {connectedPeer.deviceType === "tv" ? (
                      <TvIcon size={18} color={theme.accent} />
                    ) : (
                      <PhoneDeviceIcon size={18} color={theme.accent} />
                    )}
                  </View>
                  <View style={styles.peerCopy}>
                    <Text
                      numberOfLines={1}
                      style={[styles.peerName, { color: COLORS.text }]}
                    >
                      {connectedPeer.name}
                    </Text>
                    <Text numberOfLines={1} style={styles.peerMeta}>
                      {connectedPeer.nowPlaying
                        ? `Bağlı • ${connectedPeer.nowPlaying}`
                        : "Bağlı"}
                    </Text>
                  </View>
                  {onDisconnectPeer && (
                    <FocusablePressable
                      disableFocusScale
                      accessibilityLabel="Bağlantıyı kes"
                      onPress={onDisconnectPeer}
                      style={styles.peerDisconnectBtn}
                    >
                      <UnlinkIcon size={14} color={COLORS.error} />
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
                      styles.peerRow,
                      {
                        backgroundColor: "rgba(255, 255, 255, 0.045)",
                        borderColor: "rgba(255, 255, 255, 0.10)"
                      }
                    ]}
                  >
                    <View
                      style={[
                        styles.peerIconWrap,
                        { backgroundColor: "rgba(255, 255, 255, 0.07)" }
                      ]}
                    >
                      {peer.deviceType === "tv" ? (
                        <TvIcon size={18} color={COLORS.text} />
                      ) : (
                        <PhoneDeviceIcon size={18} color={COLORS.textSecondary} />
                      )}
                    </View>
                    <View style={styles.peerCopy}>
                      <Text numberOfLines={1} style={styles.peerName}>
                        {peer.name}
                      </Text>
                      <Text numberOfLines={1} style={styles.peerMeta}>
                        {peer.nowPlaying ? `Oynatılıyor: ${peer.nowPlaying}` : "Bağlan"}
                      </Text>
                    </View>
                    <ChevronRightIcon size={16} color={COLORS.textSecondary} />
                  </FocusablePressable>
                ))}
            </LiquidGlassCard>
          )}
        </Animated.View>

        {historyActionModal}
      </ScrollView>
    </View>
  );
}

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
  container: {
    flex: 1
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 28,
    justifyContent: "flex-start"
  },
  contentCompactLandscape: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 16
  },
  body: {
    gap: 14
  },
  bodyCompact: {
    gap: 10
  },
  glassHeaderBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 16,
    gap: 12
  },
  glassHeaderBarCompact: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10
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
    borderRadius: 13,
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
  brandWordmarkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  brandTitle: {
    color: COLORS.text,
    fontSize: 21,
    fontWeight: "900",
    letterSpacing: 0.6
  },
  brandTitleCompact: {
    fontSize: 17
  },
  cinemaTagPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADII.pill,
    borderWidth: 1
  },
  cinemaTagText: {
    fontSize: 8.5,
    fontWeight: "900",
    letterSpacing: 1
  },
  brandSubtitle: {
    fontSize: 11.5,
    fontWeight: "500",
    marginTop: 1
  },
  brandSubtitleCompact: {
    fontSize: 10,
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
    width: 6.5,
    height: 6.5,
    borderRadius: 3.5
  },
  connectedText: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: "700"
  },
  singleLandscapeRow: {
    flexDirection: "row",
    width: "100%",
    gap: 12
  },
  landscapeRowCard: {
    width: "100%",
    borderRadius: 22,
    borderWidth: 1,
    overflow: "hidden"
  },
  landscapeRowInner: {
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
  dotMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  metaDot: {
    width: 6,
    height: 6,
    borderRadius: 3
  },
  cardCopy: {
    gap: 4,
    flexShrink: 1
  },
  landscapeRowTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: -0.3
  },
  cardSubtitle: {
    fontSize: 11.5,
    fontWeight: "500"
  },
  heroColumnMobile: {
    flexDirection: "column",
    gap: 14
  },
  heroRowTabletPortrait: {
    flexDirection: "row",
    gap: 14
  },
  heroCard: {
    flex: 1,
    borderRadius: 24,
    borderWidth: 1,
    overflow: "hidden"
  },
  heroCardPortrait: {
    flex: undefined,
    width: "100%"
  },
  heroCardInner: {
    flex: 1,
    padding: 18,
    justifyContent: "space-between"
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10
  },
  eyebrowGlassPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    borderWidth: 1
  },
  livePulseDot: {
    width: 5.5,
    height: 5.5,
    borderRadius: 3
  },
  eyebrowText: {
    color: "#FFFFFF",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.9
  },
  heroContentBlock: {
    gap: 5
  },
  heroCtaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 7
  },
  heroCtaPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 16,
    paddingVertical: 8.5,
    borderRadius: RADII.pill,
    borderWidth: 1
  },
  heroCtaText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800"
  },
  heroTitle: {
    color: COLORS.text,
    fontSize: 23,
    fontWeight: "900",
    letterSpacing: -0.4
  },
  heroSubtitle: {
    fontSize: 12.5,
    fontWeight: "500"
  },
  secondaryRowMobile: {
    flexDirection: "row",
    gap: 12
  },
  secondaryCard: {
    width: "100%",
    height: 78,
    paddingHorizontal: 13,
    borderRadius: 20,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    overflow: "hidden"
  },
  secondaryCopy: {
    flex: 1,
    minWidth: 0
  },
  secondaryTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800"
  },
  secondarySub: {
    fontSize: 11,
    fontWeight: "500",
    marginTop: 2
  },
  secondaryChevronOrb: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    alignItems: "center",
    justifyContent: "center"
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  sectionAccentBar: {
    width: 3.5,
    height: 15,
    borderRadius: 2
  },
  historySection: {
    marginTop: 4,
    gap: 11
  },
  historySectionCompact: {
    marginTop: 2,
    gap: 7
  },
  historyHeading: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: -0.1
  },
  historyWrapGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 11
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
    width: 46,
    height: 66,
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
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "rgba(0, 0, 0, 0.68)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.28)",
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
    fontSize: 12.5,
    fontWeight: "800"
  },
  historyEpisode: {
    fontSize: 10,
    fontWeight: "800"
  },
  historySub: {
    fontSize: 10,
    fontWeight: "500"
  },
  progressTrack: {
    height: 3.5,
    borderRadius: 2,
    backgroundColor: "rgba(255, 255, 255, 0.14)",
    overflow: "hidden",
    marginTop: 3
  },
  progressFill: {
    height: "100%",
    borderRadius: 2
  },
  historyModalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(3, 4, 7, 0.82)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20
  },
  historyModalShell: {
    width: "100%",
    maxWidth: 380
  },
  historyModalCard: {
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
    width: 54,
    height: 78,
    borderRadius: 10
  },
  historyModalCopy: {
    flex: 1,
    minWidth: 0,
    gap: 4
  },
  historyModalTitle: {
    color: COLORS.text,
    fontSize: 15.5,
    fontWeight: "800"
  },
  historyModalPrimaryBtn: {
    height: 46,
    borderRadius: RADII.pill,
    alignItems: "center",
    justifyContent: "center"
  },
  historyModalPrimaryText: {
    fontSize: 13.5,
    fontWeight: "800"
  },
  historyModalRemoveBtn: {
    height: 44,
    borderRadius: RADII.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 90, 103, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(255, 90, 103, 0.28)"
  },
  historyModalRemoveText: {
    color: COLORS.error,
    fontSize: 13,
    fontWeight: "700"
  },
  devicesSection: {
    padding: 14,
    gap: 10
  },
  devicesHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10
  },
  devicesTitleRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minWidth: 0
  },
  devicesTitle: {
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: "800"
  },
  devicesSubtitle: {
    fontSize: 10.5,
    marginTop: 1
  },
  devicesScanWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  devicesDivider: {
    width: 1,
    height: 28,
    backgroundColor: "rgba(255, 255, 255, 0.12)"
  },
  devicesMiniBtn: {
    height: 35,
    paddingHorizontal: 14,
    borderRadius: RADII.pill,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1
  },
  devicesMiniBtnText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700"
  },
  peerRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    gap: 10
  },
  peerIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 11,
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
    fontSize: 10.5,
    marginTop: 1
  },
  peerDisconnectBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.errorSoft
  }
});
