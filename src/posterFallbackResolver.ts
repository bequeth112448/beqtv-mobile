function normalizeLibraryTitle(value?: string): string {
  if (!value) return "";
  return value
    .toLocaleLowerCase("tr-TR")
    .replace(/\s+/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .trim();
}

/**
 * Strict title matcher so fallback APIs never stamp an unrelated movie/show poster
 * onto search results that lack a matching title.
 */
export function isStrictTitleMatch(query: string, candidate?: string): boolean {
  const q = normalizeLibraryTitle(query);
  const c = normalizeLibraryTitle(candidate);
  if (!q || !c) return false;
  if (q === c) return true;
  // Allow exact title with short year/article suffix (e.g. "the arrow" vs "arrow")
  const stripThe = (s: string) => s.replace(/^(the|a|an)\s+/, "").trim();
  if (stripThe(q) === stripThe(c)) return true;
  return false;
}

const MAX_CACHE = 400;
const MAX_CONCURRENT = 3;

const posterCache = new Map<string, string | null>();
const inflightMap = new Map<string, Promise<string | null>>();

let activeRequests = 0;
const queue: Array<() => void> = [];

function runWithLimit<T>(fn: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const start = () => {
      activeRequests += 1;
      fn()
        .then(resolve, reject)
        .finally(() => {
          activeRequests -= 1;
          const next = queue.shift();
          if (next) next();
        });
    };
    if (activeRequests < MAX_CONCURRENT) {
      start();
    } else {
      queue.push(start);
    }
  });
}

function setCached(key: string, value: string | null) {
  if (posterCache.has(key)) posterCache.delete(key);
  else if (posterCache.size >= MAX_CACHE) {
    const oldest = posterCache.keys().next().value;
    if (oldest) posterCache.delete(oldest);
  }
  posterCache.set(key, value);
}

/**
 * Strips noisy Turkish streaming suffixes ("izle", "Türkçe Dublaj", "1080p", "(2023)")
 * so fallback metadata lookups match the real movie/series title.
 */
export function cleanTitleForPosterLookup(rawTitle: string): string {
  return (rawTitle || "")
    .replace(/\([^)]*\)/g, " ")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/\b(türkçe|turkce|dublaj|altyazılı|altyazili|altyazı|altyazi|full\s*hd|hd|4k|uhd|1080p|720p|480p|izle|film|dizi|sezon\s*\d+|bölüm\s*\d+|bolum\s*\d+)\b/gi, " ")
    .replace(/[|•:–—-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 4500): Promise<any | null> {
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

async function fetchTvMazePoster(cleanTitle: string): Promise<string | null> {
  const data = await fetchJsonWithTimeout(
    `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(cleanTitle)}`
  );
  const results = Array.isArray(data) ? data : [];
  for (const item of results.slice(0, 6)) {
    const show = item?.show;
    if (!show?.name) continue;
    if (!isStrictTitleMatch(cleanTitle, show.name)) continue;
    const img = show.image?.original || show.image?.medium;
    if (typeof img === "string" && /^https?:\/\//i.test(img)) {
      return img.replace(/^http:\/\//i, "https://");
    }
  }
  return null;
}

async function fetchItunesPoster(
  cleanTitle: string,
  entity: "movie" | "tvSeason"
): Promise<string | null> {
  const data = await fetchJsonWithTimeout(
    `https://itunes.apple.com/search?term=${encodeURIComponent(cleanTitle)}&entity=${entity}&limit=6`
  );
  const results = Array.isArray(data?.results) ? data.results : [];
  for (const r of results) {
    const rawName = r?.trackName || r?.collectionName || "";
    const name =
      entity === "tvSeason"
        ? rawName.replace(/[,\s–—-]+(?:season|sezon)\s*\d+$/i, "").trim()
        : rawName;
    if (!isStrictTitleMatch(cleanTitle, name)) continue;
    const art = r?.artworkUrl100 || r?.artworkUrl60;
    if (typeof art === "string" && /^https?:\/\//i.test(art)) {
      return art
        .replace(/^http:\/\//i, "https://")
        .replace(/\/\d+x\d+bb\./i, "/600x600bb.");
    }
  }
  return null;
}

export function getCachedFallbackPoster(
  title?: string,
  contentType?: string
): string | null | undefined {
  const cleaned = cleanTitleForPosterLookup(title || "");
  if (!cleaned) return null;
  const key = `${contentType || "any"}::${normalizeLibraryTitle(cleaned)}`;
  return posterCache.has(key) ? posterCache.get(key) : undefined;
}

export function resolveFallbackPoster(
  title?: string,
  contentType?: string
): Promise<string | null> {
  const cleaned = cleanTitleForPosterLookup(title || "");
  if (!cleaned || cleaned.length < 2) return Promise.resolve(null);
  const key = `${contentType || "any"}::${normalizeLibraryTitle(cleaned)}`;
  if (posterCache.has(key)) {
    return Promise.resolve(posterCache.get(key) ?? null);
  }
  const existing = inflightMap.get(key);
  if (existing) return existing;

  const isSeriesLike = contentType === "TvSeries" || contentType === "Anime";
  const task = runWithLimit(async () => {
    try {
      let found: string | null = null;
      if (isSeriesLike) {
        found =
          (await fetchTvMazePoster(cleaned)) ||
          (await fetchItunesPoster(cleaned, "tvSeason"));
      } else {
        found =
          (await fetchItunesPoster(cleaned, "movie")) ||
          (await fetchTvMazePoster(cleaned));
      }
      setCached(key, found);
      return found;
    } catch {
      setCached(key, null);
      return null;
    } finally {
      inflightMap.delete(key);
    }
  });

  inflightMap.set(key, task);
  return task;
}
