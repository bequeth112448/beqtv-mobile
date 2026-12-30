const GITHUB_OTA_MANIFEST_URL =
  "https://github.com/bequeth112448/beqtv-mobile/releases/download/ota-latest/ota-manifest.json";

export type GitHubOtaManifest = {
  otaId: string;
  appVersion: string;
  bundleUrl: string;
  sha256: string;
  message?: string;
  createdAt?: string;
};

export type GitHubOtaInfo = {
  supported: boolean;
  appVersion: string;
  activeOtaId: string;
  activeBundlePath: string;
};

type NativeBeqTvOtaModule = {
  getOtaInfo(): GitHubOtaInfo;
  markLaunchHealthy(): boolean;
  clearOtaBundle(): boolean;
  downloadAndVerifyBundle(
    url: string,
    expectedSha256: string,
    otaId: string,
    appVersion: string
  ): Promise<{ ok: boolean; otaId: string; sha256: string; sizeBytes: number }>;
  reloadApp(): boolean;
};

let cachedMod: NativeBeqTvOtaModule | null | undefined;

function getNativeOta(): NativeBeqTvOtaModule | null {
  if (cachedMod !== undefined) return cachedMod;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const expoCore = require("expo-modules-core") as {
      requireOptionalNativeModule?: <T>(name: string) => T | null;
    };
    const mod = expoCore?.requireOptionalNativeModule?.<NativeBeqTvOtaModule>("BeqTvOta");
    cachedMod =
      mod &&
      typeof mod.getOtaInfo === "function" &&
      typeof mod.downloadAndVerifyBundle === "function" &&
      typeof mod.reloadApp === "function"
        ? mod
        : null;
  } catch {
    cachedMod = null;
  }
  return cachedMod;
}

export function isGitHubOtaSupported(): boolean {
  return getNativeOta() !== null;
}

export function markGitHubOtaHealthy(): void {
  const mod = getNativeOta();
  if (!mod) return;
  try {
    mod.markLaunchHealthy();
  } catch {
    // Ignore
  }
}

export function getGitHubOtaInfo(): GitHubOtaInfo | null {
  const mod = getNativeOta();
  if (!mod) return null;
  try {
    return mod.getOtaInfo();
  } catch {
    return null;
  }
}

let lastManifestEtag = "";
let lastCachedManifest: GitHubOtaManifest | null = null;

export async function checkGitHubOtaUpdate(
  forceFresh = false
): Promise<{
  isAvailable: boolean;
  manifest?: GitHubOtaManifest;
}> {
  const mod = getNativeOta();
  if (!mod) return { isAvailable: false };

  const info = getGitHubOtaInfo();
  if (!info || !info.appVersion) return { isAvailable: false };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const headers: Record<string, string> = {
      Accept: "application/json"
    };
    if (!forceFresh && lastManifestEtag) {
      headers["If-None-Match"] = lastManifestEtag;
    } else {
      headers["Cache-Control"] = "no-cache";
    }
    const url = forceFresh
      ? `${GITHUB_OTA_MANIFEST_URL}?t=${Date.now()}`
      : GITHUB_OTA_MANIFEST_URL;
    const resp = await fetch(url, {
      method: "GET",
      headers,
      signal: controller.signal
    });
    if (resp.status === 304 && lastCachedManifest) {
      if (
        lastCachedManifest.appVersion === info.appVersion &&
        lastCachedManifest.otaId !== info.activeOtaId
      ) {
        return { isAvailable: true, manifest: lastCachedManifest };
      }
      return { isAvailable: false };
    }
    if (!resp.ok) return { isAvailable: false };
    const etag = resp.headers?.get?.("etag");
    if (etag) lastManifestEtag = etag;
    const manifest = (await resp.json()) as Partial<GitHubOtaManifest>;
    if (
      !manifest ||
      typeof manifest.otaId !== "string" ||
      !manifest.otaId ||
      typeof manifest.appVersion !== "string" ||
      typeof manifest.bundleUrl !== "string" ||
      !manifest.bundleUrl.startsWith("https://")
    ) {
      return { isAvailable: false };
    }
    const normalized: GitHubOtaManifest = {
      otaId: manifest.otaId,
      appVersion: manifest.appVersion,
      bundleUrl: manifest.bundleUrl,
      sha256: typeof manifest.sha256 === "string" ? manifest.sha256 : "",
      message: manifest.message,
      createdAt: manifest.createdAt
    };
    lastCachedManifest = normalized;
    if (normalized.appVersion !== info.appVersion) {
      return { isAvailable: false };
    }
    if (normalized.otaId === info.activeOtaId) {
      return { isAvailable: false };
    }
    return {
      isAvailable: true,
      manifest: normalized
    };
  } catch {
    return { isAvailable: false };
  } finally {
    clearTimeout(timer);
  }
}

export async function downloadGitHubOta(
  manifest: GitHubOtaManifest
): Promise<void> {
  const mod = getNativeOta();
  if (!mod) {
    throw new Error("GitHub OTA modülü bu APK sürümünde bulunmuyor.");
  }
  await mod.downloadAndVerifyBundle(
    manifest.bundleUrl,
    manifest.sha256,
    manifest.otaId,
    manifest.appVersion
  );
}

function supportsSafeInProcessReload(appVersion: string): boolean {
  const parts = appVersion.replace(/^v/i, "").split(".").map(n => parseInt(n, 10) || 0);
  const major = parts[0] ?? 0;
  const minor = parts[1] ?? 0;
  const patch = parts[2] ?? 0;
  if (major !== 1) return major > 1;
  if (minor !== 4) return minor > 4;
  return patch >= 3;
}

export async function downloadAndApplyGitHubOta(
  manifest: GitHubOtaManifest
): Promise<{ appliedImmediately: boolean }> {
  await downloadGitHubOta(manifest);
  const mod = getNativeOta();
  if (!mod) {
    return { appliedImmediately: false };
  }
  const info = getGitHubOtaInfo();
  if (!info || !supportsSafeInProcessReload(info.appVersion)) {
    return { appliedImmediately: false };
  }
  try {
    const ok = mod.reloadApp();
    return { appliedImmediately: Boolean(ok) };
  } catch {
    return { appliedImmediately: false };
  }
}
