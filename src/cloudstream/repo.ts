import type {
  CloudStreamPluginEntry,
  CloudStreamRepo,
  CloudStreamRepoManifest,
  InstalledPlugin,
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

function stableUrlHash(rawUrl: string): string {
  const clean = rawUrl.split("?")[0].split("#")[0].toLowerCase();
  let hash = 0x811c9dc5;
  for (let i = 0; i < clean.length; i++) {
    hash ^= clean.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

export function normalizeRepoUrl(rawInput: string): string {
  let trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error("Repo veya eklenti bağlantısı boş olamaz.");
  }

  // Unwrap cloudstreamrepo:// scheme
  if (trimmed.toLowerCase().startsWith("cloudstreamrepo://")) {
    const rest = trimmed.slice("cloudstreamrepo://".length);
    trimmed = /^https?:\/\//i.test(rest) ? rest : `https://${rest}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("Geçerli bir HTTPS, cloudstreamrepo:// bağlantısı veya kısa kod gir.");
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Yalnızca HTTPS, HTTP veya cloudstreamrepo:// bağlantıları desteklenir.");
  }

  // Unwrap cs.repo / cf.cs.repo share links: https://cs.repo/?https://.../repo.json
  const hostLower = parsed.hostname.toLowerCase();
  if ((hostLower === "cs.repo" || hostLower.endsWith(".cs.repo")) && parsed.search.length > 1) {
    const queryRaw = decodeURIComponent(parsed.search.slice(1)).replace(/^url=/i, "").trim();
    if (queryRaw) {
      const target = /^https?:\/\//i.test(queryRaw) ? queryRaw : `https://${queryRaw}`;
      return normalizeRepoUrl(target);
    }
  }

  // Convert github.com/<owner>/<repo>/blob/<branch>/<path> to raw.githubusercontent.com
  if (hostLower === "github.com" || hostLower === "www.github.com") {
    const parts = parsed.pathname.split("/").filter(Boolean);
    if (parts.length >= 5 && (parts[2] === "blob" || parts[2] === "raw")) {
      const [owner, repo, , branch, ...filePath] = parts;
      return `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${filePath.join("/")}`;
    }
  }

  return parsed.toString();
}

async function resolveInputToCandidateUrls(rawInput: string): Promise<string[]> {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error("Repo veya eklenti bağlantısı boş olamaz.");
  }

  // CloudStream shortcodes (e.g. "!turksinema", "!turkspor", "megarepo")
  if (/^!?[a-zA-Z0-9_-]{2,40}$/.test(trimmed)) {
    const isBang = trimmed.startsWith("!");
    const code = isBang ? trimmed.slice(1) : trimmed;
    const redirectEndpoints = isBang
      ? [`https://py.md/${code}`, `https://cutt.ly/${code}`]
      : [`https://cutt.ly/${code}`, `https://py.md/${code}`];

    for (const endpoint of redirectEndpoints) {
      try {
        const res = await fetch(endpoint, { redirect: "follow" });
        const finalUrl = res.url || "";
        if (
          finalUrl &&
          !finalUrl.includes("py.md/404") &&
          !finalUrl.includes("cutt.ly/404") &&
          finalUrl !== endpoint &&
          /\.json(?:$|[?#])/i.test(finalUrl)
        ) {
          return [normalizeRepoUrl(finalUrl)];
        }
      } catch {
        // Try next shortcode resolver
      }
    }
    throw new Error(`"${trimmed}" kısa kodu çözümlenemedi. Doğrudan repo.json bağlantısı gir.`);
  }

  const normalized = normalizeRepoUrl(trimmed);
  const parsed = new URL(normalized);
  const hostLower = parsed.hostname.toLowerCase();

  // Handle GitHub repository root or /tree/<branch> URLs automatically
  if (hostLower === "github.com" || hostLower === "www.github.com") {
    const parts = parsed.pathname.split("/").filter(Boolean);
    if (parts.length === 2) {
      const [owner, repo] = parts;
      const cleanRepo = repo.replace(/\.git$/i, "");
      return [
        `https://raw.githubusercontent.com/${owner}/${cleanRepo}/builds/repo.json`,
        `https://raw.githubusercontent.com/${owner}/${cleanRepo}/main/repo.json`,
        `https://raw.githubusercontent.com/${owner}/${cleanRepo}/master/repo.json`
      ];
    }
    if (parts.length >= 4 && parts[2] === "tree") {
      const [owner, repo, , branch, ...subPath] = parts;
      const prefix = subPath.length > 0 ? `${subPath.join("/")}/` : "";
      return [`https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${prefix}repo.json`];
    }
  }

  return [normalized];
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
  const rawIcon =
    typeof obj.iconUrl === "string" && obj.iconUrl.trim()
      ? obj.iconUrl.trim()
      : typeof obj.icon === "string" && obj.icon.trim()
        ? obj.icon.trim()
        : undefined;
  const iconUrl = rawIcon ? resolvePluginUrl(repoUrl, rawIcon) : undefined;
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
    iconUrl,
    manifestVersion,
    pluginLists
  };
}

export function parsePluginList(rawData: unknown, repositoryUrl: string): CloudStreamPluginEntry[] {
  if (!Array.isArray(rawData)) {
    return [];
  }

  const entries: CloudStreamPluginEntry[] = [];
  const seenIds = new Set<string>();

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

    let id = makeSlugId(internalName, stableUrlHash(url));
    if (seenIds.has(id)) {
      id = `${id}-${index}`;
    }
    seenIds.add(id);

    entries.push({
      id,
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
    return JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    throw new Error("Yanıt geçerli bir JSON değil.");
  }
}

function extractBulkRepoUrls(rawData: unknown, baseUrl: string): string[] {
  if (!Array.isArray(rawData) || rawData.length === 0) return [];
  const urls: string[] = [];
  for (const item of rawData) {
    if (typeof item === "string" && item.trim()) {
      urls.push(resolvePluginUrl(baseUrl, item.trim()));
    } else if (
      item &&
      typeof item === "object" &&
      !Array.isArray(item) &&
      typeof (item as Record<string, unknown>).url === "string" &&
      typeof (item as Record<string, unknown>).name !== "string"
    ) {
      urls.push(resolvePluginUrl(baseUrl, String((item as Record<string, unknown>).url).trim()));
    } else {
      return [];
    }
  }
  return urls;
}

export function parseDefaultReposList(rawData: unknown): string[] {
  const candidates: unknown[] = Array.isArray(rawData)
    ? rawData
    : rawData && typeof rawData === "object"
      ? Array.isArray((rawData as Record<string, unknown>).repos)
        ? ((rawData as Record<string, unknown>).repos as unknown[])
        : Array.isArray((rawData as Record<string, unknown>).urls)
          ? ((rawData as Record<string, unknown>).urls as unknown[])
          : []
      : [];

  const seen = new Set<string>();
  const out: string[] = [];
  for (const entry of candidates) {
    const rawStr =
      typeof entry === "string"
        ? entry.trim()
        : entry && typeof entry === "object" && typeof (entry as Record<string, unknown>).url === "string"
          ? String((entry as Record<string, unknown>).url).trim()
          : "";
    if (!rawStr) continue;
    try {
      const normalized = normalizeRepoUrl(rawStr);
      const key = canonicalRepoIdentity(normalized) || normalized.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(normalized);
    } catch {
      // Ignore malformed entry in default-repos.json
    }
  }
  return out;
}

function mapNuvioTypes(rawTypes: unknown): string[] {
  if (!Array.isArray(rawTypes)) return ["Movie", "TvSeries"];
  const mapped = new Set<string>();
  for (const t of rawTypes) {
    const lower = String(t || "").trim().toLowerCase();
    if (!lower) continue;
    if (lower === "movie" || lower === "movies" || lower === "film") mapped.add("Movie");
    else if (lower === "tv" || lower === "series" || lower === "show" || lower === "tvseries") {
      mapped.add("TvSeries");
    } else if (lower === "anime") mapped.add("Anime");
    else if (lower === "live" || lower === "channel" || lower === "iptv") mapped.add("Live");
    else mapped.add(String(t));
  }
  return mapped.size > 0 ? Array.from(mapped) : ["Movie", "TvSeries"];
}

export function isNuvioManifest(rawData: unknown): boolean {
  if (!rawData || typeof rawData !== "object" || Array.isArray(rawData)) return false;
  const obj = rawData as Record<string, unknown>;
  return Array.isArray(obj.scrapers) && obj.scrapers.length > 0;
}

export function isStremioAddonManifest(rawData: unknown): boolean {
  if (!rawData || typeof rawData !== "object" || Array.isArray(rawData)) return false;
  const obj = rawData as Record<string, unknown>;
  return (
    typeof obj.name === "string" &&
    Array.isArray(obj.resources) &&
    (Array.isArray(obj.types) || Array.isArray(obj.catalogs))
  );
}

export function parseNuvioManifest(
  rawData: unknown,
  manifestUrl: string
): CloudStreamRepo | null {
  if (!isNuvioManifest(rawData)) return null;
  const obj = rawData as Record<string, unknown>;
  const scrapers = obj.scrapers as unknown[];
  const repoHost = (() => {
    try {
      return new URL(manifestUrl).hostname;
    } catch {
      return "nuvio";
    }
  })();
  const repoName =
    typeof obj.name === "string" && obj.name.trim()
      ? obj.name.trim()
      : repoHost.includes("githubusercontent")
        ? "Nuvio Sağlayıcıları"
        : repoHost;
  const repoDescription =
    typeof obj.description === "string" && obj.description.trim()
      ? obj.description.trim()
      : "Nuvio JS sağlayıcı deposu";
  const repoIcon =
    typeof obj.icon === "string" && obj.icon.trim()
      ? resolvePluginUrl(manifestUrl, obj.icon.trim())
      : typeof obj.logo === "string" && obj.logo.trim()
        ? resolvePluginUrl(manifestUrl, obj.logo.trim())
        : undefined;

  const plugins: CloudStreamPluginEntry[] = [];
  for (let i = 0; i < scrapers.length; i += 1) {
    const raw = scrapers[i];
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
    const item = raw as Record<string, unknown>;
    const rawFile =
      (typeof item.filename === "string" && item.filename.trim()) ||
      (typeof item.url === "string" && item.url.trim()) ||
      (typeof item.file === "string" && item.file.trim()) ||
      "";
    if (!rawFile) continue;
    const resolvedUrl = resolvePluginUrl(manifestUrl, rawFile);
    const name =
      (typeof item.name === "string" && item.name.trim()) ||
      (typeof item.id === "string" && item.id.trim()) ||
      `Sağlayıcı ${i + 1}`;
    const internalName =
      (typeof item.id === "string" && item.id.trim()) || name;
    const rawVersion =
      typeof item.version === "number"
        ? item.version
        : typeof item.version === "string"
          ? Number.parseFloat(item.version) || 1
          : 1;
    const rawLang =
      typeof item.contentLanguage === "string"
        ? item.contentLanguage
        : Array.isArray(item.contentLanguage) && item.contentLanguage.length > 0
          ? item.contentLanguage.map(x => String(x).trim()).filter(Boolean).join(",")
          : typeof item.language === "string"
            ? item.language
            : typeof item.lang === "string"
              ? item.lang
              : undefined;
    const rawAuthor =
      typeof item.author === "string"
        ? [item.author]
        : Array.isArray(item.authors)
          ? item.authors.map(a => String(a))
          : typeof obj.author === "string"
            ? [obj.author]
            : [repoHost];
    const iconUrl =
      typeof item.logo === "string" && item.logo.trim()
        ? resolvePluginUrl(manifestUrl, item.logo.trim())
        : typeof item.icon === "string" && item.icon.trim()
          ? resolvePluginUrl(manifestUrl, item.icon.trim())
          : repoIcon;
    const isEnabled = item.enabled !== false;

    plugins.push({
      id: makeSlugId(internalName, stableUrlHash(resolvedUrl)),
      name,
      internalName,
      description:
        typeof item.description === "string" && item.description.trim()
          ? item.description.trim()
          : `Nuvio JS sağlayıcı (${repoName})`,
      url: resolvedUrl,
      iconUrl,
      version: rawVersion,
      apiVersion: 1,
      status: isEnabled ? 1 : 0,
      language: rawLang,
      authors: rawAuthor,
      tvTypes: mapNuvioTypes(item.supportedTypes ?? item.types),
      repositoryUrl: manifestUrl,
      runtimeType: "js-provider"
    });
  }

  if (plugins.length === 0) return null;

  return {
    id: makeSlugId(repoName, stableUrlHash(manifestUrl)),
    url: manifestUrl,
    name: repoName,
    description: repoDescription,
    iconUrl: repoIcon || plugins.find(p => Boolean(p.iconUrl))?.iconUrl,
    manifestVersion: 1,
    pluginLists: [manifestUrl],
    plugins,
    updatedAt: new Date().toISOString()
  };
}

async function fetchSingleResolvedRepo(repoUrl: string, rootJson: unknown): Promise<CloudStreamRepo> {
  if (Array.isArray(rootJson)) {
    const plugins = parsePluginList(rootJson, repoUrl);
    if (plugins.length === 0) {
      throw new Error("Eklenti listesinde geçerli CloudStream eklentisi bulunamadı.");
    }
    const host = new URL(repoUrl).hostname;
    return {
      id: makeSlugId(host, stableUrlHash(repoUrl)),
      url: repoUrl,
      name: host,
      description: "Doğrudan eklenti listesi",
      manifestVersion: 1,
      pluginLists: [repoUrl],
      plugins,
      updatedAt: new Date().toISOString()
    };
  }

  const nuvioRepo = parseNuvioManifest(rootJson, repoUrl);
  if (nuvioRepo) {
    return nuvioRepo;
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

  const fallbackIcon = plugins.find(p => Boolean(p.iconUrl))?.iconUrl;

  return {
    id: makeSlugId(manifest.name, stableUrlHash(repoUrl)),
    url: repoUrl,
    name: manifest.name,
    description: manifest.description,
    iconUrl: manifest.iconUrl || fallbackIcon,
    manifestVersion: manifest.manifestVersion,
    pluginLists: manifest.pluginLists,
    plugins,
    updatedAt: new Date().toISOString()
  };
}

export async function fetchCloudStreamRepos(rawInput: string): Promise<CloudStreamRepo[]> {
  const candidates = await resolveInputToCandidateUrls(rawInput);
  let lastErr: unknown = null;

  for (const repoUrl of candidates) {
    try {
      const rootJson = await fetchJson(repoUrl);

      // Support bulk repos-db.json lists (like MegaWio repos-db.json or cs-repos)
      const bulkUrls = extractBulkRepoUrls(rootJson, repoUrl);
      if (bulkUrls.length > 0) {
        const settled = await Promise.allSettled(
          bulkUrls.slice(0, 25).map(async subUrl => {
            const normSub = normalizeRepoUrl(subUrl);
            const subJson = await fetchJson(normSub);
            return fetchSingleResolvedRepo(normSub, subJson);
          })
        );
        const repos = settled
          .filter((r): r is PromiseFulfilledResult<CloudStreamRepo> => r.status === "fulfilled")
          .map(r => r.value);
        if (repos.length === 0) {
          throw new Error("Toplu repo listesindeki depolar yüklenemedi.");
        }
        return repos;
      }

      return [await fetchSingleResolvedRepo(repoUrl, rootJson)];
    } catch (err) {
      lastErr = err;
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error("Repo eklenemedi.");
}

export async function fetchCloudStreamRepo(rawUrl: string): Promise<CloudStreamRepo> {
  const repos = await fetchCloudStreamRepos(rawUrl);
  return repos[0];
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

export function cleanResourceUrl(rawUrl?: string): string {
  if (!rawUrl) return "";
  return rawUrl.split("?")[0].split("#")[0].trim().replace(/\/+$/, "").toLowerCase();
}

export function canonicalRepoIdentity(repoUrl?: string): string {
  const clean = cleanResourceUrl(repoUrl);
  if (!clean) return "";
  const ghRaw = clean.match(/^https?:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\//);
  if (ghRaw) {
    return `gh:${ghRaw[1]}/${ghRaw[2].replace(/\.git$/, "")}`;
  }
  const ghWeb = clean.match(/^https?:\/\/(?:www\.)?github\.com\/([^/]+)\/([^/]+)/);
  if (ghWeb) {
    return `gh:${ghWeb[1]}/${ghWeb[2].replace(/\.git$/, "")}`;
  }
  return clean;
}

export function isSameRepo(aUrl?: string, bUrl?: string): boolean {
  const idA = canonicalRepoIdentity(aUrl);
  const idB = canonicalRepoIdentity(bUrl);
  return Boolean(idA && idB && idA === idB);
}

export function deduplicateRepos(repoList: CloudStreamRepo[]): CloudStreamRepo[] {
  const seen = new Set<string>();
  const out: CloudStreamRepo[] = [];
  for (const repo of repoList) {
    const key = canonicalRepoIdentity(repo.url) || repo.id;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(repo);
  }
  return out;
}

export function isSamePlugin(
  a: { id: string; url?: string },
  b: { id: string; url?: string }
): boolean {
  const baseA = a.id.split("::")[0];
  const baseB = b.id.split("::")[0];
  if (baseA === baseB) return true;
  const urlA = cleanResourceUrl(a.url);
  const urlB = cleanResourceUrl(b.url);
  return Boolean(urlA && urlB && urlA === urlB);
}

export function doesPluginBelongToRepo(
  plugin: InstalledPlugin,
  repo: CloudStreamRepo
): boolean {
  if (plugin.repoId && plugin.repoId === repo.id) return true;
  if (plugin.repoUrl && isSameRepo(plugin.repoUrl, repo.url)) return true;
  if (
    plugin.repoName &&
    plugin.repoName.trim().toLowerCase() === repo.name.trim().toLowerCase()
  ) {
    return true;
  }
  return repo.plugins.some(rp => isSamePlugin(plugin, rp));
}

/**
 * Ensures `installedPlugins` stays strictly synchronized with `repos`:
 * 1. Deduplicates legacy `-0` IDs vs URL-hashed IDs pointing to the same .cs3/.js URL.
 * 2. Removes orphaned plugins whose parent repository was deleted (preserving direct "Özel JS" URLs).
 */
export function pruneOrphanedAndDuplicatePlugins(
  repos: CloudStreamRepo[],
  installed: InstalledPlugin[]
): {
  validPlugins: InstalledPlugin[];
  removedBaseIds: string[];
} {
  const seenKeys = new Set<string>();
  const validPlugins: InstalledPlugin[] = [];
  const keptBaseIds = new Set<string>();
  const candidateRemovedBaseIds = new Set<string>();

  for (const plugin of installed) {
    const baseId = plugin.id.split("::")[0];
    const providerSuffix = plugin.id.includes("::")
      ? plugin.id.slice(plugin.id.indexOf("::")).toLowerCase()
      : "";
    const dedupKey = `${cleanResourceUrl(plugin.url) || baseId}${providerSuffix}`;

    const isCustomDirectJs =
      plugin.repoName === "Özel JS" && plugin.runtimeType === "js-provider";
    const hasParentRepo =
      isCustomDirectJs || repos.some(repo => doesPluginBelongToRepo(plugin, repo));

    if (!hasParentRepo || seenKeys.has(dedupKey)) {
      candidateRemovedBaseIds.add(baseId);
      continue;
    }

    seenKeys.add(dedupKey);
    keptBaseIds.add(baseId);
    validPlugins.push(plugin);
  }

  const removedBaseIds = Array.from(candidateRemovedBaseIds).filter(
    id => !keptBaseIds.has(id)
  );
  return { validPlugins, removedBaseIds };
}
