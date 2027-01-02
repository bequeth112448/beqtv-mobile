function isValidYoutubeTrailerId(raw?: unknown): raw is string {
  return typeof raw === "string" && /^[A-Za-z0-9_-]{8,15}$/.test(raw.trim());
}

function extractCinemetaTrailerYoutubeId(meta: any): string | undefined {
  if (!meta || typeof meta !== "object") return undefined;
  if (Array.isArray(meta.trailerStreams)) {
    for (const entry of meta.trailerStreams) {
      if (isValidYoutubeTrailerId(entry?.ytId)) return entry.ytId.trim();
    }
  }
  if (Array.isArray(meta.trailers)) {
    for (const entry of meta.trailers) {
      if (isValidYoutubeTrailerId(entry?.source)) return entry.source.trim();
    }
  }
  return undefined;
}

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
  platform?: string;
};

export type CuratedMetaDetail = CuratedCatalogItem & {
  cast?: string[];
  director?: string[];
  runtime?: string;
  trailerYoutubeId?: string;
};

export type CuratedCatalogSectionLayout = "standard" | "top10" | "wide";

export type CuratedCatalogSection = {
  id: string;
  name: string;
  subtitle?: string;
  layout?: CuratedCatalogSectionLayout;
  items: CuratedCatalogItem[];
};

export type CuratedCatalogPayload = {
  featured: CuratedCatalogItem | null;
  featuredItems?: CuratedCatalogItem[];
  sections: CuratedCatalogSection[];
};

const CINEMETA_ENDPOINTS = {
  movieTop: "https://v3-cinemeta.strem.io/catalog/movie/top.json",
  seriesTop: "https://v3-cinemeta.strem.io/catalog/series/top.json",
  movieRating: "https://v3-cinemeta.strem.io/catalog/movie/imdbRating.json",
  seriesRating: "https://v3-cinemeta.strem.io/catalog/series/imdbRating.json"
};

const CINEMETA_GENRE_ENDPOINTS: Array<{
  type: "Movie" | "TvSeries";
  url: string;
  genreTag: string;
}> = [
  { type: "Movie", genreTag: "Action", url: "https://v3-cinemeta.strem.io/catalog/movie/top/genre=Action.json" },
  { type: "Movie", genreTag: "Sci-Fi", url: "https://v3-cinemeta.strem.io/catalog/movie/top/genre=Sci-Fi.json" },
  { type: "Movie", genreTag: "Thriller", url: "https://v3-cinemeta.strem.io/catalog/movie/top/genre=Thriller.json" },
  { type: "Movie", genreTag: "Comedy", url: "https://v3-cinemeta.strem.io/catalog/movie/top/genre=Comedy.json" },
  { type: "Movie", genreTag: "Horror", url: "https://v3-cinemeta.strem.io/catalog/movie/top/genre=Horror.json" },
  { type: "Movie", genreTag: "Romance", url: "https://v3-cinemeta.strem.io/catalog/movie/top/genre=Romance.json" },
  { type: "Movie", genreTag: "Animation", url: "https://v3-cinemeta.strem.io/catalog/movie/top/genre=Animation.json" },
  { type: "Movie", genreTag: "Crime", url: "https://v3-cinemeta.strem.io/catalog/movie/top/genre=Crime.json" },
  { type: "Movie", genreTag: "Drama", url: "https://v3-cinemeta.strem.io/catalog/movie/top/genre=Drama.json" },
  { type: "Movie", genreTag: "History", url: "https://v3-cinemeta.strem.io/catalog/movie/top/genre=History.json" },
  { type: "Movie", genreTag: "Documentary", url: "https://v3-cinemeta.strem.io/catalog/movie/top/genre=Documentary.json" },
  { type: "TvSeries", genreTag: "Action", url: "https://v3-cinemeta.strem.io/catalog/series/top/genre=Action.json" },
  { type: "TvSeries", genreTag: "Sci-Fi", url: "https://v3-cinemeta.strem.io/catalog/series/top/genre=Sci-Fi.json" },
  { type: "TvSeries", genreTag: "Crime", url: "https://v3-cinemeta.strem.io/catalog/series/top/genre=Crime.json" },
  { type: "TvSeries", genreTag: "Drama", url: "https://v3-cinemeta.strem.io/catalog/series/top/genre=Drama.json" },
  { type: "TvSeries", genreTag: "Comedy", url: "https://v3-cinemeta.strem.io/catalog/series/top/genre=Comedy.json" },
  { type: "TvSeries", genreTag: "Animation", url: "https://v3-cinemeta.strem.io/catalog/series/top/genre=Animation.json" },
  { type: "TvSeries", genreTag: "Documentary", url: "https://v3-cinemeta.strem.io/catalog/series/top/genre=Documentary.json" }
];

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

