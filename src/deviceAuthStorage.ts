import * as SecureStore from "expo-secure-store";
import { File as ExpoFile, Paths } from "expo-file-system";
import {
  EMPTY_DEVICE_REGISTRY,
  generateDeviceCode,
  normalizeDeviceCode,
  parseDeviceRegistryJson,
  type DeviceRegistry
} from "./deviceAuthLogic";

const DEVICE_CODE_KEY = "beqtv_device_code_v1";
const ADMIN_UNLOCK_KEY = "beqtv_admin_unlocked_v1";
const ADMIN_PAT_KEY = "beqtv_admin_github_pat_v1";
const REGISTRY_CACHE_FILE = new ExpoFile(Paths.document, "beqtv-device-registry-cache.json");

const GITHUB_OWNER = "bequeth112448";
const GITHUB_REPO = "beqtv-mobile";
const GITHUB_BRANCH = "master";
const DEVICES_PATH = "devices.json";

const RAW_DEVICES_URL = `https://raw.githubusercontent.com/${GITHUB_OWNER}/${GITHUB_REPO}/${GITHUB_BRANCH}/${DEVICES_PATH}`;
const API_DEVICES_URL = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${DEVICES_PATH}`;

function encodeUtf8Base64(text: string): string {
  const bytes: number[] = [];
  for (let i = 0; i < text.length; i++) {
    let code = text.charCodeAt(i);
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
      const next = text.charCodeAt(++i);
      const cp = 0x10000 + (((code - 0xd800) << 10) | (next - 0xdc00));
      bytes.push(
        0xf0 | (cp >> 18),
        0x80 | ((cp >> 12) & 0x3f),
        0x80 | ((cp >> 6) & 0x3f),
        0x80 | (cp & 0x3f)
      );
    } else {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
  }
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b1 = bytes[i];
    const b2 = i + 1 < bytes.length ? bytes[i + 1] : NaN;
    const b3 = i + 2 < bytes.length ? bytes[i + 2] : NaN;
    const e1 = b1 >> 2;
    const e2 = ((b1 & 3) << 4) | (Number.isNaN(b2) ? 0 : b2 >> 4);
    const e3 = Number.isNaN(b2) ? 64 : ((b2 & 15) << 2) | (Number.isNaN(b3) ? 0 : b3 >> 6);
    const e4 = Number.isNaN(b3) ? 64 : b3 & 63;
    out +=
      alphabet[e1] +
      alphabet[e2] +
      (e3 === 64 ? "=" : alphabet[e3]) +
      (e4 === 64 ? "=" : alphabet[e4]);
  }
  return out;
}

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

export async function loadAdminGithubPat(): Promise<string> {
  try {
    return (await SecureStore.getItemAsync(ADMIN_PAT_KEY)) || "";
  } catch {
    return "";
  }
}

export async function saveAdminGithubPat(pat: string): Promise<void> {
  const clean = (pat || "").trim();
  try {
    if (clean) {
      await SecureStore.setItemAsync(ADMIN_PAT_KEY, clean);
    } else {
      await SecureStore.deleteItemAsync(ADMIN_PAT_KEY);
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

export async function fetchDeviceRegistry(
  timeoutMs = 6500
): Promise<DeviceRegistry | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${RAW_DEVICES_URL}?t=${Date.now()}`, {
      signal: controller.signal,
      headers: {
        "Cache-Control": "no-cache",
        Pragma: "no-cache"
      }
    });
    if (!res.ok) {
      return await loadCachedDeviceRegistry();
    }
    const text = await res.text();
    const parsed = parseDeviceRegistryJson(text);
    await saveCachedDeviceRegistry(parsed);
    return parsed;
  } catch {
    return await loadCachedDeviceRegistry();
  } finally {
    clearTimeout(timer);
  }
}

export async function saveDeviceRegistryToGithub(
  registry: DeviceRegistry,
  pat: string
): Promise<DeviceRegistry> {
  const cleanPat = (pat || "").trim();
  if (!cleanPat) {
    throw new Error("GitHub token (PAT) tanımlanmamış.");
  }

  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${cleanPat}`,
    "Content-Type": "application/json",
    "X-GitHub-Api-Version": "2022-11-28"
  };

  let existingSha: string | undefined;
  const getRes = await fetch(`${API_DEVICES_URL}?ref=${GITHUB_BRANCH}`, {
    method: "GET",
    headers
  });
  if (getRes.ok) {
    const meta = (await getRes.json()) as { sha?: string };
    existingSha = meta.sha;
  } else if (getRes.status !== 404) {
    const errText = await getRes.text().catch(() => "");
    throw new Error(`GitHub okuma hatası (${getRes.status}): ${errText.slice(0, 120)}`);
  }

  const nextRegistry: DeviceRegistry = {
    ...EMPTY_DEVICE_REGISTRY,
    ...registry,
    updatedAt: new Date().toISOString()
  };
  const bodyJson = JSON.stringify(nextRegistry, null, 2) + "\n";

  const putRes = await fetch(API_DEVICES_URL, {
    method: "PUT",
    headers,
    body: JSON.stringify({
      message: "chore(auth): update approved devices registry",
      content: encodeUtf8Base64(bodyJson),
      branch: GITHUB_BRANCH,
      ...(existingSha ? { sha: existingSha } : {})
    })
  });

  if (!putRes.ok) {
    const errText = await putRes.text().catch(() => "");
    throw new Error(`GitHub kaydetme hatası (${putRes.status}): ${errText.slice(0, 140)}`);
  }

  await saveCachedDeviceRegistry(nextRegistry);
  return nextRegistry;
}
