import type { ContentType, EpisodeItem } from "./cloudstream/types";
import type { WatchHistoryItem } from "./watchHistoryStorage";

export const WATCHED_RATIO_THRESHOLD = 0.9;
export const IN_PROGRESS_MIN_SECONDS = 5;
const MAX_EPISODE_PROGRESS_ENTRIES = 400;
const MAX_WATCHLIST_ITEMS = 80;
const MAX_FAVORITE_CHANNELS = 120;

export type WatchlistItem = {
  id: string; // `${pluginId}@@${url}`
  url: string;
  name: string;
  type: ContentType;
  pluginId: string;
  pluginName: string;
  posterUrl?: string;
  posterHeaders?: Record<string, string>;
  year?: number;
  rating?: string;
  addedAt: string;
};

export type FavoriteChannelItem = {
  url: string;
  name: string;
  category: string;
  logo?: string;
};

export type EpisodeProgressEntry = {
  key: string;
  showKey: string;
  episodeData: string;
  season?: number;
  episode?: number;
  episodeName?: string;
  positionSeconds: number;
  durationSeconds: number;
  completed: boolean;
  updatedAt: string;
};

export type LibraryState = {
  watchlist: WatchlistItem[];
  favoriteChannels: FavoriteChannelItem[];
  episodeProgress: Record<string, EpisodeProgressEntry>;
};

export const EMPTY_LIBRARY_STATE: LibraryState = {
  watchlist: [],
  favoriteChannels: [],
  episodeProgress: {}
};

