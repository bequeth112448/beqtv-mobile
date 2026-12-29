import React from "react";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";

type PlatformLogoMarkProps = {
  platformKey: string;
  active?: boolean;
  accentColor?: string;
  onAccentColor?: string;
};

/**
 * Crisp vector brand tile artwork for the icon-only Platform Hub bar.
 * Returns both the surface background color and a full-bleed SVG emblem.
 */
export function getPlatformTileBg(platformKey: string, active: boolean, accentColor: string): string {
  switch (platformKey) {
    case "all":
      return active ? accentColor : "rgba(255, 255, 255, 0.08)";
    case "platform-netflix":
      return "#0E0E11";
    case "platform-prime":
      return "#00A8E1";
    case "platform-disney":
      return "#06205A";
    case "platform-blutv":
      return "#1B1142";
    case "platform-exxen":
      return "#F5C518";
    case "platform-tabii":
      return "#04221D";
    case "platform-gain":
      return "#200811";
    case "platform-apple":
      return "#15161B";
    case "platform-mubi":
      return "#0D1F5C";
    case "platform-tod":
      return "#1A1008";
    case "platform-puhutv":
      return "#24071B";
    case "platform-tvplus":
      return "#1C1606";
    case "platform-crunchyroll":
      return "#F47521";
    default:
      return "#181C24";
  }
}

