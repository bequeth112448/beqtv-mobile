import { useCallback, useEffect, useRef } from "react";
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from "react-native";

/**
 * Lightweight passive scroll tracker for Android TV.
 * Deliberately does NOT call scrollToOffset synchronously inside onFocus —
 * fighting Android TV's native D-pad focus engine with instant JS scroll jumps
 * causes rapid focus ping-ponging across rows and cards.
 */
export class SmoothScroller {
  private current = 0;

  constructor(private readonly axis: "x" | "y") {}

  onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offset = e?.nativeEvent?.contentOffset;
    if (!offset) return;
    const next = this.axis === "x" ? offset.x : offset.y;
    if (Number.isFinite(next)) this.current = next;
  };

  cancel() {
    // No active animation loop.
  }

  animateTo(target: number, apply: (offset: number) => void, _duration?: number) {
    if (!Number.isFinite(target)) return;
    const to = Math.max(0, target);
    if (Math.abs(to - this.current) < 4) return;
    // Only defer deliberate jumps (e.g. "back to top") to the next frame so onFocus never fights layout.
    requestAnimationFrame(() => {
      try {
        this.current = to;
        apply(to);
      } catch {
        // Ignore unmounted list errors.
      }
    });
  }
}

/**
 * Hook kept API-compatible for TV carousels.
 * Relies on Android TV's native focus scrolling so D-pad navigation stays 100% stable.
 */
export function useTvHorizontalScroll(
  _listRef: React.RefObject<{ scrollToOffset: (p: { offset: number; animated: boolean }) => void } | null>,
  _slotSize: number,
  _count: number
) {
  const scroller = useRef(new SmoothScroller("x")).current;
  useEffect(() => () => scroller.cancel(), [scroller]);
  const onLayout = useCallback((_e: LayoutChangeEvent) => {}, []);
  const scrollToIndex = useCallback((_index: number) => {}, []);
  return { onScroll: scroller.onScroll, onLayout, scrollToIndex };
}
