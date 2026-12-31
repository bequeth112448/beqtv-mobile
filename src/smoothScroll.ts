import { useCallback, useEffect, useRef } from "react";
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from "react-native";

/**
 * Lightweight, zero-animation instant scroller for Android TV.
 * Avoids requestAnimationFrame JS-bridge loops that drop frames or spike memory on low-end TVs.
 */
export class SmoothScroller {
  private current = 0;

  constructor(private readonly axis: "x" | "y") {}

  /** Pass to the list's onScroll. */
  onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offset = e?.nativeEvent?.contentOffset;
    if (!offset) return;
    const next = this.axis === "x" ? offset.x : offset.y;
    if (Number.isFinite(next)) this.current = next;
  };

  cancel() {
    // No active animation loop on low-RAM TV mode.
  }

  animateTo(target: number, apply: (offset: number) => void, _duration?: number) {
    if (!Number.isFinite(target)) return;
    const to = Math.max(0, target);
    if (Math.abs(to - this.current) < 2) return;
    try {
      this.current = to;
      apply(to);
    } catch {
      // Ignore unmounted list errors.
    }
  }
}

/** Hook: lightweight horizontal focus-scroll for a TV carousel (viewPosition ≈ 0.2). */
export function useTvHorizontalScroll(
  listRef: React.RefObject<{ scrollToOffset: (p: { offset: number; animated: boolean }) => void } | null>,
  slotSize: number,
  count: number
) {
  const scroller = useRef(new SmoothScroller("x")).current;
  const viewW = useRef(0);
  useEffect(() => () => scroller.cancel(), [scroller]);
  const onLayout = useCallback((e: LayoutChangeEvent) => {
    viewW.current = e.nativeEvent.layout.width;
  }, []);
  const scrollToIndex = useCallback(
    (index: number) => {
      const vw = viewW.current || 1200;
      const maxOff = Math.max(0, count * slotSize + 28 - vw);
      const target = Math.min(maxOff, Math.max(0, 14 + index * slotSize - 0.2 * (vw - slotSize)));
      scroller.animateTo(target, o => listRef.current?.scrollToOffset({ offset: o, animated: false }));
    },
    [count, listRef, scroller, slotSize]
  );
  return { onScroll: scroller.onScroll, onLayout, scrollToIndex };
}
