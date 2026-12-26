import { createContext, useContext, useMemo } from "react";
import { Platform, useWindowDimensions } from "react-native";

export const TvModeContext = createContext<boolean>(Platform.isTV);

export function useIsTvMode(): boolean {
  return useContext(TvModeContext);
}

export type TvScale = {
  isTv: boolean;
  /** Resolution multiplier: 1.0 on mobile, 1.0 at 960dp TV up to ~1.30 on 1920dp TV */
  k: number;
  width: number;
  height: number;
  /** Font size helper: returns mobilePx on phone, or scaled TV size (base defaults to mobilePx * 1.32) */
  font: (mobilePx: number, tvBasePx?: number) => number;
  /** Dimension helper for icons, avatars, logos, heights, radii */
  dim: (mobilePx: number, tvBasePx?: number) => number;
  /** Padding / spacing helper */
  pad: (mobilePx: number, tvBasePx?: number) => number;
};

export function computeTvScale(
  isTvLayout: boolean,
  width: number,
  height: number
): TvScale {
  if (!isTvLayout) {
    return {
      isTv: false,
      k: 1,
      width,
      height,
      font: (mobilePx: number) => mobilePx,
      dim: (mobilePx: number) => mobilePx,
      pad: (mobilePx: number) => mobilePx
    };
  }

  // Android TV logical dp widths are typically 960dp (1080p@2x), 1280dp (720p/1080p@1.5x), or 1920dp (4K@2x).
  // Clamp multiplier so text & controls stay well-proportioned across all TV resolutions.
  const k = Math.min(1.28, Math.max(1.0, 1 + ((width - 960) / 960) * 0.28));

  return {
    isTv: true,
    k,
    width,
    height,
    font: (mobilePx: number, tvBasePx?: number) =>
      Math.round((tvBasePx ?? mobilePx * 1.34) * k),
    dim: (mobilePx: number, tvBasePx?: number) =>
      Math.round((tvBasePx ?? mobilePx * 1.28) * k),
    pad: (mobilePx: number, tvBasePx?: number) =>
      Math.round((tvBasePx ?? mobilePx * 1.22) * k)
  };
}

export function useTvScale(isTvLayout: boolean): TvScale {
  const { width, height } = useWindowDimensions();
  return useMemo(
    () => computeTvScale(isTvLayout, width, height),
    [isTvLayout, width, height]
  );
}
