export type FrozenFrameEvent = {
  reason: "frozen" | "black";
  durationMs: number;
  avgDiff?: number;
  avgLuma?: number;
};

type NativeBeqTvFrameMonitorModule = {
  startMonitoring(intervalMs?: number, thresholdMs?: number): boolean;
  stopMonitoring(): boolean;
  resetBaseline(): boolean;
  addListener?: (
    eventName: "onFrozenFrame",
    listener: (payload: FrozenFrameEvent) => void
  ) => { remove(): void };
};

let cachedMod: NativeBeqTvFrameMonitorModule | null | undefined;

function getNativeFrameMonitor(): NativeBeqTvFrameMonitorModule | null {
  if (cachedMod !== undefined) return cachedMod;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const expoCore = require("expo-modules-core") as {
      requireOptionalNativeModule?: <T>(name: string) => T | null;
    };
    const mod =
      expoCore?.requireOptionalNativeModule?.<NativeBeqTvFrameMonitorModule>(
        "BeqTvFrameMonitor"
      );
    cachedMod =
      mod &&
      typeof mod.startMonitoring === "function" &&
      typeof mod.stopMonitoring === "function"
        ? mod
        : null;
  } catch {
    cachedMod = null;
  }
  return cachedMod;
}

export function isNativeFrameMonitorSupported(): boolean {
  return getNativeFrameMonitor() !== null;
}

export function startNativeFrameMonitor(
  intervalMs = 2000,
  thresholdMs = 5000
): boolean {
  const mod = getNativeFrameMonitor();
  if (!mod) return false;
  try {
    return Boolean(mod.startMonitoring(intervalMs, thresholdMs));
  } catch {
    return false;
  }
}

export function stopNativeFrameMonitor(): void {
  const mod = getNativeFrameMonitor();
  if (!mod) return;
  try {
    mod.stopMonitoring();
  } catch {
    // Ignore on release
  }
}

export function resetNativeFrameMonitor(): void {
  const mod = getNativeFrameMonitor();
  if (!mod) return;
  try {
    mod.resetBaseline();
  } catch {
    // Ignore on release
  }
}

export function subscribeFrozenFrame(
  listener: (event: FrozenFrameEvent) => void
): () => void {
  const mod = getNativeFrameMonitor();
  if (!mod || typeof mod.addListener !== "function") {
    return () => {};
  }
  try {
    const sub = mod.addListener("onFrozenFrame", event => {
      if (event && (event.reason === "frozen" || event.reason === "black")) {
        listener(event);
      }
    });
    return () => {
      try {
        sub.remove();
      } catch {
        // Ignore
      }
    };
  } catch {
    return () => {};
  }
}
