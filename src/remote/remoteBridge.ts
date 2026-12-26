import type { EpisodeItem } from "../cloudstream/types";
import type { PlaybackSource } from "../components/VideoPlayerBar";

export type RemoteDeviceType = "tv" | "phone";

export type RemotePeer = {
  id: string;
  name: string;
  deviceType: RemoteDeviceType;
  ip: string;
  port: number;
  nowPlaying?: string;
  lastSeen?: number;
};

export type LocalDeviceInfo = {
  id: string;
  name: string;
  deviceType: RemoteDeviceType;
  ip: string;
  port: number;
};

export type RemoteSourceOption = {
  url: string;
  label: string;
  quality?: string;
};

export type RemotePlaybackStatus = {
  title: string;
  subtitle: string;
  url: string;
  isLive: boolean;
  isPaused: boolean;
  currentTime: number;
  duration: number;
  quality?: string;
  activeScreen: string;
  sources?: RemoteSourceOption[];
  isSeries?: boolean;
  hasPrevEpisode?: boolean;
  hasNextEpisode?: boolean;
};

export type RemoteCommand =
  | {
      action: "play_source";
      source: PlaybackSource;
      availableSources?: PlaybackSource[];
      episodes?: EpisodeItem[];
    }
  | { action: "select_source"; url: string }
  | { action: "toggle_play" }
  | { action: "play" }
  | { action: "pause" }
  | { action: "seek_by"; seconds: number }
  | { action: "seek_to"; seconds: number }
  | { action: "step_channel"; direction: -1 | 1 }
  | { action: "home" }
  | { action: "close_player" }
  | { action: "navigate"; screen: "home" | "live" | "discover" | "plugins" | "settings" }
  | {
      action: "peer_heartbeat";
      peer: {
        id: string;
        name: string;
        deviceType: RemoteDeviceType;
        ip?: string;
        port?: number;
      };
    }
  | { action: "peer_disconnect"; peerId: string };

type NativeBeqTvRemoteModule = {
  isAvailable(): boolean;
  startService(): Promise<string>;
  stopService(): Promise<boolean>;
  discoverNow(): Promise<string>;
  updateStatus(statusJson: string, title: string): void;
  updateStatusQuiet?: (statusJson: string, title: string) => void;
  canInstallPackages?: () => boolean;
  openInstallPermissionSettings?: () => Promise<boolean>;
  installApk?: (fileUriOrPath: string) => Promise<boolean>;
  addListener?: (
    eventName: "onPeersChanged" | "onRemoteCommand",
    listener: (payload: { peersJson?: string; commandJson?: string }) => void
  ) => { remove(): void };
};

let cachedMod: NativeBeqTvRemoteModule | null | undefined;

function getNativeRemote(): NativeBeqTvRemoteModule | null {
  if (cachedMod !== undefined) return cachedMod;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const expoCore = require("expo-modules-core") as {
      requireOptionalNativeModule?: <T>(name: string) => T | null;
    };
    const mod = expoCore?.requireOptionalNativeModule?.<NativeBeqTvRemoteModule>("BeqTvRemote");
    cachedMod = mod && typeof mod.isAvailable === "function" && mod.isAvailable() ? mod : null;
  } catch {
    cachedMod = null;
  }
  return cachedMod;
}

export function isNativeRemoteSupported(): boolean {
  return getNativeRemote() !== null;
}

export function isNativeApkInstallerSupported(): boolean {
  const mod = getNativeRemote();
  return Boolean(mod && typeof mod.installApk === "function");
}

export function canNativeInstallPackages(): boolean | null {
  const mod = getNativeRemote();
  if (!mod || typeof mod.canInstallPackages !== "function") return null;
  try {
    return Boolean(mod.canInstallPackages());
  } catch {
    return null;
  }
}

export async function openNativeInstallPermissionSettings(): Promise<boolean> {
  const mod = getNativeRemote();
  if (!mod || typeof mod.openInstallPermissionSettings !== "function") return false;
  try {
    return Boolean(await mod.openInstallPermissionSettings());
  } catch {
    return false;
  }
}

export async function installNativeApk(
  fileUriOrPath: string
): Promise<{ ok: boolean; needsPermission?: boolean; error?: string }> {
  const mod = getNativeRemote();
  if (!mod || typeof mod.installApk !== "function") {
    return { ok: false, error: "Bu APK sürümünde yerleşik paket yükleyici bulunmuyor." };
  }
  try {
    await mod.installApk(fileUriOrPath);
    return { ok: true };
  } catch (err) {
    const code = (err as { code?: string })?.code || "";
    const message = err instanceof Error ? err.message : "Kurulum başlatılamadı.";
    if (code === "INSTALL_PERMISSION_REQUIRED") {
      return { ok: false, needsPermission: true, error: message };
    }
    return { ok: false, error: message };
  }
}

