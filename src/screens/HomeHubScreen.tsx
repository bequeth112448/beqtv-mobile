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

function AmbientNeonBackground({
  primary,
  secondary
}: {
  primary: string;
  secondary: string;
}) {
  return (
    <View pointerEvents="none" style={styles.fillLayer}>
      <Svg width="100%" height="100%" viewBox="0 0 420 900" preserveAspectRatio="xMidYMid slice" fill="none">
        <Defs>
          <RadialGradient id="bgGlowTop" cx="68%" cy="4%" r="58%">
            <Stop offset="0%" stopColor={primary} stopOpacity="0.38" />
            <Stop offset="42%" stopColor={primary} stopOpacity="0.14" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="bgGlowLeft" cx="8%" cy="42%" r="50%">
            <Stop offset="0%" stopColor={secondary} stopOpacity="0.28" />
            <Stop offset="48%" stopColor={secondary} stopOpacity="0.08" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="bgGlowBot" cx="24%" cy="94%" r="56%">
            <Stop offset="0%" stopColor={primary} stopOpacity="0.34" />
            <Stop offset="50%" stopColor={secondary} stopOpacity="0.14" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id="waveCoreGrad" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0%" stopColor={primary} stopOpacity="0.95" />
            <Stop offset="38%" stopColor="#FFFFFF" stopOpacity="0.88" />
            <Stop offset="68%" stopColor={secondary} stopOpacity="0.82" />
            <Stop offset="100%" stopColor={primary} stopOpacity="0.15" />
          </LinearGradient>
          <LinearGradient id="waveGlowGrad" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0%" stopColor={primary} stopOpacity="0.85" />
            <Stop offset="55%" stopColor={secondary} stopOpacity="0.72" />
            <Stop offset="100%" stopColor={primary} stopOpacity="0" />
          </LinearGradient>
          <LinearGradient id="playMarkGrad" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor={primary} stopOpacity="0.34" />
            <Stop offset="100%" stopColor={secondary} stopOpacity="0.08" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="420" height="900" fill="url(#bgGlowTop)" />
        <Rect x="0" y="0" width="420" height="900" fill="url(#bgGlowLeft)" />
        <Rect x="0" y="0" width="420" height="900" fill="url(#bgGlowBot)" />

        {/* Top-right neon sweeping arc (triple-layer glow) */}
        <Path
          d="M-30 138 C110 110, 225 42, 360 -16"
          stroke={primary}
          strokeWidth="12"
          opacity="0.16"
        />
        <Path
          d="M-30 138 C110 110, 225 42, 360 -16"
          stroke={primary}
          strokeWidth="4.5"
          opacity="0.42"
        />
        <Path
          d="M-30 138 C110 110, 225 42, 360 -16"
          stroke="#E0F7FF"
          strokeWidth="1.4"
          opacity="0.72"
        />

        {/* Bottom luminous neon waves (triple-layer tube glow) */}
        <Path
          d="M-40 822 C75 760, 155 724, 265 766 C335 792, 395 770, 455 732"
          stroke="url(#waveGlowGrad)"
          strokeWidth="16"
          opacity="0.22"
        />
        <Path
          d="M-40 822 C75 760, 155 724, 265 766 C335 792, 395 770, 455 732"
          stroke="url(#waveGlowGrad)"
          strokeWidth="5.5"
          opacity="0.55"
        />
        <Path
          d="M-40 822 C75 760, 155 724, 265 766 C335 792, 395 770, 455 732"
          stroke="url(#waveCoreGrad)"
          strokeWidth="1.8"
        />
        <Path
          d="M-40 854 C92 794, 178 768, 294 810 C360 834, 410 818, 455 796"
          stroke={secondary}
          strokeWidth="8"
          opacity="0.16"
        />
        <Path
          d="M-40 854 C92 794, 178 768, 294 810 C360 834, 410 818, 455 796"
          stroke={secondary}
          strokeWidth="1.8"
          opacity="0.58"
        />

        {/* Faint glowing play watermark at bottom right */}
        <Polygon
          points="302 758 378 802 302 846"
          fill="url(#playMarkGrad)"
        />
      </Svg>
    </View>
  );
}

