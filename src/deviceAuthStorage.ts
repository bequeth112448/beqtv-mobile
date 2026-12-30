import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { File as ExpoFile, Paths } from "expo-file-system";
import {
  EMPTY_DEVICE_REGISTRY,
  generateDeviceCode,
  normalizeDeviceCode,
  parseDeviceRegistryJson,
  type DeviceRecord,
  type DeviceRegistry
} from "./deviceAuthLogic";

const DEVICE_CODE_KEY = "beqtv_device_code_v1";
const ADMIN_UNLOCK_KEY = "beqtv_admin_unlocked_v1";
const ADMIN_SESSION_TOKEN_KEY = "beqtv_admin_session_token_v1";
const ADMIN_SESSION_EMAIL_KEY = "beqtv_admin_session_email_v1";
const REGISTRY_CACHE_FILE = new ExpoFile(Paths.document, "beqtv-device-registry-cache.json");

export const DEVICE_ADMIN_PANEL_URL =
  "https://beqtv-admin-panel-1036232014745.europe-west2.run.app";

export function getLocalDeviceName(): string {
  try {
    const c = (Platform.constants || {}) as {
      Model?: string;
      Manufacturer?: string;
      Brand?: string;
    };
    const model = String(c.Model || "").trim();
    const rawMfg = String(c.Manufacturer || c.Brand || "").trim();
    const mfg = rawMfg ? rawMfg.charAt(0).toUpperCase() + rawMfg.slice(1) : "";
    if (mfg && model && !model.toLowerCase().startsWith(mfg.toLowerCase())) {
      return `${mfg} ${model}`.slice(0, 60);
    }
    return (model || mfg || "").slice(0, 60);
  } catch {
    return "";
  }
}

export type FirebaseDeviceCheckResponse = {
  gateEnabled: boolean;
  allowed: boolean;
  reason: "gate_disabled" | "approved" | "pending" | "blocked" | "expired";
  entry?: AdminDeviceItem;
};

export type AdminDeviceItem = {
  code: string;
  status?: "pending" | "approved" | "blocked" | string;
  label?: string;
  deviceName?: string;
  deviceType?: "tv" | "mobile" | string;
  appVersion?: string;
  createdAt?: string;
  updatedAt?: string;
  expiresAt?: string;
  lastSeenAt?: string;
};

export type AdminDevicesResponse = {
  version?: number;
  gateEnabled: boolean;
  updatedAt: string;
  devices: AdminDeviceItem[];
};

export type AdminPairStartResponse = {
  sessionId: string;
  pollSecret: string;
  expiresAt: string;
  pairUrl: string;
};

export type AdminPairPollResponse = {
  status: "pending" | "authorized" | "expired";
  token?: string;
  email?: string;
};

export type FirebaseDeviceCheckResult = {
  registry: DeviceRegistry | null;
  status: FirebaseDeviceCheckResponse | null;
  offline: boolean;
};

export async function getOrCreateDeviceCode(): Promise<string> {
  try {
    const existing = await SecureStore.getItemAsync(DEVICE_CODE_KEY);
    const normalized = normalizeDeviceCode(existing || "");
    if (normalized) return normalized;
  } catch {
    // ignore SecureStore read error
  }
  const created = generateDeviceCode();
  try {
    await SecureStore.setItemAsync(DEVICE_CODE_KEY, created);
  } catch {
    // ignore SecureStore write error
  }
  return created;
}

export async function loadAdminUnlocked(): Promise<boolean> {
  try {
    const val = await SecureStore.getItemAsync(ADMIN_UNLOCK_KEY);
    return val === "1";
  } catch {
    return false;
  }
}

export async function saveAdminUnlocked(unlocked: boolean): Promise<void> {
  try {
    if (unlocked) {
      await SecureStore.setItemAsync(ADMIN_UNLOCK_KEY, "1");
    } else {
      await SecureStore.deleteItemAsync(ADMIN_UNLOCK_KEY);
    }
  } catch {
    // ignore
  }
}

