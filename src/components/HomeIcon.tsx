import React from "react";
import Svg, { Path, Polyline } from "react-native-svg";
import { COLORS } from "../theme";

type HomeIconProps = {
  size?: number;
  color?: string;
};

export function HomeIcon({ size = 18, color = COLORS.text }: HomeIconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Polyline
        points="3 10.5 12 3 21 10.5"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