function VerifiedBadgeIcon({ color, size = 13 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="10" fill={color} opacity="0.28" />
      <Circle cx="12" cy="12" r="8" fill={color} />
      <Polyline
        points="8.5 12.2 10.8 14.5 15.6 9.6"
        stroke="#04101B"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function ClapperVectorIcon({ color, size = 22 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="9" width="18" height="12" rx="2.5" stroke={color} strokeWidth="2" />
      <Path
        d="M3.5 9L20.5 5.2L19.6 2.8C19.3 2 18.4 1.6 17.6 1.8L4.2 4.8C3.4 5 2.9 5.8 3.1 6.6L3.5 9Z"
        stroke={color}
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <Line x1="8" y1="4.1" x2="10.2" y2="7.5" stroke={color} strokeWidth="1.8" />
      <Line x1="13" y1="3" x2="15.2" y2="6.4" stroke={color} strokeWidth="1.8" />
    </Svg>
  );
}

function GradientIconTile({
  id,
  accent,
  secondary,
  size = 46,
  radius = 14,
  children
}: {
  id: string;
  accent: string;
  secondary?: string;
  size?: number;
  radius?: number;
  children: React.ReactNode;
}) {
  const endColor = secondary || accent;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        overflow: "hidden",
        borderWidth: 1.2,
        borderColor: accent,
        alignItems: "center",
        justifyContent: "center"
      }}
    >
      <View pointerEvents="none" style={styles.fillLayer}>
        <Svg width="100%" height="100%" viewBox="0 0 48 48" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id={`icon-tile-${id}`} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor={accent} stopOpacity="0.62" />
              <Stop offset="52%" stopColor={endColor} stopOpacity="0.34" />
              <Stop offset="100%" stopColor="#070C1B" stopOpacity="0.88" />
            </LinearGradient>
            <LinearGradient id={`icon-sheen-${id}`} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.1" />
              <Stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.85" />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.1" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="48" height="48" fill={`url(#icon-tile-${id})`} />
          <Line x1="8" y1="1.5" x2="40" y2="1.5" stroke={`url(#icon-sheen-${id})`} strokeWidth="1.6" />
        </Svg>
      </View>
      {children}
    </View>
  );
}

