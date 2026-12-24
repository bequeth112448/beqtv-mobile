import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions
} from "react-native";
import Svg, { Circle, Line, Path, Polygon, Polyline, Rect } from "react-native-svg";
import { AnimatedModalCard } from "../components/AnimatedModalCard";
import { FocusablePressable } from "../components/FocusablePressable";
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
  onResumeHistory: (item: WatchHistoryItem) => void;
  onRemoveHistory: (id: string) => void;
  onSelectSection: (section: HubSection) => void;
};

type HubCardConfig = {
  key: HubSection;
  title: string;
  subtitle: string;
  eyebrow: string;
  isLiveCard?: boolean;
};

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
          <Polyline points="17 2 12 7 7 2" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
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

export function HomeHubScreen({
  isTvLayout,
  channelCount,
  repoCount,
  pluginCount,
  sourceLabel,
  watchHistory,
  onResumeHistory,
  onRemoveHistory,
  onSelectSection
}: HomeHubScreenProps) {
  const theme = useTheme();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const isCompactLandscape = isLandscape && height < 520;
  const hasHistory = watchHistory.length > 0;

  const heroHeight = isTvLayout && !isCompactLandscape
    ? hasHistory
      ? Math.min(168, Math.max(122, Math.floor((height - 235) * 0.6)))
      : Math.min(210, Math.max(145, Math.floor((height - 160) * 0.62)))
    : 148;

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(10)).current;
  const [selectedHistoryItem, setSelectedHistoryItem] =
    useState<WatchHistoryItem | null>(null);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true
      })
    ]).start();
  }, [fadeAnim, slideAnim]);

  const primaryCards: HubCardConfig[] = [
    {
      key: "live",
      title: "Canlı TV",
      subtitle: channelCount > 0 ? `${channelCount} kanal hazır` : "M3U listesi ekle",
      eyebrow: "CANLI YAYIN",
      isLiveCard: true
    },
    {
      key: "discover",
      title: "Film ve Diziler",
      subtitle: pluginCount > 0 ? `${pluginCount} aktif eklenti` : "Eklenti ekle",
      eyebrow: "ARŞİV"
    }
  ];

  const secondaryCards: HubCardConfig[] = [
    {
      key: "plugins",
      title: "Eklentiler ve Repolar",
      subtitle: repoCount > 0 ? `${repoCount} repo • ${pluginCount} kurulu` : "Repo yönet",
      eyebrow: "MODÜLLER"
    },
    {
      key: "settings",
      title: "Ayarlar",
      subtitle: sourceLabel ? `Aktif: ${sourceLabel}` : "Tema ve önbellek",
      eyebrow: "SİSTEM"
    }
  ];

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
                    style={styles.historyModalPoster}
                    resizeMode="cover"
                  />
                ) : (
                  <View
                    style={[
                      styles.historyModalPoster,
                      styles.historyPosterFallback,
                      { backgroundColor: theme.card }
                    ]}
                  >
                    <Text style={[styles.historyPlayGlyph, { color: theme.accent }]}>
                      ▶
                    </Text>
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
                hasTVPreferredFocus
                onPress={() => {
                  const target = selectedHistoryItem;
                  setSelectedHistoryItem(null);
                  onResumeHistory(target);
                }}
                style={[
                  styles.historyModalPrimaryBtn,
                  { backgroundColor: theme.accent }
                ]}
              >
                <Text style={styles.historyModalPrimaryText}>▶  Oynat</Text>
              </FocusablePressable>

              <FocusablePressable
                onPress={() => {
                  const removeId = selectedHistoryItem.id;
                  setSelectedHistoryItem(null);
                  onRemoveHistory(removeId);
                }}
                style={styles.historyModalRemoveBtn}
              >
                <Text style={styles.historyModalRemoveText}>Kaldır</Text>
              </FocusablePressable>
            </>
          )}
        </AnimatedModalCard>
      </View>
    </Modal>
  );

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        isCompactLandscape && styles.contentCompactLandscape,
        isTvLayout && !isCompactLandscape && styles.contentTv
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* Top Brand Header */}
      <View style={[styles.heroHeader, isCompactLandscape && styles.heroHeaderCompact]}>
        <View style={styles.brandRow}>
          <View
            style={[
              styles.brandMark,
              isCompactLandscape && styles.brandMarkCompact,
              { backgroundColor: theme.accent }
            ]}
          >
            <Text style={[styles.brandMarkText, isCompactLandscape && styles.brandMarkTextCompact]}>
              B
            </Text>
          </View>
          <View>
            <Text style={[styles.brandTitle, isCompactLandscape && styles.brandTitleCompact]}>
              BeqTV
            </Text>
            {!isCompactLandscape && (
              <Text style={styles.brandSubtitle}>
                {isTvLayout ? "Android TV Medya Merkezi" : "Yayın ve Medya Merkezi"}
              </Text>
            )}
          </View>
        </View>

        <View style={styles.statusRow}>
          {repoCount > 0 && (
            <View
              style={[
                styles.statusPill,
                { backgroundColor: theme.surfaceElevated, borderColor: COLORS.borderStrong }
              ]}
            >
              <Text style={styles.statusText}>{repoCount} Repo</Text>
            </View>
          )}
          <View
            style={[
              styles.statusPill,
              { backgroundColor: theme.surfaceElevated, borderColor: COLORS.borderStrong }
            ]}
          >
            <View style={[styles.statusDot, { backgroundColor: theme.accent }]} />
            <Text style={styles.statusText}>
              {channelCount > 0 ? `${channelCount} Kanal` : "Hazır"}
            </Text>
          </View>
        </View>
      </View>

      <Animated.View
        style={[
          styles.body,
          isCompactLandscape && styles.bodyCompact,
          { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }
        ]}
      >
        {isCompactLandscape ? (
          /* Mobile Landscape: spacious 2x2 grid with crisp resolution-independent SVG artwork */
          <View style={styles.compactGrid}>
            <View style={styles.compactRow}>
              {primaryCards.map((card, index) => (
                <FocusablePressable
                  key={card.key}
                  hasTVPreferredFocus={index === 0}
                  accessibilityRole="button"
                  onPress={() => onSelectSection(card.key)}
                  focusedStyle={{
                    backgroundColor: theme.active,
                    borderColor: theme.accent
                  }}
                  style={[
                    styles.compactTileWide,
                    {
                      backgroundColor: theme.surfaceElevated,
                      borderColor: card.isLiveCard ? theme.accentBorder : COLORS.borderStrong
                    }
                  ]}
                >
                  <View pointerEvents="none" style={styles.cardBgSvg}>
                    {card.key === "live" ? (
                      <Svg width="100%" height="100%" viewBox="0 0 280 120" preserveAspectRatio="xMaxYMax slice" fill="none">
                        <Path d="M180 112 A76 76 0 0 1 256 36" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" opacity="0.18" />
                        <Path d="M204 112 A52 52 0 0 1 256 60" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" opacity="0.28" />
                        <Path d="M228 112 A28 28 0 0 1 256 84" stroke={theme.accent} strokeWidth="3" strokeLinecap="round" opacity="0.6" />
                        <Circle cx="256" cy="112" r="6" fill={theme.accent} opacity="0.7" />
                      </Svg>
                    ) : (
                      <Svg width="100%" height="100%" viewBox="0 0 280 120" preserveAspectRatio="xMaxYMax slice" fill="none">
                        <Circle cx="242" cy="86" r="48" stroke="#ffffff" strokeWidth="2" opacity="0.18" />
                        <Circle cx="242" cy="86" r="28" stroke="#ffffff" strokeWidth="2" opacity="0.26" />
                        <Circle cx="242" cy="86" r="7" fill={theme.accent} opacity="0.6" />
                      </Svg>
                    )}
                  </View>
                  <View style={styles.compactTileWideInner}>
                    <View
                      style={[
                        styles.compactIconBox,
                        {
                          backgroundColor: card.isLiveCard ? theme.accentSoft : theme.card,
                          borderColor: card.isLiveCard ? theme.accentBorder : COLORS.border
                        }
                      ]}
                    >
                      <HubVectorIcon
                        section={card.key}
                        color={card.isLiveCard ? theme.accent : COLORS.text}
                        size={22}
                      />
                    </View>
                    <View style={styles.compactTileCopy}>
                      <Text numberOfLines={1} style={styles.compactTileTitle}>
                        {card.title}
                      </Text>
                      <Text numberOfLines={1} style={styles.compactTileSub}>
                        {card.subtitle}
                      </Text>
                    </View>
                    <Text style={[styles.smallChevron, { color: theme.accent }]}>›</Text>
                  </View>
                </FocusablePressable>
              ))}
            </View>

            <View style={styles.compactRow}>
              {secondaryCards.map(card => (
                <FocusablePressable
                  key={card.key}
                  accessibilityRole="button"
                  onPress={() => onSelectSection(card.key)}
                  focusedStyle={{
                    backgroundColor: theme.active,
                    borderColor: theme.accent
                  }}
                  style={[
                    styles.compactTileWide,
                    {
                      backgroundColor: theme.surfaceElevated,
                      borderColor: COLORS.borderStrong
                    }
                  ]}
                >
                  <View pointerEvents="none" style={styles.cardBgSvg}>
                    {card.key === "plugins" ? (
                      <Svg width="100%" height="100%" viewBox="0 0 280 120" preserveAspectRatio="xMaxYMax slice" fill="none">
                        <Rect x="196" y="34" width="28" height="28" rx="7" stroke="#ffffff" strokeWidth="1.8" opacity="0.2" />
                        <Rect x="232" y="34" width="28" height="28" rx="7" stroke="#ffffff" strokeWidth="1.8" opacity="0.16" />
                        <Rect x="196" y="70" width="28" height="28" rx="7" stroke="#ffffff" strokeWidth="1.8" opacity="0.16" />
                        <Rect x="232" y="70" width="28" height="28" rx="7" stroke={theme.accent} strokeWidth="2" opacity="0.55" />
                      </Svg>
                    ) : (
                      <Svg width="100%" height="100%" viewBox="0 0 280 120" preserveAspectRatio="xMaxYMax slice" fill="none">
                        <Circle cx="242" cy="82" r="38" stroke="#ffffff" strokeWidth="2" strokeDasharray="6 5" opacity="0.22" />
                        <Circle cx="242" cy="82" r="20" stroke="#ffffff" strokeWidth="1.8" opacity="0.3" />
                        <Circle cx="242" cy="82" r="6" fill={theme.accent} opacity="0.55" />
                      </Svg>
                    )}
                  </View>
                  <View style={styles.compactTileWideInner}>
                    <View
                      style={[
                        styles.compactIconBox,
                        { backgroundColor: theme.card, borderColor: COLORS.border }
                      ]}
                    >
                      <HubVectorIcon
                        section={card.key}
                        color={theme.accent}
                        size={20}
                      />
                    </View>
                    <View style={styles.compactTileCopy}>
                      <Text numberOfLines={1} style={styles.compactTileTitle}>
                        {card.title}
                      </Text>
                      <Text numberOfLines={1} style={styles.compactTileSub}>
                        {card.subtitle}
                      </Text>
                    </View>
                    <Text style={[styles.smallChevron, { color: theme.accent }]}>›</Text>
                  </View>
                </FocusablePressable>
              ))}
            </View>
          </View>
        ) : (
          /* Portrait Mobile & Large TV Layout */
          <>
            <View style={[styles.heroRow, !isLandscape && styles.heroColumnMobile]}>
              {primaryCards.map((card, index) => (
                <FocusablePressable
                  key={card.key}
                  hasTVPreferredFocus={index === 0}
                  accessibilityRole="button"
                  onPress={() => onSelectSection(card.key)}
                  focusedStyle={{
                    backgroundColor: theme.active,
                    borderColor: theme.accent
                  }}
                  style={[
                    styles.heroCard,
                    !isLandscape && styles.heroCardPortrait,
                    {
                      height: isLandscape ? heroHeight : 132,
                      backgroundColor: theme.surfaceElevated,
                      borderColor: card.isLiveCard ? theme.accentBorder : COLORS.borderStrong
                    }
                  ]}
                >
                  <View pointerEvents="none" style={styles.cardBgSvg}>
                    {card.key === "live" ? (
                      <Svg width="100%" height="100%" viewBox="0 0 280 170" preserveAspectRatio="xMaxYMax slice" fill="none">
                        <Path d="M168 158 A86 86 0 0 1 254 72" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" opacity="0.18" />
                        <Path d="M194 158 A60 60 0 0 1 254 98" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" opacity="0.28" />
                        <Path d="M220 158 A34 34 0 0 1 254 124" stroke={theme.accent} strokeWidth="3" strokeLinecap="round" opacity="0.65" />
                        <Circle cx="254" cy="158" r="8" fill={theme.accent} opacity="0.7" />
                      </Svg>
                    ) : (
                      <Svg width="100%" height="100%" viewBox="0 0 280 170" preserveAspectRatio="xMaxYMax slice" fill="none">
                        <Circle cx="232" cy="126" r="56" stroke="#ffffff" strokeWidth="2" opacity="0.18" />
                        <Circle cx="232" cy="126" r="34" stroke="#ffffff" strokeWidth="2" opacity="0.26" />
                        <Circle cx="232" cy="126" r="9" fill={theme.accent} opacity="0.65" />
                      </Svg>
                    )}
                  </View>

                  <View style={styles.heroCardInner}>
                    <View style={styles.heroTopRow}>
                      <View
                        style={[
                          styles.iconTile,
                          {
                            backgroundColor: card.isLiveCard ? theme.accentSoft : theme.card,
                            borderColor: card.isLiveCard ? theme.accentBorder : COLORS.borderStrong
                          }
                        ]}
                      >
                        <HubVectorIcon
                          section={card.key}
                          color={card.isLiveCard ? theme.accent : COLORS.text}
                          size={isTvLayout ? 28 : 24}
                        />
                      </View>
                      <Text style={styles.eyebrowText}>{card.eyebrow}</Text>
                    </View>

                    <View style={styles.heroBottom}>
                      <View style={styles.titleRow}>
                        <Text
                          numberOfLines={1}
                          style={[styles.heroTitle, isTvLayout && styles.heroTitleTv]}
                        >
                          {card.title}
                        </Text>
                        <Text style={[styles.chevron, { color: theme.accent }]}>›</Text>
                      </View>
                      <Text numberOfLines={1} style={styles.heroSubtitle}>
                        {card.subtitle}
                      </Text>
                    </View>
                  </View>
                </FocusablePressable>
              ))}
            </View>

            <View style={[styles.secondaryRow, !isLandscape && styles.secondaryColMobile]}>
              {secondaryCards.map(card => (
                <FocusablePressable
                  key={card.key}
                  accessibilityRole="button"
                  onPress={() => onSelectSection(card.key)}
                  focusedStyle={{
                    backgroundColor: theme.active,
                    borderColor: theme.accent
                  }}
                  style={[
                    styles.secondaryCard,
                    !isLandscape && styles.secondaryCardPortrait,
                    {
                      backgroundColor: theme.surfaceElevated,
                      borderColor: COLORS.borderStrong
                    }
                  ]}
                >
                  <View
                    style={[
                      styles.smallIconTile,
                      { backgroundColor: theme.card, borderColor: COLORS.border }
                    ]}
                  >
                    <HubVectorIcon section={card.key} color={theme.accent} size={20} />
                  </View>
                  <View style={styles.secondaryCopy}>
                    <Text numberOfLines={1} style={styles.secondaryTitle}>
                      {card.title}
                    </Text>
                    <Text numberOfLines={1} style={styles.secondarySub}>
                      {card.subtitle}
                    </Text>
                  </View>
                  <Text style={[styles.smallChevron, { color: theme.accent }]}>›</Text>
                </FocusablePressable>
              ))}
            </View>
          </>
        )}

        {/* Continue Watching Shelf */}
        {hasHistory && (
          <View style={[styles.historySection, isCompactLandscape && styles.historySectionCompact]}>
            <View style={styles.historyHeader}>
              <View style={[styles.historyAccentBar, { backgroundColor: theme.accent }]} />
              <Text style={styles.historyHeading}>Kaldığın Yerden Devam Et</Text>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.historyRow}
            >
              {watchHistory.map(item => {
                const progress = Math.min(
                  1,
                  Math.max(0.03, item.durationSeconds > 0 ? item.positionSeconds / item.durationSeconds : 0)
                );
                return (
                  <View
                    key={item.id}
                    style={[
                      styles.historyCardWrap,
                      isCompactLandscape && styles.historyCardWrapCompact,
                      isTvLayout && !isCompactLandscape && styles.historyCardWrapTv
                    ]}
                  >
                    <FocusablePressable
                      onPress={() => setSelectedHistoryItem(item)}
                      focusedStyle={{
                        backgroundColor: theme.active,
                        borderColor: theme.accent
                      }}
                      style={[
                        styles.historyCard,
                        isCompactLandscape && styles.historyCardCompact,
                        {
                          backgroundColor: theme.surfaceElevated,
                          borderColor: COLORS.borderStrong
                        }
                      ]}
                    >
                      {item.posterUrl ? (
                        <Image
                          source={{ uri: item.posterUrl }}
                          style={[
                            styles.historyPoster,
                            isCompactLandscape && styles.historyPosterCompact
                          ]}
                          resizeMode="cover"
                        />
                      ) : (
                        <View
                          style={[
                            styles.historyPoster,
                            isCompactLandscape && styles.historyPosterCompact,
                            styles.historyPosterFallback,
                            { backgroundColor: theme.card }
                          ]}
                        >
                          <Text style={[styles.historyPlayGlyph, { color: theme.accent }]}>
                            ▶
                          </Text>
                        </View>
                      )}

                      <View style={styles.historyMeta}>
                        <Text numberOfLines={1} style={styles.historyTitle}>
                          {item.showTitle || item.title}
                        </Text>
                        {!!formatEpisodeBadge(item) && (
                          <Text
                            numberOfLines={1}
                            style={[styles.historyEpisode, { color: theme.accent }]}
                          >
                            {formatEpisodeBadge(item)}
                            {item.episodeName &&
                            (typeof item.season === "number" || typeof item.episode === "number")
                              ? ` • ${item.episodeName}`
                              : ""}
                          </Text>
                        )}
                        <Text numberOfLines={1} style={styles.historySub}>
                          {formatRemainingTime(item.positionSeconds, item.durationSeconds)}
                        </Text>
                        <View style={styles.progressTrack}>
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
      </Animated.View>

      {historyActionModal}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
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
    paddingBottom: 16,
    justifyContent: "flex-start"
  },
  contentTv: {
    paddingHorizontal: 42,
    paddingTop: 28,
    paddingBottom: 28,
    justifyContent: "flex-start"
  },
  body: {
    gap: 12
  },
  bodyCompact: {
    gap: 10
  },
  heroHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16
  },
  heroHeaderCompact: {
    marginBottom: 10
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11
  },
  brandMark: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center"
  },
  brandMarkCompact: {
    width: 34,
    height: 34,
    borderRadius: 10
  },
  brandMarkText: {
    color: "#050506",
    fontSize: 21,
    fontWeight: "900"
  },
  brandMarkTextCompact: {
    fontSize: 17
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
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 1
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    borderWidth: 1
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
  compactGrid: {
    gap: 10
  },
  compactRow: {
    flexDirection: "row",
    gap: 10
  },
  compactTileWide: {
    flex: 1,
    height: 92,
    borderRadius: RADII.lg,
    borderWidth: 1,
    overflow: "hidden"
  },
  compactTileWideInner: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    gap: 12
  },
  compactTileCopy: {
    flex: 1,
    minWidth: 0
  },
  compactIconBox: {
    width: 42,
    height: 42,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  compactTileTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800"
  },
  compactTileSub: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 2
  },
  heroRow: {
    flexDirection: "row",
    gap: 12
  },
  heroColumnMobile: {
    flexDirection: "column",
    gap: 10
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
  cardBgSvg: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0
  },
  heroCardInner: {
    flex: 1,
    padding: 15,
    justifyContent: "space-between"
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between"
  },
  iconTile: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  eyebrowText: {
    color: COLORS.muted,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1
  },
  heroBottom: {
    gap: 2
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
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: -0.2
  },
  heroTitleTv: {
    fontSize: 22
  },
  heroSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 11
  },
  chevron: {
    fontSize: 24,
    fontWeight: "600",
    lineHeight: 26
  },
  secondaryRow: {
    flexDirection: "row",
    gap: 12
  },
  secondaryColMobile: {
    flexDirection: "column",
    gap: 10
  },
  secondaryCard: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    padding: 13,
    borderRadius: RADII.lg,
    borderWidth: 1,
    gap: 11
  },
  secondaryCardPortrait: {
    flex: undefined,
    width: "100%"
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
    fontSize: 13,
    fontWeight: "800"
  },
  secondarySub: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 2
  },
  smallChevron: {
    fontSize: 20,
    fontWeight: "600"
  },
  historySection: {
    marginTop: 4,
    gap: 8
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
    width: 3,
    height: 14,
    borderRadius: 2
  },
  historyHeading: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "800"
  },
  historyRow: {
    gap: 10,
    paddingRight: 8
  },
  historyCardWrap: {
    width: 242
  },
  historyCardWrapCompact: {
    width: 222
  },
  historyCardWrapTv: {
    width: 270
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
    width: 44,
    height: 60,
    borderRadius: 7,
    backgroundColor: COLORS.card
  },
  historyPosterCompact: {
    width: 36,
    height: 48
  },
  historyPosterFallback: {
    alignItems: "center",
    justifyContent: "center"
  },
  historyPlayGlyph: {
    fontSize: 15,
    fontWeight: "800"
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
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: "600"
  },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.14)",
    overflow: "hidden",
    marginTop: 1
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
    gap: 12,
    marginBottom: 6
  },
  historyModalPoster: {
    width: 52,
    height: 74,
    borderRadius: 8,
    backgroundColor: COLORS.card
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
    color: COLORS.background,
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
  }
});
