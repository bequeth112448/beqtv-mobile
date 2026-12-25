export type CuratedCatalogItem = {
  id: string;
  rawId?: string;
  name: string;
  type: "Movie" | "TvSeries";
  posterUrl?: string;
  backgroundPosterUrl?: string;
  year?: number;
  rating?: string;
  ratingNum: number;
  description?: string;
  genres?: string[];
};

export type CuratedMetaDetail = CuratedCatalogItem & {
  cast?: string[];
  director?: string[];
  runtime?: string;
};

export type CuratedCatalogSection = {
  id: string;
  name: string;
  items: CuratedCatalogItem[];
};

export type CuratedCatalogPayload = {
  featured: CuratedCatalogItem | null;
  sections: CuratedCatalogSection[];
};

const CINEMETA_ENDPOINTS = {
  movieTop: "https://v3-cinemeta.strem.io/catalog/movie/top.json",
  seriesTop: "https://v3-cinemeta.strem.io/catalog/series/top.json",
  movieRating: "https://v3-cinemeta.strem.io/catalog/movie/imdbRating.json",
  seriesRating: "https://v3-cinemeta.strem.io/catalog/series/imdbRating.json"
};

const TVMAZE_SHOWS_URL = "https://api.tvmaze.com/shows?page=0";
const CACHE_TTL_MS = 30 * 60 * 1000;

let cachedPayload: { data: CuratedCatalogPayload; fetchedAt: number } | null = null;
let inflightPromise: Promise<CuratedCatalogPayload> | null = null;
const metaCache = new Map<string, CuratedMetaDetail>();

function parseFourDigitYear(raw?: unknown): number | undefined {
  if (typeof raw === "number" && raw >= 1900 && raw <= 2100) return raw;
  if (typeof raw !== "string") return undefined;
  const m = raw.match(/\b(19\d{2}|20\d{2})\b/);
  return m ? Number(m[1]) : undefined;
}

function parseRatingNum(raw?: unknown): number {
  const num = typeof raw === "number" ? raw : Number.parseFloat(String(raw ?? ""));
  return Number.isFinite(num) && num > 0 && num <= 10 ? num : 0;
}

function stripHtmlTags(raw?: string): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return cleaned || undefined;
}

function extractGenres(meta: any): string[] | undefined {
  const raw = Array.isArray(meta?.genre)
    ? meta.genre
    : Array.isArray(meta?.genres)
      ? meta.genres
      : null;
  if (!raw) return undefined;
  const list = raw.filter((g: unknown): g is string => typeof g === "string" && g.trim().length > 0);
  return list.length > 0 ? list : undefined;
}

