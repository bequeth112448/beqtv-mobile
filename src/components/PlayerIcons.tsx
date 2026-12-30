import React from "react";
import Svg, { Circle, Line, Path, Polygon, Polyline, Rect, Text as SvgText } from "react-native-svg";
import { COLORS } from "../theme";

type IconProps = {
  size?: number;
  color?: string;
  strokeWidth?: number;
};

export const PlayIcon = React.memo(function PlayIcon({ size = 20, color = COLORS.text }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Polygon points="6.5 4.5 19.5 12 6.5 19.5" fill={color} />
    </Svg>
  );
});

export const PauseIcon = React.memo(function PauseIcon({ size = 20, color = COLORS.text }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="6" y="4.5" width="4.2" height="15" rx="1.4" fill={color} />
      <Rect x="13.8" y="4.5" width="4.2" height="15" rx="1.4" fill={color} />
    </Svg>
  );
});

export const SkipBackIcon = React.memo(function SkipBackIcon({ size = 20, color = COLORS.text }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Polygon points="19 20 9 12 19 4" fill={color} />
      <Rect x="5" y="4.5" width="2.4" height="15" rx="1.2" fill={color} />
    </Svg>
  );
});

export const SkipForwardIcon = React.memo(function SkipForwardIcon({ size = 20, color = COLORS.text }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Polygon points="5 4 15 12 5 20" fill={color} />
      <Rect x="16.6" y="4.5" width="2.4" height="15" rx="1.2" fill={color} />
    </Svg>
  );
});

export const Replay15Icon = React.memo(function Replay15Icon({ size = 24, color = COLORS.text, strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3.5 12a8.5 8.5 0 1 0 2.5-6L3.5 8.5"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Polyline
        points="3.5 3.8 3.5 8.5 8.2 8.5"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <SvgText
        x="12.2"
        y="15.3"
        fill={color}
        fontSize="7.4"
        fontWeight="800"
        textAnchor="middle"
      >
        15
      </SvgText>
    </Svg>
  );
});

export const Forward15Icon = React.memo(function Forward15Icon({ size = 24, color = COLORS.text, strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M20.5 12a8.5 8.5 0 1 1-2.5-6l2.5 2.5"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Polyline
        points="20.5 3.8 20.5 8.5 15.8 8.5"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <SvgText
        x="11.8"
        y="15.3"
        fill={color}
        fontSize="7.4"
        fontWeight="800"
        textAnchor="middle"
      >
        15
      </SvgText>
    </Svg>
  );
});

export const PipIcon = React.memo(function PipIcon({ size = 18, color = COLORS.text, strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M21 9V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Rect x="12" y="12.5" width="9.5" height="7.5" rx="1.6" fill={color} />
    </Svg>
  );
});

export const ExpandIcon = React.memo(function ExpandIcon({ size = 18, color = COLORS.text, strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Polyline points="15 3 21 3 21 9" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Polyline points="9 21 3 21 3 15" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Line x1="21" y1="3" x2="14" y2="10" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Line x1="3" y1="21" x2="10" y2="14" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </Svg>
  );
});