export async function startRemoteService(): Promise<LocalDeviceInfo | null> {
  const mod = getNativeRemote();
  if (!mod) return null;
  try {
    const raw = await mod.startService();
    return JSON.parse(raw) as LocalDeviceInfo;
  } catch {
    return null;
  }
}

export async function discoverRemotePeers(): Promise<RemotePeer[]> {
  const mod = getNativeRemote();
  if (!mod) return [];
  try {
    const raw = await mod.discoverNow();
    const list = JSON.parse(raw) as RemotePeer[];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function updateLocalRemoteStatus(status: RemotePlaybackStatus): void {
  const mod = getNativeRemote();
  if (!mod) return;
  try {
    mod.updateStatus(JSON.stringify(status), status.title || "");
  } catch {
    // ignore
  }
}

export function updateLocalRemoteStatusQuiet(status: RemotePlaybackStatus): void {
  const mod = getNativeRemote();
  if (!mod || typeof mod.updateStatusQuiet !== "function") return;
  try {
    mod.updateStatusQuiet(JSON.stringify(status), status.title || "");
  } catch {
    // ignore
  }
}

export function subscribeRemotePeers(
  onPeers: (peers: RemotePeer[]) => void
): () => void {
  const mod = getNativeRemote();
  if (!mod?.addListener) return () => {};
  const sub = mod.addListener("onPeersChanged", payload => {
    if (!payload?.peersJson) return;
    try {
      const parsed = JSON.parse(payload.peersJson) as RemotePeer[];
      if (Array.isArray(parsed)) onPeers(parsed);
    } catch {
      // ignore
    }
  });
  return () => {
    try {
      sub.remove();
    } catch {
      // ignore
    }
  };
}

export function subscribeRemoteCommands(
  onCommand: (cmd: RemoteCommand) => void
): () => void {
  const mod = getNativeRemote();
  if (!mod?.addListener) return () => {};
  const sub = mod.addListener("onRemoteCommand", payload => {
    if (!payload?.commandJson) return;
    try {
      const parsed = JSON.parse(payload.commandJson) as RemoteCommand;
      if (parsed && typeof parsed.action === "string") {
        onCommand(parsed);
      }
    } catch {
      // ignore
    }
  });
  return () => {
    try {
      sub.remove();
    } catch {
      // ignore
    }
  };
}

export function parseHostAndPort(input: string, defaultPort = 47588): { ip: string; port: number } | null {
  const cleaned = input.trim().replace(/^https?:\/\//i, "").replace(/\/.*$/, "");
  if (!cleaned) return null;
  const parts = cleaned.split(":");
  const ip = parts[0]?.trim();
  if (!ip) return null;
  const port = parts[1] ? parseInt(parts[1], 10) : defaultPort;
  if (!Number.isFinite(port) || port <= 0 || port > 65535) return null;
  return { ip, port };
}

export async function pingRemotePeer(
  ip: string,
  port = 47588,
  timeoutMs = 2500
): Promise<RemotePeer> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(`http://${ip}:${port}/ping`, {
      method: "GET",
      signal: controller.signal
    });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    const data = (await resp.json()) as Partial<RemotePeer>;
    if (!data?.id) {
      throw new Error("Geçersiz BeqTV yanıtı");
    }
    return {
      id: data.id,
      name: data.name || `BeqTV (${ip})`,
      deviceType: data.deviceType === "tv" ? "tv" : "phone",
      ip: data.ip || ip,
      port: data.port || port,
      nowPlaying: data.nowPlaying || "",
      lastSeen: Date.now()
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchRemotePeerStatus(
  peer: RemotePeer,
  timeoutMs = 2000
): Promise<RemotePlaybackStatus | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(`http://${peer.ip}:${peer.port}/status`, {
      method: "GET",
      signal: controller.signal
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as RemotePlaybackStatus;
    if (!data || typeof data.title !== "string") return null;
    return data;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function sendRemoteCommand(
  peer: RemotePeer,
  command: RemoteCommand,
  timeoutMs = 3500
): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(`http://${peer.ip}:${peer.port}/command`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(command),
      signal: controller.signal
    });
    return resp.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
