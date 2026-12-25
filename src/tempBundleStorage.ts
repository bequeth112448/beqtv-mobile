import { File as ExpoFile, Paths } from "expo-file-system";
import type { InstalledPlugin } from "./cloudstream/types";

export type PersistedTempBundleRecord =
  | {
      kind: "provider";
      url: string;
      version: number;
      entries: InstalledPlugin[];
      savedAt: number;
    }
  | {
      kind: "skipped";
      url: string;
      version: number;
      savedAt: number;
    };

export type PersistedTempBundleMap = Record<string, PersistedTempBundleRecord>;

const TEMP_BUNDLES_FILE = new ExpoFile(Paths.document, "beqtv-temp-bundles.json");
const MAX_TEMP_BUNDLES = 80;

export async function loadTempBundleIndex(): Promise<PersistedTempBundleMap> {
  try {
    if (!TEMP_BUNDLES_FILE.exists) return {};
    const raw = await TEMP_BUNDLES_FILE.text();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return parsed as PersistedTempBundleMap;
  } catch {
    return {};
  }
}

export async function saveTempBundleIndex(map: PersistedTempBundleMap): Promise<void> {
  try {
    const entries = Object.entries(map);
    const trimmed =
      entries.length > MAX_TEMP_BUNDLES
        ? Object.fromEntries(
            entries
              .sort((a, b) => (b[1]?.savedAt || 0) - (a[1]?.savedAt || 0))
              .slice(0, MAX_TEMP_BUNDLES)
          )
        : map;
    await TEMP_BUNDLES_FILE.write(JSON.stringify(trimmed));
  } catch {
    // Ignore storage error
  }
}

export function isMatchingTempBundleRecord(
  record: PersistedTempBundleRecord | undefined,
  url: string,
  version: number
): boolean {
  if (!record) return false;
  return record.url === url && record.version === version;
}
