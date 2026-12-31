import { Platform } from "react-native";

const WSA_OR_EMULATOR_RE =
  /windows|subsystem|wsa|microsoft|hyperv|latte|emulator|sdk_gphone|vbox|genymotion|bluestacks|nox|goldfish|ranchu|generic_x86|x86_64/i;

let cachedIsWsaOrEmulator: boolean | null = null;

/**
 * Detects Windows 11 Subsystem for Android (WSA) and desktop Android emulators
 * using React Native Platform.constants (pure JS, OTA-safe).
 * Used to disable native PixelCopy SurfaceView probing, avoid broken desktop PiP
 * and orientation-lock resize loops, and prefer TextureView on D3D11/ANGLE GPUs.
 */
export function isWsaOrEmulatorDevice(): boolean {
  if (cachedIsWsaOrEmulator !== null) return cachedIsWsaOrEmulator;
  if (Platform.OS !== "android") {
    cachedIsWsaOrEmulator = false;
    return false;
  }
  try {
    const c = (Platform.constants || {}) as Record<string, unknown>;
    const sig = [
      c.Brand,
      c.Manufacturer,
      c.Model,
      c.Fingerprint,
      c.Hardware,
      c.Product,
      c.Board
    ]
      .filter(Boolean)
      .join(" ");
    cachedIsWsaOrEmulator = WSA_OR_EMULATOR_RE.test(sig);
  } catch {
    cachedIsWsaOrEmulator = false;
  }
  return cachedIsWsaOrEmulator;
}

/**
 * Returns true on WSA, emulators, or non-TV desktop/tablet windows where
 * freeform windowing makes orientation locks and Android auto-PiP unstable.
 */
export function isDesktopOrWsaWindow(width: number, height: number): boolean {
  if (isWsaOrEmulatorDevice()) return true;
  if (Platform.OS !== "android" || Platform.isTV) return false;
  return Math.min(width, height) >= 540;
}

/**
 * Returns true on Android TV as well as WSA/emulators so they share identical
 * TV layout, animations/effects, concurrency limits, and poster behavior.
 */
export function isTvOrWsaDevice(): boolean {
  return Boolean(Platform.isTV || isWsaOrEmulatorDevice());
}

