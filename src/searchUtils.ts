const CHAR_FOLD_MAP: Record<string, string> = {
  İ: "i",
  I: "i",
  ı: "i",
  i: "i",
  Î: "i",
  î: "i",
  Ş: "s",
  ş: "s",
  Ğ: "g",
  ğ: "g",
  Ü: "u",
  ü: "u",
  Û: "u",
  û: "u",
  Ö: "o",
  ö: "o",
  Ç: "c",
  ç: "c",
  Â: "a",
  â: "a",
  Ä: "a",
  ä: "a",
  É: "e",
  é: "e",
  È: "e",
  è: "e",
  Ê: "e",
  ê: "e",
  Ñ: "n",
  ñ: "n",
  ß: "ss"
};

/**
 * Normalizes Turkish and international text for case-insensitive and
 * diacritic-insensitive matching (e.g. "BEİN", "beIN", "Bein", "İВЕDİK", "ivedik").
 */
export function normalizeSearchText(input: string | null | undefined): string {
  if (!input) return "";
  let folded = "";
  for (let idx = 0; idx < input.length; idx++) {
    const ch = input[idx];
    folded += CHAR_FOLD_MAP[ch] ?? ch;
  }
  return folded
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\u0400-\u04ff\u0600-\u06ff]+/g, " ")
    .trim();
}

export function tokenizeSearchQuery(rawQuery: string): string[] {
  const norm = normalizeSearchText(rawQuery);
  return norm ? norm.split(/\s+/).filter(Boolean) : [];
}

/**
 * Multi-word, Turkish-aware case- & diacritic-insensitive matcher.
 * Every token in `rawQuery` must appear in `haystack` (or `precomputedTokens` can be passed in tight loops).
 */
export function matchesSearchQuery(
  haystack: string | null | undefined,
  rawQuery: string,
  precomputedTokens?: string[]
): boolean {
  const tokens = precomputedTokens ?? tokenizeSearchQuery(rawQuery);
  if (tokens.length === 0) return true;
  const normHaystack = normalizeSearchText(haystack);
  if (!normHaystack) return false;
  for (let i = 0; i < tokens.length; i++) {
    if (!normHaystack.includes(tokens[i])) {
      return false;
    }
  }
  return true;
}

/**
 * Produces up to 2 query variants for remote provider `.search(q)` calls so
 * providers that perform naive case-sensitive filtering in Kotlin/JS still match.
 */
export function buildProviderQueryVariants(rawQuery: string): string[] {
  const trimmed = rawQuery.trim();
  if (!trimmed) return [];
  const variants = [trimmed];

  const titleCased = trimmed
    .toLocaleLowerCase("tr-TR")
    .split(/\s+/)
    .map(w => (w ? w[0].toLocaleUpperCase("tr-TR") + w.slice(1) : ""))
    .join(" ");

  if (titleCased && titleCased !== trimmed) {
    variants.push(titleCased);
  }
  return variants;
}

/**
 * Scores how closely a result title matches the search query.
 * Higher is better:
 *  - Exact match ("Arrow" for "arrow") > starts with whole word > contains whole word
 *  - Prefix match > substring match ("Sparrow") > multi-token match
 *  - Shorter titles win ties inside the same tier.
 */
export function scoreSearchRelevance(
  title: string | null | undefined,
  rawQuery: string,
  precomputedNormQuery?: string,
  precomputedTokens?: string[]
): number {
  const normQuery = precomputedNormQuery ?? normalizeSearchText(rawQuery);
  if (!normQuery) return 0;
  const normTitle = normalizeSearchText(title);
  if (!normTitle) return 0;

  let base = 0;
  const paddedTitle = ` ${normTitle} `;
  const paddedQuery = ` ${normQuery} `;

  if (normTitle === normQuery) {
    base = 1000;
  } else if (normTitle.startsWith(`${normQuery} `)) {
    base = 820;
  } else if (paddedTitle.includes(paddedQuery)) {
    base = 660;
  } else if (normTitle.startsWith(normQuery)) {
    base = 540;
  } else if (normTitle.includes(normQuery)) {
    base = 400;
  } else {
    const tokens = precomputedTokens ?? tokenizeSearchQuery(normQuery);
    if (tokens.length > 0) {
      let wordHits = 0;
      let partialHits = 0;
      const titleWords = normTitle.split(/\s+/);
      for (const tok of tokens) {
        if (titleWords.includes(tok)) {
          wordHits += 1;
        } else if (normTitle.includes(tok)) {
          partialHits += 1;
        }
      }
      if (wordHits === tokens.length) {
        base = 300;
      } else if (wordHits + partialHits > 0) {
        base = wordHits * 80 + partialHits * 40;
      }
    }
  }

  if (base === 0) return 0;

  // Prefer shorter, cleaner titles within the same relevance tier.
  const lengthDelta = Math.max(0, normTitle.length - normQuery.length);
  const lengthBonus = Math.max(0, 40 - lengthDelta);
  return base + lengthBonus;
}

