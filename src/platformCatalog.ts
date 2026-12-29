import type { CuratedCatalogItem, CuratedCatalogSectionLayout } from "./curatedCatalog";

export type PlatformHubDef = {
  key: string;
  label: string;
  shortLabel?: string;
  monogram: string;
  brandColor: string;
  brandTextColor?: string;
  subtitle?: string;
  justWatchAliases: string[];
  pluginSearchRe?: RegExp;
  fallbackShortName?: string;
};

export type PlatformCatalogItem = CuratedCatalogItem & {
  originalTitle?: string;
  platformKey: string;
};

export type PlatformCatalogSection = {
  id: string;
  name: string;
  subtitle?: string;
  layout?: CuratedCatalogSectionLayout;
  items: PlatformCatalogItem[];
};

export type PlatformCatalogPayload = {
  platformKey: string;
  source: "justwatch" | "unavailable";
  featuredItems: PlatformCatalogItem[];
  sections: PlatformCatalogSection[];
};

export const PLATFORM_HUB_DEFS: PlatformHubDef[] = [
  {
    key: "platform-netflix",
    label: "Netflix",
    monogram: "N",
    brandColor: "#E50914",
    brandTextColor: "#FFFFFF",
    justWatchAliases: ["netflix"],
    pluginSearchRe: /netflix/i,
    fallbackShortName: "nfx"
  },
  {
    key: "platform-prime",
    label: "Prime Video",
    shortLabel: "Prime",
    monogram: "P",
    brandColor: "#00A8E1",
    brandTextColor: "#04121A",
    justWatchAliases: ["amazon prime video", "prime video"],
    pluginSearchRe: /prime\s*video|amazon/i,
    fallbackShortName: "prv"
  },
  {
    key: "platform-disney",
    label: "Disney+",
    monogram: "D+",
    brandColor: "#1E6BFF",
    brandTextColor: "#FFFFFF",
    justWatchAliases: ["disney plus", "disney+"],
    pluginSearchRe: /disney/i,
    fallbackShortName: "dnp"
  },
  {
    key: "platform-blutv",
    label: "HBO Max",
    monogram: "M",
    brandColor: "#8B5CF6",
    brandTextColor: "#FFFFFF",
    subtitle: "BluTV / Max",
    justWatchAliases: ["hbo max", "blutv", "max"],
    pluginSearchRe: /blutv|blu\s*tv|hbo|\bmax\b/i
  },
  {
    key: "platform-exxen",
    label: "Exxen",
    monogram: "EX",
    brandColor: "#F5C518",
    brandTextColor: "#141414",
    justWatchAliases: ["exxen"],
    pluginSearchRe: /exxen(?!\s*spor)/i
  },
  {
    key: "platform-tabii",
    label: "Tabii",
    monogram: "t",
    brandColor: "#00D4AA",
    brandTextColor: "#05201A",
    justWatchAliases: ["tabii", "trt tabii", "tabi"],
    pluginSearchRe: /tabii|trt\s*tabi/i
  },
  {
    key: "platform-gain",
    label: "Gain",
    monogram: "G",
    brandColor: "#FF4D6D",
    brandTextColor: "#FFFFFF",
    justWatchAliases: ["gain"],
    pluginSearchRe: /\bgain\b/i
  },
  {
    key: "platform-apple",
    label: "Apple TV+",
    shortLabel: "Apple TV+",
    monogram: "TV",
    brandColor: "#E5E7EB",
    brandTextColor: "#111827",
    justWatchAliases: ["apple tv plus", "apple tv+", "apple tv", "apple tv store"],
    pluginSearchRe: /apple\s*tv/i
  },
  {
    key: "platform-mubi",
    label: "MUBI",
    monogram: "M",
    brandColor: "#3B82F6",
    brandTextColor: "#FFFFFF",
    justWatchAliases: ["mubi"],
    pluginSearchRe: /\bmubi\b/i,
    fallbackShortName: "mbi"
  },
  {
    key: "platform-tod",
    label: "TOD TV",
    shortLabel: "TOD",
    monogram: "T",
    brandColor: "#F97316",
    brandTextColor: "#1A0B02",
    justWatchAliases: ["tod tv", "tod", "bein connect"],
    pluginSearchRe: /\btod\b|bein\s*connect/i
  },
  {
    key: "platform-puhutv",
    label: "puhutv",
    monogram: "ph",
    brandColor: "#EC4899",
    brandTextColor: "#FFFFFF",
    justWatchAliases: ["puhutv", "puhu tv"],
    pluginSearchRe: /puhu/i
  },
  {
    key: "platform-tvplus",
    label: "TV+",
    monogram: "+",
    brandColor: "#FBBF24",
    brandTextColor: "#181202",
    justWatchAliases: ["tv+", "turkcell tv+"],
    pluginSearchRe: /turkcell\s*tv|\btv\s*\+/i
  },
  {
    key: "platform-crunchyroll",
    label: "Crunchyroll",
    shortLabel: "Crunchy",
    monogram: "CR",
    brandColor: "#F47521",
    brandTextColor: "#1A0B02",
    justWatchAliases: ["crunchyroll"],
    pluginSearchRe: /crunchyroll/i
  }
];