export async function loadAdminSession(): Promise<{ token: string; email: string }> {
  try {
    const [token, email] = await Promise.all([
      SecureStore.getItemAsync(ADMIN_SESSION_TOKEN_KEY),
      SecureStore.getItemAsync(ADMIN_SESSION_EMAIL_KEY)
    ]);
    return {
      token: (token || "").trim(),
      email: (email || "").trim()
    };
  } catch {
    return { token: "", email: "" };
  }
}

export async function saveAdminSession(token: string, email: string): Promise<void> {
  try {
    const cleanToken = (token || "").trim();
    const cleanEmail = (email || "").trim();
    if (cleanToken) {
      await SecureStore.setItemAsync(ADMIN_SESSION_TOKEN_KEY, cleanToken);
      if (cleanEmail) {
        await SecureStore.setItemAsync(ADMIN_SESSION_EMAIL_KEY, cleanEmail);
      }
    } else {
      await SecureStore.deleteItemAsync(ADMIN_SESSION_TOKEN_KEY);
      await SecureStore.deleteItemAsync(ADMIN_SESSION_EMAIL_KEY);
    }
  } catch {
    // ignore
  }
}

export async function loadCachedDeviceRegistry(): Promise<DeviceRegistry | null> {
  try {
    if (!REGISTRY_CACHE_FILE.exists) return null;
    const text = await REGISTRY_CACHE_FILE.text();
    if (!text) return null;
    return parseDeviceRegistryJson(text);
  } catch {
    return null;
  }
}

export async function saveCachedDeviceRegistry(registry: DeviceRegistry): Promise<void> {
  try {
    REGISTRY_CACHE_FILE.write(JSON.stringify(registry));
  } catch {
    // ignore
  }
}

function buildRegistrySnapshotFromServer(
  code: string,
  payload: FirebaseDeviceCheckResponse
): DeviceRegistry {
  const nowIso = new Date().toISOString();
  const entry = payload.entry;
  const record: DeviceRecord = {
    code: normalizeDeviceCode(entry?.code || code) || code,
    ...(entry?.label ? { label: entry.label } : {}),
    addedAt: entry?.createdAt || entry?.updatedAt || nowIso,
    ...(entry?.expiresAt ? { expiresAt: entry.expiresAt } : {})
  };

  if (payload.gateEnabled === false || payload.reason === "gate_disabled") {
    return {
      ...EMPTY_DEVICE_REGISTRY,
      gateEnabled: false,
      updatedAt: nowIso
    };
  }
  if (payload.reason === "blocked") {
    return {
      ...EMPTY_DEVICE_REGISTRY,
      gateEnabled: true,
      updatedAt: nowIso,
      blocked: [record]
    };
  }
  if (payload.reason === "approved" || payload.reason === "expired") {
    return {
      ...EMPTY_DEVICE_REGISTRY,
      gateEnabled: true,
      updatedAt: nowIso,
      approved: [record]
    };
  }
  return {
    ...EMPTY_DEVICE_REGISTRY,
    gateEnabled: true,
    updatedAt: nowIso
  };
}

export async function checkDeviceWithFirebaseServer(params: {
  code: string;
  deviceType: "tv" | "mobile";
  appVersion: string;
  deviceName?: string;
  serverUrl?: string;
  timeoutMs?: number;
}): Promise<FirebaseDeviceCheckResult> {
  const cleanCode = normalizeDeviceCode(params.code);
  if (!cleanCode) {
    return { registry: await loadCachedDeviceRegistry(), status: null, offline: true };
  }
  const baseUrl = (params.serverUrl || DEVICE_ADMIN_PANEL_URL).replace(/\/+$/, "");
  const timeoutMs = params.timeoutMs ?? 7000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const deviceName = (params.deviceName ?? getLocalDeviceName()).trim().slice(0, 60);

  try {
    const res = await fetch(`${baseUrl}/api/device/check`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-cache"
      },
      body: JSON.stringify({
        code: cleanCode,
        deviceType: params.deviceType,
        appVersion: params.appVersion,
        ...(deviceName ? { deviceName } : {})
      })
    });
    if (!res.ok) {
      return {
        registry: await loadCachedDeviceRegistry(),
        status: null,
        offline: true
      };
    }
    const payload = (await res.json()) as FirebaseDeviceCheckResponse;
    const registry = buildRegistrySnapshotFromServer(cleanCode, payload);
    await saveCachedDeviceRegistry(registry);
    return {
      registry,
      status: payload,
      offline: false
    };
  } catch {
    return {
      registry: await loadCachedDeviceRegistry(),
      status: null,
      offline: true
    };
  } finally {
    clearTimeout(timer);
  }
}

