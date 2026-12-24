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
  Polygon,
  Polyline,
  RadialGradient,
  Rect,
  Stop
} from "react-native-svg";
import { AnimatedModalCard } from "../components/AnimatedModalCard";
import { FocusablePressable } from "../components/FocusablePressable";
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
import {
  formatEpisodeBadge,
  formatRemainingTime,
  type WatchHistoryItem
} from "../watchHistoryStorage";
import { COLORS, RADII, useTheme } from "../theme";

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
  subtitle: string;
  eyebrow: string;
  artwork: ImageSourcePropType;
  isPrimary?: boolean;
};

const APP_ICON = require("../../assets/icon.png") as ImageSourcePropType;
const ARTWORK_LIVE = require("../../assets/hub-live.jpg") as ImageSourcePropType;
const ARTWORK_MOVIES = require("../../assets/hub-movies.jpg") as ImageSourcePropType;
const ARTWORK_PLUGINS = require("../../assets/hub-plugins.jpg") as ImageSourcePropType;
const ARTWORK_SETTINGS = require("../../assets/hub-settings.jpg") as ImageSourcePropType;

function HubVectorIcon({
  section,
  color,
  size = 24
}: {
  section: HubSection;
  color: string;
  size?: number;
}) {
  switch (section) {
    case "live":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect x="2" y="7" width="20" height="15" rx="2.5" stroke={color} strokeWidth="2" />
          <Polyline
            points="17 2 12 7 7 2"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Polygon points="10 11.5 15.5 14.5 10 17.5" fill={color} />
        </Svg>
      );
    case "discover":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect x="2" y="3" width="20" height="18" rx="2.5" stroke={color} strokeWidth="2" />
          <Line x1="7" y1="3" x2="7" y2="21" stroke={color} strokeWidth="1.8" />
          <Line x1="17" y1="3" x2="17" y2="21" stroke={color} strokeWidth="1.8" />
          <Line x1="2" y1="12" x2="22" y2="12" stroke={color} strokeWidth="1.8" />
          <Line x1="2" y1="7.5" x2="7" y2="7.5" stroke={color} strokeWidth="1.8" />
          <Line x1="2" y1="16.5" x2="7" y2="16.5" stroke={color} strokeWidth="1.8" />
          <Line x1="17" y1="7.5" x2="22" y2="7.5" stroke={color} strokeWidth="1.8" />
          <Line x1="17" y1="16.5" x2="22" y2="16.5" stroke={color} strokeWidth="1.8" />
        </Svg>
      );
    case "plugins":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect x="3" y="3" width="7.5" height="7.5" rx="2" stroke={color} strokeWidth="2" />
          <Rect x="13.5" y="3" width="7.5" height="7.5" rx="2" stroke={color} strokeWidth="2" />
          <Rect x="3" y="13.5" width="7.5" height="7.5" rx="2" stroke={color} strokeWidth="2" />
          <Rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2" stroke={color} strokeWidth="2" />
        </Svg>
      );
    case "settings":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Line x1="4" y1="7" x2="20" y2="7" stroke={color} strokeWidth="2" strokeLinecap="round" />
          <Circle cx="9" cy="7" r="2.2" fill={color} />
          <Line x1="4" y1="12" x2="20" y2="12" stroke={color} strokeWidth="2" strokeLinecap="round" />
          <Circle cx="15" cy="12" r="2.2" fill={color} />
          <Line x1="4" y1="17" x2="20" y2="17" stroke={color} strokeWidth="2" strokeLinecap="round" />
          <Circle cx="11" cy="17" r="2.2" fill={color} />
        </Svg>
      );
  }
}

/**
 * Full-bleed dark card scrim driven by the active theme so photography blends
 * seamlessly into the obsidian-accent atmosphere across all 6 color themes.
 */
function CardArtworkScrim({
  idSuffix,
  baseColor,
  tintColor,
  strong = false
}: {
  idSuffix: string;
  baseColor: string;
  tintColor: string;
  strong?: boolean;
}) {
  const gradId = `scrim-${idSuffix}`;
  const glowId = `glow-${idSuffix}`;
  return (
    <Svg
      pointerEvents="none"
      width="100%"
      height="100%"
      style={styles.fillLayer}
      preserveAspectRatio="none"
    >
      <Defs>
        <LinearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor={baseColor} stopOpacity={strong ? "0.95" : "0.92"} />
          <Stop offset="52%" stopColor={baseColor} stopOpacity={strong ? "0.78" : "0.72"} />
          <Stop offset="100%" stopColor={baseColor} stopOpacity={strong ? "0.34" : "0.30"} />
        </LinearGradient>
        <RadialGradient id={glowId} cx="90%" cy="14%" r="65%">
          <Stop offset="0%" stopColor={tintColor} stopOpacity="0.48" />
          <Stop offset="100%" stopColor={tintColor} stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${gradId})`} />
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${glowId})`} />
    </Svg>
  );
}

