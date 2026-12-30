import { DEVICE_ADMIN_PANEL_URL } from "./deviceAuthStorage";

export type EpgProgramme = {
  t: string;
  s: number;
  e: number;
};

export type EpgNowNext = {
  current: EpgProgramme | null;
  next: EpgProgramme | null;
};

type EpgPayload = {
  updatedAt: string;
  channels: Record<string, EpgProgramme[]>;
};

const EPG_REFRESH_MS = 30 * 60 * 1000;
let cachedEpg: Record<string, EpgProgramme[]> = {};
let lastFetchedAt = 0;
let inFlight: Promise<Record<string, EpgProgramme[]>> | null = null;

export function normalizeEpgChannelName(raw: string): string {
  return String(raw || "")
    .toLowerCase()
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/\b(raw|fhd|uhd|4k|hd|sd|hevc|h265|tr|tv|yedek|standart)\b/g, " ")
    .replace(/\(\d+\)/g, " ")
    .replace(/[^a-z0-9]+/g, "")
    .trim();
}

export async function fetchTurkishEpg(
  force = false
): Promise<Record<string, EpgProgramme[]>> {
  if (!force && lastFetchedAt > 0 && Date.now() - lastFetchedAt < EPG_REFRESH_MS) {
    return cachedEpg;
  }
  if (inFlight) return inFlight;
  inFlight = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    try {
      const res = await fetch(`${DEVICE_ADMIN_PANEL_URL}/api/epg`, {
        signal: controller.signal,
        headers: { Accept: "application/json" }
      });
      if (!res.ok) return cachedEpg;
      const data = (await res.json()) as EpgPayload;
      if (data && data.channels && typeof data.channels === "object") {
        cachedEpg = data.channels;
        lastFetchedAt = Date.now();
      }
      return cachedEpg;
    } catch {
      return cachedEpg;
    } finally {
      clearTimeout(timer);
      inFlight = null;
    }
  })();
  return inFlight;
}

export function getChannelNowNext(
  channelName: string,
  epgMap: Record<string, EpgProgramme[]> = cachedEpg,
  nowMs = Date.now()
): EpgNowNext {
  const key = normalizeEpgChannelName(channelName);
  if (!key) return { current: null, next: null };
  const list = epgMap[key];
  if (!list || list.length === 0) return { current: null, next: null };
  let current: EpgProgramme | null = null;
  let next: EpgProgramme | null = null;
  for (const item of list) {
    if (item.s <= nowMs && item.e > nowMs) {
      current = item;
    } else if (item.s > nowMs && !next) {
      next = item;
      break;
    }
  }
  return { current, next };
}

export function getEpgProgressPct(prog: EpgProgramme | null, nowMs = Date.now()): number {
  if (!prog || prog.e <= prog.s) return 0;
  return Math.max(0, Math.min(100, Math.round(((nowMs - prog.s) / (prog.e - prog.s)) * 100)));
}

export function formatEpgTime(ms: number): string {
  try {
    return new Date(ms).toLocaleTimeString("tr-TR", {
      hour: "2-digit",
      minute: "2-digit"
    });
  } catch {
    return "";
  }
}

export function formatNowNextBadge(nowNext: EpgNowNext): string {
  if (!nowNext.current && !nowNext.next) return "";
  if (nowNext.current) {
    return `${formatEpgTime(nowNext.current.s)} ${nowNext.current.t}`;
  }
  return nowNext.next ? `Sonraki ${formatEpgTime(nowNext.next.s)} ${nowNext.next.t}` : "";
}