/** High-intensity luminous neon-glass card backdrop with multi-stop diagonal gradients, neon-tube ribbons, and specular top-edge sheen. */
function CardVectorArt({
  section,
  accent,
  secondary,
  compact = false
}: {
  section: HubSection;
  accent: string;
  secondary?: string;
  compact?: boolean;
}) {
  const uid = `${section}-${compact ? "c" : "f"}`;
  const streakColor = secondary || accent;
  const W = compact ? 200 : 340;
  const H = compact ? 90 : 176;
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
          <LinearGradient id={`base-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor={accent} stopOpacity={compact ? "0.34" : "0.40"} />
            <Stop offset="45%" stopColor="#060B1A" stopOpacity="0.88" />
            <Stop offset="100%" stopColor={streakColor} stopOpacity={compact ? "0.28" : "0.36"} />
          </LinearGradient>
          <RadialGradient id={`flareA-${uid}`} cx="80%" cy="46%" r="65%">
            <Stop offset="0%" stopColor={accent} stopOpacity={compact ? "0.44" : "0.52"} />
            <Stop offset="45%" stopColor={accent} stopOpacity={compact ? "0.18" : "0.22"} />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id={`flareB-${uid}`} cx="14%" cy="10%" r="54%">
            <Stop offset="0%" stopColor={accent} stopOpacity="0.34" />
            <Stop offset="60%" stopColor={streakColor} stopOpacity="0.06" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id={`topSheen-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.05" />
            <Stop offset="28%" stopColor={accent} stopOpacity="0.85" />
            <Stop offset="52%" stopColor="#FFFFFF" stopOpacity="0.92" />
            <Stop offset="78%" stopColor={streakColor} stopOpacity="0.72" />
            <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.04" />
          </LinearGradient>
          <LinearGradient id={`ribbon-${uid}`} x1="0" y1="1" x2="1" y2="0">
            <Stop offset="0%" stopColor={streakColor} stopOpacity="0.10" />
            <Stop offset="45%" stopColor={accent} stopOpacity="0.95" />
            <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.92" />
          </LinearGradient>
        </Defs>

        {/* Multi-stop diagonal neon glass base */}
        <Rect x="0" y="0" width={W} height={H} fill={`url(#base-${uid})`} />
        <Rect x="0" y="0" width={W} height={H} fill={`url(#flareA-${uid})`} />
        <Rect x="0" y="0" width={W} height={H} fill={`url(#flareB-${uid})`} />

        {/* Luminous specular top edge sheen */}
        <Line x1="16" y1="1" x2={W - 16} y2="1" stroke={`url(#topSheen-${uid})`} strokeWidth="2.2" />

        {section === "live" && (
          <>
            {/* Sweeping electric neon tube ribbon */}
            <Path
              d="M158 184 C206 130, 258 104, 352 72"
              stroke={accent}
              strokeWidth="12"
              opacity="0.22"
            />
            <Path
              d="M158 184 C206 130, 258 104, 352 72"
              stroke={accent}
              strokeWidth="4.8"
              opacity="0.62"
            />
            <Path
              d="M158 184 C206 130, 258 104, 352 72"
              stroke={`url(#ribbon-${uid})`}
              strokeWidth="1.9"
            />
            {/* Secondary upper diagonal arc */}
            <Path
              d="M138 182 C196 106, 236 42, 314 -10"
              stroke={streakColor}
              strokeWidth="6"
              opacity="0.16"
            />
            <Path
              d="M138 182 C196 106, 236 42, 314 -10"
              stroke="#C4B5FD"
              strokeWidth="1.5"
              opacity="0.54"
            />
            {/* Broadcast pulse rings */}
            <Path
              d="M214 166 A106 106 0 0 1 320 60"
              stroke={accent}
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.30"
            />
            <Path
              d="M244 166 A76 76 0 0 1 320 90"
              stroke={accent}
              strokeWidth="2.4"
              strokeLinecap="round"
              opacity="0.56"
            />
            <Path
              d="M274 166 A46 46 0 0 1 320 120"
              stroke="#FFFFFF"
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.72"
            />
            <Circle cx="304" cy="138" r="24" fill={accent} opacity="0.28" />
            <Circle cx="304" cy="138" r="10" fill={accent} opacity="0.65" />
            <Circle cx="304" cy="138" r="4.5" fill="#FFFFFF" opacity="0.96" />
          </>
        )}

        {section === "discover" && (
          <>
            {/* Sweeping violet neon ribbon */}
            <Path
              d="M134 180 C208 118, 266 104, 352 90"
              stroke={accent}
              strokeWidth="11"
              opacity="0.22"
            />
            <Path
              d="M134 180 C208 118, 266 104, 352 90"
              stroke={accent}
              strokeWidth="4.2"
              opacity="0.56"
            />
            <Path
              d="M134 180 C208 118, 266 104, 352 90"
              stroke="#F3E8FF"
              strokeWidth="1.6"
              opacity="0.82"
            />
            {/* Glowing cinema reel */}
            <Circle cx="264" cy="96" r="62" fill={accent} opacity="0.16" />
            <Circle cx="264" cy="96" r="54" stroke={accent} strokeWidth="2.8" opacity="0.68" />
            <Circle cx="264" cy="96" r="45" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.34" />
            <Circle cx="264" cy="96" r="15" stroke={accent} strokeWidth="2.4" opacity="0.82" />
            <Circle cx="264" cy="59" r="9.5" stroke="#FFFFFF" strokeWidth="1.7" opacity="0.46" />
            <Circle cx="264" cy="133" r="9.5" stroke="#FFFFFF" strokeWidth="1.7" opacity="0.46" />
            <Circle cx="227" cy="96" r="9.5" stroke="#FFFFFF" strokeWidth="1.7" opacity="0.46" />
            <Circle cx="301" cy="96" r="9.5" stroke="#FFFFFF" strokeWidth="1.7" opacity="0.46" />
            <Circle cx="264" cy="96" r="5" fill="#FFFFFF" opacity="0.95" />
            <Path
              d="M192 150 Q260 124 344 156"
              stroke={accent}
              strokeWidth="9"
              opacity="0.18"
            />
            <Path
              d="M200 150 Q260 128 340 156"
              stroke="#F3E8FF"
              strokeWidth="1.6"
              strokeDasharray="6 6"
              opacity="0.62"
            />
          </>
        )}

        {section === "plugins" &&
          (compact ? (
            <>
              <Path d="M-4 82 Q72 48 206 16" stroke={accent} strokeWidth="5" opacity="0.18" />
              <Path d="M-4 82 Q72 48 206 16" stroke={accent} strokeWidth="1.4" opacity="0.58" />
              <Rect x="138" y="12" width="24" height="24" rx="7" stroke={accent} strokeWidth="1.8" opacity="0.50" />
              <Rect x="166" y="42" width="24" height="24" rx="7" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.28" />
            </>
          ) : (
            <>
              <Rect x="208" y="34" width="44" height="44" rx="12" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.24" />
              <Rect x="264" y="34" width="44" height="44" rx="12" stroke={accent} strokeWidth="2.2" opacity="0.64" />
              <Rect x="208" y="90" width="44" height="44" rx="12" stroke={accent} strokeWidth="2" opacity="0.50" />
              <Rect x="264" y="90" width="44" height="44" rx="12" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.28" />
            </>
          ))}

        {section === "settings" &&
          (compact ? (
            <>
              <Path d="M-4 80 Q95 44 206 16" stroke={accent} strokeWidth="5" opacity="0.18" />
              <Path d="M-4 80 Q95 44 206 16" stroke={accent} strokeWidth="1.4" opacity="0.58" />
              <Circle cx="164" cy="45" r="28" stroke={accent} strokeWidth="1.8" strokeDasharray="5 5" opacity="0.46" />
              <Circle cx="164" cy="45" r="14" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.32" />
            </>
          ) : (
            <>
              <Circle cx="268" cy="90" r="60" stroke={accent} strokeWidth="2" strokeDasharray="6 6" opacity="0.48" />
              <Circle cx="268" cy="90" r="36" stroke="#FFFFFF" strokeWidth="1.6" opacity="0.28" />
              <Circle cx="268" cy="90" r="14" fill={accent} opacity="0.72" />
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
      <AmbientNeonBackground
        primary={theme.accent}
        secondary={theme.accentSecondary}
      />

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
        {/* Luminous Glass Header */}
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
                {
                  borderColor: theme.accentBorder,
                  backgroundColor: theme.surfaceElevated,
                  shadowColor: theme.accent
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
              <Text
                style={[
                  styles.brandTitle,
                  isCompactLandscape && styles.brandTitleCompact,
                  isTvMode && { fontSize: tv.font(22, 31) }
                ]}
              >
                Beq<Text style={{ color: theme.accent }}>TV</Text>
              </Text>
              <View style={styles.taglineRow}>
                <Text
                  style={[
                    styles.brandSubtitle,
                    isCompactLandscape && styles.brandSubtitleCompact,
                    isTvMode && { fontSize: tv.font(11, 16) },
                    { color: theme.textMuted }
                  ]}
                >
                  {isLandscape ? summaryLine : "Her zaman, her yerde eğlence"}
                </Text>
                {!isLandscape && (
                  <VerifiedBadgeIcon color={theme.accent} size={13} />
                )}
              </View>
            </View>
          </View>

          <View style={styles.headerActionsRow}>
            {connectedPeer && (
              <View
                style={[
                  styles.connectedPill,
                  isTvMode && { paddingHorizontal: 16, paddingVertical: 8, gap: 9 },
                  {
                    backgroundColor: theme.surfaceGlass,
                    borderColor: theme.accentBorder
                  }
                ]}
              >
                <View
                  style={[
                    styles.connectedDot,
                    isTvMode && { width: 9, height: 9, borderRadius: 5 },
                    { backgroundColor: theme.accentTertiary }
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
                    backgroundColor: theme.surfaceGlass,
                    borderColor: theme.borderTint
                  }
                ]}
              >
                <HubVectorIcon section="settings" color={COLORS.text} size={18} />
              </FocusablePressable>
            )}
          </View>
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
            /* Luminous Horizontal Row (Landscape Mobile & Android TV) */
            <View style={[styles.singleLandscapeRow, isTvMode && { gap: tv.pad(12, 18) }]}>
              {allCards.map((card, index) => {
                const cardAccent =
                  card.key === "discover" || card.key === "settings"
                    ? theme.accentSecondary
                    : theme.accent;
                const cardBorder =
                  card.key === "discover" || card.key === "settings"
                    ? theme.secondaryBorder
                    : theme.accentBorder;
                const cardSoft =
                  card.key === "discover" || card.key === "settings"
                    ? theme.secondarySoft
                    : theme.accentSoft;
                return (
                  <FocusablePressable
                    key={card.key}
                    hasTVPreferredFocus={isTvMode && index === 0}
                    accessibilityRole="button"
                    containerStyle={{ flex: 1 }}
                    onPress={() => onSelectSection(card.key)}
                    focusedStyle={{
                      borderColor: cardAccent
                    }}
                    style={[
                      styles.landscapeRowCard,
                      {
                        height: isCompactLandscape ? 120 : tv.dim(158, 210),
                        backgroundColor: theme.surfaceElevated,
                        borderColor: cardBorder
                      }
                    ]}
                  >
                    <CardVectorArt
                      section={card.key}
                      accent={cardAccent}
                      secondary={
                        card.key === "live" ? theme.accentSecondary : theme.accent
                      }
                    />

                    <View
                      style={[
                        styles.landscapeRowInner,
                        isTvMode && { padding: tv.pad(15, 22) }
                      ]}
                    >
                      <View
                        style={[
                          styles.glowIconTile,
                          isTvMode && {
                            width: tv.dim(40, 54),
                            height: tv.dim(40, 54),
                            borderRadius: tv.dim(12, 16)
                          },
                          { backgroundColor: cardSoft, borderColor: cardBorder }
                        ]}
                      >
                        {card.key === "discover" ? (
                          <ClapperVectorIcon
                            color={cardAccent}
                            size={isCompactLandscape ? 20 : tv.dim(21, 29)}
                          />
                        ) : (
                          <HubVectorIcon
                            section={card.key}
                            color={cardAccent}
                            size={isCompactLandscape ? 20 : tv.dim(21, 29)}
                          />
                        )}
                      </View>
                      <View style={styles.cardCopy}>
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.landscapeRowTitle,
                            isTvMode && { fontSize: tv.font(16, 25) }
                          ]}
                        >
                          {card.shortTitle || card.title}
                        </Text>
                        {!isCompactLandscape && (
                          <View style={styles.dotMetaRow}>
                            <View
                              style={[
                                styles.metaDot,
                                { backgroundColor: cardAccent }
                              ]}
                            />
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
                          </View>
                        )}
                      </View>
                    </View>
                  </FocusablePressable>
                );
              })}
            </View>
          ) : (
            /* Luminous Portrait Mobile Layout matching reference mockup */
            <>
              <View style={styles.heroColumnMobile}>
                {primaryCards.map((card, index) => {
                  const isLive = card.key === "live";
                  const cardAccent = isLive ? theme.accent : theme.accentSecondary;
                  const cardBorder = isLive
                    ? theme.accentBorder
                    : theme.secondaryBorder;
                  const cardSoft = isLive ? theme.accentSoft : theme.secondarySoft;
                  return (
                    <FocusablePressable
                      key={card.key}
                      hasTVPreferredFocus={isTvMode && index === 0}
                      accessibilityRole="button"
                      onPress={() => onSelectSection(card.key)}
                      focusedStyle={{ borderColor: cardAccent }}
                      style={[
                        styles.heroCard,
                        styles.heroCardPortrait,
                        {
                          height: 176,
                          backgroundColor: theme.surfaceElevated,
                          borderColor: cardBorder
                        }
                      ]}
                    >
                      <CardVectorArt
                        section={card.key}
                        accent={cardAccent}
                        secondary={
                          isLive ? theme.accentSecondary : theme.accent
                        }
                      />

                      <View style={styles.heroCardInner}>
                        <GradientIconTile
                          id={`hero-${card.key}`}
                          accent={cardAccent}
                          secondary={isLive ? "#2563EB" : "#6D28D9"}
                          size={48}
                          radius={14}
                        >
                          {isLive ? (
                            <HubVectorIcon
                              section="live"
                              color="#FFFFFF"
                              size={24}
                            />
                          ) : (
                            <ClapperVectorIcon color="#FFFFFF" size={24} />
                          )}
                        </GradientIconTile>

                        <View style={styles.heroContentBlock}>
                          <Text numberOfLines={1} style={styles.heroTitle}>
                            {card.title}
                          </Text>
                          <View style={styles.dotMetaRow}>
                            <View
                              style={[
                                styles.metaDot,
                                { backgroundColor: cardAccent }
                              ]}
                            />
                            <Text
                              numberOfLines={1}
                              style={[
                                styles.heroSubtitle,
                                { color: COLORS.textSecondary }
                              ]}
                            >
                              {card.subtitle}
                            </Text>
                          </View>

                          <View
                            style={[
                              styles.heroCtaPill,
                              {
                                overflow: "hidden",
                                borderColor: isLive
                                  ? "#7DD3FC"
                                  : theme.secondaryBorder
                              }
                            ]}
                          >
                            <View pointerEvents="none" style={styles.fillLayer}>
                              <Svg width="100%" height="100%" viewBox="0 0 160 40" preserveAspectRatio="none">
                                <Defs>
                                  {isLive ? (
                                    <LinearGradient id={`ctaGrad-${card.key}`} x1="0" y1="0" x2="1" y2="0">
                                      <Stop offset="0%" stopColor={theme.accent} />
                                      <Stop offset="50%" stopColor="#2563EB" />
                                      <Stop offset="100%" stopColor={theme.accentSecondary} />
                                    </LinearGradient>
                                  ) : (
                                    <LinearGradient id={`ctaGrad-${card.key}`} x1="0" y1="0" x2="1" y2="0">
                                      <Stop offset="0%" stopColor={theme.accentSecondary} stopOpacity="0.46" />
                                      <Stop offset="100%" stopColor="#120B2E" stopOpacity="0.92" />
                                    </LinearGradient>
                                  )}
                                </Defs>
                                <Rect x="0" y="0" width="160" height="40" fill={`url(#ctaGrad-${card.key})`} />
                                <Line x1="12" y1="1.2" x2="148" y2="1.2" stroke="#FFFFFF" strokeWidth="1.2" opacity={isLive ? "0.65" : "0.35"} />
                              </Svg>
                            </View>
                            {isLive && (
                              <PlayIcon size={12} color="#FFFFFF" />
                            )}
                            <Text style={styles.heroCtaText}>
                              {isLive ? "Şimdi İzle" : "Keşfet"}
                            </Text>
                            <ChevronRightIcon size={13} color="#FFFFFF" />
                          </View>
                        </View>
                      </View>
                    </FocusablePressable>
                  );
                })}
              </View>

              <View style={styles.secondaryRowMobile}>
                {secondaryCards.map(card => {
                  const isSettings = card.key === "settings";
                  const cardAccent = isSettings
                    ? theme.accentSecondary
                    : theme.accent;
                  const cardBorder = isSettings
                    ? theme.secondaryBorder
                    : theme.accentBorder;
                  return (
                    <FocusablePressable
                      key={card.key}
                      accessibilityRole="button"
                      containerStyle={{ flex: 1 }}
                      onPress={() => onSelectSection(card.key)}
                      focusedStyle={{ borderColor: cardAccent }}
                      style={[
                        styles.secondaryCard,
                        {
                          backgroundColor: theme.surfaceElevated,
                          borderColor: cardBorder
                        }
                      ]}
                    >
                      <CardVectorArt
                        section={card.key}
                        accent={cardAccent}
                        compact
                      />
                      <GradientIconTile
                        id={`sec-${card.key}`}
                        accent={cardAccent}
                        secondary={isSettings ? "#5B21B6" : "#0369A1"}
                        size={40}
                        radius={12}
                      >
                        <HubVectorIcon
                          section={card.key}
                          color="#FFFFFF"
                          size={19}
                        />
                      </GradientIconTile>
                      <View style={styles.secondaryCopy}>
                        <Text numberOfLines={1} style={styles.secondaryTitle}>
                          {card.shortTitle || card.title}
                        </Text>
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.secondarySub,
                            { color: COLORS.textSecondary }
                          ]}
                        >
                          {card.subtitle}
                        </Text>
                      </View>
                      <ChevronRightIcon size={14} color={COLORS.textSecondary} />
                    </FocusablePressable>
                  );
                })}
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
                {
                  overflow: "hidden",
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.tertiaryBorder
                }
              ]}
            >
              <View pointerEvents="none" style={styles.fillLayer}>
                <Svg width="100%" height="100%" viewBox="0 0 360 96" preserveAspectRatio="none">
                  <Defs>
                    <LinearGradient id="devicesBase" x1="0" y1="0" x2="1" y2="1">
                      <Stop offset="0%" stopColor={theme.accentTertiary} stopOpacity="0.46" />
                      <Stop offset="48%" stopColor="#051714" stopOpacity="0.88" />
                      <Stop offset="100%" stopColor={theme.accentTertiary} stopOpacity="0.34" />
                    </LinearGradient>
                    <RadialGradient id="devicesGlow" cx="12%" cy="50%" r="68%">
                      <Stop offset="0%" stopColor={theme.accentTertiary} stopOpacity="0.52" />
                      <Stop offset="55%" stopColor={theme.accentTertiary} stopOpacity="0.16" />
                      <Stop offset="100%" stopColor="#000000" stopOpacity="0" />
                    </RadialGradient>
                    <LinearGradient id="devicesSheen" x1="0" y1="0" x2="1" y2="0">
                      <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.06" />
                      <Stop offset="32%" stopColor={theme.accentTertiary} stopOpacity="0.90" />
                      <Stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.90" />
                      <Stop offset="85%" stopColor={theme.accentTertiary} stopOpacity="0.60" />
                      <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.04" />
                    </LinearGradient>
                  </Defs>
                  <Rect x="0" y="0" width="360" height="96" fill="url(#devicesBase)" />
                  <Rect x="0" y="0" width="360" height="96" fill="url(#devicesGlow)" />
                  <Line x1="16" y1="1" x2="344" y2="1" stroke="url(#devicesSheen)" strokeWidth="2.2" />
                  <Path d="M-8 90 Q140 60 368 18" stroke={theme.accentTertiary} strokeWidth="6" opacity="0.16" />
                  <Path d="M-8 90 Q140 60 368 18" stroke="#A7F3D0" strokeWidth="1.2" opacity="0.48" />
                </Svg>
              </View>

              <View style={styles.devicesHeader}>
                <View style={styles.devicesTitleRow}>
                  <GradientIconTile
                    id="devices-wifi"
                    accent={theme.accentTertiary}
                    secondary="#0F766E"
                    size={42}
                    radius={12}
                  >
                    <WifiIcon size={19} color="#FFFFFF" />
                  </GradientIconTile>
                  <View style={{ minWidth: 0, flex: 1 }}>
                    <Text numberOfLines={1} style={styles.devicesTitle}>
                      Yakındaki Cihazlar
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.devicesSubtitle,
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
                  <View style={styles.devicesScanWrap}>
                    <View style={styles.devicesDivider} />
                    <FocusablePressable
                      disableFocusScale
                      accessibilityLabel="Ağdaki cihazları yenile"
                      onPress={onRefreshPeers}
                      style={[
                        styles.devicesMiniBtn,
                        {
                          backgroundColor: "rgba(4, 24, 20, 0.72)",
                          borderColor: theme.tertiaryBorder,
                          borderRadius: RADII.pill
                        }
                      ]}
                    >
                      <RefreshIcon size={13} color={theme.accentTertiary} />
                      <Text
                        style={[
                          styles.devicesMiniBtnText,
                          { color: "#F5F9FF" }
                        ]}
                      >
                        Tara
                      </Text>
                    </FocusablePressable>
                  </View>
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
    width: 48,
    height: 48,
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1.5,
    borderColor: "rgba(56, 189, 248, 0.45)",
    backgroundColor: "#060B18"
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
  taglineRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 1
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
  brandSubtitle: {
    fontSize: 11.5,
    fontWeight: "500"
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
    borderRadius: 20,
    borderWidth: 1.2,
    overflow: "hidden"
  },
  landscapeRowInner: {
    flex: 1,
    padding: 15,
    justifyContent: "space-between",
    alignItems: "flex-start"
  },
  glowIconTile: {
    width: 46,
    height: 46,
    borderRadius: 14,
    borderWidth: 1.2,
    alignItems: "center",
    justifyContent: "center"
  },
  glowIconTileCompact: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1.2,
    alignItems: "center",
    justifyContent: "center"
  },
  dotMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  metaDot: {
    width: 6.5,
    height: 6.5,
    borderRadius: 3.5
  },
  cardCopy: {
    gap: 3,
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
    gap: 14
  },
  heroCard: {
    flex: 1,
    borderRadius: 20,
    borderWidth: 1.2,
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
  heroContentBlock: {
    gap: 6
  },
  heroCtaPill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    borderWidth: 1
  },
  heroCtaText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700"
  },
  heroBottomRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 10
  },
  heroTitle: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: "800",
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
    height: 76,
    paddingHorizontal: 13,
    borderRadius: 18,
    borderWidth: 1.2,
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
  devicesScanWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  devicesDivider: {
    width: 1,
    height: 30,
    backgroundColor: "rgba(255, 255, 255, 0.14)"
  },
  devicesMiniBtn: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: RADII.pill,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1.2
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