function interleaveLists(a: CuratedCatalogItem[], b: CuratedCatalogItem[], max: number): CuratedCatalogItem[] {
  const out: CuratedCatalogItem[] = [];
  const seen = new Set<string>();
  const maxLen = Math.max(a.length, b.length);
  for (let i = 0; i < maxLen && out.length < max; i++) {
    for (const src of [a, b]) {
      const it = src[i];
      if (!it || out.length >= max) continue;
      if (seen.has(it.id)) continue;
      seen.add(it.id);
      out.push(it);
    }
  }
  return out;
}

function hasAnyGenre(item: CuratedCatalogItem, targets: string[]): boolean {
  const genres = item.genres;
  if (!genres || genres.length === 0) return false;
  for (const g of genres) {
    const gl = g.toLowerCase();
    for (const t of targets) {
      if (gl.includes(t)) return true;
    }
  }
  return false;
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
  seriesRatedRaw: any[],
  extraItems?: CuratedCatalogItem[]
): CuratedCatalogPayload {
  const currentYear = new Date().getFullYear();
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

  const extraMovies = (extraItems || []).filter(it => it.type === "Movie");
  const extraSeries = (extraItems || []).filter(it => it.type === "TvSeries");
  const allMovies = dedupByTitle([...movieTop, ...movieRatedPool, ...extraMovies]);
  const allSeries = dedupByTitle([...seriesTop, ...seriesRatedPool, ...extraSeries]);
  const allCombined = interleaveLists(allMovies, allSeries, 500);

  const top10Trending = interleaveLists(movieTop.slice(0, 12), seriesTop.slice(0, 12), 10);
  const highRatedMovies = sortHighRatedRecent(movieRatedPool, 7.0).slice(0, 30);
  const highRatedSeries = sortHighRatedRecent(seriesRatedPool, 7.4).slice(0, 30);
  const popularMovies = movieTop.slice(0, 30);
  const popularSeries = seriesTop.slice(0, 30);

  const recentReleases = dedupByTitle(
    allCombined.filter(it => (it.year ?? 0) >= currentYear - 2)
  )
    .sort((a, b) => {
      const bgDiff = (b.backgroundPosterUrl ? 1 : 0) - (a.backgroundPosterUrl ? 1 : 0);
      if (bgDiff !== 0) return bgDiff;
      const yrDiff = (b.year ?? 0) - (a.year ?? 0);
      if (yrDiff !== 0) return yrDiff;
      return b.ratingNum - a.ratingNum;
    })
    .slice(0, 24);

  const pickGenre = (targets: string[], minItems = 4, limit = 30) => {
    const matched = allCombined.filter(it => hasAnyGenre(it, targets));
    return matched.length >= minItems ? matched.slice(0, limit) : [];
  };

  const sections: CuratedCatalogSection[] = [];
  if (top10Trending.length >= 3) {
    sections.push({
      id: "curated-top10",
      name: "Bugün Gündemde · İlk 10",
      subtitle: "En çok konuşulan film ve diziler",
      layout: "top10",
      items: top10Trending
    });
  }
  if (popularMovies.length > 0) {
    sections.push({
      id: "curated-pop-movies",
      name: "Gündemdeki Filmler",
      items: popularMovies
    });
  }
  if (popularSeries.length > 0) {
    sections.push({
      id: "curated-pop-series",
      name: "Gündemdeki Diziler",
      items: popularSeries
    });
  }
  if (recentReleases.length >= 4) {
    sections.push({
      id: "curated-new-releases",
      name: "Yeni Çıkanlar",
      subtitle: `${currentYear - 2}–${currentYear} öne çıkan yapımlar`,
      layout: "wide",
      items: recentReleases
    });
  }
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

  const genreDefs: Array<{ id: string; name: string; keys: string[]; min?: number; limit?: number }> = [
    { id: "curated-action", name: "Aksiyon & Macera", keys: ["action", "adventure"] },
    { id: "curated-scifi", name: "Bilim Kurgu & Fantastik", keys: ["sci-fi", "science fiction", "fantasy"] },
    { id: "curated-thriller", name: "Gerilim & Gizem", keys: ["thriller", "mystery"] },
    { id: "curated-crime-drama", name: "Suç & Dram", keys: ["crime", "drama"] },
    { id: "curated-comedy", name: "Komedi", keys: ["comedy"] },
    { id: "curated-horror", name: "Korku", keys: ["horror"] },
    { id: "curated-romance", name: "Romantik", keys: ["romance"], min: 3, limit: 24 },
    { id: "curated-animation", name: "Animasyon & Aile", keys: ["animation", "family"] },
    { id: "curated-history", name: "Tarih, Savaş & Biyografi", keys: ["history", "war", "biography", "western"], min: 3, limit: 24 },
    { id: "curated-documentary", name: "Belgesel", keys: ["documentary"], min: 3, limit: 24 }
  ];

  for (const def of genreDefs) {
    const items = pickGenre(def.keys, def.min ?? 4, def.limit ?? 30);
    if (items.length > 0) {
      sections.push({ id: def.id, name: def.name, items });
    }
  }

  const featuredCandidates = dedupByTitle([
    ...top10Trending.filter(it => Boolean(it.backgroundPosterUrl)),
    ...highRatedMovies.filter(it => Boolean(it.backgroundPosterUrl)),
    ...highRatedSeries.filter(it => Boolean(it.backgroundPosterUrl)),
    ...recentReleases.filter(it => Boolean(it.backgroundPosterUrl))
  ]);
  const fallbackPool = dedupByTitle([
    ...highRatedMovies,
    ...highRatedSeries,
    ...popularMovies,
    ...popularSeries
  ]);
  const featuredItems = (featuredCandidates.length > 0 ? featuredCandidates : fallbackPool).slice(0, 6);
  const featured = featuredItems[0] || null;

  return { featured, featuredItems, sections };
}

