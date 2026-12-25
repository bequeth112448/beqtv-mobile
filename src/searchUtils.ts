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
