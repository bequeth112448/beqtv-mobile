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

type QueuedTask = {
  start: () => void;
  cancelWaiter: () => boolean;
};

let activeRequests = 0;
const queue: QueuedTask[] = [];

function runWithLimit<T>(
  fn: () => Promise<T>,
  onRemovedFromQueue?: () => void
): { promise: Promise<T>; task: QueuedTask | null } {
  let removed = false;
  let started = false;
  let resolveRef!: (value: T) => void;
  let rejectRef!: (err: unknown) => void;

  const task: QueuedTask = {
    start: () => {
      if (removed) return;
      started = true;
      activeRequests += 1;
      fn()
        .then(resolveRef, rejectRef)
        .finally(() => {
          activeRequests -= 1;
          while (queue.length > 0) {
            const next = queue.shift();
            if (next) {
              next.start();
              break;
            }
          }
        });
    },
    cancelWaiter: () => {
      if (started || removed) return false;
      removed = true;
      const idx = queue.indexOf(task);
      if (idx !== -1) queue.splice(idx, 1);
      onRemovedFromQueue?.();
      resolveRef(null as T);
      return true;
    }
  };

  const promise = new Promise<T>((resolve, reject) => {
    resolveRef = resolve;
    rejectRef = reject;
    if (activeRequests < MAX_CONCURRENT) {
      task.start();
    } else {
      queue.push(task);
    }
  });

  return { promise, task: started ? null : task };
}

function setCached(key: string, value: string | null) {
  if (posterCache.has(key)) posterCache.delete(key);
  else if (posterCache.size >= MAX_CACHE) {
    const oldest = posterCache.keys().next().value;
    if (oldest) posterCache.delete(oldest);
  }
  posterCache.set(key, value);
}

const NOISE_TOKENS_RE =
  /(?:^|[\s|•:–—\-/()[\]]+)(?:türkçe|turkce|dublaj|altyazılı|altyazili|altyazı|altyazi|full\s*hd|hd|4k|uhd|1080p|720p|480p|izle|film|dizi|\d+\.\s*sezon|\d+\.\s*bölüm|\d+\.\s*bolum|sezon\s*\d+|bölüm\s*\d+|bolum\s*\d+|season\s*\d+)(?=$|[\s|•:–—\-/()[\]]+)/gi;

let tvMazeCooldownUntil = 0;

/**
 * Strips noisy Turkish streaming suffixes ("izle", "Türkçe Dublaj", "Altyazılı", "1080p", "(2023)")
 * using Unicode-safe boundaries so non-ASCII endings (ı, ü, ö, ş, ç, ğ) are stripped accurately.
 */
export function cleanTitleForPosterLookup(rawTitle: string): string {
  let out = (rawTitle || "")
    .replace(/\([^)]*\)/g, " ")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/[|•:–—-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  // Repeat until fixed point so adjacent noise tokens ("Türkçe Dublaj Altyazılı") are all cleared
  for (let i = 0; i < 4; i++) {
    const next = out.replace(NOISE_TOKENS_RE, " ").replace(/\s+/g, " ").trim();
    if (next === out) break;
    out = next;
  }
  return out;
}

/**
 * Extracts main title plus non-numeric parenthetical titles (e.g. "Yıldızlararası (Interstellar)")
 * so strict fallback lookup can match Turkish plugins that keep the original title in parentheses.
 */
export function extractTitleCandidates(rawTitle: string): string[] {
  const candidates: string[] = [];
  const seen = new Set<string>();
  const push = (val: string) => {
    const cleaned = cleanTitleForPosterLookup(val);
    const key = normalizeLibraryTitle(cleaned);
    if (!cleaned || cleaned.length < 2 || !key || seen.has(key)) return;
    seen.add(key);
    candidates.push(cleaned);
  };

  push(rawTitle);

  const parenMatches = (rawTitle || "").matchAll(/\(([^)]+)\)|\[([^\]]+)\]/g);
  for (const m of parenMatches) {
    const inner = (m[1] || m[2] || "").trim();
    if (!inner || /^\d{4}$/.test(inner)) continue;
    push(inner);
  }
  return candidates;
}

type FetchJsonResult = { ok: boolean; status: number; data: any | null };