function normalizeTvMazePlatform(raw?: string): string | undefined {
  if (!raw) return undefined;
  const s = raw.toLowerCase();
  if (s.includes("netflix")) return "platform-netflix";
  if (s.includes("tabii")) return "platform-tabii";
  if (s.includes("exxen")) return "platform-exxen";
  if (s.includes("blutv") || s.includes("hbo") || s === "max") return "platform-blutv";
  if (s.includes("disney")) return "platform-disney";
  if (s.includes("amazon") || s.includes("prime video")) return "platform-prime";
  if (s.includes("gain")) return "platform-gain";
  if (s.includes("apple tv")) return "platform-apple";
  if (s.includes("paramount") || s.includes("hulu") || s.includes("peacock") || s.includes("showtime")) {
    return "platform-paramount";
  }
  return undefined;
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
    const channelName =
      (typeof s?.webChannel?.name === "string" && s.webChannel.name) ||
      (typeof s?.network?.name === "string" && s.network.name) ||
      undefined;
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
      genres: Array.isArray(s?.genres) ? s.genres : undefined,
      platform: normalizeTvMazePlatform(channelName)
    });
  }
  const highSeries = sortHighRatedRecent(mapped, 7.5).slice(0, 30);
  const sections: CuratedCatalogSection[] = [];
  if (highSeries.length >= 3) {
    sections.push({
      id: "curated-tvmaze-top10",
      name: "Bugün Gündemde · İlk 10",
      layout: "top10",
      items: highSeries.slice(0, 10)
    });
    sections.push({
      id: "curated-tvmaze-series",
      name: "Yüksek Puanlı Diziler",
      items: highSeries
    });
  }
  const platformDefs: Array<{ key: string; name: string }> = [
    { key: "platform-netflix", name: "Netflix İçerikleri" },
    { key: "platform-blutv", name: "BluTV & Max İçerikleri" },
    { key: "platform-disney", name: "Disney+ İçerikleri" },
    { key: "platform-prime", name: "Prime Video İçerikleri" },
    { key: "platform-apple", name: "Apple TV+ İçerikleri" },
    { key: "platform-paramount", name: "Paramount+ & Hulu İçerikleri" }
  ];
  for (const pd of platformDefs) {
    const list = mapped.filter(it => it.platform === pd.key).slice(0, 24);
    if (list.length >= 2) {
      sections.push({ id: `curated-${pd.key}`, name: pd.name, items: list });
    }
  }
  const addGenre = (id: string, name: string, keys: string[]) => {
    const list = mapped.filter(it => hasAnyGenre(it, keys)).slice(0, 24);
    if (list.length >= 4) sections.push({ id, name, items: list });
  };
  addGenre("curated-tvmaze-drama", "Suç & Dram", ["crime", "drama"]);
  addGenre("curated-tvmaze-scifi", "Bilim Kurgu & Fantastik", ["science-fiction", "fantasy"]);
  addGenre("curated-tvmaze-thriller", "Gerilim & Gizem", ["thriller", "mystery"]);
  addGenre("curated-tvmaze-comedy", "Komedi", ["comedy"]);
  addGenre("curated-tvmaze-romance", "Romantik", ["romance"]);
  addGenre("curated-tvmaze-history", "Tarih, Savaş & Biyografi", ["history", "war"]);
  const featuredItems = highSeries.slice(0, 6);
  return {
    featured: featuredItems[0] || null,
    featuredItems,
    sections
  };
}