const STREAM_NOISE_RE =
  /(?:^|[\s|•:–—\-/()[\]]+)(?:türkçe|turkce|dublaj|altyazılı|altyazili|altyazı|altyazi|full\s*hd|hd|4k|uhd|1080p|720p|480p|izle|film|dizi|tek\s*parça|tek\s*parca|yerli|yabancı|yabanci|sezon\s*\d+|season\s*\d+|bölüm\s*\d+|bolum\s*\d+)(?=$|[\s|•:–—\-/()[\]]+)/gi;

function stripStreamNoiseForMatch(raw: string): string {
  let out = raw
    .replace(/\(\s*(?:19\d{2}|20\d{2})\s*\)/g, " ")
    .replace(/\[\s*(?:19\d{2}|20\d{2})\s*\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  for (let i = 0; i < 4; i++) {
    const next = out.replace(STREAM_NOISE_RE, " ").replace(/\s+/g, " ").trim();
    if (next === out) break;
    out = next;
  }
  return out;
}

function stripLeadingArticle(norm: string): string {
  return norm.replace(/^(?:the|a|an)\s+/i, "").trim();
}

function extractSequelToken(norm: string): string {
  const padded = ` ${norm} `;
  const partMatch = padded.match(/\b(?:part|bolum|vol|volume|chapter|book)\s+(\d+|one|two|three|four|five|six|seven|eight|ii|iii|iv|v|vi|vii|viii)\b/);
  if (partMatch) {
    const map: Record<string, string> = {
      one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8",
      ii: "2", iii: "3", iv: "4", v: "5", vi: "6", vii: "7", viii: "8"
    };
    const v = map[partMatch[1]] ?? partMatch[1];
    return v === "1" ? "" : v;
  }
  const endNum = norm.match(/\s+([2-9])$/);
  if (endNum) return endNum[1];
  const endRoman = norm.match(/\s+(ii|iii|iv|vi|vii|viii)$/);
  if (endRoman) {
    const rMap: Record<string, string> = { ii: "2", iii: "3", iv: "4", vi: "6", vii: "7", viii: "8" };
    return rMap[endRoman[1]] ?? "";
  }
  return "";
}

function extractFranchiseRootRaw(raw: string): string {
  const cleaned = stripStreamNoiseForMatch(raw)
    .replace(/\([^)]*\)/g, " ")
    .replace(/\[[^\]]*\]/g, " ")
    .trim();
  const byColon = cleaned.split(/\s*(?::|–|—|\s-\s)\s*/)[0]?.trim() || cleaned;
  const conjSplit = byColon.match(/^(.+?)\s+(?:ve|and)\s+(.+)$/i);
  if (conjSplit) {
    const prefix = conjSplit[1].trim();
    // Only trim "ve"/"and" subtitle when the franchise prefix itself has 2+ words (e.g. "Harry Potter ve Felsefe Taşı" -> "Harry Potter")
    if (prefix.split(/\s+/).length >= 2 && prefix.length >= 6) {
      return prefix;
    }
  }
  return byColon;
}

function extractCandidateTitleVariants(raw: string): string[] {
  const out = new Set<string>();
  const add = (s: string) => {
    const cleaned = stripLeadingArticle(normalizeSearchText(stripStreamNoiseForMatch(s)));
    if (cleaned.length >= 2) out.add(cleaned);
  };
  add(raw);
  for (const part of raw.split(/\s*(?:\/|\|)\s*/)) {
    add(part);
  }
  for (const m of raw.matchAll(/\(([^)]+)\)|\[([^\]]+)\]/g)) {
    const inner = (m[1] || m[2] || "").trim();
    if (inner && !/^\d{4}$/.test(inner)) add(inner);
  }
  // Also try bare title with parentheticals removed (e.g. "Harry Potter (2026) (TR)" -> "Harry Potter")
  const withoutParens = raw.replace(/\([^)]*\)/g, " ").replace(/\[[^\]]*\]/g, " ");
  add(withoutParens);
  for (const part of withoutParens.split(/\s*(?:\/|\|)\s*/)) {
    add(part);
  }
  return Array.from(out);
}

