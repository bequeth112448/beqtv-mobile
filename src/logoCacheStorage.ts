import { File as ExpoFile, Paths } from "expo-file-system";

const LOGO_CACHE_FILE = new ExpoFile(Paths.document, "beqtv-logo-cache.json");

export async function loadPersistedLogoCache(): Promise<Record<string, string>> {
  try {
    if (!LOGO_CACHE_FILE.exists) return {};
    const raw = await LOGO_CACHE_FILE.text();
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, string>)
      : {};
  } catch {
    return {};
  }
}

export async function savePersistedLogoCache(entries: Record<string, string>): Promise<void> {
  try {
    await LOGO_CACHE_FILE.write(JSON.stringify(entries));
  } catch {
    // Ignore disk write errors
  }
}

export async function deletePersistedLogoCache(): Promise<void> {
  try {
    if (LOGO_CACHE_FILE.exists) {
      LOGO_CACHE_FILE.delete();
    }
  } catch {
    // Ignore disk delete errors
  }
}
