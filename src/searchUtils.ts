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
