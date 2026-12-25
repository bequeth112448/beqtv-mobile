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
  Line,
  Path,
  Polygon,
  Polyline,
  Rect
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
import { useTvScale } from "../tvScale";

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
};

import { APP_ICON_DATA_URI } from "../assets/appIconData";

const APP_ICON: ImageSourcePropType = { uri: APP_ICON_DATA_URI };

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
          <Rect x="2" y="3" width="20" height="18" rx="2.5" stroke={color} strokeWidth="1.9" />
          <Line x1="7" y1="3" x2="7" y2="21" stroke={color} strokeWidth="1.6" />
          <Line x1="17" y1="3" x2="17" y2="21" stroke={color} strokeWidth="1.6" />
          <Line x1="2" y1="12" x2="22" y2="12" stroke={color} strokeWidth="1.6" />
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

/** Refined minimalist architectural vector background tucked softly at bottom-right. */
function CardVectorArt({
  section,
  accent,
  compact = false
}: {
  section: HubSection;
  accent: string;
  compact?: boolean;
}) {
  return (
    <View pointerEvents="none" style={styles.fillLayer}>
      <Svg
        width="100%"
        height="100%"
        viewBox={compact ? "0 0 180 80" : "0 0 260 170"}
        preserveAspectRatio="xMaxYMax slice"
        fill="none"
      >
        {section === "live" && (
          <>
            <Path
              d="M118 164 A126 126 0 0 1 244 38"
              stroke="#ffffff"
              strokeWidth="1.4"
              strokeLinecap="round"
              opacity="0.09"
            />
            <Path
              d="M148 164 A96 96 0 0 1 244 68"
              stroke="#ffffff"
              strokeWidth="1.4"
              strokeLinecap="round"
              opacity="0.14"
            />
            <Path
              d="M178 164 A66 66 0 0 1 244 98"
              stroke={accent}
              strokeWidth="1.8"
              strokeLinecap="round"
              opacity="0.34"
            />
            <Path
              d="M208 164 A36 36 0 0 1 244 128"
              stroke={accent}
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.52"
            />
            <Circle cx="244" cy="164" r="6" fill={accent} opacity="0.58" />
          </>
        )}

        {section === "discover" && (
          <>
            <Circle cx="212" cy="116" r="76" stroke="#ffffff" strokeWidth="1.4" opacity="0.09" />
            <Circle
              cx="212"
              cy="116"
              r="54"
              stroke="#ffffff"
              strokeWidth="1.4"
              strokeDasharray="6 6"
              opacity="0.15"
            />
            <Circle cx="212" cy="116" r="32" stroke={accent} strokeWidth="1.8" opacity="0.36" />
            <Polygon points="205 103 226 116 205 129" fill={accent} opacity="0.46" />
            <Line x1="126" y1="30" x2="256" y2="30" stroke="#ffffff" strokeWidth="1.2" opacity="0.07" />
            <Rect x="148" y="18" width="12" height="8" rx="1.5" stroke="#ffffff" strokeWidth="1.2" opacity="0.10" />
            <Rect x="174" y="18" width="12" height="8" rx="1.5" stroke="#ffffff" strokeWidth="1.2" opacity="0.10" />
            <Rect x="200" y="18" width="12" height="8" rx="1.5" stroke="#ffffff" strokeWidth="1.2" opacity="0.10" />
            <Rect x="226" y="18" width="12" height="8" rx="1.5" stroke="#ffffff" strokeWidth="1.2" opacity="0.10" />
          </>
        )}

        {section === "plugins" &&
          (compact ? (
            <>
              <Rect x="122" y="12" width="22" height="22" rx="6" stroke="#ffffff" strokeWidth="1.4" opacity="0.11" />
              <Rect x="150" y="12" width="22" height="22" rx="6" stroke={accent} strokeWidth="1.6" opacity="0.38" />
              <Rect x="122" y="40" width="22" height="22" rx="6" stroke="#ffffff" strokeWidth="1.4" opacity="0.08" />
              <Rect x="150" y="40" width="22" height="22" rx="6" stroke="#ffffff" strokeWidth="1.4" opacity="0.14" />
            </>
          ) : (
            <>
              <Rect x="146" y="46" width="44" height="44" rx="11" stroke="#ffffff" strokeWidth="1.4" opacity="0.12" />
              <Rect x="202" y="46" width="44" height="44" rx="11" stroke="#ffffff" strokeWidth="1.4" opacity="0.08" />
              <Rect x="146" y="102" width="44" height="44" rx="11" stroke="#ffffff" strokeWidth="1.4" opacity="0.09" />
              <Rect x="202" y="102" width="44" height="44" rx="11" stroke={accent} strokeWidth="2" opacity="0.44" />
              <Circle cx="224" cy="124" r="5" fill={accent} opacity="0.52" />
              <Line x1="190" y1="68" x2="202" y2="68" stroke="#ffffff" strokeWidth="1.2" opacity="0.10" />
              <Line x1="168" y1="90" x2="168" y2="102" stroke="#ffffff" strokeWidth="1.2" opacity="0.10" />
              <Line x1="224" y1="90" x2="224" y2="102" stroke={accent} strokeWidth="1.4" opacity="0.30" />
              <Line x1="190" y1="124" x2="202" y2="124" stroke={accent} strokeWidth="1.4" opacity="0.30" />
            </>
          ))}

        {section === "settings" &&
          (compact ? (
            <>
              <Circle cx="152" cy="40" r="28" stroke="#ffffff" strokeWidth="1.4" strokeDasharray="4 4" opacity="0.12" />
              <Circle cx="152" cy="40" r="16" stroke="#ffffff" strokeWidth="1.4" opacity="0.14" />
              <Circle cx="152" cy="40" r="5" fill={accent} opacity="0.48" />
            </>
          ) : (
            <>
              <Circle
                cx="210"
                cy="108"
                r="64"
                stroke="#ffffff"
                strokeWidth="1.4"
                strokeDasharray="6 6"
                opacity="0.12"
              />
              <Circle cx="210" cy="108" r="42" stroke="#ffffff" strokeWidth="1.4" opacity="0.16" />
              <Circle cx="210" cy="108" r="18" stroke={accent} strokeWidth="1.8" opacity="0.42" />
              <Circle cx="210" cy="108" r="5" fill={accent} opacity="0.58" />
              <Line x1="146" y1="108" x2="168" y2="108" stroke="#ffffff" strokeWidth="1.4" opacity="0.12" />
              <Line x1="252" y1="108" x2="260" y2="108" stroke="#ffffff" strokeWidth="1.4" opacity="0.12" />
              <Line x1="210" y1="44" x2="210" y2="66" stroke={accent} strokeWidth="1.6" opacity="0.36" />
            </>
          ))}
      </Svg>
    </View>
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
  const tv = useTvScale(isTvMode);

  const hasHistory = watchHistory.length > 0;
  const sidePad = isTvMode ? tv.pad(24, 38) : isCompactLandscape ? 20 : 16;
  const historyCols = isTvMode
    ? width >= 1440
      ? 4
      : width >= 880
        ? 3
        : 2
    : isLandscape
      ? width >= 640
        ? 3
        : 2
      : width >= 720
        ? 3
        : 2;
  const historyGap = isTvMode ? tv.pad(12, 14) : 10;
  const historyCardWidth = Math.max(
    140,
    Math.floor((width - sidePad * 2 - historyGap * (historyCols - 1)) / historyCols)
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
      subtitle: channelCount > 0 ? `${channelCount} kanal` : "Liste ekle"
    },
    {
      key: "discover",
      title: "Film ve Diziler",
      subtitle: pluginCount > 0 ? `${pluginCount} eklenti` : "Eklenti kur"
    }
  ];

  const secondaryCards: HubCardConfig[] = [
    {
      key: "plugins",
      title: "Eklentiler ve Repolar",
      shortTitle: "Eklentiler",
      subtitle: repoCount > 0 ? `${repoCount} repo` : "Repo yönet"
    },
    {
      key: "settings",
      title: "Ayarlar",
      subtitle: sourceLabel ? sourceLabel : "Tema ve sistem"
    }
  ];

  const allCards = [...primaryCards, ...secondaryCards];

  const summaryBits: string[] = [];
  if (channelCount > 0) summaryBits.push(`${channelCount} kanal`);
  if (repoCount > 0) summaryBits.push(`${repoCount} repo`);
  if (pluginCount > 0) summaryBits.push(`${pluginCount} eklenti`);
  const summaryLine =
    summaryBits.length > 0 ? summaryBits.join("  •  ") : "Film, Dizi ve Canlı TV";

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
            isTvMode && { maxWidth: tv.dim(360, 480), padding: tv.pad(18, 24), gap: 14 },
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
                      isTvMode && { width: tv.dim(52, 74), height: tv.dim(74, 106) },
                      { backgroundColor: theme.card }
                    ]}
                    resizeMode="cover"
                  />
                ) : (
                  <View
                    style={[
                      styles.historyModalPoster,
                      isTvMode && { width: tv.dim(52, 74), height: tv.dim(74, 106) },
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
                      isTvMode && { fontSize: tv.font(15, 22) }
                    ]}
                  >
                    {selectedHistoryItem.showTitle || selectedHistoryItem.title}
                  </Text>
                  {!!formatEpisodeBadge(selectedHistoryItem) && (
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.historyEpisode,
                        isTvMode && { fontSize: tv.font(10, 16) },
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
                      isTvMode && { fontSize: tv.font(10, 15) },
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
                  isTvMode && { height: tv.dim(46, 56) },
                  { backgroundColor: theme.accent, flexDirection: "row", gap: 8 }
                ]}
              >
                <PlayIcon size={isTvMode ? 18 : 15} color={theme.onAccent} />
                <Text
                  style={[
                    styles.historyModalPrimaryText,
                    isTvMode && { fontSize: tv.font(14, 18) },
                    { color: theme.onAccent }
                  ]}
                >
                  Oynat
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

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.content,
          { paddingHorizontal: sidePad },
          isCompactLandscape && styles.contentCompactLandscape,
          isTvMode && { paddingTop: tv.pad(22, 30), paddingBottom: tv.pad(28, 36) }
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Minimal Luxury Header */}
        <View
          style={[
            styles.header,
            isCompactLandscape && styles.headerCompact,
            isTvMode && { marginBottom: tv.pad(16, 24) }
          ]}
        >
          <View style={[styles.brandRow, isTvMode && { gap: tv.pad(12, 16) }]}>
            <View
              style={[
                styles.brandIconFrame,
                isCompactLandscape && styles.brandIconFrameCompact,
                isTvMode && {
                  width: tv.dim(44, 58),
                  height: tv.dim(44, 58),
                  borderRadius: tv.dim(12, 16)
                }
              ]}
            >
              <Image source={APP_ICON} style={styles.brandLogoImg} resizeMode="cover" />
            </View>
            <View>
              <Text
                style={[
                  styles.brandTitle,
                  isCompactLandscape && styles.brandTitleCompact,
                  isTvMode && { fontSize: tv.font(21, 29) }
                ]}
              >
                BeqTV
              </Text>
              <Text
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

          {connectedPeer && (
            <View
              style={[
                styles.connectedPill,
                isTvMode && { paddingHorizontal: 16, paddingVertical: 8, gap: 9 },
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.accentBorder
                }
              ]}
            >
              <View
                style={[
                  styles.connectedDot,
                  isTvMode && { width: 9, height: 9, borderRadius: 5 },
                  { backgroundColor: theme.accent }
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

        <Animated.View
          style={[
            styles.body,
            isCompactLandscape && styles.bodyCompact,
            isTvMode && { gap: tv.pad(14, 22) },
            { opacity: fadeAnim }
          ]}
        >
          {isLandscape ? (
            /* Clean Single Horizontal Row (Landscape Mobile & Android TV) */
            <View style={[styles.singleLandscapeRow, isTvMode && { gap: tv.pad(10, 16) }]}>
              {allCards.map((card, index) => (
                <FocusablePressable
                  key={card.key}
                  hasTVPreferredFocus={isTvMode && index === 0}
                  accessibilityRole="button"
                  containerStyle={{ flex: 1 }}
                  onPress={() => onSelectSection(card.key)}
                  focusedStyle={{
                    borderColor: theme.accent
                  }}
                  style={[
                    styles.landscapeRowCard,
                    {
                      height: isCompactLandscape ? 116 : tv.dim(150, 200),
                      backgroundColor: theme.surfaceElevated,
                      borderColor: theme.borderTint
                    }
                  ]}
                >
                  <CardVectorArt section={card.key} accent={theme.accent} />

                  <View
                    style={[
                      styles.landscapeRowInner,
                      isTvMode && { padding: tv.pad(14, 22) }
                    ]}
                  >
                    <HubVectorIcon
                      section={card.key}
                      color={theme.accent}
                      size={isCompactLandscape ? 22 : tv.dim(24, 34)}
                    />
                    <View style={styles.cardCopy}>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.landscapeRowTitle,
                          isTvMode && { fontSize: tv.font(15, 24) }
                        ]}
                      >
                        {card.shortTitle || card.title}
                      </Text>
                      {!isCompactLandscape && (
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.cardSubtitle,
                            isTvMode && { fontSize: tv.font(11, 16) },
                            { color: theme.textMuted }
                          ]}
                        >
                          {card.subtitle}
                        </Text>
                      )}
                    </View>
                  </View>
                </FocusablePressable>
              ))}
            </View>
          ) : (
            /* Clean Portrait Mobile Layout */
            <>
              <View style={styles.heroColumnMobile}>
                {primaryCards.map((card, index) => (
                  <FocusablePressable
                    key={card.key}
                    hasTVPreferredFocus={isTvMode && index === 0}
                    accessibilityRole="button"
                    onPress={() => onSelectSection(card.key)}
                    focusedStyle={{ borderColor: theme.accent }}
                    style={[
                      styles.heroCard,
                      styles.heroCardPortrait,
                      {
                        height: 132,
                        backgroundColor: theme.surfaceElevated,
                        borderColor: theme.borderTint
                      }
                    ]}
                  >
                    <CardVectorArt section={card.key} accent={theme.accent} />

                    <View style={styles.heroCardInner}>
                      <HubVectorIcon section={card.key} color={theme.accent} size={24} />
                      <View style={styles.heroBottomRow}>
                        <View style={styles.cardCopy}>
                          <Text numberOfLines={1} style={styles.heroTitle}>
                            {card.title}
                          </Text>
                          <Text
                            numberOfLines={1}
                            style={[styles.heroSubtitle, { color: theme.textMuted }]}
                          >
                            {card.subtitle}
                          </Text>
                        </View>
                        <ChevronRightIcon size={18} color={theme.accent} />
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
                    focusedStyle={{ borderColor: theme.accent }}
                    style={[
                      styles.secondaryCard,
                      {
                        backgroundColor: theme.surfaceElevated,
                        borderColor: theme.borderTint
                      }
                    ]}
                  >
                    <CardVectorArt section={card.key} accent={theme.accent} compact />
                    <HubVectorIcon section={card.key} color={theme.accent} size={20} />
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
                  </FocusablePressable>
                ))}
              </View>
            </>
          )}

          {/* Continue Watching Responsive Multi-Row Grid */}
          {hasHistory && (
            <View
              style={[
                styles.historySection,
                isCompactLandscape && styles.historySectionCompact,
                isTvMode && { gap: tv.pad(10, 14) }
              ]}
            >
              <Text
                style={[
                  styles.historyHeading,
                  isTvMode && { fontSize: tv.font(13, 21) }
                ]}
              >
                Kaldığın Yerden Devam Et
              </Text>

              <View style={[styles.historyWrapGrid, { gap: historyGap }]}>
                {watchHistory.map(item => {
                  const progress = Math.min(
                    1,
                    Math.max(
                      0.04,
                      item.durationSeconds > 0 ? item.positionSeconds / item.durationSeconds : 0
                    )
                  );
                  return (
                    <View key={item.id} style={{ width: historyCardWidth }}>
                      <FocusablePressable
                        disableFocusScale
                        onPress={() => setSelectedHistoryItem(item)}
                        focusedStyle={{
                          borderColor: theme.accent
                        }}
                        style={[
                          styles.historyCard,
                          isCompactLandscape && styles.historyCardCompact,
                          isTvMode && {
                            padding: tv.pad(8, 10),
                            paddingRight: tv.pad(12, 14),
                            gap: tv.pad(10, 12)
                          },
                          {
                            backgroundColor: theme.surfaceElevated,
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
                              isTvMode && {
                                width: tv.dim(46, 58),
                                height: tv.dim(64, 84),
                                borderRadius: 8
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
                                width: tv.dim(46, 58),
                                height: tv.dim(64, 84),
                                borderRadius: 8
                              },
                              styles.historyPosterFallback,
                              { backgroundColor: theme.card }
                            ]}
                          >
                            <PlayIcon size={isTvMode ? 22 : 16} color={COLORS.textSecondary} />
                          </View>
                        )}

                        <View style={styles.historyMeta}>
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.historyTitle,
                              isTvMode && { fontSize: tv.font(12, 17) }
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
                              (typeof item.season === "number" || typeof item.episode === "number")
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
                          <View style={[styles.progressTrack, isTvMode && { height: 5 }]}>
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

          {/* Same-Network Devices (phone only — hidden on Android TV layout) */}
          {remoteSupported && !isTvMode && (
            <View
              style={[
                styles.devicesSection,
                isTvMode && {
                  padding: tv.pad(13, 20),
                  gap: tv.pad(9, 13)
                },
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.borderTint
                }
              ]}
            >
              <View style={styles.devicesHeader}>
                <View style={[styles.devicesTitleRow, isTvMode && { gap: tv.pad(10, 14) }]}>
                  <View
                    style={[
                      styles.devicesIconBadge,
                      isTvMode && {
                        width: tv.dim(34, 48),
                        height: tv.dim(34, 48),
                        borderRadius: tv.dim(10, 14)
                      },
                      { backgroundColor: theme.card }
                    ]}
                  >
                    <WifiIcon
                      size={isTvMode ? tv.dim(15, 22) : 15}
                      color={theme.accent}
                    />
                  </View>
                  <View style={{ minWidth: 0, flex: 1 }}>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.devicesTitle,
                        isTvMode && { fontSize: tv.font(13, 20) }
                      ]}
                    >
                      Yakındaki Cihazlar
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.devicesSubtitle,
                        isTvMode && { fontSize: tv.font(10, 15), marginTop: 2 },
                        { color: theme.textMuted }
                      ]}
                    >
                      {remotePeers.length > 0 || connectedPeer
                        ? "Uzaktan kontrol etmek için bir cihaz seç"
                        : "Aynı Wi-Fi'daki açık BeqTV cihazları burada görünür"}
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
                      isTvMode && {
                        height: tv.dim(32, 44),
                        paddingHorizontal: tv.pad(11, 18),
                        gap: 8
                      },
                      {
                        backgroundColor: theme.surfaceElevated,
                        borderColor: theme.borderTint
                      }
                    ]}
                  >
                    <RefreshIcon size={isTvMode ? tv.dim(13, 18) : 13} color={theme.accent} />
                    <Text
                      style={[
                        styles.devicesMiniBtnText,
                        isTvMode && { fontSize: tv.font(11, 16) }
                      ]}
                    >
                      Tara
                    </Text>
                  </FocusablePressable>
                )}
              </View>

              {connectedPeer && (
                <View
                  style={[
                    styles.peerRow,
                    isTvMode && { padding: tv.pad(10, 15), gap: tv.pad(10, 14) },
                    {
                      backgroundColor: theme.active,
                      borderColor: theme.accentBorder
                    }
                  ]}
                >
                  <View
                    style={[
                      styles.peerIconWrap,
                      isTvMode && {
                        width: tv.dim(36, 48),
                        height: tv.dim(36, 48),
                        borderRadius: tv.dim(10, 13)
                      },
                      { backgroundColor: theme.accentSoft }
                    ]}
                  >
                    {connectedPeer.deviceType === "tv" ? (
                      <TvIcon size={isTvMode ? tv.dim(18, 24) : 18} color={theme.accent} />
                    ) : (
                      <PhoneDeviceIcon size={isTvMode ? tv.dim(18, 24) : 18} color={theme.accent} />
                    )}
                  </View>
                  <View style={styles.peerCopy}>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.peerName,
                        isTvMode && { fontSize: tv.font(13, 19) },
                        { color: theme.accent }
                      ]}
                    >
                      {connectedPeer.name}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.peerMeta,
                        isTvMode && { fontSize: tv.font(10, 15) }
                      ]}
                    >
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
                      style={[
                        styles.peerDisconnectBtn,
                        isTvMode && { width: tv.dim(32, 44), height: tv.dim(32, 44) }
                      ]}
                    >
                      <UnlinkIcon size={isTvMode ? 19 : 14} color={COLORS.error} />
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
                      isTvMode && { padding: tv.pad(10, 15), gap: tv.pad(10, 14) },
                      {
                        backgroundColor: theme.surfaceElevated,
                        borderColor: theme.borderTint
                      }
                    ]}
                  >
                    <View
                      style={[
                        styles.peerIconWrap,
                        isTvMode && {
                          width: tv.dim(36, 48),
                          height: tv.dim(36, 48),
                          borderRadius: tv.dim(10, 13)
                        },
                        { backgroundColor: theme.card }
                      ]}
                    >
                      {peer.deviceType === "tv" ? (
                        <TvIcon size={isTvMode ? tv.dim(18, 24) : 18} color={COLORS.text} />
                      ) : (
                        <PhoneDeviceIcon
                          size={isTvMode ? tv.dim(18, 24) : 18}
                          color={COLORS.textSecondary}
                        />
                      )}
                    </View>
                    <View style={styles.peerCopy}>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.peerName,
                          isTvMode && { fontSize: tv.font(13, 19) }
                        ]}
                      >
                        {peer.name}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.peerMeta,
                          isTvMode && { fontSize: tv.font(10, 15) }
                        ]}
                      >
                        {peer.nowPlaying ? `Oynatılıyor: ${peer.nowPlaying}` : "Bağlan"}
                      </Text>
                    </View>
                    <ChevronRightIcon size={isTvMode ? 22 : 16} color={COLORS.textSecondary} />
                  </FocusablePressable>
                ))}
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
    paddingTop: 20,
    paddingBottom: 28,
    justifyContent: "flex-start"
  },
  contentCompactLandscape: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16
  },
  body: {
    gap: 14
  },
  bodyCompact: {
    gap: 10
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
    gap: 12
  },
  headerCompact: {
    marginBottom: 10
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  brandIconFrame: {
    width: 44,
    height: 44,
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
    backgroundColor: "#0a0c10"
  },
  brandIconFrameCompact: {
    width: 34,
    height: 34,
    borderRadius: 9
  },
  brandLogoImg: {
    width: "100%",
    height: "100%"
  },
  brandTitle: {
    color: COLORS.text,
    fontSize: 21,
    fontWeight: "800",
    letterSpacing: -0.4
  },
  brandTitleCompact: {
    fontSize: 18
  },
  brandSubtitle: {
    fontSize: 11,
    fontWeight: "500",
    marginTop: 1
  },
  brandSubtitleCompact: {
    fontSize: 10,
    marginTop: 0
  },
  connectedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    borderWidth: 1,
    maxWidth: 240
  },
  connectedDot: {
    width: 6,
    height: 6,
    borderRadius: 3
  },
  connectedText: {
    color: COLORS.text,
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
    borderWidth: 1,
    overflow: "hidden"
  },
  landscapeRowInner: {
    flex: 1,
    padding: 15,
    justifyContent: "space-between",
    alignItems: "flex-start"
  },
  cardCopy: {
    gap: 2,
    flexShrink: 1
  },
  landscapeRowTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: -0.2
  },
  cardSubtitle: {
    fontSize: 11,
    fontWeight: "500"
  },
  heroColumnMobile: {
    flexDirection: "column",
    gap: 10
  },
  heroCard: {
    flex: 1,
    borderRadius: RADII.lg,
    borderWidth: 1,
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
  heroBottomRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 10
  },
  heroTitle: {
    color: COLORS.text,
    fontSize: 19,
    fontWeight: "800",
    letterSpacing: -0.3
  },
  heroSubtitle: {
    fontSize: 12,
    fontWeight: "500"
  },
  secondaryRowMobile: {
    flexDirection: "row",
    gap: 10
  },
  secondaryCard: {
    width: "100%",
    height: 68,
    paddingHorizontal: 14,
    borderRadius: RADII.lg,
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
    fontWeight: "700"
  },
  secondarySub: {
    fontSize: 11,
    fontWeight: "500",
    marginTop: 1
  },
  historySection: {
    marginTop: 4,
    gap: 10
  },
  historySectionCompact: {
    marginTop: 2,
    gap: 6
  },
  historyHeading: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: -0.1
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
    borderRadius: 7
  },
  historyPosterCompact: {
    width: 38,
    height: 52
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
    fontWeight: "700"
  },
  historyEpisode: {
    fontSize: 10,
    fontWeight: "700"
  },
  historySub: {
    fontSize: 10,
    fontWeight: "500"
  },
  progressTrack: {
    height: 3.5,
    borderRadius: 2,
    backgroundColor: "rgba(255, 255, 255, 0.12)",
    overflow: "hidden",
    marginTop: 3
  },
  progressFill: {
    height: "100%",
    borderRadius: 2
  },
  historyModalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.78)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20
  },
  historyModalCard: {
    width: "100%",
    maxWidth: 360,
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 18,
    gap: 10
  },
  historyModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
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
    alignItems: "center",
    justifyContent: "center"
  },
  devicesTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700"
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
    color: COLORS.text,
    fontSize: 11,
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