export function HomeHubScreen({
  isTvLayout,
  channelCount,
  repoCount,
  pluginCount,
  sourceLabel,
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
  const hasHistory = watchHistory.length > 0;
  const historyCols = isTvMode ? 3 : isLandscape ? 3 : 2;
  const historyGap = isTvMode ? 14 : 10;
  const sidePad = isTvMode ? 38 : isCompactLandscape ? 20 : 16;
  const historyCardWidth = Math.max(
    140,
    Math.floor((width - sidePad * 2 - historyGap * (historyCols - 1)) / historyCols)
  );

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(12)).current;
  const [selectedHistoryItem, setSelectedHistoryItem] =
    useState<WatchHistoryItem | null>(null);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true
      })
    ]).start();
  }, [fadeAnim, slideAnim]);

  const primaryCards: HubCardConfig[] = [
    {
      key: "live",
      title: "Canlı TV",
      subtitle: channelCount > 0 ? `${channelCount} kanal yayında` : "M3U listesi ekle",
      eyebrow: "CANLI YAYIN",
      artwork: ARTWORK_LIVE,
      isPrimary: true
    },
    {
      key: "discover",
      title: "Film ve Diziler",
      subtitle: pluginCount > 0 ? `${pluginCount} eklenti hazır` : "Eklenti kur",
      eyebrow: "SİNEMA & DİZİ",
      artwork: ARTWORK_MOVIES,
      isPrimary: true
    }
  ];

  const secondaryCards: HubCardConfig[] = [
    {
      key: "plugins",
      title: "Eklentiler ve Repolar",
      shortTitle: "Eklentiler",
      subtitle: repoCount > 0 ? `${repoCount} repo • ${pluginCount} kurulu` : "Repo yönet",
      eyebrow: "MODÜLLER",
      artwork: ARTWORK_PLUGINS
    },
    {
      key: "settings",
      title: "Ayarlar",
      subtitle: sourceLabel ? `Aktif: ${sourceLabel}` : "Tema ve sistem",
      eyebrow: "SİSTEM",
      artwork: ARTWORK_SETTINGS
    }
  ];

  const allCards = [...primaryCards, ...secondaryCards];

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
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.accentBorder
            }
          ]}
        >
          {selectedHistoryItem && (
            <>
              <View style={styles.historyModalHeader}>
                {selectedHistoryItem.posterUrl ? (
                  <Image
                    source={{ uri: selectedHistoryItem.posterUrl }}
                    style={[styles.historyModalPoster, { backgroundColor: theme.card }]}
                    resizeMode="cover"
                  />
                ) : (
                  <View
                    style={[
                      styles.historyModalPoster,
                      styles.historyPosterFallback,
                      { backgroundColor: theme.card, borderColor: theme.borderTint, borderWidth: 1 }
                    ]}
                  >
                    <PlayIcon size={20} color={theme.accent} />
                  </View>
                )}
                <View style={styles.historyModalCopy}>
                  <Text numberOfLines={2} style={styles.historyModalTitle}>
                    {selectedHistoryItem.showTitle || selectedHistoryItem.title}
                  </Text>
                  {!!formatEpisodeBadge(selectedHistoryItem) && (
                    <Text
                      numberOfLines={1}
                      style={[styles.historyEpisode, { color: theme.accent }]}
                    >
                      {formatEpisodeBadge(selectedHistoryItem)}
                      {selectedHistoryItem.episodeName &&
                      (typeof selectedHistoryItem.season === "number" ||
                        typeof selectedHistoryItem.episode === "number")
                        ? ` • ${selectedHistoryItem.episodeName}`
                        : ""}
                    </Text>
                  )}
                  <Text style={styles.historySub}>
                    {formatRemainingTime(
                      selectedHistoryItem.positionSeconds,
                      selectedHistoryItem.durationSeconds
                    )}
                  </Text>
                </View>
              </View>

              <FocusablePressable
                disableFocusScale
                hasTVPreferredFocus
                onPress={() => {
                  const target = selectedHistoryItem;
                  setSelectedHistoryItem(null);
                  onResumeHistory(target);
                }}
                style={[
                  styles.historyModalPrimaryBtn,
                  { backgroundColor: theme.accent, flexDirection: "row", gap: 8 }
                ]}
              >
                <PlayIcon size={15} color={theme.onAccent} />
                <Text style={[styles.historyModalPrimaryText, { color: theme.onAccent }]}>
                  Kaldığın Yerden Oynat
                </Text>
              </FocusablePressable>

              <FocusablePressable
                onPress={() => {
                  const removeId = selectedHistoryItem.id;
                  setSelectedHistoryItem(null);
                  onRemoveHistory(removeId);
                }}
                style={styles.historyModalRemoveBtn}
              >
                <Text style={styles.historyModalRemoveText}>Listeden Kaldır</Text>
              </FocusablePressable>
            </>
          )}
        </AnimatedModalCard>
      </View>
    </Modal>
  );

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      {/* Full-bleed theme-reactive ambient lighting backdrop */}
      <View pointerEvents="none" style={styles.ambientWrap}>
        <Svg width="100%" height="100%" style={styles.fillLayer} preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="hubBaseGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor={theme.surface} stopOpacity="0.96" />
              <Stop offset="48%" stopColor={theme.background} stopOpacity="1" />
              <Stop offset="100%" stopColor={theme.surface} stopOpacity="0.9" />
            </LinearGradient>
            <RadialGradient id="hubGlowTop" cx="12%" cy="6%" r="58%">
              <Stop offset="0%" stopColor={theme.glowPrimary} stopOpacity="0.9" />
              <Stop offset="55%" stopColor={theme.glowPrimary} stopOpacity="0.22" />
              <Stop offset="100%" stopColor={theme.background} stopOpacity="0" />
            </RadialGradient>
            <RadialGradient id="hubGlowBottom" cx="92%" cy="88%" r="56%">
              <Stop offset="0%" stopColor={theme.glowSecondary} stopOpacity="0.88" />
              <Stop offset="58%" stopColor={theme.glowSecondary} stopOpacity="0.16" />
              <Stop offset="100%" stopColor={theme.background} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#hubBaseGrad)" />
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#hubGlowTop)" />
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#hubGlowBottom)" />
        </Svg>
        {/* Crisp top accent hairline */}
        <View
          style={[
            styles.topHairline,
            { backgroundColor: theme.accent, opacity: 0.45 }
          ]}
        />
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.content,
          isCompactLandscape && styles.contentCompactLandscape,
          isTvMode && styles.contentTv
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Brand Header with official BeqTV icon */}
        <View style={[styles.heroHeader, isCompactLandscape && styles.heroHeaderCompact]}>
          <View style={styles.brandRow}>
            <View
              style={[
                styles.brandIconFrame,
                isCompactLandscape && styles.brandIconFrameCompact,
                isTvMode && styles.brandIconFrameTv,
                {
                  borderColor: theme.accentBorder,
                  shadowColor: theme.accent
                }
              ]}
            >
              <Image
                source={APP_ICON}
                style={styles.brandLogoImg}
                resizeMode="cover"
              />
            </View>
            <View>
              <View style={styles.brandWordmarkRow}>
                <Text
                  style={[
                    styles.brandTitle,
                    isCompactLandscape && styles.brandTitleCompact,
                    isTvMode && styles.brandTitleTv
                  ]}
                >
                  BeqTV
                </Text>
                {isTvMode && (
                  <View
                    style={[
                      styles.tvPillBadge,
                      {
                        backgroundColor: theme.accentSoft,
                        borderColor: theme.accentBorder
                      }
                    ]}
                  >
                    <Text style={[styles.tvPillBadgeText, { color: theme.accent }]}>
                      TV
                    </Text>
                  </View>
                )}
              </View>
              <Text
                style={[
                  styles.brandSubtitle,
                  isCompactLandscape && styles.brandSubtitleCompact,
                  isTvMode && styles.brandSubtitleTv,
                  { color: theme.textMuted }
                ]}
              >
                Film, Dizi ve Canlı TV
              </Text>
            </View>
          </View>

          <View style={styles.statusRow}>
            {connectedPeer && (
              <View
                style={[
                  styles.statusPill,
                  {
                    backgroundColor: theme.active,
                    borderColor: theme.accentBorder
                  }
                ]}
              >
                <View style={[styles.statusDot, { backgroundColor: theme.accent }]} />
                <Text numberOfLines={1} style={[styles.statusText, { color: theme.accent }]}>
                  {connectedPeer.name}
                </Text>
              </View>
            )}
            {pluginCount > 0 && !isCompactLandscape && (
              <View
                style={[
                  styles.statusPill,
                  {
                    backgroundColor: theme.surfaceGlass,
                    borderColor: theme.borderTint
                  }
                ]}
              >
                <Text style={styles.statusText}>{pluginCount} Eklenti</Text>
              </View>
            )}
            {repoCount > 0 && (
              <View
                style={[
                  styles.statusPill,
                  {
                    backgroundColor: theme.surfaceGlass,
                    borderColor: theme.borderTint
                  }
                ]}
              >
                <Text style={styles.statusText}>{repoCount} Repo</Text>
              </View>
            )}
            <View
              style={[
                styles.statusPill,
                {
                  backgroundColor: theme.surfaceGlass,
                  borderColor: theme.accentBorder
                }
              ]}
            >
              <View style={[styles.statusDot, { backgroundColor: theme.accent }]} />
              <Text style={[styles.statusText, { color: COLORS.text }]}>
                {channelCount > 0 ? `${channelCount} Kanal` : "Hazır"}
              </Text>
            </View>
          </View>
        </View>

        <Animated.View
          style={[
            styles.body,
            isCompactLandscape && styles.bodyCompact,
            isTvMode && styles.bodyTv,
            { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }
          ]}
        >
          {isLandscape ? (
            /* Single Horizontal Row of 4 Rich Artwork Cards (Mobile Landscape & Android TV) */
            <View style={[styles.singleLandscapeRow, isTvMode && { gap: 14 }]}>
              {allCards.map((card, index) => (
                <FocusablePressable
                  key={card.key}
                  hasTVPreferredFocus={index === 0}
                  accessibilityRole="button"
                  containerStyle={{ flex: 1 }}
                  onPress={() => onSelectSection(card.key)}
                  focusedStyle={{
                    borderColor: theme.accent,
                    backgroundColor: theme.active
                  }}
                  style={[
                    styles.landscapeRowCard,
                    {
                      height: isCompactLandscape ? 120 : 196,
                      backgroundColor: theme.surfaceElevated,
                      borderColor: card.isPrimary ? theme.accentBorder : theme.borderTint
                    }
                  ]}
                >
                  <Image
                    source={card.artwork}
                    style={styles.cardArtwork}
                    resizeMode="cover"
                  />
                  <CardArtworkScrim
                    idSuffix={`land-${card.key}`}
                    baseColor={theme.background}
                    tintColor={card.isPrimary ? theme.glowPrimary : theme.glowSecondary}
                    strong={!card.isPrimary}
                  />
                  <View
                    style={[
                      styles.cardAccentStripe,
                      {
                        backgroundColor: theme.accent,
                        opacity: card.isPrimary ? 0.85 : 0.35
                      }
                    ]}
                  />

                  <View
                    style={[
                      styles.landscapeRowInner,
                      isTvMode && styles.landscapeRowInnerTv
                    ]}
                  >
                    <View style={styles.cardTopRow}>
                      <View
                        style={[
                          styles.compactIconBox,
                          isTvMode && styles.compactIconBoxTv,
                          {
                            backgroundColor: card.isPrimary
                              ? theme.accentSoft
                              : theme.surfaceGlass,
                            borderColor: card.isPrimary
                              ? theme.accentBorder
                              : theme.borderTint
                          }
                        ]}
                      >
                        <HubVectorIcon
                          section={card.key}
                          color={card.isPrimary ? theme.accent : COLORS.text}
                          size={isCompactLandscape ? 20 : 29}
                        />
                      </View>
                      {!isCompactLandscape && (
                        <View
                          style={[
                            styles.eyebrowPill,
                            {
                              backgroundColor: theme.surfaceGlass,
                              borderColor: card.isPrimary
                                ? theme.accentBorder
                                : theme.borderTint
                            }
                          ]}
                        >
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.eyebrowPillText,
                              { color: card.isPrimary ? theme.accent : COLORS.textSecondary }
                            ]}
                          >
                            {card.eyebrow}
                          </Text>
                        </View>
                      )}
                    </View>

                    <View style={styles.cardBottomCopy}>
                      <View style={styles.titleRow}>
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.landscapeRowTitle,
                            isTvMode && styles.landscapeRowTitleTv
                          ]}
                        >
                          {card.shortTitle || card.title}
                        </Text>
                        <ChevronRightIcon
                          size={isTvMode ? 20 : 15}
                          color={card.isPrimary ? theme.accent : COLORS.textSecondary}
                        />
                      </View>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.cardSubtitle,
                          isTvMode && styles.cardSubtitleTv
                        ]}
                      >
                        {card.subtitle}
                      </Text>
                    </View>
                  </View>
                </FocusablePressable>
              ))}
            </View>
          ) : (
            /* Portrait Mobile Layout: 2 Cinema Hero Artwork Cards + 2 Rich Utility Cards */
            <>
              <View style={styles.heroColumnMobile}>
                {primaryCards.map((card, index) => (
                  <FocusablePressable
                    key={card.key}
                    hasTVPreferredFocus={index === 0}
                    accessibilityRole="button"
                    onPress={() => onSelectSection(card.key)}
                    focusedStyle={{
                      borderColor: theme.accent,
                      backgroundColor: theme.active
                    }}
                    style={[
                      styles.heroCard,
                      styles.heroCardPortrait,
                      {
                        height: 142,
                        backgroundColor: theme.surfaceElevated,
                        borderColor: card.key === "live" ? theme.accentBorder : theme.borderTint
                      }
                    ]}
                  >
                    <Image
                      source={card.artwork}
                      style={styles.cardArtwork}
                      resizeMode="cover"
                    />
                    <CardArtworkScrim
                      idSuffix={`port-${card.key}`}
                      baseColor={theme.background}
                      tintColor={theme.glowPrimary}
                    />
                    <View
                      style={[
                        styles.cardAccentStripe,
                        { backgroundColor: theme.accent, opacity: 0.8 }
                      ]}
                    />

                    <View style={styles.heroCardInner}>
                      <View style={styles.heroTopRow}>
                        <View
                          style={[
                            styles.iconTile,
                            {
                              backgroundColor: theme.accentSoft,
                              borderColor: theme.accentBorder
                            }
                          ]}
                        >
                          <HubVectorIcon
                            section={card.key}
                            color={theme.accent}
                            size={24}
                          />
                        </View>
                        <View
                          style={[
                            styles.eyebrowPill,
                            {
                              backgroundColor: theme.surfaceGlass,
                              borderColor: theme.accentBorder
                            }
                          ]}
                        >
                          <Text style={[styles.eyebrowPillText, { color: theme.accent }]}>
                            {card.eyebrow}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.heroBottom}>
                        <View style={styles.titleRow}>
                          <Text numberOfLines={1} style={styles.heroTitle}>
                            {card.title}
                          </Text>
                          <View
                            style={[
                              styles.arrowCircle,
                              {
                                backgroundColor: theme.accentSoft,
                                borderColor: theme.accentBorder
                              }
                            ]}
                          >
                            <ChevronRightIcon size={16} color={theme.accent} />
                          </View>
                        </View>
                        <Text numberOfLines={1} style={styles.heroSubtitle}>
                          {card.subtitle}
                        </Text>
                      </View>
                    </View>
                  </FocusablePressable>
                ))}
              </View>

              <View style={styles.secondaryRowMobile}>
                {secondaryCards.map(card => (
                  <FocusablePressable
                    key={card.key}
                    accessibilityRole="button"
                    containerStyle={{ flex: 1 }}
                    onPress={() => onSelectSection(card.key)}
                    focusedStyle={{
                      borderColor: theme.accent,
                      backgroundColor: theme.active
                    }}
                    style={[
                      styles.secondaryArtCard,
                      {
                        backgroundColor: theme.surfaceElevated,
                        borderColor: theme.borderTint
                      }
                    ]}
                  >
                    <Image
                      source={card.artwork}
                      style={styles.cardArtwork}
                      resizeMode="cover"
                    />
                    <CardArtworkScrim
                      idSuffix={`sec-${card.key}`}
                      baseColor={theme.background}
                      tintColor={theme.glowSecondary}
                      strong
                    />
                    <View style={styles.secondaryArtInner}>
                      <View
                        style={[
                          styles.smallIconTile,
                          {
                            backgroundColor: theme.surfaceGlass,
                            borderColor: theme.borderTint
                          }
                        ]}
                      >
                        <HubVectorIcon section={card.key} color={theme.accent} size={20} />
                      </View>
                      <View style={styles.secondaryCopy}>
                        <Text numberOfLines={1} style={styles.secondaryTitle}>
                          {card.shortTitle || card.title}
                        </Text>
                        <Text numberOfLines={1} style={[styles.secondarySub, { color: COLORS.textSecondary }]}>
                          {card.subtitle}
                        </Text>
                      </View>
                      <ChevronRightIcon size={15} color={theme.accent} />
                    </View>
                  </FocusablePressable>
                ))}
              </View>
            </>
          )}

          {/* Same-Network Devices (Zero-config auto-discovery by device name — never shows IPs) */}
          {remoteSupported && (
            <View
              style={[
                styles.devicesSection,
                {
                  backgroundColor: theme.surfaceGlass,
                  borderColor: connectedPeer ? theme.accentBorder : theme.borderTint
                }
              ]}
            >
              <View style={styles.devicesHeader}>
                <View style={styles.devicesTitleRow}>
                  <View
                    style={[
                      styles.devicesIconBadge,
                      {
                        backgroundColor: theme.accentSoft,
                        borderColor: theme.accentBorder
                      }
                    ]}
                  >
                    <WifiIcon size={isTvMode ? 17 : 15} color={theme.accent} />
                  </View>
                  <View style={{ minWidth: 0, flex: 1 }}>
                    <Text
                      numberOfLines={1}
                      style={[styles.devicesTitle, isTvMode && { fontSize: 15 }]}
                    >
                      Yakındaki Cihazlar
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.devicesSubtitle,
                        isTvMode && { fontSize: 12 },
                        { color: theme.textMuted }
                      ]}
                    >
                      {remotePeers.length > 0 || connectedPeer
                        ? "Bağlanıp uzaktan kontrol etmek için bir cihaz seç"
                        : "Aynı Wi-Fi'daki açık BeqTV cihazları otomatik görünür"}
                    </Text>
                  </View>
                </View>

                {onRefreshPeers && (
                  <FocusablePressable
                    disableFocusScale
                    accessibilityLabel="Ağdaki cihazları yenile"
                    onPress={onRefreshPeers}
                    style={[
                      styles.devicesMiniBtn,
                      {
                        backgroundColor: theme.card,
                        borderColor: theme.borderTint
                      }
                    ]}
                  >
                    <RefreshIcon size={13} color={theme.accent} />
                    <Text style={[styles.devicesMiniBtnText, { color: theme.accent }]}>
                      Tara
                    </Text>
                  </FocusablePressable>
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
                  <View style={[styles.peerIconWrap, { backgroundColor: theme.accentSoft }]}>
                    {connectedPeer.deviceType === "tv" ? (
                      <TvIcon size={18} color={theme.accent} />
                    ) : (
                      <PhoneDeviceIcon size={18} color={theme.accent} />
                    )}
                  </View>
                  <View style={styles.peerCopy}>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.peerName,
                        isTvMode && { fontSize: 15 },
                        { color: theme.accent }
                      ]}
                    >
                      {connectedPeer.name}
                    </Text>
                    <Text numberOfLines={1} style={styles.peerMeta}>
                      {connectedPeer.nowPlaying
                        ? `Bağlı • Oynatılıyor: ${connectedPeer.nowPlaying}`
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
                        backgroundColor: theme.card,
                        borderColor: theme.borderTint
                      }
                    ]}
                  >
                    <View style={[styles.peerIconWrap, { backgroundColor: theme.surfaceElevated }]}>
                      {peer.deviceType === "tv" ? (
                        <TvIcon size={18} color={theme.accent} />
                      ) : (
                        <PhoneDeviceIcon size={18} color={COLORS.textSecondary} />
                      )}
                    </View>
                    <View style={styles.peerCopy}>
                      <Text numberOfLines={1} style={[styles.peerName, isTvMode && { fontSize: 15 }]}>
                        {peer.name}
                      </Text>
                      <Text numberOfLines={1} style={styles.peerMeta}>
                        {peer.nowPlaying
                          ? `Oynatılıyor: ${peer.nowPlaying}`
                          : "Bağlan"}
                      </Text>
                    </View>
                    <ChevronRightIcon size={16} color={theme.accent} />
                  </FocusablePressable>
                ))}
            </View>
          )}

          {/* Continue Watching Responsive Multi-Row Grid */}
          {hasHistory && (
            <View style={[styles.historySection, isCompactLandscape && styles.historySectionCompact]}>
              <View style={styles.historyHeader}>
                <View style={[styles.historyAccentBar, { backgroundColor: theme.accent }]} />
                <Text style={[styles.historyHeading, isTvMode && { fontSize: 15 }]}>
                  Kaldığın Yerden Devam Et
                </Text>
                <View
                  style={[
                    styles.historyCountBadge,
                    { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }
                  ]}
                >
                  <Text style={[styles.historyCountText, { color: theme.accent }]}>
                    {watchHistory.length}
                  </Text>
                </View>
              </View>

              <View style={[styles.historyWrapGrid, { gap: historyGap }]}>
                {watchHistory.map(item => {
                  const progress = Math.min(
                    1,
                    Math.max(0.04, item.durationSeconds > 0 ? item.positionSeconds / item.durationSeconds : 0)
                  );
                  return (
                    <View key={item.id} style={{ width: historyCardWidth }}>
                      <FocusablePressable
                        disableFocusScale
                        onPress={() => setSelectedHistoryItem(item)}
                        focusedStyle={{
                          backgroundColor: theme.active
                        }}
                        style={[
                          styles.historyCard,
                          isCompactLandscape && styles.historyCardCompact,
                          {
                            backgroundColor: theme.surfaceGlass,
                            borderColor: theme.borderTint
                          }
                        ]}
                      >
                        {item.posterUrl ? (
                          <Image
                            source={{ uri: item.posterUrl }}
                            style={[
                              styles.historyPoster,
                              isCompactLandscape && styles.historyPosterCompact,
                              isTvMode && styles.historyPosterTv
                            ]}
                            resizeMode="cover"
                          />
                        ) : (
                          <View
                            style={[
                              styles.historyPoster,
                              isCompactLandscape && styles.historyPosterCompact,
                              isTvMode && styles.historyPosterTv,
                              styles.historyPosterFallback,
                              { backgroundColor: theme.card }
                            ]}
                          >
                            <PlayIcon size={isTvMode ? 22 : 16} color={theme.accent} />
                          </View>
                        )}

                        <View style={styles.historyMeta}>
                          <Text
                            numberOfLines={1}
                            style={[styles.historyTitle, isTvMode && { fontSize: 16 }]}
                          >
                            {item.showTitle || item.title}
                          </Text>
                          {!!formatEpisodeBadge(item) && (
                            <Text
                              numberOfLines={1}
                              style={[
                                styles.historyEpisode,
                                isTvMode && { fontSize: 13 },
                                { color: theme.accent }
                              ]}
                            >
                              {formatEpisodeBadge(item)}
                              {item.episodeName &&
                              (typeof item.season === "number" || typeof item.episode === "number")
                                ? ` • ${item.episodeName}`
                                : ""}
                            </Text>
                          )}
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.historySub,
                              isTvMode && { fontSize: 12 },
                              { color: theme.textMuted }
                            ]}
                          >
                            {formatRemainingTime(item.positionSeconds, item.durationSeconds)}
                          </Text>
                          <View
                            style={[
                              styles.progressTrack,
                              { backgroundColor: theme.accentSoft }
                            ]}
                          >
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
  ambientWrap: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0
  },
  fillLayer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0
  },
  topHairline: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 1.5
  },
  container: {
    flex: 1
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 28,
    justifyContent: "flex-start"
  },
  contentCompactLandscape: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16
  },
  contentTv: {
    paddingHorizontal: 38,
    paddingTop: 26,
    paddingBottom: 32
  },
  body: {
    gap: 13
  },
  bodyCompact: {
    gap: 10
  },
  bodyTv: {
    gap: 18
  },
  heroHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
    gap: 12
  },
  heroHeaderCompact: {
    marginBottom: 10
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  brandIconFrame: {
    width: 46,
    height: 46,
    borderRadius: 13,
    overflow: "hidden",
    borderWidth: 1.4,
    backgroundColor: "#04080e",
    shadowOpacity: 0.42,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 6
  },
  brandIconFrameCompact: {
    width: 36,
    height: 36,
    borderRadius: 10
  },
  brandIconFrameTv: {
    width: 54,
    height: 54,
    borderRadius: 15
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
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: -0.5
  },
  brandTitleCompact: {
    fontSize: 18
  },
  brandTitleTv: {
    fontSize: 26
  },
  tvPillBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADII.pill,
    borderWidth: 1
  },
  tvPillBadgeText: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.8
  },
  brandSubtitle: {
    fontSize: 11,
    fontWeight: "600",
    marginTop: 1
  },
  brandSubtitleCompact: {
    fontSize: 10,
    marginTop: 0
  },
  brandSubtitleTv: {
    fontSize: 13
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: 7
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    borderWidth: 1,
    maxWidth: 150
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3
  },
  statusText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "700"
  },
  singleLandscapeRow: {
    flexDirection: "row",
    width: "100%",
    gap: 10
  },
  landscapeRowCard: {
    width: "100%",
    borderRadius: RADII.lg,
    borderWidth: 1.2,
    overflow: "hidden"
  },
  cardArtwork: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: "100%",
    height: "100%"
  },
  cardAccentStripe: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 2
  },
  landscapeRowInner: {
    flex: 1,
    padding: 13,
    justifyContent: "space-between"
  },
  landscapeRowInnerTv: {
    padding: 18
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8
  },
  compactIconBox: {
    width: 40,
    height: 40,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  compactIconBoxTv: {
    width: 54,
    height: 54,
    borderRadius: 15
  },
  eyebrowPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    borderWidth: 1
  },
  eyebrowPillText: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.7
  },
  cardBottomCopy: {
    gap: 2
  },
  landscapeRowTitle: {
    flex: 1,
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: -0.2
  },
  landscapeRowTitleTv: {
    fontSize: 22
  },
  cardSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: "600"
  },
  cardSubtitleTv: {
    fontSize: 13
  },
  heroColumnMobile: {
    flexDirection: "column",
    gap: 11
  },
  heroCard: {
    flex: 1,
    borderRadius: RADII.lg,
    borderWidth: 1.2,
    overflow: "hidden"
  },
  heroCardPortrait: {
    flex: undefined,
    width: "100%"
  },
  heroCardInner: {
    flex: 1,
    padding: 16,
    justifyContent: "space-between"
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between"
  },
  iconTile: {
    width: 46,
    height: 46,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  heroBottom: {
    gap: 3
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6
  },
  heroTitle: {
    flex: 1,
    color: COLORS.text,
    fontSize: 20,
    fontWeight: "900",
    letterSpacing: -0.3
  },
  heroSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "600"
  },
  arrowCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  secondaryRowMobile: {
    flexDirection: "row",
    gap: 10
  },
  secondaryArtCard: {
    width: "100%",
    height: 82,
    borderRadius: RADII.lg,
    borderWidth: 1,
    overflow: "hidden"
  },
  secondaryArtInner: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    gap: 10
  },
  smallIconTile: {
    width: 38,
    height: 38,
    borderRadius: 11,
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
    fontSize: 14,
    fontWeight: "800"
  },
  secondarySub: {
    fontSize: 10,
    fontWeight: "600",
    marginTop: 2
  },
  historySection: {
    marginTop: 4,
    gap: 10
  },
  historySectionCompact: {
    marginTop: 2,
    gap: 6
  },
  historyHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  historyAccentBar: {
    width: 3.5,
    height: 16,
    borderRadius: 2
  },
  historyHeading: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: -0.1
  },
  historyCountBadge: {
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: RADII.pill,
    borderWidth: 1
  },
  historyCountText: {
    fontSize: 10,
    fontWeight: "800"
  },
  historyWrapGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10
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
  historyPoster: {
    width: 46,
    height: 64,
    borderRadius: 8
  },
  historyPosterCompact: {
    width: 38,
    height: 52
  },
  historyPosterTv: {
    width: 66,
    height: 92,
    borderRadius: 9
  },
  historyPosterFallback: {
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
    fontSize: 12,
    fontWeight: "800"
  },
  historyEpisode: {
    fontSize: 10,
    fontWeight: "800"
  },
  historySub: {
    fontSize: 10,
    fontWeight: "600"
  },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
    marginTop: 2
  },
  progressFill: {
    height: "100%",
    borderRadius: 2
  },
  historyModalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(3, 4, 7, 0.84)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20
  },
  historyModalCard: {
    width: "100%",
    maxWidth: 360,
    borderRadius: RADII.lg,
    borderWidth: 1.2,
    padding: 18,
    gap: 10
  },
  historyModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 6
  },
  historyModalPoster: {
    width: 52,
    height: 74,
    borderRadius: 8
  },
  historyModalCopy: {
    flex: 1,
    minWidth: 0,
    gap: 4
  },
  historyModalTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800"
  },
  historyModalPrimaryBtn: {
    height: 46,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center"
  },
  historyModalPrimaryText: {
    fontSize: 14,
    fontWeight: "900"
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
    fontWeight: "800"
  },
  devicesSection: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 13,
    gap: 9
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
  devicesIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  devicesTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "800"
  },
  devicesSubtitle: {
    fontSize: 10,
    marginTop: 1
  },
  devicesMiniBtn: {
    height: 32,
    paddingHorizontal: 11,
    borderRadius: RADII.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1
  },
  devicesMiniBtnText: {
    fontSize: 11,
    fontWeight: "800"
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
    fontWeight: "800"
  },
  peerMeta: {
    color: COLORS.textSecondary,
    fontSize: 10,
    marginTop: 1
  },
  peerDisconnectBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.errorSoft
  }
});