export const PLATFORM_HUB_MAP = new Map<string, PlatformHubDef>(
  PLATFORM_HUB_DEFS.map(d => [d.key, d])
);

const JUSTWATCH_GRAPHQL_URL = "https://apis.justwatch.com/graphql";
const JUSTWATCH_TR_PROVIDERS_URL = "https://apis.justwatch.com/content/providers/locale/tr_TR";
const JUSTWATCH_IMAGE_BASE = "https://images.justwatch.com";

const PROVIDER_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const CATALOG_CACHE_TTL_MS = 30 * 60 * 1000;

let providerMapCache: { map: Map<string, string>; fetchedAt: number } | null = null;
let providerInflight: Promise<Map<string, string>> | null = null;
const platformCatalogCache = new Map<string, { data: PlatformCatalogPayload; fetchedAt: number }>();
const platformPreviewCache = new Map<string, { items: PlatformCatalogItem[]; fetchedAt: number }>();

const PRIMARY_POPULAR_QUERY = `query GetPopularTitles($country: Country!, $popularTitlesFilter: TitleFilter, $watchNowFilter: WatchNowOfferFilter!, $popularTitlesSortBy: PopularTitlesSorting! = POPULAR, $first: Int! = 24, $language: Language!, $platform: Platform! = WEB, $sortRandomSeed: Int! = 0, $profile: PosterProfile, $backdropProfile: BackdropProfile, $format: ImageFormat) {
  popularTitles(
    country: $country
    filter: $popularTitlesFilter
    sortBy: $popularTitlesSortBy
    first: $first
    sortRandomSeed: $sortRandomSeed
  ) {
    edges {
      node {
        id
        objectId
        objectType
        content(country: $country, language: $language) {
          title
          originalTitle
          originalReleaseYear
          shortDescription
          scoring {
            imdbScore
          }
          externalIds {
            imdbId
          }
          posterUrl(profile: $profile, format: $format)
          backdrops(profile: $backdropProfile, format: $format) {
            backdropUrl
          }
        }
        watchNowOffer(country: $country, platform: $platform, filter: $watchNowFilter) {
          id
        }
      }
    }
  }
}`;

const FALLBACK_POPULAR_QUERY = `query GetPopularTitles($country: Country!, $popularTitlesFilter: TitleFilter, $watchNowFilter: WatchNowOfferFilter!, $popularTitlesSortBy: PopularTitlesSorting! = POPULAR, $first: Int! = 24, $language: Language!, $platform: Platform! = WEB, $sortRandomSeed: Int! = 0, $profile: PosterProfile, $format: ImageFormat) {
  popularTitles(
    country: $country
    filter: $popularTitlesFilter
    sortBy: $popularTitlesSortBy
    first: $first
    sortRandomSeed: $sortRandomSeed
  ) {
    edges {
      node {
        id
        objectId
        objectType
        content(country: $country, language: $language) {
          title
          scoring {
            imdbScore
          }
          posterUrl(profile: $profile, format: $format)
        }
        watchNowOffer(country: $country, platform: $platform, filter: $watchNowFilter) {
          id
        }
      }
    }
  }
}`;

