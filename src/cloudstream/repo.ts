import type {
  CloudStreamPluginEntry,
  CloudStreamRepo,
  CloudStreamRepoManifest,
  PluginRuntimeType,
  PluginStatus
} from "./types";

function makeSlugId(value: string, suffix: string | number): string {
  const slug = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${slug || "item"}-${suffix}`;
}

export function normalizeRepoUrl(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error("Repo veya eklenti bağlantısı boş olamaz.");
  }

  const normalized = trimmed.startsWith("cloudstreamrepo://")
    ? `https://${trimmed.slice("cloudstreamrepo://".length)}`
    : trimmed;

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new Error("Geçerli bir HTTPS veya cloudstreamrepo:// bağlantısı gir.");
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Yalnızca HTTPS, HTTP veya cloudstreamrepo:// bağlantıları desteklenir.");
  }

  return parsed.toString();
}

export function resolvePluginUrl(baseUrl: string, targetUrl: string): string {
  try {
    return new URL(targetUrl, baseUrl).toString();
  } catch {
    return targetUrl;
  }
}

export function detectRuntimeType(url: string, rawItem?: Record<string, unknown>): PluginRuntimeType {
  if (rawItem?.runtime === "js" || rawItem?.runtimeType === "js-provider") {
    return "js-provider";
  }
  if (/\.(?:js|mjs|csjs|json)(?:$|[?#])/i.test(url)) {
    return "js-provider";
  }
  return "cs3-dex";
}

function normalizeStatus(value: unknown): PluginStatus {
  if (value === 0 || value === 1 || value === 2 || value === 3) {
    return value;
  }
  return 1;
}

export function parseRepoManifest(rawData: unknown, repoUrl: string): CloudStreamRepoManifest {
  if (!rawData || typeof rawData !== "object" || Array.isArray(rawData)) {
    throw new Error("Geçersiz CloudStream repo.json biçimi.");
  }

  const obj = rawData as Record<string, unknown>;
  const name = typeof obj.name === "string" && obj.name.trim() ? obj.name.trim() : "Adsız Repo";
  const description = typeof obj.description === "string" ? obj.description.trim() : undefined;
  const manifestVersion = typeof obj.manifestVersion === "number" ? obj.manifestVersion : 1;
  const rawLists = Array.isArray(obj.pluginLists) ? obj.pluginLists : [];
  const pluginLists = rawLists
    .filter((entry): entry is string => typeof entry === "string" && entry.trim().length > 0)
    .map(entry => resolvePluginUrl(repoUrl, entry.trim()));

  if (pluginLists.length === 0) {
    throw new Error("Repo manifestinde pluginLists bulunamadı.");
  }

  return {
    name,
    description,
    manifestVersion,
    pluginLists
  };
}

export function parsePluginList(rawData: unknown, repositoryUrl: string): CloudStreamPluginEntry[] {
  if (!Array.isArray(rawData)) {
    return [];
  }

  const entries: CloudStreamPluginEntry[] = [];
  for (let index = 0; index < rawData.length; index++) {
    const item = rawData[index];
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;

    const name = typeof record.name === "string" ? record.name.trim() : "";
    const rawUrl = typeof record.url === "string" ? record.url.trim() : "";
    if (!name || !rawUrl) continue;

    const url = resolvePluginUrl(repositoryUrl, rawUrl);
    const internalName =
      typeof record.internalName === "string" && record.internalName.trim()
        ? record.internalName.trim()
        : name;

    const iconUrl =
      typeof record.iconUrl === "string" && record.iconUrl.trim()
        ? resolvePluginUrl(repositoryUrl, record.iconUrl.trim())
        : undefined;

    const authors = Array.isArray(record.authors)
      ? record.authors.filter((a): a is string => typeof a === "string" && a.trim().length > 0)
      : [];

    const tvTypes = Array.isArray(record.tvTypes)
      ? record.tvTypes.filter((t): t is string => typeof t === "string" && t.trim().length > 0)
      : [];

    entries.push({
      id: makeSlugId(internalName, `${index}`),
      name,
      internalName,
      description: typeof record.description === "string" ? record.description.trim() : undefined,
      url,
      iconUrl,
      version: typeof record.version === "number" ? record.version : 1,
      apiVersion: typeof record.apiVersion === "number" ? record.apiVersion : 1,
      status: normalizeStatus(record.status),
      language: typeof record.language === "string" ? record.language.trim() : undefined,
      authors,
      tvTypes,
      fileSize: typeof record.fileSize === "number" ? record.fileSize : undefined,
      repositoryUrl:
        typeof record.repositoryUrl === "string" && record.repositoryUrl.trim()
          ? record.repositoryUrl.trim()
          : repositoryUrl,
      runtimeType: detectRuntimeType(url, record)
    });
  }

  return entries;
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url, {
    headers: {
      Accept: "application/json, text/plain, */*"
    }
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} (${url})`);
  }
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("Yanıt geçerli bir JSON değil.");
  }
}

export async function fetchCloudStreamRepo(rawUrl: string): Promise<CloudStreamRepo> {
  const repoUrl = normalizeRepoUrl(rawUrl);
  const rootJson = await fetchJson(repoUrl);

  // Support direct plugins.json URLs as well as repo.json manifests
  if (Array.isArray(rootJson)) {
    const plugins = parsePluginList(rootJson, repoUrl);
    if (plugins.length === 0) {
      throw new Error("Eklenti listesinde geçerli CloudStream eklentisi bulunamadı.");
    }
    const host = new URL(repoUrl).hostname;
    return {
      id: makeSlugId(host, Date.now()),
      url: repoUrl,
      name: host,
      description: "Doğrudan eklenti listesi",
      manifestVersion: 1,
      pluginLists: [repoUrl],
      plugins,
      updatedAt: new Date().toISOString()
    };
  }

  const manifest = parseRepoManifest(rootJson, repoUrl);
  const listResults = await Promise.all(
    manifest.pluginLists.map(async listUrl => {
      try {
        const listData = await fetchJson(listUrl);
        return parsePluginList(listData, repoUrl);
      } catch {
        return [] as CloudStreamPluginEntry[];
      }
    })
  );

  const plugins = listResults.flat();
  if (plugins.length === 0) {
    throw new Error("Repoda geçerli eklenti bulunamadı.");
  }

  return {
    id: makeSlugId(manifest.name, Date.now()),
    url: repoUrl,
    name: manifest.name,
    description: manifest.description,
    manifestVersion: manifest.manifestVersion,
    pluginLists: manifest.pluginLists,
    plugins,
    updatedAt: new Date().toISOString()
  };
}

export function getPluginStatusInfo(status: PluginStatus): {
  label: string;
  tone: "ok" | "slow" | "beta" | "down";
} {
  switch (status) {
    case 1:
      return { label: "Çalışıyor", tone: "ok" };
    case 2:
      return { label: "Yavaş", tone: "slow" };
    case 3:
      return { label: "Beta", tone: "beta" };
    default:
      return { label: "Çevrimdışı", tone: "down" };
  }
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
