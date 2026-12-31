import React, { useCallback, useEffect, useRef } from "react";
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import { getGlobalTvScrollDurationMs } from "./tvScale";

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * Fast, fluid eased scrolling for Android TV lists. Immediate frame-1 response
 * with silky deceleration and guarded scroll calls so unmounted lists never crash.
 */
export class SmoothScroller {
  private current = 0;
  private animating = false;
  private raf: number | null = null;
  private lastTarget = Number.NaN;

  constructor(private readonly axis: "x" | "y") {}

  /** Pass to the list's onScroll (with scrollEventThrottle={16}). */
  onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (this.animating) return;
    const offset = e?.nativeEvent?.contentOffset;
    if (!offset) return;
    const next = this.axis === "x" ? offset.x : offset.y;
    if (Number.isFinite(next)) this.current = next;
  };

  cancel() {
    if (this.raf != null) cancelAnimationFrame(this.raf);
    this.raf = null;
    this.animating = false;
  }

  animateTo(target: number, apply: (offset: number) => void, duration?: number) {
    if (!Number.isFinite(target)) return;
    const to = Math.max(0, target);
    if (this.animating && Math.abs(to - this.lastTarget) < 1) return;
    const from = this.current;
    if (Math.abs(to - from) < 2) return;
    this.cancel();
    this.lastTarget = to;
    this.animating = true;
    const start = Date.now();
    const base = duration ?? getGlobalTvScrollDurationMs();
    const dur = Math.min(Math.max(base * 1.35, 340), Math.max(180, base * 0.72 + Math.abs(to - from) * 0.14));
    const step = () => {
      try {
        const t = Math.min(1, (Date.now() - start) / dur);
        const value = from + (to - from) * easeOutCubic(t);
        this.current = value;
        apply(value);
        if (t < 1) {
          this.raf = requestAnimationFrame(step);
        } else {
          this.raf = null;
          this.animating = false;
        }
      } catch {
        this.raf = null;
        this.animating = false;
      }
    };
    this.raf = requestAnimationFrame(step);
  }
}

/** Hook: slow eased horizontal focus-scroll for a TV carousel (viewPosition ≈ 0.2). */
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
