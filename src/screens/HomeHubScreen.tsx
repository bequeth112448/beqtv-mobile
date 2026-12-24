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
  TextInput,
  View,
  useWindowDimensions
} from "react-native";
import Svg, { Circle, Line, Path, Polygon, Polyline, Rect } from "react-native-svg";
import { AnimatedModalCard } from "../components/AnimatedModalCard";
import { FocusablePressable } from "../components/FocusablePressable";
import {
  CastIcon,
  ChevronRightIcon,
  CloseIcon,
  PhoneDeviceIcon,
  PlayIcon,
  RefreshIcon,
  TvIcon,
  UnlinkIcon,
  WifiIcon
} from "../components/PlayerIcons";
import type { LocalDeviceInfo, RemotePeer } from "../remote/remoteBridge";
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
  localDevice?: LocalDeviceInfo | null;
  remotePeers?: RemotePeer[];
  connectedPeer?: RemotePeer | null;
  remoteSupported?: boolean;
  onRefreshPeers?: () => void;
  onConnectPeer?: (peer: RemotePeer) => void;
  onConnectManualIp?: (hostPort: string) => Promise<string | null>;
  onDisconnectPeer?: () => void;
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
  localDevice = null,
  remotePeers = [],
  connectedPeer = null,
  remoteSupported = false,
  onRefreshPeers,
  onConnectPeer,
  onConnectManualIp,
  onDisconnectPeer,
  onResumeHistory,
  onRemoveHistory,
  onSelectSection
}: HomeHubScreenProps) {
  const theme = useTheme();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const isCompactLandscape = isLandscape && height < 520;
  const hasHistory = watchHistory.length > 0;
  const historyCols = isTvLayout && !isCompactLandscape ? 4 : isLandscape ? 3 : 2;
  const historyGap = 10;
  const sidePad = isTvLayout && !isCompactLandscape ? 38 : isCompactLandscape ? 20 : 16;
  const historyCardWidth = Math.max(
    140,
    Math.floor((width - sidePad * 2 - historyGap * (historyCols - 1)) / historyCols)
  );

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(10)).current;
  const [selectedHistoryItem, setSelectedHistoryItem] =
    useState<WatchHistoryItem | null>(null);
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [manualIpText, setManualIpText] = useState("");
  const [manualError, setManualError] = useState("");
  const [manualBusy, setManualBusy] = useState(false);

  async function handleManualConnect() {
    if (!onConnectManualIp || !manualIpText.trim() || manualBusy) return;
    setManualBusy(true);
    setManualError("");
    try {
      const err = await onConnectManualIp(manualIpText.trim());
      if (err) {
        setManualError(err);
      } else {
        setManualModalOpen(false);
        setManualIpText("");
      }
    } finally {
      setManualBusy(false);
    }
  }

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
                <PlayIcon size={15} color={COLORS.background} />
                <Text style={styles.historyModalPrimaryText}>Oynat</Text>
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
            <Text style={[styles.brandSubtitle, isCompactLandscape && styles.brandSubtitleCompact]}>
              Ücretsiz Film, Dizi ve Canlı TV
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
          isCompactLandscape && styles.bodyCompact,
          { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }
        ]}
      >
        {isLandscape ? (
          /* Single Horizontal Row for ALL 4 cards in Landscape (Mobile & TV) */
          <View style={styles.singleLandscapeRow}>
            {[...primaryCards, ...secondaryCards].map((card, index) => (
              <FocusablePressable
                key={card.key}
                hasTVPreferredFocus={index === 0}
                accessibilityRole="button"
                containerStyle={{ flex: 1 }}
                onPress={() => onSelectSection(card.key)}
                focusedStyle={{
                  backgroundColor: theme.active
                }}
                style={[
                  styles.landscapeRowCard,
                  {
                    height: isCompactLandscape ? 114 : 148,
                    backgroundColor: theme.surfaceElevated,
                    borderColor: card.isLiveCard ? theme.accentBorder : COLORS.borderStrong
                  }
                ]}
              >
                <View pointerEvents="none" style={styles.cardBgSvg}>
                  {card.key === "live" && (
                    <Svg width="100%" height="100%" viewBox="0 0 220 140" preserveAspectRatio="xMaxYMax slice" fill="none">
                      <Path d="M126 132 A78 78 0 0 1 204 54" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" opacity="0.18" />
                      <Path d="M150 132 A54 54 0 0 1 204 78" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" opacity="0.28" />
                      <Path d="M174 132 A30 30 0 0 1 204 102" stroke={theme.accent} strokeWidth="3" strokeLinecap="round" opacity="0.62" />
                      <Circle cx="204" cy="132" r="6" fill={theme.accent} opacity="0.7" />
                    </Svg>
                  )}
                  {card.key === "discover" && (
                    <Svg width="100%" height="100%" viewBox="0 0 220 140" preserveAspectRatio="xMaxYMax slice" fill="none">
                      <Circle cx="182" cy="100" r="50" stroke="#ffffff" strokeWidth="2" opacity="0.18" />
                      <Circle cx="182" cy="100" r="30" stroke="#ffffff" strokeWidth="2" opacity="0.26" />
                      <Circle cx="182" cy="100" r="7" fill={theme.accent} opacity="0.62" />
                    </Svg>
                  )}
                  {card.key === "plugins" && (
                    <Svg width="100%" height="100%" viewBox="0 0 220 140" preserveAspectRatio="xMaxYMax slice" fill="none">
                      <Rect x="132" y="42" width="32" height="32" rx="8" stroke="#ffffff" strokeWidth="1.8" opacity="0.2" />
                      <Rect x="172" y="42" width="32" height="32" rx="8" stroke="#ffffff" strokeWidth="1.8" opacity="0.16" />
                      <Rect x="132" y="82" width="32" height="32" rx="8" stroke="#ffffff" strokeWidth="1.8" opacity="0.16" />
                      <Rect x="172" y="82" width="32" height="32" rx="8" stroke={theme.accent} strokeWidth="2" opacity="0.58" />
                    </Svg>
                  )}
                  {card.key === "settings" && (
                    <Svg width="100%" height="100%" viewBox="0 0 220 140" preserveAspectRatio="xMaxYMax slice" fill="none">
                      <Circle cx="182" cy="96" r="42" stroke="#ffffff" strokeWidth="2" strokeDasharray="6 5" opacity="0.22" />
                      <Circle cx="182" cy="96" r="22" stroke="#ffffff" strokeWidth="1.8" opacity="0.3" />
                      <Circle cx="182" cy="96" r="6" fill={theme.accent} opacity="0.58" />
                    </Svg>
                  )}
                </View>

                <View style={styles.landscapeRowInner}>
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
                      size={isCompactLandscape ? 22 : 26}
                    />
                  </View>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.landscapeRowTitle,
                      !isCompactLandscape && styles.landscapeRowTitleTv
                    ]}
                  >
                    {card.key === "plugins" ? "Eklentiler" : card.title}
                  </Text>
                </View>
              </FocusablePressable>
            ))}
          </View>
        ) : (
          /* Portrait Mobile Layout */
          <>
            <View style={styles.heroColumnMobile}>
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
                    styles.heroCardPortrait,
                    {
                      height: 128,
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
                          size={24}
                        />
                      </View>
                      <Text style={styles.eyebrowText}>{card.eyebrow}</Text>
                    </View>

                    <View style={styles.heroBottom}>
                      <View style={styles.titleRow}>
                        <Text numberOfLines={1} style={styles.heroTitle}>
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

            <View style={styles.secondaryColMobile}>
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
                    styles.secondaryCardPortrait,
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

        {/* Same-Network Devices (Phone <-> Android TV Companion) */}
        {(remotePeers.length > 0 || connectedPeer || onConnectManualIp) && (
          <View style={[styles.devicesSection, { backgroundColor: theme.surfaceElevated }]}>
            <View style={styles.devicesHeader}>
              <View style={styles.devicesTitleRow}>
                <View style={[styles.devicesIconBadge, { backgroundColor: theme.accentSoft }]}>
                  <WifiIcon size={14} color={theme.accent} />
                </View>
                <View style={{ minWidth: 0, flex: 1 }}>
                  <Text numberOfLines={1} style={styles.devicesTitle}>
                    Aynı Ağdaki Cihazlar
                  </Text>
                  <Text numberOfLines={1} style={styles.devicesSubtitle}>
                    {localDevice?.ip
                      ? `Bu cihaz: ${localDevice.ip}:${localDevice.port}`
                      : remoteSupported
                        ? "Aynı Wi-Fi'daki BeqTV cihazları otomatik görünür"
                        : "IP girerek TV'ye doğrudan bağlanabilirsin"}
                  </Text>
                </View>
              </View>

              <View style={styles.devicesHeaderBtns}>
                {onRefreshPeers && remoteSupported && (
                  <FocusablePressable
                    disableFocusScale
                    accessibilityLabel="Ağdaki cihazları tara"
                    onPress={onRefreshPeers}
                    style={[styles.devicesMiniBtn, { backgroundColor: theme.card }]}
                  >
                    <RefreshIcon size={13} color={theme.accent} />
                    <Text style={[styles.devicesMiniBtnText, { color: theme.accent }]}>
                      Tara
                    </Text>
                  </FocusablePressable>
                )}
                {onConnectManualIp && (
                  <FocusablePressable
                    disableFocusScale
                    accessibilityLabel="IP adresi ile bağlan"
                    onPress={() => {
                      setManualError("");
                      setManualModalOpen(true);
                    }}
                    style={[styles.devicesMiniBtn, { backgroundColor: theme.card }]}
                  >
                    <CastIcon size={13} color={COLORS.text} />
                    <Text style={styles.devicesMiniBtnText}>IP</Text>
                  </FocusablePressable>
                )}
              </View>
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
                    <TvIcon size={17} color={theme.accent} />
                  ) : (
                    <PhoneDeviceIcon size={17} color={theme.accent} />
                  )}
                </View>
                <View style={styles.peerCopy}>
                  <Text numberOfLines={1} style={[styles.peerName, { color: theme.accent }]}>
                    {connectedPeer.name} • Bağlı
                  </Text>
                  <Text numberOfLines={1} style={styles.peerMeta}>
                    {connectedPeer.nowPlaying
                      ? `Oynatılıyor: ${connectedPeer.nowPlaying}`
                      : `${connectedPeer.ip}:${connectedPeer.port}`}
                  </Text>
                </View>
                {onDisconnectPeer && (
                  <FocusablePressable
                    disableFocusScale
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
                  style={[styles.peerRow, { backgroundColor: theme.card }]}
                >
                  <View style={[styles.peerIconWrap, { backgroundColor: theme.surface }]}>
                    {peer.deviceType === "tv" ? (
                      <TvIcon size={17} color={theme.accent} />
                    ) : (
                      <PhoneDeviceIcon size={17} color={COLORS.textSecondary} />
                    )}
                  </View>
                  <View style={styles.peerCopy}>
                    <Text numberOfLines={1} style={styles.peerName}>
                      {peer.name}
                    </Text>
                    <Text numberOfLines={1} style={styles.peerMeta}>
                      {peer.nowPlaying
                        ? `Oynatılıyor: ${peer.nowPlaying}`
                        : `${peer.ip}:${peer.port} • Bağlanmak için dokun`}
                    </Text>
                  </View>
                  <ChevronRightIcon size={16} color={theme.accent} />
                </FocusablePressable>
              ))}
          </View>
        )}

        {/* Continue Watching Responsive Multi-Row Grid (fills remaining space!) */}
        {hasHistory && (
          <View style={[styles.historySection, isCompactLandscape && styles.historySectionCompact]}>
            <View style={styles.historyHeader}>
              <View style={[styles.historyAccentBar, { backgroundColor: theme.accent }]} />
              <Text style={styles.historyHeading}>Kaldığın Yerden Devam Et</Text>
            </View>

            <View style={styles.historyWrapGrid}>
              {watchHistory.map(item => {
                const progress = Math.min(
                  1,
                  Math.max(0.03, item.durationSeconds > 0 ? item.positionSeconds / item.durationSeconds : 0)
                );
                return (
                  <View
                    key={item.id}
                    style={{ width: historyCardWidth }}
                  >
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
                          <PlayIcon size={16} color={theme.accent} />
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
            </View>
          </View>
        )}
      </Animated.View>

      <Modal
        transparent
        animationType="fade"
        visible={manualModalOpen}
        onRequestClose={() => setManualModalOpen(false)}
      >
        <View style={styles.historyModalBackdrop}>
          <Pressable
            accessibilityLabel="Kapat"
            onPress={() => setManualModalOpen(false)}
            style={StyleSheet.absoluteFill}
          />
          <AnimatedModalCard
            visible={manualModalOpen}
            style={[
              styles.historyModalCard,
              {
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.accentBorder
              }
            ]}
          >
            <View style={styles.manualModalHeader}>
              <Text style={styles.historyModalTitle}>Cihaza Bağlan (IP)</Text>
              <FocusablePressable
                disableFocusScale
                onPress={() => setManualModalOpen(false)}
                style={[styles.manualCloseBtn, { backgroundColor: theme.card }]}
              >
                <CloseIcon size={15} color={COLORS.text} />
              </FocusablePressable>
            </View>
            <Text style={styles.historySub}>
              Diğer cihazın ana sayfasında yazan IP adresini gir (örnek: 192.168.1.42:47588)
            </Text>
            <TextInput
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="numbers-and-punctuation"
              value={manualIpText}
              onChangeText={setManualIpText}
              placeholder="192.168.1.42:47588"
              placeholderTextColor={COLORS.muted}
              style={[styles.manualInput, { backgroundColor: theme.surface }]}
              onSubmitEditing={() => void handleManualConnect()}
            />
            {!!manualError && (
              <Text style={{ color: COLORS.error, fontSize: 11, fontWeight: "700" }}>
                {manualError}
              </Text>
            )}
            <FocusablePressable
              disableFocusScale
              disabled={manualBusy}
              onPress={() => void handleManualConnect()}
              style={[
                styles.historyModalPrimaryBtn,
                { backgroundColor: theme.accent, opacity: manualBusy ? 0.65 : 1 }
              ]}
            >
              <Text style={styles.historyModalPrimaryText}>
                {manualBusy ? "Bağlanıyor…" : "Bağlan"}
              </Text>
            </FocusablePressable>
          </AnimatedModalCard>
        </View>
      </Modal>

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
    paddingHorizontal: 38,
    paddingTop: 24,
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
  brandSubtitleCompact: {
    fontSize: 10,
    marginTop: 0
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
    padding: 14,
    justifyContent: "space-between",
    alignItems: "flex-start"
  },
  landscapeRowTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800"
  },
  landscapeRowTitleTv: {
    fontSize: 18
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
  historyWrapGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10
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
  },
  devicesSection: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: 12,
    gap: 8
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
    gap: 9,
    minWidth: 0
  },
  devicesIconBadge: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center"
  },
  devicesTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "800"
  },
  devicesSubtitle: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 1
  },
  devicesHeaderBtns: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  devicesMiniBtn: {
    height: 32,
    paddingHorizontal: 10,
    borderRadius: RADII.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  devicesMiniBtnText: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: "800"
  },
  peerRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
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
  },
  manualModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  manualCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.border
  },
  manualInput: {
    height: 44,
    paddingHorizontal: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    color: COLORS.text,
    fontSize: 13
  }
});
