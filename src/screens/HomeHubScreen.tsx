import React, { useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions
} from "react-native";
import Svg, { Circle, Line, Path, Polygon, Polyline, Rect } from "react-native-svg";
import { FocusablePressable } from "../components/FocusablePressable";
import { COLORS, RADII, useTheme } from "../theme";

export type HubSection = "live" | "discover" | "plugins" | "settings";

type HomeHubScreenProps = {
  isTvLayout: boolean;
  channelCount: number;
  repoCount: number;
  pluginCount: number;
  sourceLabel: string;
  onSelectSection: (section: HubSection) => void;
};

type HubCardConfig = {
  key: HubSection;
  title: string;
  subtitle: string;
  eyebrow: string;
  glyph: string;
  isLiveCard?: boolean;
};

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
  onSelectSection
}: HomeHubScreenProps) {
  const theme = useTheme();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height || isTvLayout;
  const landscapeCardHeight = Math.min(220, Math.max(134, height - 134));
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(12)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 320,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 320,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true
      })
    ]).start();
  }, [fadeAnim, slideAnim]);

  const cards: HubCardConfig[] = [
    {
      key: "live",
      title: "Canlı TV",
      subtitle: channelCount > 0 ? `${channelCount} kanal hazır` : "M3U listesi ekle",
      eyebrow: "CANLI YAYIN",
      glyph: "▶",
      isLiveCard: true
    },
    {
      key: "discover",
      title: "Film ve Diziler",
      subtitle: pluginCount > 0 ? `${pluginCount} aktif sağlayıcı` : "CloudStream arşivi",
      eyebrow: "KÜTÜPHANE",
      glyph: "◫"
    },
    {
      key: "plugins",
      title: "Eklentiler",
      subtitle: repoCount > 0 ? `${repoCount} repo • ${pluginCount} eklenti` : "Repo ve sağlayıcılar",
      eyebrow: "MODÜLLER",
      glyph: "⊞"
    },
    {
      key: "settings",
      title: "Ayarlar",
      subtitle: sourceLabel ? `Kaynak: ${sourceLabel}` : "Önbellek, tema ve oynatıcı",
      eyebrow: "SİSTEM",
      glyph: "≡"
    }
  ];

  const innerContent = (
    <>
      <View style={[styles.heroHeader, isLandscape && styles.heroHeaderLandscape]}>
        <View style={styles.brandRow}>
          <View
            style={[
              styles.brandMark,
              isLandscape && styles.brandMarkLandscape,
              { backgroundColor: theme.accent }
            ]}
          >
            <Text style={[styles.brandMarkText, isLandscape && styles.brandMarkTextLandscape]}>
              B
            </Text>
          </View>
          <View>
            <Text style={[styles.brandTitle, isLandscape && styles.brandTitleLandscape]}>
              BeqTV
            </Text>
            <Text style={styles.brandSubtitle}>
              {isTvLayout ? "Android TV Medya Merkezi" : "Yayın ve Medya Merkezi"}
            </Text>
          </View>
        </View>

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

      <Animated.View
        style={[
          styles.grid,
          isLandscape && styles.gridLandscape,
          { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }
        ]}
      >
        {cards.map((card, index) => (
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
              styles.card,
              isLandscape && [styles.cardLandscape, { height: landscapeCardHeight }],
              {
                backgroundColor: theme.surfaceElevated,
                borderColor: COLORS.borderStrong
              }
            ]}
          >
            <View pointerEvents="none" style={styles.cardBgSvg}>
              {card.key === "live" && (
                <Svg width="100%" height="100%" viewBox="0 0 240 160" fill="none">
                  <Path d="M140 140 A70 70 0 0 1 210 70" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" opacity="0.22" />
                  <Path d="M162 140 A48 48 0 0 1 210 92" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" opacity="0.32" />
                  <Path d="M184 140 A26 26 0 0 1 210 114" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" opacity="0.45" />
                  <Circle cx="210" cy="140" r="6" fill={theme.accent} opacity="0.6" />
                </Svg>
              )}
              {card.key === "discover" && (
                <Svg width="100%" height="100%" viewBox="0 0 240 160" fill="none">
                  <Circle cx="198" cy="116" r="46" stroke="#ffffff" strokeWidth="2" opacity="0.22" />
                  <Circle cx="198" cy="116" r="28" stroke="#ffffff" strokeWidth="2" opacity="0.3" />
                  <Circle cx="198" cy="84" r="6" stroke="#ffffff" strokeWidth="1.8" opacity="0.34" />
                  <Circle cx="228" cy="116" r="6" stroke="#ffffff" strokeWidth="1.8" opacity="0.34" />
                  <Circle cx="168" cy="116" r="6" stroke="#ffffff" strokeWidth="1.8" opacity="0.34" />
                  <Circle cx="198" cy="116" r="7" fill={theme.accent} opacity="0.55" />
                </Svg>
              )}
              {card.key === "plugins" && (
                <Svg width="100%" height="100%" viewBox="0 0 240 160" fill="none">
                  <Rect x="138" y="48" width="40" height="40" rx="10" stroke="#ffffff" strokeWidth="2" opacity="0.24" />
                  <Rect x="188" y="48" width="40" height="40" rx="10" stroke="#ffffff" strokeWidth="2" opacity="0.18" />
                  <Rect x="138" y="98" width="40" height="40" rx="10" stroke="#ffffff" strokeWidth="2" opacity="0.18" />
                  <Rect x="188" y="98" width="40" height="40" rx="10" stroke={theme.accent} strokeWidth="2.2" opacity="0.55" />
                  <Circle cx="208" cy="118" r="5" fill={theme.accent} opacity="0.6" />
                </Svg>
              )}
              {card.key === "settings" && (
                <Svg width="100%" height="100%" viewBox="0 0 240 160" fill="none">
                  <Circle cx="195" cy="112" r="44" stroke="#ffffff" strokeWidth="2" strokeDasharray="7 5" opacity="0.26" />
                  <Circle cx="195" cy="112" r="24" stroke="#ffffff" strokeWidth="2" opacity="0.36" />
                  <Circle cx="195" cy="112" r="8" fill={theme.accent} opacity="0.5" />
                </Svg>
              )}
            </View>
            <View pointerEvents="none" style={styles.cardBgScrim} />

            <View style={[styles.cardInner, isLandscape && styles.cardInnerLandscape]}>
              <View style={styles.cardTopRow}>
                <Text style={styles.eyebrowText}>{card.eyebrow}</Text>
              </View>

              <View pointerEvents="none" style={styles.centerLogoWrap}>
                <HubVectorIcon
                  section={card.key}
                  color={card.isLiveCard ? theme.accent : COLORS.text}
                  size={isLandscape ? 56 : 64}
                />
              </View>

              <View style={styles.cardBottom}>
                <View style={styles.titleRow}>
                  <Text
                    numberOfLines={1}
                    style={[styles.cardTitle, isLandscape && styles.cardTitleLandscape]}
                  >
                    {card.title}
                  </Text>
                  <Text style={[styles.chevron, { color: theme.accent }]}>›</Text>
                </View>
                <Text numberOfLines={1} style={styles.cardSubtitle}>
                  {card.subtitle}
                </Text>
              </View>
            </View>
          </FocusablePressable>
        ))}
      </Animated.View>
    </>
  );

  if (isLandscape) {
    return (
      <View style={[styles.landscapeRoot, isTvLayout && styles.landscapeRootTv]}>
        {innerContent}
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 28,
    justifyContent: "center"
  },
  landscapeRoot: {
    flex: 1,
    paddingHorizontal: 22,
    paddingVertical: 14,
    justifyContent: "center"
  },
  landscapeRootTv: {
    paddingHorizontal: 40,
    paddingVertical: 24
  },
  heroHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 22
  },
  heroHeaderLandscape: {
    marginBottom: 14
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
  brandMarkLandscape: {
    width: 48,
    height: 48,
    borderRadius: 14
  },
  brandMarkText: {
    color: "#050506",
    fontSize: 22,
    fontWeight: "900"
  },
  brandMarkTextLandscape: {
    fontSize: 23
  },
  brandTitle: {
    color: COLORS.text,
    fontSize: 23,
    fontWeight: "800",
    letterSpacing: -0.4
  },
  brandTitleLandscape: {
    fontSize: 19
  },
  brandSubtitle: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 1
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
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12
  },
  gridLandscape: {
    flexWrap: "nowrap",
    gap: 12
  },
  card: {
    width: "47.8%",
    minHeight: 164,
    borderRadius: RADII.lg,
    borderWidth: 1,
    overflow: "hidden"
  },
  cardInner: {
    flex: 1,
    padding: 16,
    justifyContent: "space-between"
  },
  cardInnerLandscape: {
    padding: 15
  },
  cardBgImage: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: "100%",
    height: "100%",
    opacity: 0.78
  },
  cardBgSvg: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0
  },
  cardBgScrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(5, 7, 11, 0.22)"
  },
  cardLandscape: {
    flex: 1,
    width: undefined,
    minHeight: 0,
    borderRadius: RADII.lg
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end"
  },
  centerLogoWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    opacity: 0.72
  },
  eyebrowText: {
    color: COLORS.muted,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.1
  },
  cardBottom: {
    marginTop: 14
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6
  },
  cardTitle: {
    flex: 1,
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: -0.2
  },
  cardTitleLandscape: {
    fontSize: 15
  },
  chevron: {
    fontSize: 20,
    fontWeight: "600",
    lineHeight: 22
  },
  cardSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 4
  }
});