export const ArrowUpRightIcon = React.memo(function ArrowUpRightIcon({ size = 16, color = COLORS.text, strokeWidth = 2.2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Line x1="7" y1="17" x2="17" y2="7" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Polyline points="8 7 17 7 17 16" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
});

export const ChannelsIcon = React.memo(function ChannelsIcon({ size = 18, color = COLORS.text, strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Line x1="4" y1="7" x2="20" y2="7" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Line x1="4" y1="12" x2="16" y2="12" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Line x1="4" y1="17" x2="20" y2="17" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </Svg>
  );
});

export const EpisodesIcon = React.memo(function EpisodesIcon({ size = 18, color = COLORS.text, strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="4" width="18" height="14" rx="2.5" stroke={color} strokeWidth={strokeWidth} />
      <Line x1="7" y1="21" x2="17" y2="21" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Polygon points="10 8.5 15.5 11 10 13.5" fill={color} />
    </Svg>
  );
});

export const SlidersIcon = React.memo(function SlidersIcon({ size = 18, color = COLORS.text, strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Line x1="4" y1="7" x2="20" y2="7" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Circle cx="9" cy="7" r="2.2" fill={color} />
      <Line x1="4" y1="12" x2="20" y2="12" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Circle cx="15" cy="12" r="2.2" fill={color} />
      <Line x1="4" y1="17" x2="20" y2="17" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Circle cx="11" cy="17" r="2.2" fill={color} />
    </Svg>
  );
});

export const SearchIcon = React.memo(function SearchIcon({ size = 16, color = COLORS.text, strokeWidth = 2.2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="11" cy="11" r="6.8" stroke={color} strokeWidth={strokeWidth} />
      <Line x1="16.2" y1="16.2" x2="21" y2="21" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </Svg>
  );
});

export const CloseIcon = React.memo(function CloseIcon({ size = 18, color = COLORS.text, strokeWidth = 2.2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Line x1="6" y1="6" x2="18" y2="18" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Line x1="18" y1="6" x2="6" y2="18" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </Svg>
  );
});

export const CheckIcon = React.memo(function CheckIcon({ size = 14, color = "#050506", strokeWidth = 3 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Polyline points="4.5 12.5 9.8 18 19.5 6.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
});

export const ChevronDownIcon = React.memo(function ChevronDownIcon({ size = 14, color = COLORS.text, strokeWidth = 2.3 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Polyline points="6 9 12 15 18 9" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
});

export const ChevronRightIcon = React.memo(function ChevronRightIcon({ size = 16, color = COLORS.text, strokeWidth = 2.3 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Polyline points="9 6 15 12 9 18" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
});

export const FolderIcon = React.memo(function FolderIcon({ size = 15, color = COLORS.text, strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3 7a2 2 0 0 1 2-2h4.2l2 2.2H19a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
    </Svg>
  );
});

export const AlertCircleIcon = React.memo(function AlertCircleIcon({ size = 22, color = COLORS.error, strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth={strokeWidth} />
      <Line x1="12" y1="8" x2="12" y2="12.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Circle cx="12" cy="16.2" r="1" fill={color} />
    </Svg>
  );
});

export const RefreshIcon = React.memo(function RefreshIcon({ size = 16, color = COLORS.background, strokeWidth = 2.2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M20 12a8 8 0 1 1-2.35-5.65L20 8.5"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Polyline points="20 3.5 20 8.5 15 8.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
});

export const TvIcon = React.memo(function TvIcon({ size = 28, color = COLORS.accent, strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="2.5" y="7" width="19" height="14" rx="2.5" stroke={color} strokeWidth={strokeWidth} />
      <Polyline points="17 2.5 12 7 7 2.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Polygon points="10 11 15.5 14 10 17" fill={color} />
    </Svg>
  );
});

export const UploadIcon = React.memo(function UploadIcon({ size = 18, color = COLORS.accent, strokeWidth = 2.1 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M21 15v3.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V15"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Polyline points="16.5 8 12 3.5 7.5 8" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Line x1="12" y1="3.5" x2="12" y2="15" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </Svg>
  );
});

export const EditIcon = React.memo(function EditIcon({ size = 14, color = COLORS.accent, strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 20h9"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
      <Path
        d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
    </Svg>
  );
});

export const TrashIcon = React.memo(function TrashIcon({ size = 14, color = COLORS.error, strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Line x1="4" y1="7" x2="20" y2="7" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Path d="M9 7V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v2" stroke={color} strokeWidth={strokeWidth} />
      <Path d="M6.5 7l.9 12a2 2 0 0 0 2 1.8h5.2a2 2 0 0 0 2-1.8L17.5 7" stroke={color} strokeWidth={strokeWidth} strokeLinejoin="round" />
    </Svg>
  );
});

export const CastIcon = React.memo(function CastIcon({ size = 18, color = COLORS.text, strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M2 16.1A5 5 0 0 1 5.9 20M2 12.05A9 9 0 0 1 9.95 20M2 8V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx="2.5" cy="19.5" r="1.2" fill={color} />
    </Svg>
  );
});

export const PhoneDeviceIcon = React.memo(function PhoneDeviceIcon({ size = 18, color = COLORS.text, strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="6.5" y="2.5" width="11" height="19" rx="2.2" stroke={color} strokeWidth={strokeWidth} />
      <Line x1="10.5" y1="18.2" x2="13.5" y2="18.2" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </Svg>
  );
});

export const WifiIcon = React.memo(function WifiIcon({ size = 18, color = COLORS.text, strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M5 12.55a11 11 0 0 1 14.08 0" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Path d="M1.42 9a16 16 0 0 1 21.16 0" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Path d="M8.53 16.11a6 6 0 0 1 6.95 0" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Circle cx="12" cy="19.8" r="1.3" fill={color} />
    </Svg>
  );
});

export const PlusIcon = React.memo(function PlusIcon({ size = 16, color = COLORS.text, strokeWidth = 2.4 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Line x1="12" y1="5" x2="12" y2="19" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Line x1="5" y1="12" x2="19" y2="12" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </Svg>
  );
});

export const StopIcon = React.memo(function StopIcon({ size = 16, color = COLORS.text }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="6" y="6" width="12" height="12" rx="2" fill={color} />
    </Svg>
  );
});

export const RemoteIcon = React.memo(function RemoteIcon({ size = 18, color = COLORS.text, strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="7" y="2.5" width="10" height="19" rx="3" stroke={color} strokeWidth={strokeWidth} />
      <Circle cx="12" cy="8.5" r="2.2" stroke={color} strokeWidth={strokeWidth} />
      <Circle cx="10.2" cy="14" r="0.9" fill={color} />
      <Circle cx="13.8" cy="14" r="0.9" fill={color} />
      <Circle cx="10.2" cy="17.2" r="0.9" fill={color} />
      <Circle cx="13.8" cy="17.2" r="0.9" fill={color} />
    </Svg>
  );
});

export const UnlinkIcon = React.memo(function UnlinkIcon({ size = 16, color = COLORS.error, strokeWidth = 2.1 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M18.84 12.25l1.72-1.71a4.5 4.5 0 0 0-6.36-6.36l-1.72 1.71" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Path d="M5.17 11.75l-1.72 1.71a4.5 4.5 0 0 0 6.36 6.36l1.71-1.71" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Line x1="4" y1="4" x2="20" y2="20" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </Svg>
  );
});

export const ArrowLeftIcon = React.memo(function ArrowLeftIcon({ size = 20, color = COLORS.text, strokeWidth = 2.2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Line x1="19" y1="12" x2="5" y2="12" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Polyline
        points="11.5 18.5 5 12 11.5 5.5"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
});

export const BookmarkIcon = React.memo(function BookmarkIcon({ size = 18, color = COLORS.text, strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6 3.5h12a1 1 0 0 1 1 1V20.5l-7-4.2-7 4.2V4.5a1 1 0 0 1 1-1Z"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
});

export const BookmarkFilledIcon = React.memo(function BookmarkFilledIcon({ size = 18, color = COLORS.accent }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6 3.5h12a1 1 0 0 1 1 1V20.5l-7-4.2-7 4.2V4.5a1 1 0 0 1 1-1Z"
        fill={color}
        stroke={color}
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
    </Svg>
  );
});

export const StarIcon = React.memo(function StarIcon({ size = 18, color = COLORS.muted, strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3.2l2.7 5.5 6.1.9-4.4 4.3 1 6-5.4-2.8-5.4 2.8 1-6-4.4-4.3 6.1-.9L12 3.2Z"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
});

export const StarFilledIcon = React.memo(function StarFilledIcon({ size = 18, color = COLORS.amber }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3.2l2.7 5.5 6.1.9-4.4 4.3 1 6-5.4-2.8-5.4 2.8 1-6-4.4-4.3 6.1-.9L12 3.2Z"
        fill={color}
        stroke={color}
        strokeWidth={1.2}
        strokeLinejoin="round"
      />
    </Svg>
  );
});

export const SettingsGearIcon = React.memo(function SettingsGearIcon({
  size = 18,
  color = COLORS.text,
  strokeWidth = 2
}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="3.2" stroke={color} strokeWidth={strokeWidth} />
      <Path
        d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
});

export const SubtitleIcon = React.memo(function SubtitleIcon({
  size = 18,
  color = COLORS.text,
  strokeWidth = 2
}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect
        x="2.5"
        y="4.5"
        width="19"
        height="15"
        rx="2.6"
        stroke={color}
        strokeWidth={strokeWidth}
      />
      <Line x1="6.5" y1="11.5" x2="11.5" y2="11.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Line x1="14" y1="11.5" x2="17.5" y2="11.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Line x1="6.5" y1="15.2" x2="9.5" y2="15.2" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Line x1="12" y1="15.2" x2="17.5" y2="15.2" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </Svg>
  );
});

export const EpgIcon = React.memo(function EpgIcon({
  size = 18,
  color = COLORS.text,
  strokeWidth = 2
}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect
        x="3"
        y="4.5"
        width="18"
        height="16"
        rx="2.6"
        stroke={color}
        strokeWidth={strokeWidth}
      />
      <Line x1="3" y1="9.5" x2="21" y2="9.5" stroke={color} strokeWidth={strokeWidth} />
      <Line x1="8" y1="2.6" x2="8" y2="6" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Line x1="16" y1="2.6" x2="16" y2="6" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Line x1="7" y1="13.5" x2="17" y2="13.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <Line x1="7" y1="17" x2="13" y2="17" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </Svg>
  );
});

