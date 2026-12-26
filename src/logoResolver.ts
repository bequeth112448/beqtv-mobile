const VERIFIED_LOGO_URLS = new Map<string, string>([
  ["trt 1", "https://itv224234.tmp.tivibu.com.tr:6430/images/poster/20250801839124.png"],
  ["atv", "https://iatv.tmgrup.com.tr/site/v2/i/apple-touch-icon-180x180.png"],
  ["a2", "https://iatv.tmgrup.com.tr/site/v2/a2tv/i/a2tv-logo.png"],
  ["tv8", "https://img.tv8.com.tr/s/template/v2/img/tv8-logo.png"],
  ["tv 8", "https://img.tv8.com.tr/s/template/v2/img/tv8-logo.png"],
  ["star tv", "https://itv224226.tmp.tivibu.com.tr:6430/images/poster/20250801838418.png"],
  ["now tv", "https://gbzottvsc21.tvplus.com.tr:33207/CPS/images/universal/film/logo/202506/20250623/82/0947057422345eb7f426_op_0_XL.webp"],
  ["beyaz tv", "https://m.beyaztv.com.tr/images/logo.png"],
  ["360 tv", "https://cdnarchive.gunes.com/Documents/Gunes/images/2019/09/23/e76dc1c9-8993-4e50-b4de-b88da40b6907.jpg"],
  ["kanal 23", "https://www.kanal23.com/images/logo.png"],
  ["aksu tv", "https://www.aksutv.com.tr/temalar/AksuV1/assets/style/images/logo.png"],
  ["kanal v", "https://kanalvcomtr.teimg.com/kanalv-com-tr/images/genel/antalya-haber-kanal-v-logo-1589359197.png"],
  ["kontv", "https://kontv.tr/wp-content/uploads/2025/10/KonTV-Logo-Yatay-1.png"]
]);

const IGNORED_TERMS = new Set([
  "logo",
  "logosu",
  "official",
  "vector",
  "svg",
  "png",
  "webp",
  "jpg",
  "jpeg",
  "eps",
  "ai",
  "television",
  "channel",
  "network",
  "turkey",
  "turkish",
  "brand",
  "wordmark",
  "black",
  "white",
  "color",
  "coloured",
  "colored",
  "transparent",
  "horizontal",
  "vertical",
  "large",
  "small",
  "big",
  "buyuk"
]);

const logoCache = new Map<string, string>();
const pendingLookups = new Map<string, Promise<string>>();
const lookupQueue: Array<() => void> = [];
const cacheListeners = new Set<() => void>();
const keyListeners = new Map<string, Set<() => void>>();
let activeLookups = 0;
let rateLimitedUntil = 0;
let autoResolveEnabled = true;

export function subscribeLogoUpdates(listener: () => void, channelName?: string): () => void {
  if (channelName) {
    const key = normalizeChannelName(getLogoSearchName(channelName));
    if (key) {
      let bucket = keyListeners.get(key);
      if (!bucket) {
        bucket = new Set();
        keyListeners.set(key, bucket);
      }
      bucket.add(listener);
      return () => {
        const current = keyListeners.get(key);
        if (!current) return;
        current.delete(listener);
        if (current.size === 0) keyListeners.delete(key);
      };
    }
  }
  cacheListeners.add(listener);
  return () => {
    cacheListeners.delete(listener);
  };
}

function notifyLogoListeners(updatedKeys?: Iterable<string>): void {
  if (updatedKeys) {
    const notified = new Set<() => void>();
    for (const k of updatedKeys) {
      const bucket = keyListeners.get(k);
      if (!bucket) continue;
      for (const listener of bucket) {
        if (!notified.has(listener)) {
          notified.add(listener);
          listener();
        }
      }
    }
    for (const listener of cacheListeners) {
      listener();
    }
    return;
  }
  for (const listener of cacheListeners) {
    listener();
  }
  for (const bucket of keyListeners.values()) {
    for (const listener of bucket) {
      listener();
    }
  }
}

export function hydrateLogoCache(entries: Record<string, string>): void {
  const updatedKeys: string[] = [];
  for (const [key, value] of Object.entries(entries)) {
    if (typeof value === "string" && value && !logoCache.has(key)) {
      logoCache.set(key, value);
      updatedKeys.push(key);
    }
  }
  if (updatedKeys.length > 0) notifyLogoListeners(updatedKeys);
}

