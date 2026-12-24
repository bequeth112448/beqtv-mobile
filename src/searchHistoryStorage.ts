import { File as ExpoFile, Paths } from "expo-file-system";

const SEARCH_HISTORY_FILE = new ExpoFile(Paths.document, "beqtv-search-history.json");
const MAX_SEARCH_ITEMS = 12;

export async function loadSearchHistory(): Promise<string[]> {
  try {
    if (!SEARCH_HISTORY_FILE.exists) return [];
    const raw = await SEARCH_HISTORY_FILE.text();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
      .slice(0, MAX_SEARCH_ITEMS);
  } catch {
    return [];
  }
}

export async function saveSearchHistory(items: string[]): Promise<void> {
  try {
    await SEARCH_HISTORY_FILE.write(JSON.stringify(items.slice(0, MAX_SEARCH_ITEMS)));
  } catch {
    // Ignore storage error
  }
}

export function addSearchHistoryTerm(current: string[], query: string): string[] {
  const cleaned = query.trim();
  if (!cleaned) return current;
  const lower = cleaned.toLowerCase();
  const next = [cleaned, ...current.filter(item => item.toLowerCase() !== lower)];
  return next.slice(0, MAX_SEARCH_ITEMS);
}