async function fetchJsonWithTimeout(url: string, timeoutMs = 4500): Promise<FetchJsonResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" }
    });
    if (!res.ok) return { ok: false, status: res.status, data: null };
    return { ok: true, status: res.status, data: await res.json() };
  } catch {
    return { ok: false, status: 0, data: null };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchTvMazePoster(cleanTitle: string): Promise<{ poster: string | null; ok: boolean }> {
  if (Date.now() < tvMazeCooldownUntil) {
    return { poster: null, ok: false };
  }
  const resp = await fetchJsonWithTimeout(
    `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(cleanTitle)}`
  );
  if (!resp.ok) {
    if (resp.status === 429) {
      tvMazeCooldownUntil = Date.now() + 15_000;
    }
    return { poster: null, ok: false };
  }
  const results = Array.isArray(resp.data) ? resp.data : [];
  for (const item of results.slice(0, 6)) {
    const show = item?.show;
    if (!show?.name) continue;
    if (!isStrictTitleMatch(cleanTitle, show.name)) continue;
    const img = show.image?.original || show.image?.medium;
    if (typeof img === "string" && /^https?:\/\//i.test(img)) {
      return { poster: img.replace(/^http:\/\//i, "https://"), ok: true };
    }
  }
  return { poster: null, ok: true };
}

async function fetchItunesPoster(
  cleanTitle: string,
  entity: "movie" | "tvSeason"
): Promise<{ poster: string | null; ok: boolean }> {
  const resp = await fetchJsonWithTimeout(
    `https://itunes.apple.com/search?term=${encodeURIComponent(cleanTitle)}&entity=${entity}&limit=6`
  );
  if (!resp.ok) {
    return { poster: null, ok: false };
  }
  const results = Array.isArray(resp.data?.results) ? resp.data.results : [];
  for (const r of results) {
    const rawName = r?.trackName || r?.collectionName || "";
    const name =
      entity === "tvSeason"
        ? rawName.replace(/[,\s–—-]+(?:season|sezon)\s*\d+$/i, "").trim()
        : rawName;
    if (!isStrictTitleMatch(cleanTitle, name)) continue;
    const art = r?.artworkUrl100 || r?.artworkUrl60;
    if (typeof art === "string" && /^https?:\/\//i.test(art)) {
      return {
        poster: art
          .replace(/^http:\/\//i, "https://")
          .replace(/\/\d+x\d+bb\./i, "/600x600bb."),
        ok: true
      };
    }
  }
  return { poster: null, ok: true };
}

export function getCachedFallbackPoster(
  title?: string,
  contentType?: string
): string | null | undefined {
  const candidates = extractTitleCandidates(title || "");
  if (candidates.length === 0) return null;
  const key = `${contentType || "any"}::${normalizeLibraryTitle(candidates[0])}`;
  return posterCache.has(key) ? posterCache.get(key) : undefined;
}

const queuedTasks = new Map<string, QueuedTask>();
const waiterCounts = new Map<string, number>();

export type CancellablePosterRequest = {
  promise: Promise<string | null>;
  cancel: () => void;
};

export function resolveFallbackPosterCancellable(
  title?: string,
  contentType?: string
): CancellablePosterRequest {
  const candidates = extractTitleCandidates(title || "");
  if (candidates.length === 0) return { promise: Promise.resolve(null), cancel: () => {} };
  const key = `${contentType || "any"}::${normalizeLibraryTitle(candidates[0])}`;
  if (posterCache.has(key)) {
    return { promise: Promise.resolve(posterCache.get(key) ?? null), cancel: () => {} };
  }

  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    const prev = waiterCounts.get(key) ?? 0;
    if (prev <= 1) {
      waiterCounts.delete(key);
      const qTask = queuedTasks.get(key);
      if (qTask) {
        qTask.cancelWaiter();
      }
    } else {
      waiterCounts.set(key, prev - 1);
    }
  };

  const existing = inflightMap.get(key);
  if (existing) {
    waiterCounts.set(key, (waiterCounts.get(key) ?? 0) + 1);
    return {
      promise: existing,
      cancel: release
    };
  }

  const isSeriesLike = contentType === "TvSeries" || contentType === "Anime";
  const { promise, task } = runWithLimit(
    async () => {
      queuedTasks.delete(key);
      try {
        let found: string | null = null;
        let allOk = true;
        for (const candidate of candidates) {
          if (isSeriesLike) {
            const tv = await fetchTvMazePoster(candidate);
            if (!tv.ok) allOk = false;
            if (tv.poster) {
              found = tv.poster;
              break;
            }
            const it = await fetchItunesPoster(candidate, "tvSeason");
            if (!it.ok) allOk = false;
            if (it.poster) {
              found = it.poster;
              break;
            }
          } else {
            const it = await fetchItunesPoster(candidate, "movie");
            if (!it.ok) allOk = false;
            if (it.poster) {
              found = it.poster;
              break;
            }
            const tv = await fetchTvMazePoster(candidate);
            if (!tv.ok) allOk = false;
            if (tv.poster) {
              found = tv.poster;
              break;
            }
          }
        }
        // Only cache null when every fallback API answered OK (never poison cache on 429/timeout)
        if (found || allOk) {
          setCached(key, found);
        }
        return found;
      } catch {
        return null;
      } finally {
        inflightMap.delete(key);
        queuedTasks.delete(key);
        waiterCounts.delete(key);
      }
    },
    () => {
      inflightMap.delete(key);
      queuedTasks.delete(key);
      waiterCounts.delete(key);
    }
  );

  inflightMap.set(key, promise);
  waiterCounts.set(key, 1);
  if (task) {
    queuedTasks.set(key, task);
  }
  return { promise, cancel: release };
}

export function resolveFallbackPoster(
  title?: string,
  contentType?: string
): Promise<string | null> {
  return resolveFallbackPosterCancellable(title, contentType).promise;
}
