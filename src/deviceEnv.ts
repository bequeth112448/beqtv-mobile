import { Platform } from "react-native";

const WSA_OR_EMULATOR_RE =
  /windows|subsystem|wsa|microsoft|emulator|sdk_gphone|vbox|genymotion|bluestacks|nox|goldfish|ranchu|generic_x86/i;

let cachedIsWsaOrEmulator: boolean | null = null;

/**
 * Detects Windows 11 Subsystem for Android (WSA) and desktop Android emulators
 * using React Native Platform.constants (pure JS, OTA-safe).
 * Used to disable native PixelCopy SurfaceView probing and prefer TextureView
 * on virtualized D3D11/ANGLE GPU compositors where PixelCopy can deadlock/crash.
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