export function getCachedCuratedCatalog(): CuratedCatalogPayload | null {
  if (!cachedPayload) return null;
  if (Date.now() - cachedPayload.fetchedAt > CACHE_TTL_MS) return null;
  return cachedPayload.data;
}

export function fetchCuratedCatalog(
  forceRefresh = false,
  onEnriched?: (payload: CuratedCatalogPayload) => void
): Promise<CuratedCatalogPayload> {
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
      const movieTopRaw = Array.isArray(mTop?.metas) ? mTop.metas : [];
      const seriesTopRaw = Array.isArray(sTop?.metas) ? sTop.metas : [];
      const movieRatedRaw = Array.isArray(mRated?.metas) ? mRated.metas : [];
      const seriesRatedRaw = Array.isArray(sRated?.metas) ? sRated.metas : [];

      let payload = buildCuratedPayloadFromMetas(
        movieTopRaw,
        seriesTopRaw,
        movieRatedRaw,
        seriesRatedRaw
      );
      if (payload.sections.length === 0) {
        payload = await fetchTvMazeFallback();
        if (payload.sections.length > 0) {
          cachedPayload = { data: payload, fetchedAt: Date.now() };
        }
        return payload;
      }

      cachedPayload = { data: payload, fetchedAt: Date.now() };

      // Wave 2: Enrich with extra genre catalogs silently in the background (zero initial wait)
      void Promise.all(
        CINEMETA_GENRE_ENDPOINTS.map(async ep => {
          const json = await fetchJson(ep.url, 5500);
          const metas = Array.isArray(json?.metas) ? json.metas : [];
          const out: CuratedCatalogItem[] = [];
          for (const m of metas.slice(0, 40)) {
            const mapped = mapCinemetaMeta(m, ep.type);
            if (!mapped) continue;
            if (!mapped.genres || !mapped.genres.some(g => g.toLowerCase().includes(ep.genreTag.toLowerCase()))) {
              mapped.genres = [...(mapped.genres || []), ep.genreTag];
            }
            out.push(mapped);
          }
          return out;
        })
      ).then(lists => {
        const extraFlat = lists.flat();
        if (extraFlat.length === 0) return;
        const enriched = buildCuratedPayloadFromMetas(
          movieTopRaw,
          seriesTopRaw,
          movieRatedRaw,
          seriesRatedRaw,
          extraFlat
        );
        if (enriched.sections.length > 0) {
          cachedPayload = { data: enriched, fetchedAt: Date.now() };
          onEnriched?.(enriched);
        }
      });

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
    runtime: typeof meta.runtime === "string" && meta.runtime.trim() ? meta.runtime.trim() : undefined,
    trailerYoutubeId: extractCinemetaTrailerYoutubeId(meta)
  };

  if (metaCache.size >= 80) {
    const firstKey = metaCache.keys().next().value;
    if (firstKey) metaCache.delete(firstKey);
  }
  metaCache.set(cacheKey, detail);
  return detail;
}