export function mapCinemetaMeta(meta: any, type: "Movie" | "TvSeries"): CuratedCatalogItem | null {
  const name = typeof meta?.name === "string" ? meta.name.trim() : "";
  const rawId =
    typeof meta?.imdb_id === "string" && meta.imdb_id.trim()
      ? meta.imdb_id.trim()
      : typeof meta?.id === "string" && meta.id.trim()
        ? meta.id.trim()
        : name;
  const posterUrl =
    typeof meta?.poster === "string" && /^https?:\/\//i.test(meta.poster)
      ? meta.poster.replace(/^http:\/\//i, "https://")
      : undefined;
  if (!name || !posterUrl) return null;

  const ratingNum = parseRatingNum(meta?.imdbRating);
  const year = parseFourDigitYear(meta?.year ?? meta?.releaseInfo);
  const backgroundPosterUrl =
    typeof meta?.background === "string" && /^https?:\/\//i.test(meta.background)
      ? meta.background.replace(/^http:\/\//i, "https://")
      : undefined;

  return {
    id: `${type}-${rawId}`,
    rawId,
    name,
    type,
    posterUrl,
    backgroundPosterUrl,
    year,
    rating: ratingNum > 0 ? ratingNum.toFixed(1) : undefined,
    ratingNum,
    description: typeof meta?.description === "string" ? meta.description.trim() : undefined,
    genres: extractGenres(meta)
  };
}

function dedupByTitle(items: CuratedCatalogItem[]): CuratedCatalogItem[] {
  const seen = new Set<string>();
  const out: CuratedCatalogItem[] = [];
  for (const item of items) {
    const key = `${item.type}::${item.name.toLocaleLowerCase("tr-TR").trim()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

function sortHighRatedRecent(items: CuratedCatalogItem[], minRating: number): CuratedCatalogItem[] {
  const currentYear = new Date().getFullYear();
  return dedupByTitle(items)
    .filter(item => item.ratingNum >= minRating)
    .sort((a, b) => {
      const aRecent = (a.year ?? 0) >= currentYear - 3 ? 1 : 0;
      const bRecent = (b.year ?? 0) >= currentYear - 3 ? 1 : 0;
      if (bRecent !== aRecent) return bRecent - aRecent;
      const scoreDiff = b.ratingNum - a.ratingNum;
      if (Math.abs(scoreDiff) >= 0.05) return scoreDiff;
      return (b.year ?? 0) - (a.year ?? 0);
    });
}

async function fetchJson(url: string, timeoutMs = 6000): Promise<any | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" }
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function buildCuratedPayloadFromMetas(
  movieTopRaw: any[],
  seriesTopRaw: any[],
  movieRatedRaw: any[],
  seriesRatedRaw: any[]
): CuratedCatalogPayload {
  const movieTop = dedupByTitle(
    movieTopRaw.map(m => mapCinemetaMeta(m, "Movie")).filter((x): x is CuratedCatalogItem => Boolean(x))
  );
  const seriesTop = dedupByTitle(
    seriesTopRaw.map(m => mapCinemetaMeta(m, "TvSeries")).filter((x): x is CuratedCatalogItem => Boolean(x))
  );
  const movieRatedPool = [
    ...movieRatedRaw.map(m => mapCinemetaMeta(m, "Movie")).filter((x): x is CuratedCatalogItem => Boolean(x)),
    ...movieTop
  ];
  const seriesRatedPool = [
    ...seriesRatedRaw.map(m => mapCinemetaMeta(m, "TvSeries")).filter((x): x is CuratedCatalogItem => Boolean(x)),
    ...seriesTop
  ];

  const highRatedMovies = sortHighRatedRecent(movieRatedPool, 7.0).slice(0, 24);
  const highRatedSeries = sortHighRatedRecent(seriesRatedPool, 7.4).slice(0, 24);
  const popularMovies = movieTop.slice(0, 24);
  const popularSeries = seriesTop.slice(0, 24);

  const sections: CuratedCatalogSection[] = [];
  if (highRatedMovies.length > 0) {
    sections.push({
      id: "curated-high-movies",
      name: "IMDb'si Yüksek Güncel Filmler",
      items: highRatedMovies
    });
  }
  if (highRatedSeries.length > 0) {
    sections.push({
      id: "curated-high-series",
      name: "IMDb'si Yüksek Güncel Diziler",
      items: highRatedSeries
    });
  }
  if (popularMovies.length > 0) {
    sections.push({
      id: "curated-pop-movies",
      name: "Güncel Popüler Filmler",
      items: popularMovies
    });
  }
  if (popularSeries.length > 0) {
    sections.push({
      id: "curated-pop-series",
      name: "Güncel Popüler Diziler",
      items: popularSeries
    });
  }

  const featured =
    [...highRatedMovies, ...highRatedSeries].find(it => Boolean(it.backgroundPosterUrl)) ||
    highRatedMovies[0] ||
    highRatedSeries[0] ||
    popularMovies[0] ||
    popularSeries[0] ||
    null;

  return { featured, sections };
}

async function fetchTvMazeFallback(): Promise<CuratedCatalogPayload> {
  const data = await fetchJson(TVMAZE_SHOWS_URL, 6000);
  const arr = Array.isArray(data) ? data : [];
  const mapped: CuratedCatalogItem[] = [];
  for (const s of arr) {
    const name = typeof s?.name === "string" ? s.name.trim() : "";
    const rawImg = s?.image?.original || s?.image?.medium;
    if (!name || typeof rawImg !== "string" || !/^https?:\/\//i.test(rawImg)) continue;
    const ratingNum = parseRatingNum(s?.rating?.average);
    mapped.push({
      id: `TvSeries-tvmaze-${s?.id ?? name}`,
      name,
      type: "TvSeries",
      posterUrl: rawImg.replace(/^http:\/\//i, "https://"),
      backgroundPosterUrl: rawImg.replace(/^http:\/\//i, "https://"),
      year: parseFourDigitYear(s?.premiered),
      rating: ratingNum > 0 ? ratingNum.toFixed(1) : undefined,
      ratingNum,
      description: stripHtmlTags(s?.summary),
      genres: Array.isArray(s?.genres) ? s.genres : undefined
    });
  }
  const highSeries = sortHighRatedRecent(mapped, 7.5).slice(0, 24);
  return {
    featured: highSeries[0] || null,
    sections:
      highSeries.length > 0
        ? [{ id: "curated-tvmaze-series", name: "Yüksek Puanlı Diziler", items: highSeries }]
        : []
  };
}

export function getCachedCuratedCatalog(): CuratedCatalogPayload | null {
  if (!cachedPayload) return null;
  if (Date.now() - cachedPayload.fetchedAt > CACHE_TTL_MS) return null;
  return cachedPayload.data;
}

export function fetchCuratedCatalog(forceRefresh = false): Promise<CuratedCatalogPayload> {
  if (!forceRefresh) {
    const fresh = getCachedCuratedCatalog();
    if (fresh) return Promise.resolve(fresh);
  }
  if (inflightPromise && !forceRefresh) return inflightPromise;

  const task = (async () => {
    try {
      const [mTop, sTop, mRated, sRated] = await Promise.all([
        fetchJson(CINEMETA_ENDPOINTS.movieTop),
        fetchJson(CINEMETA_ENDPOINTS.seriesTop),
        fetchJson(CINEMETA_ENDPOINTS.movieRating),
        fetchJson(CINEMETA_ENDPOINTS.seriesRating)
      ]);
      let payload = buildCuratedPayloadFromMetas(
        Array.isArray(mTop?.metas) ? mTop.metas : [],
        Array.isArray(sTop?.metas) ? sTop.metas : [],
        Array.isArray(mRated?.metas) ? mRated.metas : [],
        Array.isArray(sRated?.metas) ? sRated.metas : []
      );
      if (payload.sections.length === 0) {
        payload = await fetchTvMazeFallback();
      }
      if (payload.sections.length > 0) {
        cachedPayload = { data: payload, fetchedAt: Date.now() };
      }
      return payload;
    } finally {
      inflightPromise = null;
    }
  })();

  inflightPromise = task;
  return task;
}

export async function fetchCuratedMeta(
  type: "Movie" | "TvSeries",
  rawId?: string
): Promise<CuratedMetaDetail | null> {
  if (!rawId || !/^tt\d+$/i.test(rawId.trim())) return null;
  const imdbId = rawId.trim();
  const cacheKey = `${type}:${imdbId}`;
  const cached = metaCache.get(cacheKey);
  if (cached) return cached;

  const stremioType = type === "TvSeries" ? "series" : "movie";
  const json = await fetchJson(
    `https://v3-cinemeta.strem.io/meta/${stremioType}/${imdbId}.json`,
    5000
  );
  const meta = json?.meta;
  if (!meta) return null;
  const base = mapCinemetaMeta(meta, type);
  if (!base) return null;

  const detail: CuratedMetaDetail = {
    ...base,
    cast: Array.isArray(meta.cast)
      ? meta.cast.filter((c: unknown): c is string => typeof c === "string" && c.trim().length > 0).slice(0, 6)
      : undefined,
    director: Array.isArray(meta.director)
      ? meta.director.filter((d: unknown): d is string => typeof d === "string" && d.trim().length > 0).slice(0, 3)
      : undefined,
    runtime: typeof meta.runtime === "string" && meta.runtime.trim() ? meta.runtime.trim() : undefined
  };

  if (metaCache.size >= 80) {
    const firstKey = metaCache.keys().next().value;
    if (firstKey) metaCache.delete(firstKey);
  }
  metaCache.set(cacheKey, detail);
  return detail;
}

