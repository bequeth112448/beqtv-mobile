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
  const isLandscape = width > height || isTvLayout;
  const hasHistory = watchHistory.length > 0;
  const heroHeight = isLandscape
    ? hasHistory
      ? Math.min(148, Math.max(110, Math.floor((height - 230) * 0.62)))
      : Math.min(200, Math.max(134, Math.floor((height - 150) * 0.62)))
    : 158;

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
      subtitle: channelCount > 0 ? `${channelCount} kanal yayına hazır` : "M3U listesi bekleniyor",
      eyebrow: "CANLI YAYIN",
      isLiveCard: true
    },
    {
      key: "discover",
      title: "Film ve Diziler",
      subtitle: pluginCount > 0 ? `${pluginCount} aktif eklenti ile keşfet` : "Önce eklenti ekle",
      eyebrow: "ARŞİV & SİNEMA"
    }
  ];

  const secondaryCards: HubCardConfig[] = [
    {
      key: "plugins",
      title: "Eklentiler ve Repolar",
      subtitle: repoCount > 0 ? `${repoCount} repo • ${pluginCount} kurulu` : "Repo ve eklenti yönet",
      eyebrow: "MODÜLLER"
    },
    {
      key: "settings",
      title: "Ayarlar",
      subtitle: sourceLabel ? `Aktif: ${sourceLabel}` : "Tema, önbellek ve listeler",
      eyebrow: "SİSTEM"
    }
  ];

  const innerContent = (
    <>
      {/* Top Brand Header */}
      <View style={[styles.heroHeader, isLandscape && styles.heroHeaderLandscape]}>
        <View style={styles.brandRow}>
          <View style={[styles.brandMark, { backgroundColor: theme.accent }]}>
            <Text style={styles.brandMarkText}>B</Text>
          </View>
          <View>
            <Text style={styles.brandTitle}>BeqTV</Text>
            <Text style={styles.brandSubtitle}>
              {isTvLayout ? "Android TV Medya Merkezi" : "Yayın ve Medya Merkezi"}
            </Text>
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
          { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }
        ]}
      >
        {/* Row 1: Featured Hero Cards (Canlı TV & Film ve Diziler) */}
        <View style={styles.heroRow}>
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
                {
                  height: heroHeight,
                  backgroundColor: theme.surfaceElevated,
                  borderColor: card.isLiveCard ? theme.accentBorder : COLORS.borderStrong
                }
              ]}
            >
              <View pointerEvents="none" style={styles.cardBgSvg}>
                {card.key === "live" ? (
                  <Svg width="100%" height="100%" viewBox="0 0 280 170" fill="none">
                    <Path d="M168 158 A86 86 0 0 1 254 72" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" opacity="0.18" />
                    <Path d="M194 158 A60 60 0 0 1 254 98" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" opacity="0.28" />
                    <Path d="M220 158 A34 34 0 0 1 254 124" stroke={theme.accent} strokeWidth="3" strokeLinecap="round" opacity="0.65" />
                    <Circle cx="254" cy="158" r="8" fill={theme.accent} opacity="0.7" />
                  </Svg>
                ) : (
                  <Svg width="100%" height="100%" viewBox="0 0 280 170" fill="none">
                    <Circle cx="232" cy="126" r="56" stroke="#ffffff" strokeWidth="2" opacity="0.18" />
                    <Circle cx="232" cy="126" r="34" stroke="#ffffff" strokeWidth="2" opacity="0.26" />
                    <Circle cx="232" cy="86" r="7" stroke="#ffffff" strokeWidth="1.8" opacity="0.3" />
                    <Circle cx="268" cy="126" r="7" stroke="#ffffff" strokeWidth="1.8" opacity="0.3" />
                    <Circle cx="196" cy="126" r="7" stroke="#ffffff" strokeWidth="1.8" opacity="0.3" />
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

        {/* Row 2: Compact Secondary Tiles (Eklentiler ve Repolar & Ayarlar) */}
        <View style={styles.secondaryRow}>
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
                isLandscape && styles.secondaryCardLandscape,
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

        {/* Row 3: Continue Watching Shelf (Non-live only) */}
        {hasHistory && (
          <View style={styles.historySection}>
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
                      isTvLayout && styles.historyCardWrapTv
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
                        {
                          backgroundColor: theme.surfaceElevated,
                          borderColor: COLORS.borderStrong
                        }
                      ]}
                    >
                      {item.posterUrl ? (
                        <Image
                          source={{ uri: item.posterUrl }}
                          style={styles.historyPoster}
                          resizeMode="cover"
                        />
                      ) : (
                        <View
                          style={[
                            styles.historyPoster,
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
    </>
  );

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
        <View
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
        </View>
      </View>
    </Modal>
  );

  if (isLandscape) {
    return (
      <View style={[styles.landscapeRoot, isTvLayout && styles.landscapeRootTv]}>
        {innerContent}
        {historyActionModal}
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {innerContent}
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
    paddingBottom: 32,
    justifyContent: "center"
  },
  landscapeRoot: {
    flex: 1,
    paddingHorizontal: 24,
    paddingVertical: 14,
    justifyContent: "center"
  },
  landscapeRootTv: {
    paddingHorizontal: 44,
    paddingVertical: 24
  },
  body: {
    gap: 12
  },
  heroHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18
  },
  heroHeaderLandscape: {
    marginBottom: 12
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  brandMark: {
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center"
  },
  brandMarkText: {
    color: "#050506",
    fontSize: 22,
    fontWeight: "900"
  },
  brandTitle: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.4
  },
  brandSubtitle: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 1
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 6,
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
  heroRow: {
    flexDirection: "row",
    gap: 12
  },
  heroCard: {
    flex: 1,
    borderRadius: RADII.lg,
    borderWidth: 1.2,
    overflow: "hidden"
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
  eyebrowText: {
    color: COLORS.muted,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1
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
  secondaryCard: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    padding: 13,
    borderRadius: RADII.lg,
    borderWidth: 1,
    gap: 11
  },
  secondaryCardLandscape: {
    paddingVertical: 14,
    paddingHorizontal: 16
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
    fontSize: 13,
    fontWeight: "800"
  },
  historyRow: {
    gap: 10,
    paddingRight: 8
  },
  historyCardWrap: {
    width: 246,
    position: "relative"
  },
  historyCardWrapTv: {
    width: 272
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
  historyPoster: {
    width: 44,
    height: 60,
    borderRadius: 7,
    backgroundColor: COLORS.card
  },
  historyPosterFallback: {
    alignItems: "center",
    justifyContent: "center"
  },
  historyPlayGlyph: {
    fontSize: 16,
    fontWeight: "800"
  },
  historyMeta: {
    flex: 1,
    minWidth: 0,
    gap: 4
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
    marginTop: 2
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