export function normalizeLibraryTitle(value?: string): string {
  if (!value) return "";
  return value
    .toLocaleLowerCase("tr-TR")
    .replace(/\s+/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .trim();
}

export function getWatchlistItemId(pluginId: string, url: string): string {
  return `${pluginId}@@${url}`;
}

export function isInWatchlist(
  watchlist: WatchlistItem[],
  pluginId?: string,
  url?: string
): boolean {
  if (!url) return false;
  if (pluginId) {
    const id = getWatchlistItemId(pluginId, url);
    if (watchlist.some(i => i.id === id)) return true;
  }
  return watchlist.some(i => i.url === url);
}

export function toggleWatchlistItem(
  watchlist: WatchlistItem[],
  item: Omit<WatchlistItem, "id" | "addedAt">
): { list: WatchlistItem[]; added: boolean } {
  const id = getWatchlistItemId(item.pluginId, item.url);
  const exists = watchlist.some(i => i.id === id || i.url === item.url);
  if (exists) {
    return {
      list: watchlist.filter(i => i.id !== id && i.url !== item.url),
      added: false
    };
  }
  const entry: WatchlistItem = {
    ...item,
    id,
    addedAt: new Date().toISOString()
  };
  return {
    list: [entry, ...watchlist].slice(0, MAX_WATCHLIST_ITEMS),
    added: true
  };
}

export function isFavoriteChannel(
  favorites: FavoriteChannelItem[],
  url?: string
): boolean {
  if (!url) return false;
  return favorites.some(c => c.url === url);
}

export function toggleFavoriteChannel(
  favorites: FavoriteChannelItem[],
  channel: FavoriteChannelItem
): { list: FavoriteChannelItem[]; added: boolean } {
  if (!channel.url) return { list: favorites, added: false };
  const exists = favorites.some(c => c.url === channel.url);
  if (exists) {
    return {
      list: favorites.filter(c => c.url !== channel.url),
      added: false
    };
  }
  return {
    list: [channel, ...favorites].slice(0, MAX_FAVORITE_CHANNELS),
    added: true
  };
}

export function getEpisodeProgressKey(
  showTitle: string | undefined,
  ep: { data?: string; season?: number; episode?: number; name?: string }
): string {
  const showKey = normalizeLibraryTitle(showTitle);
  if (ep.data) {
    return showKey ? `show:${showKey}@@data:${ep.data}` : `data:${ep.data}`;
  }
  const s = typeof ep.season === "number" ? ep.season : 0;
  const e = typeof ep.episode === "number" ? ep.episode : 0;
  if (s > 0 || e > 0) {
    return `show:${showKey || "unknown"}@@s:${s}@@e:${e}`;
  }
  return `show:${showKey || "unknown"}@@name:${normalizeLibraryTitle(ep.name)}`;
}

export function upsertEpisodeProgress(
  current: Record<string, EpisodeProgressEntry>,
  input: {
    showTitle: string;
    episodeData?: string;
    season?: number;
    episode?: number;
    episodeName?: string;
    positionSeconds: number;
    durationSeconds: number;
    updatedAt?: string;
  }
): Record<string, EpisodeProgressEntry> {
  if (!input.showTitle || input.durationSeconds <= 0 || input.positionSeconds < 0) {
    return current;
  }
  const showKey = normalizeLibraryTitle(input.showTitle);
  if (!showKey) return current;

  const key = getEpisodeProgressKey(input.showTitle, {
    data: input.episodeData,
    season: input.season,
    episode: input.episode,
    name: input.episodeName
  });
  const ratio = input.positionSeconds / input.durationSeconds;
  const prev = current[key];
  const completed = Boolean(prev?.completed) || ratio >= WATCHED_RATIO_THRESHOLD;

  const nextEntry: EpisodeProgressEntry = {
    key,
    showKey,
    episodeData: input.episodeData || "",
    season: input.season,
    episode: input.episode,
    episodeName: input.episodeName,
    positionSeconds: completed ? input.durationSeconds : input.positionSeconds,
    durationSeconds: input.durationSeconds,
    completed,
    updatedAt: input.updatedAt || new Date().toISOString()
  };

  const next: Record<string, EpisodeProgressEntry> = { ...current, [key]: nextEntry };
  const keys = Object.keys(next);
  if (keys.length > MAX_EPISODE_PROGRESS_ENTRIES) {
    keys.sort((a, b) => (next[b].updatedAt || "").localeCompare(next[a].updatedAt || ""));
    const trimmed: Record<string, EpisodeProgressEntry> = {};
    for (const k of keys.slice(0, MAX_EPISODE_PROGRESS_ENTRIES)) {
      trimmed[k] = next[k];
    }
    return trimmed;
  }
  return next;
}

export function findEpisodeProgress(
  progressMap: Record<string, EpisodeProgressEntry>,
  showTitle: string | undefined,
  ep: Pick<EpisodeItem, "data" | "season" | "episode" | "name">
): EpisodeProgressEntry | null {
  const showKey = normalizeLibraryTitle(showTitle);
  const directKey = getEpisodeProgressKey(showTitle, ep);
  if (progressMap[directKey]) return progressMap[directKey];

  // Fallback match by showKey + season + episode when episode data URL changes between mirrors/sessions
  if (showKey && typeof ep.episode === "number") {
    for (const entry of Object.values(progressMap)) {
      if (entry.showKey !== showKey) continue;
      const seasonMatches =
        typeof ep.season !== "number" ||
        typeof entry.season !== "number" ||
        entry.season === ep.season;
      if (seasonMatches && entry.episode === ep.episode) {
        return entry;
      }
    }
  }
  return null;
}

export function clearShowEpisodeProgress(
  progressMap: Record<string, EpisodeProgressEntry>,
  showTitle: string | undefined
): Record<string, EpisodeProgressEntry> {
  const showKey = normalizeLibraryTitle(showTitle);
  if (!showKey) return progressMap;
  let changed = false;
  const next: Record<string, EpisodeProgressEntry> = {};
  for (const [k, entry] of Object.entries(progressMap)) {
    if (entry?.showKey === showKey) {
      changed = true;
      continue;
    }
    next[k] = entry;
  }
  return changed ? next : progressMap;
}

export type SmartSeriesResume = {
  episode: EpisodeItem;
  label: string;
  resumeAtSeconds: number;
  isResume: boolean;
  isNextEpisode: boolean;
  progressRatio: number;
};

function formatEpShort(ep: EpisodeItem, fallbackIndex: number): string {
  const epNum = ep.episode ?? fallbackIndex + 1;
  if (typeof ep.season === "number") return `S${ep.season} B${epNum}`;
  return `${epNum}. Bölüm`;
}

/**
 * Resolves the best target episode for a series detail screen's primary Play CTA:
 * 1. Most recently updated in-progress episode (not yet >= 90% completed)
 * 2. Next episode after the most recently completed episode
 * 3. First episode of the active filtered list (or full series)
 */
export function resolveSmartSeriesResume(
  showTitle: string | undefined,
  allEpisodes: EpisodeItem[],
  filteredEpisodes: EpisodeItem[],
  progressMap: Record<string, EpisodeProgressEntry>,
  watchHistory: WatchHistoryItem[],
  hasMultipleSeasons: boolean
): SmartSeriesResume | null {
  if (!allEpisodes.length) return null;
  const showKey = normalizeLibraryTitle(showTitle);

  if (showKey) {
    // 1. Check exact watchHistory entry first (handles resume even before episodeProgress had an entry)
    const histEntry = watchHistory.find(
      h => normalizeLibraryTitle(h.showTitle) === showKey
    );

    const showBySeasonEp = new Map<string, EpisodeProgressEntry>();
    const showByEpOnly = new Map<number, EpisodeProgressEntry>();
    for (const key in progressMap) {
      const entry = progressMap[key];
      if (!entry || entry.showKey !== showKey) continue;
      if (typeof entry.episode === "number") {
        if (typeof entry.season === "number") {
          const seKey = `${entry.season}@@${entry.episode}`;
          if (!showBySeasonEp.has(seKey)) showBySeasonEp.set(seKey, entry);
        }
        if (!showByEpOnly.has(entry.episode)) {
          showByEpOnly.set(entry.episode, entry);
        }
      }
    }

    const matchedWithIndex: Array<{
      ep: EpisodeItem;
      idx: number;
      entry: EpisodeProgressEntry;
    }> = [];

    for (let idx = 0; idx < allEpisodes.length; idx++) {
      const ep = allEpisodes[idx];
      const directKey = getEpisodeProgressKey(showTitle, ep);
      let entry: EpisodeProgressEntry | undefined = progressMap[directKey];
      if (!entry && typeof ep.episode === "number") {
        if (typeof ep.season === "number") {
          entry = showBySeasonEp.get(`${ep.season}@@${ep.episode}`);
        } else {
          entry = showByEpOnly.get(ep.episode);
        }
      }
      if (entry) {
        matchedWithIndex.push({ ep, idx, entry });
      }
    }

    // Most recently updated in-progress episode (only resume if the series is actually in Continue Watching)
    const inProgress = histEntry
      ? matchedWithIndex
          .filter(
            m =>
              !m.entry.completed &&
              m.entry.durationSeconds > 0 &&
              m.entry.positionSeconds >= IN_PROGRESS_MIN_SECONDS
          )
          .sort((a, b) => (b.entry.updatedAt || "").localeCompare(a.entry.updatedAt || ""))
      : [];

    if (inProgress.length > 0) {
      const top = inProgress[0];
      const badge = hasMultipleSeasons
        ? formatEpShort(top.ep, top.idx)
        : `${top.ep.episode ?? top.idx + 1}. Bölüm`;
      return {
        episode: top.ep,
        label: `Devam Et (${badge})`,
        resumeAtSeconds: top.entry.positionSeconds,
        isResume: true,
        isNextEpisode: false,
        progressRatio: Math.min(1, top.entry.positionSeconds / top.entry.durationSeconds)
      };
    }

    if (histEntry && histEntry.durationSeconds > 0 && histEntry.positionSeconds >= IN_PROGRESS_MIN_SECONDS) {
      const histRatio = histEntry.positionSeconds / histEntry.durationSeconds;
      if (histRatio < WATCHED_RATIO_THRESHOLD) {
        const idx = allEpisodes.findIndex(
          ep =>
            (histEntry.episodeData && ep.data === histEntry.episodeData) ||
            (typeof histEntry.episode === "number" &&
              ep.episode === histEntry.episode &&
              (typeof histEntry.season !== "number" ||
                typeof ep.season !== "number" ||
                ep.season === histEntry.season))
        );
        if (idx >= 0) {
          const ep = allEpisodes[idx];
          const badge = hasMultipleSeasons
            ? formatEpShort(ep, idx)
            : `${ep.episode ?? idx + 1}. Bölüm`;
          return {
            episode: ep,
            label: `Devam Et (${badge})`,
            resumeAtSeconds: histEntry.positionSeconds,
            isResume: true,
            isNextEpisode: false,
            progressRatio: Math.min(1, histRatio)
          };
        }
      }
    }

    // 2. Most recently completed episode -> advance to next episode
    const completed = matchedWithIndex
      .filter(m => m.entry.completed)
      .sort((a, b) => (b.entry.updatedAt || "").localeCompare(a.entry.updatedAt || ""));

    if (completed.length > 0) {
      const lastWatched = completed[0];
      const nextIdx = lastWatched.idx + 1;
      if (nextIdx < allEpisodes.length) {
        const nextEp = allEpisodes[nextIdx];
        const badge = hasMultipleSeasons
          ? formatEpShort(nextEp, nextIdx)
          : `${nextEp.episode ?? nextIdx + 1}. Bölüm`;
        return {
          episode: nextEp,
          label: `Sıradaki Bölüm (${badge})`,
          resumeAtSeconds: 0,
          isResume: false,
          isNextEpisode: true,
          progressRatio: 0
        };
      }
      // Entire series completed -> offer re-watching Episode 1 cleanly
      const firstEp = filteredEpisodes[0] || allEpisodes[0];
      return {
        episode: firstEp,
        label: "Tekrar İzle",
        resumeAtSeconds: 0,
        isResume: false,
        isNextEpisode: false,
        progressRatio: 0
      };
    }
  }

  // 3. Fresh series -> first episode in active season filter (or full list)
  const fallbackEp = filteredEpisodes[0] || allEpisodes[0];
  const fallbackBadge =
    hasMultipleSeasons && typeof fallbackEp.season === "number"
      ? `S${fallbackEp.season} B${fallbackEp.episode ?? 1} İzle`
      : `${fallbackEp.episode ?? 1}. Bölümü İzle`;
  return {
    episode: fallbackEp,
    label: fallbackBadge,
    resumeAtSeconds: 0,
    isResume: false,
    isNextEpisode: false,
    progressRatio: 0
  };
}

export function findMovieResumeEntry(
  watchHistory: WatchHistoryItem[],
  movieTitle?: string
): WatchHistoryItem | null {
  const key = normalizeLibraryTitle(movieTitle);
  if (!key) return null;
  const hit = watchHistory.find(
    h => !h.showTitle && normalizeLibraryTitle(h.title) === key
  );
  if (!hit || hit.durationSeconds <= 0) return null;
  if (hit.positionSeconds < IN_PROGRESS_MIN_SECONDS) return null;
  if (hit.positionSeconds / hit.durationSeconds >= 0.95) return null;
  return hit;
}

export function toggleEpisodeWatched(
  current: Record<string, EpisodeProgressEntry>,
  input: {
    showTitle: string;
    episodeData?: string;
    season?: number;
    episode?: number;
    episodeName?: string;
  }
): { map: Record<string, EpisodeProgressEntry>; completed: boolean } {
  const showKey = normalizeLibraryTitle(input.showTitle);
  if (!showKey) return { map: current, completed: false };

  const existing = findEpisodeProgress(current, input.showTitle, {
    data: input.episodeData || "",
    season: input.season,
    episode: input.episode,
    name: input.episodeName || ""
  });
  const key =
    existing?.key ||
    getEpisodeProgressKey(input.showTitle, {
      data: input.episodeData,
      season: input.season,
      episode: input.episode,
      name: input.episodeName
    });

  if (existing?.completed) {
    const next = { ...current };
    delete next[key];
    return { map: next, completed: false };
  }

  const dur = existing?.durationSeconds && existing.durationSeconds > 0 ? existing.durationSeconds : 1;
  const entry: EpisodeProgressEntry = {
    key,
    showKey,
    episodeData: input.episodeData || existing?.episodeData || "",
    season: input.season ?? existing?.season,
    episode: input.episode ?? existing?.episode,
    episodeName: input.episodeName ?? existing?.episodeName,
    positionSeconds: dur,
    durationSeconds: dur,
    completed: true,
    updatedAt: new Date().toISOString()
  };
  return {
    map: { ...current, [key]: entry },
    completed: true
  };
}

/**
 * Normalizes messy CloudStream poster URLs (protocol-relative //, relative paths,
 * HTML-escaped ampersands, unencoded spaces) so Android Image loads them reliably.
 */
export function normalizePosterUrl(rawUrl?: string, pageUrl?: string): string {
  const cleaned = (rawUrl || "")
    .trim()
    .replace(/&amp;/g, "&");
  if (!cleaned) return "";
  const lower = cleaned.toLowerCase();
  if (lower.startsWith("data:image/svg") || lower.startsWith("data:image/gif")) {
    return "";
  }
  if (cleaned.startsWith("data:image/")) return cleaned;
  if (
    /(?:^|[/._-])(?:no[-_]?image|no[-_]?poster|placeholder|default[-_]?poster|1x1)(?:[/._-]|$)/.test(
      lower
    ) ||
    /\/(?:blank|spacer|pixel|loading)\.(?:gif|png|jpg|jpeg|webp)(?:[?#]|$)/.test(lower)
  ) {
    return "";
  }

  let resolved = cleaned;
  if (resolved.startsWith("//")) {
    resolved = `https:${resolved}`;
  } else if (!/^https?:\/\//i.test(resolved) && pageUrl && /^https?:\/\//i.test(pageUrl)) {
    try {
      resolved = new URL(resolved, pageUrl).toString();
    } catch {
      return "";
    }
  } else if (!/^https?:\/\//i.test(resolved)) {
    return "";
  }

  try {
    return new URL(resolved).toString();
  } catch {
    return resolved.replace(/\s+/g, "%20");
  }
}

export function extractUrlOrigin(rawUrl?: string): string | null {
  if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) return null;
  try {
    return new URL(rawUrl).origin;
  } catch {
    return null;
  }
}

export type EpisodeLookupRef = {
  episodeData?: string;
  season?: number;
  episode?: number;
  episodeName?: string;
};

/**
 * Finds the current episode's index in an episode list reliably:
 * 1) Exact episodeData URL match
 * 2) Exact (season, episode) match
 * 3) Episode number match when season is omitted/non-conflicting
 * 4) Unique normalized episode name match
 */
export function findEpisodeIndex(
  episodes: ReadonlyArray<Pick<EpisodeItem, "data" | "season" | "episode" | "name">>,
  ref?: EpisodeLookupRef | null
): number {
  if (!episodes || episodes.length === 0 || !ref) return -1;

  const targetData = (ref.episodeData || "").trim();
  if (targetData) {
    const exactIdx = episodes.findIndex(ep => (ep.data || "").trim() === targetData);
    if (exactIdx >= 0) return exactIdx;
  }

  if (typeof ref.season === "number" && typeof ref.episode === "number") {
    const seIdx = episodes.findIndex(
      ep => ep.season === ref.season && ep.episode === ref.episode
    );
    if (seIdx >= 0) return seIdx;
  }

  if (typeof ref.episode === "number") {
    const matches = episodes
      .map((ep, idx) => ({ ep, idx }))
      .filter(({ ep }) => {
        if (ep.episode !== ref.episode) return false;
        if (typeof ref.season === "number" && typeof ep.season === "number") {
          return ep.season === ref.season;
        }
        return true;
      });
    if (matches.length === 1) return matches[0].idx;
    if (matches.length > 1 && (ref.season === undefined || ref.season === 1)) {
      const s1 = matches.find(m => m.ep.season === 1 || m.ep.season === undefined);
      if (s1) return s1.idx;
    }
  }

  const targetName = normalizeLibraryTitle(ref.episodeName);
  if (targetName) {
    const nameMatches: number[] = [];
    for (let i = 0; i < episodes.length; i++) {
      if (normalizeLibraryTitle(episodes[i].name) === targetName) {
        nameMatches.push(i);
      }
    }
    if (nameMatches.length === 1) return nameMatches[0];
  }

  return -1;
}

export function getNextEpisodeInList<
  T extends Pick<EpisodeItem, "data" | "season" | "episode" | "name">
>(episodes: ReadonlyArray<T>, ref?: EpisodeLookupRef | null): T | null {
  if (!episodes || episodes.length < 2 || !ref) return null;
  const idx = findEpisodeIndex(episodes, ref);
  if (idx < 0 || idx + 1 >= episodes.length) return null;
  return episodes[idx + 1];
}

/**
 * Keeps up to `maxCount` episodes centered around the currently watched episode
 * (favoring upcoming episodes) so long series never lose the Next Episode button
 * when saved in WatchHistory.
 */
export function buildEpisodeHistoryWindow<
  T extends Pick<EpisodeItem, "data" | "season" | "episode" | "name">
>(episodes: ReadonlyArray<T>, ref?: EpisodeLookupRef | null, maxCount = 200): T[] {
  if (!episodes || episodes.length === 0) return [];
  if (episodes.length <= maxCount) return [...episodes];
  const idx = findEpisodeIndex(episodes, ref);
  if (idx < 0) return episodes.slice(0, maxCount);
  const keepBefore = Math.min(30, Math.floor(maxCount * 0.2));
  const start = Math.max(0, Math.min(idx - keepBefore, episodes.length - maxCount));
  return episodes.slice(start, start + maxCount);
}

/**
 * Guards async source appends so a late background fetch from a previous episode
 * or different show can never pollute the currently playing source list.
 */
export function isSameSeriesOrEpisodeSource(
  active: {
    isLive?: boolean;
    episodeData?: string;
    showTitle?: string;
    season?: number;
    episode?: number;
    episodeName?: string;
    title?: string;
  } | null | undefined,
  candidate: {
    isLive?: boolean;
    episodeData?: string;
    showTitle?: string;
    season?: number;
    episode?: number;
    episodeName?: string;
    title?: string;
  } | null | undefined
): boolean {
  if (!active || !candidate) return false;
  if (Boolean(active.isLive) !== Boolean(candidate.isLive)) return false;

  const activeShow = normalizeLibraryTitle(active.showTitle);
  const candShow = normalizeLibraryTitle(candidate.showTitle);
  if (activeShow && candShow && activeShow !== candShow) {
    return false;
  }

  const activeEpData = (active.episodeData || "").trim();
  const candEpData = (candidate.episodeData || "").trim();
  if (activeEpData && candEpData && candEpData === activeEpData) {
    return true;
  }

  // Match the same episode across DIFFERENT providers (whose episodeData URLs always differ)
  if (activeShow && candShow && activeShow === candShow) {
    const hasActiveEpNum = typeof active.episode === "number" && Number.isFinite(active.episode);
    const hasCandEpNum = typeof candidate.episode === "number" && Number.isFinite(candidate.episode);
    if (hasActiveEpNum && hasCandEpNum) {
      const aSeason = typeof active.season === "number" ? active.season : 1;
      const cSeason = typeof candidate.season === "number" ? candidate.season : 1;
      return aSeason === cSeason && active.episode === candidate.episode;
    }
    const aEpName = normalizeLibraryTitle(active.episodeName);
    const cEpName = normalizeLibraryTitle(candidate.episodeName);
    if (aEpName && cEpName) {
      return aEpName === cEpName;
    }
  }

  if (activeEpData) {
    if (!candEpData || candEpData !== activeEpData) return false;
    return true;
  }
  if (candEpData) return false;

  // Standalone movie / non-episode stream: guard against title mismatches when both carry names
  if (!active.isLive && active.title && candidate.title) {
    const aTitle = normalizeLibraryTitle(active.title);
    const cTitle = normalizeLibraryTitle(candidate.title);
    if (aTitle && cTitle && aTitle !== cTitle) return false;
  }
  return true;
}