export function resolveJustWatchImageUrl(
  raw?: string | null,
  kind: "poster" | "backdrop" = "poster"
): string | undefined {
  if (!raw || typeof raw !== "string") return undefined;
  let url = raw.trim();
  if (!url) return undefined;
  if (url.startsWith("//")) url = `https:${url}`;
  else if (url.startsWith("/")) url = `${JUSTWATCH_IMAGE_BASE}${url}`;
  else if (/^http:\/\//i.test(url)) url = url.replace(/^http:\/\//i, "https://");
  else if (!/^https:\/\//i.test(url)) return undefined;

  const profile = kind === "backdrop" ? "s1440" : "s592";
  url = url
    .replace(/\{profile\}/gi, profile)
    .replace(/\{format\}/gi, "jpg");
  return url;
}

export type JustWatchProviderEntry = {
  short_name?: string;
  clear_name?: string;
  technical_name?: string;
};

/**
 * Matches our platform hub definitions against JustWatch TR provider entries,
 * preferring exact alias order and avoiding Amazon Channel sub-store overrides.
 */
export function matchJustWatchProviderCodes(
  providers: JustWatchProviderEntry[]
): Map<string, string> {
  const out = new Map<string, string>();
  const clean = providers.filter(
    p => typeof p?.short_name === "string" && p.short_name.trim().length > 0
  );

  for (const def of PLATFORM_HUB_DEFS) {
    let bestCode: string | null = null;
    let bestRank = Number.POSITIVE_INFINITY;

    for (const p of clean) {
      const clearLower = (p.clear_name || "").toLowerCase().trim();
      const techLower = (p.technical_name || "").toLowerCase().trim();
      if (!clearLower && !techLower) continue;
      // Avoid matching add-on sub-channels like "MUBI Amazon Channel"
      if (clearLower.includes("amazon channel")) continue;

      for (let i = 0; i < def.justWatchAliases.length; i++) {
        const alias = def.justWatchAliases[i];
        const exact = clearLower === alias || techLower === alias.replace(/\s+/g, "");
        const partial = !exact && (clearLower.includes(alias) || techLower.includes(alias.replace(/\s+/g, "")));
        if (!exact && !partial) continue;
        const rank = i * 2 + (exact ? 0 : 1);
        if (rank < bestRank) {
          bestRank = rank;
          bestCode = p.short_name!.trim();
        }
      }
    }

    if (bestCode) {
      out.set(def.key, bestCode);
    }
  }
  return out;
}

async function fetchJsonWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 6500
): Promise<any | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function resolveTurkishProviderCodes(
  forceRefresh = false
): Promise<Map<string, string>> {
  if (
    !forceRefresh &&
    providerMapCache &&
    Date.now() - providerMapCache.fetchedAt < PROVIDER_CACHE_TTL_MS
  ) {
    return providerMapCache.map;
  }
  if (!forceRefresh && providerInflight) return providerInflight;

  const task = (async () => {
    try {
      const json = await fetchJsonWithTimeout(
        JUSTWATCH_TR_PROVIDERS_URL,
        { method: "GET", headers: { Accept: "application/json" } },
        6000
      );
      const map = Array.isArray(json)
        ? matchJustWatchProviderCodes(json as JustWatchProviderEntry[])
        : new Map<string, string>();
      // Fill verified global fallbacks only when provider API did not return them
      for (const def of PLATFORM_HUB_DEFS) {
        if (!map.has(def.key) && def.fallbackShortName) {
          map.set(def.key, def.fallbackShortName);
        }
      }
      if (Array.isArray(json) && json.length > 0) {
        providerMapCache = { map, fetchedAt: Date.now() };
      }
      return map;
    } finally {
      providerInflight = null;
    }
  })();

  providerInflight = task;
  return task;
}

export function mapJustWatchNodeToItem(
  node: any,
  platformKey: string
): PlatformCatalogItem | null {
  const content = node?.content;
  const title = typeof content?.title === "string" ? content.title.trim() : "";
  const posterUrl = resolveJustWatchImageUrl(content?.posterUrl, "poster");
  if (!title || !posterUrl) return null;

  const rawType = String(node?.objectType || "").toUpperCase();
  const type: "Movie" | "TvSeries" = rawType === "SHOW" ? "TvSeries" : "Movie";
  const imdbRaw = content?.scoring?.imdbScore;
  const ratingNum =
    typeof imdbRaw === "number" && Number.isFinite(imdbRaw) && imdbRaw > 0 && imdbRaw <= 10
      ? imdbRaw
      : 0;
  const yearRaw = content?.originalReleaseYear;
  const year =
    typeof yearRaw === "number" && yearRaw >= 1900 && yearRaw <= 2040 ? yearRaw : undefined;
  const imdbId =
    typeof content?.externalIds?.imdbId === "string" &&
    /^tt\d+$/i.test(content.externalIds.imdbId.trim())
      ? content.externalIds.imdbId.trim()
      : undefined;
  const firstBackdrop = Array.isArray(content?.backdrops) ? content.backdrops[0]?.backdropUrl : null;
  const backgroundPosterUrl = resolveJustWatchImageUrl(firstBackdrop, "backdrop");
  const originalTitle =
    typeof content?.originalTitle === "string" && content.originalTitle.trim()
      ? content.originalTitle.trim()
      : undefined;
  const description =
    typeof content?.shortDescription === "string" && content.shortDescription.trim()
      ? content.shortDescription.trim()
      : undefined;
  const nodeId = typeof node?.id === "string" && node.id.trim() ? node.id.trim() : title;

  return {
    id: `${type}-${imdbId || `jw-${nodeId}`}`,
    rawId: imdbId,
    name: title,
    originalTitle: originalTitle && originalTitle !== title ? originalTitle : undefined,
    type,
    posterUrl,
    backgroundPosterUrl,
    year,
    rating: ratingNum > 0 ? ratingNum.toFixed(1) : undefined,
    ratingNum,
    description,
    platformKey
  };
}

async function queryJustWatchPopular(
  shortName: string,
  platformKey: string,
  sortBy: "POPULAR" | "IMDB_SCORE" | "RELEASE_YEAR",
  objectTypes: Array<"MOVIE" | "SHOW">,
  first = 24
): Promise<PlatformCatalogItem[]> {
  const variables = {
    country: "TR",
    language: "tr",
    platform: "WEB",
    first,
    sortRandomSeed: 0,
    popularTitlesSortBy: sortBy,
    popularTitlesFilter: {
      ageCertifications: [],
      excludeGenres: [],
      excludeProductionCountries: [],
      genres: [],
      objectTypes,
      productionCountries: [],
      packages: [shortName],
      excludeIrrelevantTitles: false,
      presentationTypes: [],
      monetizationTypes: []
    },
    watchNowFilter: {
      packages: [shortName],
      monetizationTypes: []
    }
  };

  const run = async (query: string) =>
    fetchJsonWithTimeout(
      JUSTWATCH_GRAPHQL_URL,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify({
          operationName: "GetPopularTitles",
          variables,
          query
        })
      },
      7000
    );

  let json = await run(PRIMARY_POPULAR_QUERY);
  if (!json?.data?.popularTitles?.edges) {
    json = await run(FALLBACK_POPULAR_QUERY);
  }
  const edges = json?.data?.popularTitles?.edges;
  if (!Array.isArray(edges)) return [];

  const seen = new Set<string>();
  const out: PlatformCatalogItem[] = [];
  for (const edge of edges) {
    const mapped = mapJustWatchNodeToItem(edge?.node, platformKey);
    if (!mapped) continue;
    const dedupKey = `${mapped.type}::${mapped.name.toLocaleLowerCase("tr-TR")}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);
    out.push(mapped);
  }
  return out;
}

export function getCachedPlatformCatalog(platformKey: string): PlatformCatalogPayload | null {
  const entry = platformCatalogCache.get(platformKey);
  if (!entry) return null;
  if (Date.now() - entry.fetchedAt > CATALOG_CACHE_TTL_MS) return null;
  return entry.data;
}

export async function fetchPlatformCatalog(
  platformKey: string,
  forceRefresh = false
): Promise<PlatformCatalogPayload> {
  if (!forceRefresh) {
    const cached = getCachedPlatformCatalog(platformKey);
    if (cached) return cached;
  }

  const def = PLATFORM_HUB_MAP.get(platformKey);
  if (!def) {
    return { platformKey, source: "unavailable", featuredItems: [], sections: [] };
  }

  const codes = await resolveTurkishProviderCodes(false);
  const shortName = codes.get(platformKey);
  if (!shortName) {
    return { platformKey, source: "unavailable", featuredItems: [], sections: [] };
  }

  const [popularAll, bestMovies, bestSeries, newReleases] = await Promise.all([
    queryJustWatchPopular(shortName, platformKey, "POPULAR", ["MOVIE", "SHOW"], 24),
    queryJustWatchPopular(shortName, platformKey, "IMDB_SCORE", ["MOVIE"], 24),
    queryJustWatchPopular(shortName, platformKey, "IMDB_SCORE", ["SHOW"], 24),
    queryJustWatchPopular(shortName, platformKey, "RELEASE_YEAR", ["MOVIE", "SHOW"], 20)
  ]);

  const sections: PlatformCatalogSection[] = [];
  if (popularAll.length > 0) {
    sections.push({
      id: `jw-${platformKey}-popular`,
      name: `${def.label} · En Popülerler`,
      subtitle: "Türkiye kataloğunda öne çıkanlar",
      items: popularAll
    });
  }
  if (bestMovies.length > 0) {
    sections.push({
      id: `jw-${platformKey}-best-movies`,
      name: `${def.label} · En İyi Filmler`,
      subtitle: "IMDb puanına göre sıralandı",
      items: bestMovies
    });
  }
  if (bestSeries.length > 0) {
    sections.push({
      id: `jw-${platformKey}-best-series`,
      name: `${def.label} · En İyi Diziler`,
      subtitle: "IMDb puanına göre sıralandı",
      items: bestSeries
    });
  }
  if (newReleases.length > 0) {
    sections.push({
      id: `jw-${platformKey}-new`,
      name: `${def.label} · Yeni Çıkanlar`,
      subtitle: "En güncel yapımlar",
      layout: "wide",
      items: newReleases
    });
  }

  const featuredPool = [
    ...popularAll.filter(it => Boolean(it.backgroundPosterUrl)),
    ...bestMovies.filter(it => Boolean(it.backgroundPosterUrl)),
    ...bestSeries.filter(it => Boolean(it.backgroundPosterUrl)),
    ...popularAll,
    ...bestMovies,
    ...bestSeries
  ];
  const featSeen = new Set<string>();
  const featuredItems: PlatformCatalogItem[] = [];
  for (const it of featuredPool) {
    if (featSeen.has(it.id)) continue;
    featSeen.add(it.id);
    featuredItems.push(it);
    if (featuredItems.length >= 6) break;
  }

  const payload: PlatformCatalogPayload = {
    platformKey,
    source: sections.length > 0 ? "justwatch" : "unavailable",
    featuredItems,
    sections
  };

  if (sections.length > 0) {
    platformCatalogCache.set(platformKey, { data: payload, fetchedAt: Date.now() });
  }
  return payload;
}

/**
 * Fetches lightweight popular shelves for the main Turkish/global platforms
 * so the default Movies & Series home screen shows rich platform rows immediately.
 */
export async function fetchPlatformHomePreviews(
  platformKeys: string[] = [
    "platform-netflix",
    "platform-prime",
    "platform-disney",
    "platform-blutv",
    "platform-exxen"
  ]
): Promise<Map<string, PlatformCatalogItem[]>> {
  const result = new Map<string, PlatformCatalogItem[]>();
  const codes = await resolveTurkishProviderCodes(false);
  const now = Date.now();

  await Promise.all(
    platformKeys.map(async key => {
      const cached = platformPreviewCache.get(key);
      if (cached && now - cached.fetchedAt < CATALOG_CACHE_TTL_MS) {
        if (cached.items.length > 0) result.set(key, cached.items);
        return;
      }
      const shortName = codes.get(key);
      if (!shortName) return;
      const items = await queryJustWatchPopular(shortName, key, "POPULAR", ["MOVIE", "SHOW"], 20);
      if (items.length > 0) {
        platformPreviewCache.set(key, { items, fetchedAt: Date.now() });
        result.set(key, items);
      }
    })
  );

  return result;
}

export function clearPlatformCatalogCaches(): void {
  providerMapCache = null;
  providerInflight = null;
  platformCatalogCache.clear();
  platformPreviewCache.clear();
}