async function adminApiRequest<T>(
  path: string,
  options: { method?: string; token?: string; body?: unknown; timeoutMs?: number } = {}
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 10000);
  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache"
    };
    if (options.token) {
      headers.Authorization = `Bearer ${options.token}`;
    }
    const res = await fetch(`${DEVICE_ADMIN_PANEL_URL}${path}`, {
      method: options.method || "GET",
      signal: controller.signal,
      headers,
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {})
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
    if (!res.ok) {
      const err = new Error(data.error || `Sunucu hatası (${res.status})`) as Error & {
        status?: number;
      };
      err.status = res.status;
      throw err;
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

export function startAdminGooglePairing(): Promise<AdminPairStartResponse> {
  return adminApiRequest<AdminPairStartResponse>("/api/admin/pair/start", {
    method: "POST",
    body: {}
  });
}

export function pollAdminGooglePairing(
  sessionId: string,
  pollSecret: string
): Promise<AdminPairPollResponse> {
  return adminApiRequest<AdminPairPollResponse>("/api/admin/pair/poll", {
    method: "POST",
    body: { sessionId, pollSecret }
  });
}

export function fetchAdminDevices(token: string): Promise<AdminDevicesResponse> {
  return adminApiRequest<AdminDevicesResponse>("/api/admin/devices", {
    method: "GET",
    token
  });
}

export function approveDeviceViaApi(
  token: string,
  params: { code: string; label?: string; deviceType?: string; durationDays?: number }
): Promise<{ ok: boolean; entry: AdminDeviceItem }> {
  return adminApiRequest("/api/admin/devices/approve", {
    method: "POST",
    token,
    body: params
  });
}

export function blockDeviceViaApi(
  token: string,
  params: { code: string; label?: string }
): Promise<{ ok: boolean; entry: AdminDeviceItem }> {
  return adminApiRequest("/api/admin/devices/block", {
    method: "POST",
    token,
    body: params
  });
}

export function deleteDeviceViaApi(
  token: string,
  code: string
): Promise<{ ok: boolean; code: string }> {
  return adminApiRequest(`/api/admin/devices/${encodeURIComponent(code)}`, {
    method: "DELETE",
    token
  });
}

export function setGateEnabledViaApi(
  token: string,
  gateEnabled: boolean
): Promise<{ ok: boolean; gateEnabled: boolean; updatedAt: string }> {
  return adminApiRequest("/api/admin/gate", {
    method: "POST",
    token,
    body: { gateEnabled }
  });
}

export async function logoutAdminSessionViaApi(token: string): Promise<void> {
  if (!token) return;
  try {
    await adminApiRequest("/api/admin/logout", {
      method: "POST",
      token,
      body: {}
    });
  } catch {
    // ignore network error on logout
  }
}

export async function watchDeviceWithFirebaseServer(params: {
  code: string;
  since: string;
  signal?: AbortSignal;
}): Promise<{ registry: DeviceRegistry | null; sig: string; changed: boolean }> {
  const cleanCode = normalizeDeviceCode(params.code);
  if (!cleanCode) {
    return { registry: null, sig: params.since, changed: false };
  }
  const qs = `code=${encodeURIComponent(cleanCode)}&since=${encodeURIComponent(params.since)}`;
  const res = await fetch(`${DEVICE_ADMIN_PANEL_URL}/api/device/watch?${qs}`, {
    method: "GET",
    signal: params.signal,
    headers: { "Cache-Control": "no-cache" }
  });
  if (!res.ok) {
    throw new Error(`watch failed (${res.status})`);
  }
  const payload = (await res.json()) as FirebaseDeviceCheckResponse & {
    sig?: string;
    changed?: boolean;
  };
  const registry = buildRegistrySnapshotFromServer(cleanCode, payload);
  if (payload.changed) {
    await saveCachedDeviceRegistry(registry);
  }
  return {
    registry,
    sig: payload.sig || params.since,
    changed: Boolean(payload.changed)
  };
}

export async function watchAdminDevicesViaApi(params: {
  token: string;
  sinceVersion: number;
  signal?: AbortSignal;
}): Promise<AdminDevicesResponse & { changed?: boolean }> {
  const qs = `since=${encodeURIComponent(String(params.sinceVersion || 0))}`;
  const res = await fetch(`${DEVICE_ADMIN_PANEL_URL}/api/admin/watch?${qs}`, {
    method: "GET",
    signal: params.signal,
    headers: {
      Authorization: `Bearer ${params.token}`,
      "Cache-Control": "no-cache"
    }
  });
  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    changed?: boolean;
  } & AdminDevicesResponse;
  if (!res.ok) {
    const err = new Error(data.error || `Sunucu hatası (${res.status})`) as Error & {
      status?: number;
    };
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function uploadCloudSyncBackup(
  syncKey: string,
  payload: unknown
): Promise<{ ok: boolean; updatedAt: string }> {
  return adminApiRequest("/api/device/sync", {
    method: "POST",
    body: { key: syncKey, payload }
  });
}

export async function downloadCloudSyncBackup<T = unknown>(
  syncKey: string
): Promise<{ found: boolean; payload: T | null; updatedAt: string | null }> {
  return adminApiRequest(`/api/device/sync?key=${encodeURIComponent(syncKey)}`, {
    method: "GET"
  });
}

export type ManagedM3uItem = {
  id?: string;
  name: string;
  url: string;
  sourceType?: "url" | "file";
  enabled?: boolean;
};

export type PrimaryServerPlaylistInfo = {
  name: string;
  channelCount: number;
  bytes: number;
  updatedAt: string;
};

export type AdminDefaultsPayload = {
  m3uLists: ManagedM3uItem[];
  repoUrls: string[];
  primaryPlaylist?: PrimaryServerPlaylistInfo | null;
  removedRepoUrls?: string[];
  removedM3uIds?: string[];
  removedM3uUrls?: string[];
  pushVersion: number;
  updatedAt: string;
};

export async function deleteAdminPrimaryPlaylist(
  token: string
): Promise<{ ok: boolean }> {
  return adminApiRequest("/api/admin/playlist", {
    method: "DELETE",
    token
  });
}

export async function fetchAdminDefaults(
  token: string
): Promise<AdminDefaultsPayload> {
  return adminApiRequest("/api/admin/defaults", {
    method: "GET",
    token
  });
}

export async function saveAdminDefaults(
  token: string,
  payload: { m3uLists: ManagedM3uItem[]; repoUrls: string[] }
): Promise<AdminDefaultsPayload> {
  return adminApiRequest("/api/admin/defaults", {
    method: "POST",
    token,
    body: payload
  });
}

export async function uploadAdminManagedM3u(
  token: string,
  payload: { name: string; content: string }
): Promise<{ id: string; name: string; sourceType: "file"; bytes: number }> {
  return adminApiRequest("/api/admin/defaults/m3u", {
    method: "POST",
    token,
    body: payload
  });
}

export async function pushAdminDefaults(
  token: string
): Promise<AdminDefaultsPayload & { ok: boolean }> {
  return adminApiRequest("/api/admin/defaults/push", {
    method: "POST",
    token
  });
}

export async function fetchDeviceDefaults(
  code: string
): Promise<AdminDefaultsPayload> {
  const cleanCode = normalizeDeviceCode(code);
  return adminApiRequest(
    `/api/device/defaults?code=${encodeURIComponent(cleanCode)}`,
    { method: "GET" }
  );
}