/**
 * Flexible, Turkish- and bilingual-aware content title matcher that strips
 * streaming noise/years/parentheticals and matches franchise subtitles safely
 * while blocking sequel mismatches (e.g. "Dune" != "Dune: Part Two").
 */
export function matchesFlexibleTitle(
  targets: Array<string | undefined | null>,
  candidateRaw: string | undefined | null,
  options?: {
    targetType?: "Movie" | "TvSeries" | "Anime" | "Other" | "Live";
    targetYear?: number;
    candYear?: number;
  }
): boolean {
  if (!candidateRaw) return false;
  const targetCleanList: string[] = [];
  const targetRoots: Array<{ root: string; sequel: string }> = [];
  for (const t of targets) {
    if (!t) continue;
    for (const v of extractCandidateTitleVariants(t)) {
      if (!targetCleanList.includes(v)) targetCleanList.push(v);
      const r = stripLeadingArticle(normalizeSearchText(extractFranchiseRootRaw(t)));
      if (r.length >= 4) {
        targetRoots.push({ root: r, sequel: extractSequelToken(v) });
      }
    }
  }
  if (targetCleanList.length === 0) return false;

  const candVariants = extractCandidateTitleVariants(candidateRaw);
  for (const cv of candVariants) {
    if (targetCleanList.includes(cv)) return true;
  }

  // Year mismatch guard for non-exact matches
  const tYear = options?.targetYear;
  const cYear = options?.candYear;
  if (tYear && cYear && Math.abs(tYear - cYear) >= 3) {
    return false;
  }

  const isSeriesTarget = options?.targetType === "TvSeries" || options?.targetType === "Anime";

  for (const cv of candVariants) {
    const cSequel = extractSequelToken(cv);
    const cRoot = stripLeadingArticle(normalizeSearchText(extractFranchiseRootRaw(candidateRaw)));
    for (const { root: tRoot, sequel: tSequel } of targetRoots) {
      if (tSequel !== cSequel) continue;
      const sameRoot = tRoot === cRoot && tRoot.length >= 4;
      const wordPrefix =
        tRoot.length >= 6 &&
        tRoot.includes(" ") &&
        (cv === tRoot || cv.startsWith(`${tRoot} `));
      if (!sameRoot && !wordPrefix) continue;

      // For exact franchise series like "Harry Potter" (2026 TV) vs "Harry Potter ve Felsefe Taşı",
      // allow matching seamlessly. For sequel movies without a known candidate year, require exact match
      // or a matching subtitle root when both share a sequel marker.
      if (isSeriesTarget) return true;
      if (tYear && cYear && Math.abs(tYear - cYear) <= 1) return true;
      if (tSequel && cSequel && tSequel === cSequel) return true;
      if (sameRoot && tRoot.length >= 4 && !tYear) return true;
      // Allow "Dune" (2021) <-> "Dune: Çöl Gezegeni" when candidate includes no sequel number
      if (sameRoot && !cSequel && !tSequel && tRoot === targetCleanList[0]) return true;
    }
  }

  return false;
}

/**
 * Produces up to 2 short, high-recall remote provider search queries
 * (preferring franchise root first so a single request hits Turkish & English variants).
 */
export function buildSearchRootQueries(
  name: string,
  originalTitle?: string
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const push = (q?: string) => {
    const trimmed = stripStreamNoiseForMatch(q || "")
      .replace(/\([^)]*\)/g, " ")
      .replace(/\[[^\]]*\]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const key = normalizeSearchText(trimmed);
    if (!trimmed || trimmed.length < 2 || !key || seen.has(key)) return;
    seen.add(key);
    out.push(trimmed);
  };

  // Prefer short franchise root first (e.g. "Harry Potter" hits both TR & EN titles in 1 query)
  push(extractFranchiseRootRaw(name));
  if (originalTitle) push(extractFranchiseRootRaw(originalTitle));
  push(name);
  if (originalTitle) push(originalTitle);

  return out.slice(0, 2);
}