export const PlatformLogoMark = React.memo(function PlatformLogoMark({
  platformKey,
  active = false,
  onAccentColor = "#0B0D12"
}: PlatformLogoMarkProps) {
  switch (platformKey) {
    case "all": {
      const fill = active ? onAccentColor : "#FFFFFF";
      const op = active ? 1 : 0.85;
      return (
        <Svg width="100%" height="100%" viewBox="0 0 64 40" preserveAspectRatio="xMidYMid meet">
          <Rect x={19} y={7.5} width={10.5} height={10.5} rx={3} fill={fill} opacity={op} />
          <Rect x={34.5} y={7.5} width={10.5} height={10.5} rx={3} fill={fill} opacity={op} />
          <Rect x={19} y={22} width={10.5} height={10.5} rx={3} fill={fill} opacity={op} />
          <Rect x={34.5} y={22} width={10.5} height={10.5} rx={3} fill={fill} opacity={op * 0.72} />
        </Svg>
      );
    }

    case "platform-netflix":
      return (
        <Svg width="100%" height="100%" viewBox="0 0 64 40" preserveAspectRatio="xMidYMid meet">
          <Rect x={20.5} y={5} width={7} height={30} rx={1} fill="#B20710" />
          <Rect x={36.5} y={5} width={7} height={30} rx={1} fill="#B20710" />
          <Path d="M20.5 5 H27.8 L43.5 35 H36.2 Z" fill="#E50914" />
        </Svg>
      );

    case "platform-prime":
      return (
        <Svg width="100%" height="100%" viewBox="0 0 64 40" preserveAspectRatio="xMidYMid meet">
          <Path d="M27.5 8.5 L27.5 21 L39 14.75 Z" fill="#FFFFFF" />
          <Path
            d="M14 24.5 Q32 35.5 49.5 23.5"
            stroke="#FFFFFF"
            strokeWidth={3.4}
            strokeLinecap="round"
            fill="none"
          />
          <Path
            d="M44.5 22.4 L50.8 22.7 L48.2 28.4"
            stroke="#FFFFFF"
            strokeWidth={3.1}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </Svg>
      );

    case "platform-disney":
      return (
        <Svg width="100%" height="100%" viewBox="0 0 64 40" preserveAspectRatio="xMidYMid meet">
          <Path
            d="M11 18 C21 5 43 5 51.5 14"
            stroke="#7DD3FC"
            strokeWidth={2.4}
            strokeLinecap="round"
            fill="none"
          />
          <Path d="M51 9 L52.2 12.2 L55.5 13.3 L52.2 14.4 L51 17.6 L49.8 14.4 L46.5 13.3 L49.8 12.2 Z" fill="#FFFFFF" />
          <Path
            d="M15 31 V17.5 H22.5 C27.8 17.5 31 20.2 31 24.25 C31 28.3 27.8 31 22.5 31 Z M19.4 27.3 H22.4 C25.2 27.3 26.6 26.1 26.6 24.25 C26.6 22.4 25.2 21.2 22.4 21.2 H19.4 Z"
            fill="#FFFFFF"
          />
          <Path
            d="M41.5 18 V30.5 M35.25 24.25 H47.75"
            stroke="#FFFFFF"
            strokeWidth={4.2}
            strokeLinecap="round"
          />
        </Svg>
      );

    case "platform-blutv":
      return (
        <Svg width="100%" height="100%" viewBox="0 0 64 40" preserveAspectRatio="xMidYMid meet">
          <Circle cx={21.5} cy={20} r={9.5} stroke="#FFFFFF" strokeWidth={4.2} fill="none" />
          <Circle cx={21.5} cy={20} r={3.3} fill="#C4B5FD" />
          <Path
            d="M36.5 12.5 L49.5 27.5 M49.5 12.5 L36.5 27.5"
            stroke="#FFFFFF"
            strokeWidth={4.2}
            strokeLinecap="round"
          />
        </Svg>
      );

    case "platform-exxen":
      return (
        <Svg width="100%" height="100%" viewBox="0 0 64 40" preserveAspectRatio="xMidYMid meet">
          <Path
            d="M16 11 H28.5 M16 20 H25.5 M16 29 H28.5 M16 11 V29"
            stroke="#111111"
            strokeWidth={4.3}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <Path
            d="M34.5 11 L48.5 29 M48.5 11 L34.5 29"
            stroke="#111111"
            strokeWidth={4.3}
            strokeLinecap="round"
          />
        </Svg>
      );

    case "platform-tabii":
      return (
        <Svg width="100%" height="100%" viewBox="0 0 64 40" preserveAspectRatio="xMidYMid meet">
          <Path
            d="M27.5 8.5 V24.5 C27.5 28.5 29.8 31 34 31 H37 M21 15.5 H34.5"
            stroke="#00E5B8"
            strokeWidth={4.8}
            strokeLinecap="round"
            fill="none"
          />
          <Circle cx={42} cy={14.5} r={4.2} fill="#00E5B8" />
        </Svg>
      );

    case "platform-gain":
      return (
        <Svg width="100%" height="100%" viewBox="0 0 64 40" preserveAspectRatio="xMidYMid meet">
          <Path
            d="M40.8 12.2 A12 12 0 1 0 43.2 21 H32.5"
            stroke="#FF3B5C"
            strokeWidth={4.8}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <Path d="M30.5 17 L30.5 23 L35.8 20 Z" fill="#FFFFFF" />
        </Svg>
      );

    case "platform-apple":
      return (
        <Svg width="100%" height="100%" viewBox="0 0 64 40" preserveAspectRatio="xMidYMid meet">
          <G transform="translate(11, 5)">
            <Path
              d="M19.8 15.4 C19.8 12.3 22.3 10.7 22.4 10.6 C21 8.5 18.7 8.2 17.9 8.1 C16 7.9 14.2 9.2 13.2 9.2 C12.2 9.2 10.7 8.1 9.1 8.2 C7 8.2 5 9.4 4 11.3 C1.8 15.1 3.4 20.8 5.5 23.9 C6.6 25.4 7.8 27.1 9.4 27 C11 26.9 11.6 26 13.5 26 C15.4 26 15.9 27 17.6 27 C19.3 26.9 20.4 25.4 21.4 23.9 C22.6 22.2 23.1 20.5 23.1 20.4 C23.1 20.3 19.8 19.1 19.8 15.4 Z"
              fill="#FFFFFF"
            />
            <Path
              d="M16.6 6.2 C17.5 5.1 18.1 3.6 17.9 2 C16.6 2.1 15 2.9 14.1 4 C13.3 4.9 12.6 6.5 12.8 8 C14.2 8.1 15.7 7.3 16.6 6.2 Z"
              fill="#FFFFFF"
            />
          </G>
          <Path
            d="M46.5 14.5 V25.5 M41 20 H52"
            stroke="#FFFFFF"
            strokeWidth={3.3}
            strokeLinecap="round"
            opacity={0.92}
          />
        </Svg>
      );

    case "platform-mubi":
      return (
        <Svg width="100%" height="100%" viewBox="0 0 64 40" preserveAspectRatio="xMidYMid meet">
          <Circle cx={22} cy={10.5} r={3.5} fill="#FFFFFF" />
          <Circle cx={32} cy={10.5} r={3.5} fill="#FFFFFF" />
          <Circle cx={22} cy={20} r={3.5} fill="#FFFFFF" />
          <Circle cx={32} cy={20} r={3.5} fill="#FFFFFF" />
          <Circle cx={42} cy={20} r={3.5} fill="#FFFFFF" />
          <Circle cx={22} cy={29.5} r={3.5} fill="#FFFFFF" />
          <Circle cx={32} cy={29.5} r={3.5} fill="#FFFFFF" />
        </Svg>
      );

    case "platform-tod":
      return (
        <Svg width="100%" height="100%" viewBox="0 0 64 40" preserveAspectRatio="xMidYMid meet">
          <Path
            d="M14 11 H47 M27 11 V30"
            stroke="#F97316"
            strokeWidth={5}
            strokeLinecap="round"
          />
          <Path d="M36.5 18.2 L36.5 30 L47.5 24.1 Z" fill="#FFFFFF" />
        </Svg>
      );

    case "platform-puhutv":
      return (
        <Svg width="100%" height="100%" viewBox="0 0 64 40" preserveAspectRatio="xMidYMid meet">
          <Circle cx={24} cy={20} r={8.5} stroke="#EC4899" strokeWidth={4} fill="none" />
          <Circle cx={40} cy={20} r={8.5} stroke="#EC4899" strokeWidth={4} fill="none" />
          <Circle cx={24} cy={20} r={2.8} fill="#FFFFFF" />
          <Circle cx={40} cy={20} r={2.8} fill="#FFFFFF" />
        </Svg>
      );

    case "platform-tvplus":
      return (
        <Svg width="100%" height="100%" viewBox="0 0 64 40" preserveAspectRatio="xMidYMid meet">
          <Path
            d="M14.5 13.5 A17 17 0 0 0 14.5 26.5 M49.5 13.5 A17 17 0 0 1 49.5 26.5"
            stroke="#FBBF24"
            strokeWidth={2.8}
            strokeLinecap="round"
            opacity={0.78}
            fill="none"
          />
          <Path
            d="M32 9 V31 M21 20 H43"
            stroke="#FBBF24"
            strokeWidth={5.6}
            strokeLinecap="round"
          />
        </Svg>
      );

    case "platform-crunchyroll":
      return (
        <Svg width="100%" height="100%" viewBox="0 0 64 40" preserveAspectRatio="xMidYMid meet">
          <Circle cx={32} cy={20} r={13.5} fill="#FFFFFF" />
          <Circle cx={34.8} cy={20.5} r={10.2} fill="#F47521" />
          <Circle cx={33.8} cy={21.2} r={7.9} fill="#FFFFFF" />
          <Circle cx={37.8} cy={18.8} r={3.1} fill="#F47521" />
        </Svg>
      );

    default:
      return (
        <Svg width="100%" height="100%" viewBox="0 0 64 40" preserveAspectRatio="xMidYMid meet">
          <Path d="M26 11 L26 29 L41 20 Z" fill="#FFFFFF" />
        </Svg>
      );
  }
});