export function exportLogoCache(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of logoCache.entries()) {
    if (value) out[key] = value;
  }
  return out;
}

export function getCachedChannelLogo(name: string): string | undefined {
  const cacheKey = normalizeChannelName(getLogoSearchName(name));
  if (!cacheKey) return undefined;
  return VERIFIED_LOGO_URLS.get(cacheKey) || logoCache.get(cacheKey) || undefined;
}

export function setAutoResolveLogos(enabled: boolean): void {
  autoResolveEnabled = enabled;
}

export function getLogoCacheSize(): number {
  return logoCache.size;
}

const clearListeners = new Set<() => void>();

export function subscribeLogoCacheClear(listener: () => void): () => void {
  clearListeners.add(listener);
  return () => {
    clearListeners.delete(listener);
  };
}

export function clearLogoCache(): void {
  logoCache.clear();
  pendingLookups.clear();
  lookupQueue.length = 0;
  rateLimitedUntil = 0;
  for (const listener of clearListeners) {
    listener();
  }
  notifyLogoListeners();
}

export function isSvgUrl(uri?: string): boolean {
  if (!uri) return false;
  return /\.svg(?:$|[?#])/i.test(uri);
}

export function normalizeChannelName(name: string): string {
  return name
    .trim()
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function getLogoSearchName(name: string): string {
  const cleaned = name
    .split(/\s+[-–—]\s+/)[0]
    .replace(/\b(4k|uhd|fhd|hd|sd|hevc|1080p|720p|online|fernsehen|watch|live|stream)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (/^number1 (ask|dance|damar) tv$/i.test(normalizeChannelName(cleaned))) {
    return "Number One";
  }
  return cleaned || name.trim();
}

function isLogoFileMatch(name: string, fileName: string): boolean {
  const expectedName = normalizeChannelName(name);
  const imagePath = fileName.split(/[?#]/, 1)[0];
  const encodedBaseName = imagePath.split("/").pop() || imagePath;
  let decodedBaseName = encodedBaseName;
  try {
    decodedBaseName = decodeURIComponent(encodedBaseName);
  } catch {
    decodedBaseName = encodedBaseName;
  }

  const baseName = decodedBaseName
    .replace(/^\d+px[-_]/i, "")
    .replace(/\.[a-z0-9]+$/i, "");
  const titleTerms = normalizeChannelName(baseName).split(" ");

  const logoTerms = titleTerms.filter(
    term =>
      !IGNORED_TERMS.has(term) &&
      !/^(?:19|20)\d{2}$/.test(term) &&
      !/^0\d{1,3}$/.test(term)
  );
  const logoName = logoTerms.join(" ");
  const expectedNames = [expectedName];
  if (expectedName.endsWith(" tv")) {
    expectedNames.push(expectedName.slice(0, -3));
  }

  return expectedNames.some(
    expected =>
      logoName === expected ||
      logoName.replace(/\s/g, "") === expected.replace(/\s/g, "")
  );
}

async function fetchJson(url: string): Promise<Record<string, unknown>> {
  if (Date.now() < rateLimitedUntil) {
    throw new Error("Rate limited");
  }

  const response = await fetch(url, {
    headers: { "User-Agent": "BeqTV/1.0 (https://beqtv.app)" }
  });
  if (response.status === 429) {
    rateLimitedUntil = Date.now() + 15000;
    throw new Error("HTTP 429");
  }
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const text = await response.text();
  if (!text.trim().startsWith("{")) {
    rateLimitedUntil = Date.now() + 15000;
    throw new Error("Non-JSON response");
  }
  return JSON.parse(text) as Record<string, unknown>;
}

async function resolveCommonsFileThumb(fileTitle: string): Promise<string> {
  const normalizedTitle = fileTitle.startsWith("File:") ? fileTitle : `File:${fileTitle}`;
  const url = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(
    normalizedTitle
  )}&prop=imageinfo&iiprop=url&iiurlwidth=300&format=json&origin=*`;
  const data = await fetchJson(url);
  const query = data.query as { pages?: Record<string, { imageinfo?: Array<{ thumburl?: string; url?: string }> }> } | undefined;
  const pages = query?.pages ? Object.values(query.pages) : [];
  const info = pages[0]?.imageinfo?.[0];
  return info?.thumburl || info?.url || "";
}

async function findWikidataLogo(searchName: string): Promise<string> {
  const searchUrl = `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(
    searchName
  )}&language=tr&uselang=tr&format=json&origin=*`;

  const searchData = await fetchJson(searchUrl);
  const results = Array.isArray(searchData.search)
    ? (searchData.search as Array<Record<string, string>>)
    : [];

  const entity = results.find(
    item => normalizeChannelName(item.label || "") === normalizeChannelName(searchName)
  );
  if (!entity?.id) return "";

  const entityUrl = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(
    entity.id
  )}&props=claims&format=json&origin=*`;
  const entityData = await fetchJson(entityUrl);
  const entities = entityData.entities as Record<string, Record<string, unknown>> | undefined;
  const claims = entities?.[entity.id]?.claims as
    | Record<string, Array<{ mainsnak?: { datavalue?: { value?: string } } }>>
    | undefined;
  const logoFile = claims?.P154?.[0]?.mainsnak?.datavalue?.value || "";

  if (logoFile && isLogoFileMatch(searchName, logoFile)) {
    return resolveCommonsFileThumb(logoFile);
  }
  return "";
}

async function findWikipediaLogo(searchName: string): Promise<string> {
  const searchUrl = `https://tr.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
    searchName
  )}&srnamespace=0&srlimit=5&format=json&origin=*`;

  const searchData = await fetchJson(searchUrl);
  const query = searchData.query as Record<string, unknown> | undefined;
  const candidates = Array.isArray(query?.search)
    ? (query.search as Array<{ title: string; pageid: number }>)
    : [];

  const page = candidates.find(
    result => normalizeChannelName(result.title) === normalizeChannelName(searchName)
  );
  if (!page) return "";

  const imageUrl = `https://tr.wikipedia.org/w/api.php?action=query&pageids=${page.pageid}&prop=pageimages&piprop=thumbnail&pithumbsize=300&format=json&origin=*`;
  const imageData = await fetchJson(imageUrl);
  const imageQuery = imageData.query as Record<string, Record<string, Record<string, unknown>>> | undefined;
  const thumb = imageQuery?.pages?.[String(page.pageid)]?.thumbnail as { source?: string } | undefined;

  if (thumb?.source && isLogoFileMatch(searchName, thumb.source)) {
    return thumb.source;
  }
  return "";
}

async function findCommonsLogo(searchName: string): Promise<string> {
  const searchUrl = `https://commons.wikimedia.org/w/rest.php/v1/search/page?q=${encodeURIComponent(
    `${searchName} logo`
  )}&limit=10`;

  const searchData = await fetchJson(searchUrl);
  const pages = Array.isArray(searchData.pages)
    ? (searchData.pages as Array<{ title?: string }>)
    : [];

  const matchingFile = pages.find(
    page =>
      typeof page.title === "string" &&
      page.title.startsWith("File:") &&
      isLogoFileMatch(searchName, page.title.slice(5))
  );
  if (!matchingFile?.title) return "";

  return resolveCommonsFileThumb(matchingFile.title);
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function queueLookup<T>(task: () => Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const run = async () => {
      activeLookups += 1;
      try {
        resolve(await task());
      } catch (err) {
        reject(err);
      } finally {
        await sleep(220);
        activeLookups -= 1;
        const next = lookupQueue.shift();
        if (next) next();
      }
    };

    if (activeLookups < 1) {
      void run();
    } else {
      lookupQueue.push(() => void run());
    }
  });
}

function toWikiTitle(name: string): string {
  const UPPER_ACRONYMS = new Set(["TRT", "TV", "NTV", "CNN", "BBC", "ATV", "FOX", "TLC", "DMAX", "A2"]);
  return name
    .trim()
    .split(/\s+/)
    .map(word => {
      const upper = word.toLocaleUpperCase("tr-TR");
      if (UPPER_ACRONYMS.has(upper)) return upper;
      return upper[0] + word.slice(1).toLocaleLowerCase("tr-TR");
    })
    .join(" ");
}

export async function preloadChannelLogos(
  channels: ReadonlyArray<{ name: string; logo?: string }>,
  onUpdated?: (entries: Record<string, string>) => void
): Promise<void> {
  if (!autoResolveEnabled || channels.length === 0) return;

  const missingMap = new Map<string, string>();
  for (const ch of channels) {
    if (ch.logo && !isSvgUrl(ch.logo)) continue;
    const searchName = getLogoSearchName(ch.name);
    const cacheKey = normalizeChannelName(searchName);
    if (!cacheKey || VERIFIED_LOGO_URLS.has(cacheKey) || logoCache.has(cacheKey)) {
      continue;
    }
    if (!missingMap.has(cacheKey)) {
      missingMap.set(cacheKey, searchName);
    }
  }

  const entries = Array.from(missingMap.entries()).slice(0, 54);
  if (entries.length === 0) return;

  // Batch-query Turkish Wikipedia pageimages with proper Title Case (max 3 batches to avoid 429)
  const BATCH_SIZE = 18;
  for (let i = 0; i < entries.length; i += BATCH_SIZE) {
    if (Date.now() < rateLimitedUntil) break;
    const batch = entries.slice(i, i + BATCH_SIZE);
    const titleVariants: string[] = [];
    for (const [, searchName] of batch) {
      const wikiTitle = toWikiTitle(searchName);
      titleVariants.push(wikiTitle);
      titleVariants.push(`${wikiTitle} (televizyon kanalı)`);
    }
    const titles = titleVariants.join("|");
    const url = `https://tr.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(
      titles
    )}&prop=pageimages&piprop=thumbnail&pithumbsize=300&redirects=1&format=json&origin=*`;

    try {
      const data = await fetchJson(url);
      const query = data.query as {
        normalized?: Array<{ from: string; to: string }>;
        redirects?: Array<{ from: string; to: string }>;
        pages?: Record<string, { title?: string; thumbnail?: { source?: string } }>;
      } | undefined;

      const pages = Object.values(query?.pages || {});
      const titleToThumb = new Map<string, string>();
      for (const page of pages) {
        if (page.title && page.thumbnail?.source) {
          titleToThumb.set(normalizeChannelName(page.title), page.thumbnail.source);
        }
      }

      const redirectMap = new Map<string, string>();
      for (const r of query?.redirects || []) {
        redirectMap.set(normalizeChannelName(r.from), normalizeChannelName(r.to));
      }

      const updatedKeys: string[] = [];
      for (const [cacheKey, searchName] of batch) {
        const norm = normalizeChannelName(searchName);
        const normTv = normalizeChannelName(`${searchName} (televizyon kanalı)`);
        const target = redirectMap.get(norm) || redirectMap.get(normTv) || norm;
        const thumb =
          titleToThumb.get(target) ||
          titleToThumb.get(norm) ||
          titleToThumb.get(normTv);
        if (thumb) {
          logoCache.set(cacheKey, thumb);
          updatedKeys.push(cacheKey);
        }
      }

      if (updatedKeys.length > 0) {
        notifyLogoListeners(updatedKeys);
        onUpdated?.(exportLogoCache());
      }
    } catch {
      // Ignore batch error and continue
    }

    if (i + BATCH_SIZE < entries.length) {
      await sleep(300);
    }
  }
}

export async function resolveChannelLogo(name: string): Promise<string> {
  const searchName = getLogoSearchName(name);
  const cacheKey = normalizeChannelName(searchName);
  if (!cacheKey) return "";

  const verified = VERIFIED_LOGO_URLS.get(cacheKey);
  if (verified) return verified;

  if (!autoResolveEnabled) return "";

  const cached = logoCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const pending = pendingLookups.get(cacheKey);
  if (pending) return pending;

  const task = queueLookup(async () => {
    try {
      const wikidataUrl = await findWikidataLogo(searchName).catch(() => "");
      if (wikidataUrl) {
        logoCache.set(cacheKey, wikidataUrl);
        return wikidataUrl;
      }

      const wikipediaUrl = await findWikipediaLogo(searchName).catch(() => "");
      if (wikipediaUrl) {
        logoCache.set(cacheKey, wikipediaUrl);
        return wikipediaUrl;
      }

      const commonsUrl = await findCommonsLogo(searchName).catch(() => "");
      logoCache.set(cacheKey, commonsUrl);
      return commonsUrl;
    } finally {
      pendingLookups.delete(cacheKey);
    }
  });

  pendingLookups.set(cacheKey, task);
  return task;
}
