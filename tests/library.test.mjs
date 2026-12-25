import assert from "node:assert/strict";
import test from "node:test";
import {
  findEpisodeProgress,
  findMovieResumeEntry,
  isFavoriteChannel,
  isInWatchlist,
  normalizePosterUrl,
  resolveSmartSeriesResume,
  toggleEpisodeWatched,
  toggleFavoriteChannel,
  toggleWatchlistItem,
  upsertEpisodeProgress
} from "../src/libraryLogic.ts";

test("toggles watchlist items cleanly without duplicates", () => {
  const sample = {
    url: "https://example.com/movie/1",
    name: "İnterstellar",
    type: "Movie",
    pluginId: "p1",
    pluginName: "Demo",
    year: 2014
  };
  const added = toggleWatchlistItem([], sample);
  assert.equal(added.added, true);
  assert.equal(added.list.length, 1);
  assert.equal(isInWatchlist(added.list, "p1", sample.url), true);

  const removed = toggleWatchlistItem(added.list, sample);
  assert.equal(removed.added, false);
  assert.equal(removed.list.length, 0);
  assert.equal(isInWatchlist(removed.list, "p1", sample.url), false);
});

test("toggles favorite Live TV channels cleanly", () => {
  const ch = {
    url: "https://example.com/live/trt1.m3u8",
    name: "TRT 1",
    category: "Ulusal"
  };
  const first = toggleFavoriteChannel([], ch);
  assert.equal(first.added, true);
  assert.equal(isFavoriteChannel(first.list, ch.url), true);

  const second = toggleFavoriteChannel(first.list, ch);
  assert.equal(second.added, false);
  assert.equal(isFavoriteChannel(second.list, ch.url), false);
});

test("tracks episode progress and marks >= 90% completed permanently", () => {
  let map = upsertEpisodeProgress({}, {
    showTitle: "Karanlık",
    episodeData: "ep-1",
    season: 1,
    episode: 1,
    positionSeconds: 120,
    durationSeconds: 1800,
    updatedAt: "2026-12-25T10:00:00Z"
  });
  const p1 = findEpisodeProgress(map, "karanlık", {
    name: "1. Bölüm",
    data: "ep-1",
    season: 1,
    episode: 1
  });
  assert.equal(p1?.completed, false);
  assert.equal(p1?.positionSeconds, 120);

  map = upsertEpisodeProgress(map, {
    showTitle: "Karanlık",
    episodeData: "ep-1",
    season: 1,
    episode: 1,
    positionSeconds: 1650,
    durationSeconds: 1800,
    updatedAt: "2026-12-25T10:25:00Z"
  });
  assert.equal(
    findEpisodeProgress(map, "Karanlık", {
      name: "1. Bölüm",
      data: "ep-1",
      season: 1,
      episode: 1
    })?.completed,
    true
  );

  // Re-opening at position 0 should not clear completed status
  map = upsertEpisodeProgress(map, {
    showTitle: "Karanlık",
    episodeData: "ep-1",
    season: 1,
    episode: 1,
    positionSeconds: 10,
    durationSeconds: 1800,
    updatedAt: "2026-12-25T11:00:00Z"
  });
  assert.equal(
    findEpisodeProgress(map, "Karanlık", {
      name: "1. Bölüm",
      data: "ep-1",
      season: 1,
      episode: 1
    })?.completed,
    true
  );
});

test("resolves smart series resume for fresh, in-progress, next-episode, and finished shows", () => {
  const episodes = [
    { name: "Pilot", data: "ep-1", season: 1, episode: 1 },
    { name: "Yalanlar", data: "ep-2", season: 1, episode: 2 },
    { name: "Final", data: "ep-3", season: 1, episode: 3 }
  ];

  // Fresh show -> Episode 1
  const fresh = resolveSmartSeriesResume("Dizi", episodes, episodes, {}, [], false);
  assert.equal(fresh?.episode.data, "ep-1");
  assert.equal(fresh?.label, "1. Bölümü İzle");

  // Ep 1 completed -> Smart CTA points to Episode 2
  let map = upsertEpisodeProgress({}, {
    showTitle: "Dizi",
    episodeData: "ep-1",
    season: 1,
    episode: 1,
    positionSeconds: 1700,
    durationSeconds: 1800,
    updatedAt: "2026-12-25T10:00:00Z"
  });
  const nextEp = resolveSmartSeriesResume("Dizi", episodes, episodes, map, [], false);
  assert.equal(nextEp?.episode.data, "ep-2");
  assert.equal(nextEp?.isNextEpisode, true);
  assert.equal(nextEp?.label, "Sıradaki Bölüm (2. Bölüm)");

  // Ep 2 in-progress -> Smart CTA resumes Episode 2 at saved second
  map = upsertEpisodeProgress(map, {
    showTitle: "Dizi",
    episodeData: "ep-2",
    season: 1,
    episode: 2,
    positionSeconds: 420,
    durationSeconds: 1800,
    updatedAt: "2026-12-25T11:00:00Z"
  });
  const resuming = resolveSmartSeriesResume("Dizi", episodes, episodes, map, [], false);
  assert.equal(resuming?.episode.data, "ep-2");
  assert.equal(resuming?.isResume, true);
  assert.equal(resuming?.resumeAtSeconds, 420);
  assert.equal(resuming?.label, "Devam Et (2. Bölüm)");

  // All 3 completed -> Tekrar İzle
  map = upsertEpisodeProgress(map, {
    showTitle: "Dizi",
    episodeData: "ep-2",
    season: 1,
    episode: 2,
    positionSeconds: 1750,
    durationSeconds: 1800,
    updatedAt: "2026-12-25T11:30:00Z"
  });
  map = upsertEpisodeProgress(map, {
    showTitle: "Dizi",
    episodeData: "ep-3",
    season: 1,
    episode: 3,
    positionSeconds: 1750,
    durationSeconds: 1800,
    updatedAt: "2026-12-25T12:00:00Z"
  });
  const finished = resolveSmartSeriesResume("Dizi", episodes, episodes, map, [], false);
  assert.equal(finished?.label, "Tekrar İzle");
  assert.equal(finished?.episode.data, "ep-1");
});

test("finds movie resume progress from watchHistory and ignores series or finished movies", () => {
  const history = [
    {
      id: "m1",
      title: "Dune",
      subtitle: "",
      url: "https://example.com/dune.m3u8",
      positionSeconds: 600,
      durationSeconds: 5400,
      updatedAt: "2026-12-25T10:00:00Z"
    },
    {
      id: "m2",
      title: "Bitmiş Film",
      subtitle: "",
      url: "https://example.com/done.m3u8",
      positionSeconds: 5300,
      durationSeconds: 5400,
      updatedAt: "2026-12-25T10:00:00Z"
    },
    {
      id: "s1",
      title: "Show • Pilot",
      showTitle: "Show",
      subtitle: "",
      url: "https://example.com/s1e1.m3u8",
      positionSeconds: 200,
      durationSeconds: 1800,
      updatedAt: "2026-12-25T10:00:00Z"
    }
  ];
  assert.equal(findMovieResumeEntry(history, "dune")?.positionSeconds, 600);
  assert.equal(findMovieResumeEntry(history, "Bitmiş Film"), null);
  assert.equal(findMovieResumeEntry(history, "Show • Pilot"), null);
});

test("toggles episode watched status manually and clears on second toggle", () => {
  const first = toggleEpisodeWatched({}, {
    showTitle: "Lost",
    episodeData: "lost-1",
    season: 1,
    episode: 1,
    episodeName: "Pilot"
  });
  assert.equal(first.completed, true);
  assert.equal(
    findEpisodeProgress(first.map, "Lost", { name: "Pilot", data: "lost-1", season: 1, episode: 1 })?.completed,
    true
  );

  const second = toggleEpisodeWatched(first.map, {
    showTitle: "Lost",
    episodeData: "lost-1",
    season: 1,
    episode: 1,
    episodeName: "Pilot"
  });
  assert.equal(second.completed, false);
  assert.equal(
    findEpisodeProgress(second.map, "Lost", { name: "Pilot", data: "lost-1", season: 1, episode: 1 }),
    null
  );
});

test("normalizes protocol-relative, relative, HTML-escaped, and spaced poster URLs", () => {
  assert.equal(
    normalizePosterUrl("//cdn.example.com/a b.jpg&amp;w=300"),
    "https://cdn.example.com/a%20b.jpg&w=300"
  );
  assert.equal(
    normalizePosterUrl("/uploads/poster.webp", "https://site.example.com/dizi/test"),
    "https://site.example.com/uploads/poster.webp"
  );
  assert.equal(normalizePosterUrl("not a url"), "");
  assert.equal(normalizePosterUrl(""), "");
  assert.equal(normalizePosterUrl("data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw=="), "");
  assert.equal(normalizePosterUrl("data:image/svg+xml;utf8,<svg/>"), "");
  assert.equal(normalizePosterUrl("https://site.example.com/img/placeholder.jpg"), "");
});

import {
  cleanTitleForPosterLookup,
  extractTitleCandidates,
  isStrictTitleMatch
} from "../src/posterFallbackResolver.ts";

test("strips noisy Turkish streaming suffixes for poster lookup", () => {
  assert.equal(cleanTitleForPosterLookup("Arrow izle (2012) Türkçe Dublaj 1080p Full HD"), "Arrow");
  assert.equal(cleanTitleForPosterLookup("Dune: Çöl Gezegeni [4K]"), "Dune Çöl Gezegeni");
  assert.equal(
    cleanTitleForPosterLookup("Arrow Türkçe Dublaj Altyazılı 1. Sezon 2. Bölüm"),
    "Arrow"
  );
  assert.deepEqual(extractTitleCandidates("Yıldızlararası (Interstellar) 2014"), [
    "Yıldızlararası 2014",
    "Interstellar"
  ]);
  assert.deepEqual(extractTitleCandidates("Arrow (2012)"), ["Arrow"]);
});

test("encodes non-ASCII poster URLs and avoids dropping legitimate film filenames", () => {
  assert.equal(
    normalizePosterUrl("https://site.example.com/uploads/aşk-filmi.jpg"),
    "https://site.example.com/uploads/a%C5%9Fk-filmi.jpg"
  );
  assert.equal(
    normalizePosterUrl("https://site.example.com/uploads/lazy-dog.jpg"),
    "https://site.example.com/uploads/lazy-dog.jpg"
  );
});

test("matches poster fallback titles strictly to prevent duplicate wrong posters", () => {
  assert.equal(isStrictTitleMatch("Arrow", "Arrow"), true);
  assert.equal(isStrictTitleMatch("Arrow", "The Arrow"), true);
  assert.equal(isStrictTitleMatch("arrow", "ARROW"), true);
  assert.equal(isStrictTitleMatch("Arrow", "Arrowhead"), false);
  assert.equal(isStrictTitleMatch("Arrow", "Broken Arrow"), false);
  assert.equal(isStrictTitleMatch("Arrow", "Green Lantern"), false);
  assert.equal(isStrictTitleMatch("Arrow", ""), false);
});

import {
  buildUnifiedSearchList,
  collectUninstalledRepoPlugins,
  isMovieOrSeriesPlugin
} from "../src/unifiedSearchLogic.ts";

test("collects unique runnable uninstalled movie/series plugins across repos", () => {
  assert.equal(isMovieOrSeriesPlugin({ name: "MegaWio", internalName: "MegaWio", tvTypes: ["Others"] }), false);
  assert.equal(isMovieOrSeriesPlugin({ name: "CanliTV", internalName: "CanliTV", tvTypes: ["Live"] }), false);
  assert.equal(isMovieOrSeriesPlugin({ name: "FilmSite", internalName: "FilmSite", tvTypes: ["Movie", "TvSeries"] }), true);

  const repos = [
    {
      id: "r1",
      url: "https://example.com/r1.json",
      name: "Repo 1",
      manifestVersion: 1,
      pluginLists: [],
      updatedAt: "",
      plugins: [
        {
          id: "installed-1",
          name: "Installed",
          internalName: "Installed",
          url: "https://example.com/installed.cs3",
          version: 1,
          apiVersion: 1,
          status: 1,
          authors: [],
          tvTypes: ["Movie"],
          repositoryUrl: "",
          runtimeType: "cs3-dex"
        },
        {
          id: "new-1",
          name: "New Film",
          internalName: "NewFilm",
          url: "https://example.com/new.cs3",
          version: 1,
          apiVersion: 1,
          status: 1,
          authors: [],
          tvTypes: ["Movie", "TvSeries"],
          repositoryUrl: "",
          runtimeType: "cs3-dex"
        },
        {
          id: "live-only",
          name: "LiveOnly",
          internalName: "LiveOnly",
          url: "https://example.com/live.cs3",
          version: 1,
          apiVersion: 1,
          status: 1,
          authors: [],
          tvTypes: ["Live"],
          repositoryUrl: "",
          runtimeType: "cs3-dex"
        }
      ]
    }
  ];
  const installed = [
    {
      ...repos[0].plugins[0],
      installedAt: "",
      enabled: true,
      repoName: "Repo 1"
    }
  ];
  const cs3Targets = collectUninstalledRepoPlugins(repos, installed, true);
  assert.equal(cs3Targets.length, 1);
  assert.equal(cs3Targets[0].plugin.id, "new-1");
  assert.equal(collectUninstalledRepoPlugins(repos, installed, false).length, 0);
});

test("deduplicates unified search list, excludes live streams, and preserves alt poster", () => {
  const items = [
    { name: "Arrow (2012)", url: "https://a/1", type: "TvSeries", posterUrl: "", year: 2012 },
    { name: "Arrow izle", url: "https://b/1", type: "TvSeries", posterUrl: "https://img/arrow.jpg", year: 2012, rating: "7.5" },
    { name: "Arrow Türkçe Dublaj", url: "https://c/1", type: "TvSeries", posterUrl: "https://img2/arrow.jpg" },
    { name: "Arrow Live", url: "https://d/1", type: "Live", posterUrl: "https://img/live.jpg" },
    { name: "Arrowhead", url: "https://e/1", type: "Movie", posterUrl: "https://img/head.jpg" }
  ];
  const unified = buildUnifiedSearchList(
    items,
    name => (name.toLowerCase().includes("arrow ") ? 10 : 1),
    it => Boolean(it.posterUrl)
  );
  assert.equal(unified.length, 2);
  assert.equal(unified[0].url, "https://b/1");
  assert.equal(unified[0].altPosterUrl, "https://img2/arrow.jpg");
  assert.equal(unified[1].url, "https://e/1");
});

import {
  appendNewUnifiedItems,
  buildHomeFilterChips,
  buildResultFilterChips,
  classifyPluginCategories,
  classifyUnifiedItemCategories,
  isDirectLiveItem
} from "../src/unifiedSearchLogic.ts";
import {
  buildPluginMetaFromEntry,
  createEmptyRepoCatalogCache,
  getAllCachedCatalogItemsMatching,
  getCachedPluginQueryItems,
  getRepoCatalogStats,
  recordPluginQueryResult,
  syncRepoCatalogWithSources,
  upsertPluginCatalogItems
} from "../src/repoCatalogLogic.ts";
import { buildCuratedPayloadFromMetas, mapCinemetaMeta } from "../src/curatedCatalog.ts";

test("builds curated high-IMDb recent movie and series sections cleanly", () => {
  const curYear = new Date().getFullYear();
  const payload = buildCuratedPayloadFromMetas(
    [
      { id: "m1", name: "Old Hit", year: "2010", imdbRating: "8.8", poster: "https://img/old.jpg" },
      { id: "m2", name: "Fresh Great", year: String(curYear), imdbRating: "8.2", poster: "https://img/fresh.jpg", background: "https://img/fresh-bg.jpg" },
      { id: "m3", name: "Low Score", year: String(curYear), imdbRating: "5.2", poster: "https://img/low.jpg" }
    ],
    [
      { id: "s1", name: "New Show", year: `${curYear}–`, imdbRating: "8.9", poster: "https://img/s1.jpg" }
    ],
    [],
    []
  );
  assert.equal(payload.featured?.name, "Fresh Great");
  const highMovies = payload.sections.find(s => s.id === "curated-high-movies");
  assert.ok(highMovies);
  assert.equal(highMovies.items.length, 2);
  assert.equal(highMovies.items[0].name, "Fresh Great");
  assert.equal(highMovies.items[1].name, "Old Hit");
  const highSeries = payload.sections.find(s => s.id === "curated-high-series");
  assert.equal(highSeries?.items[0].name, "New Show");
});

test("classifies plugins, items, and builds dynamic filter chips including sports and live", () => {
  assert.deepEqual(classifyPluginCategories({ name: "MegaWio", internalName: "MegaWio", tvTypes: ["Others"] }), []);
  assert.ok(classifyPluginCategories({ name: "WioSpor", internalName: "WioSpor", tvTypes: ["Live"] }).includes("sports"));
  assert.ok(classifyPluginCategories({ name: "WioSpor", internalName: "WioSpor", tvTypes: ["Live"] }).includes("live"));
  assert.ok(classifyPluginCategories({ name: "WioKids", internalName: "WioKids", tvTypes: ["Cartoon"] }).includes("cartoon"));
  assert.ok(classifyPluginCategories({ name: "WioAsya", internalName: "WioAsya", tvTypes: ["AsianDrama"] }).includes("asian"));
  assert.ok(classifyPluginCategories({ name: "BelgeselX", internalName: "BelgeselX", tvTypes: ["Documentary"] }).includes("documentary"));

  assert.equal(
    classifyUnifiedItemCategories({ name: "Alien vs. Predator", type: "Movie" }).includes("sports"),
    false
  );
  assert.equal(
    classifyUnifiedItemCategories({ name: "Süper Lig Maç Yayını", type: "Live", pluginName: "WioSpor", pluginTvTypes: ["Live"] }).includes("sports"),
    true
  );

  const items = [
    { name: "Dune", url: "https://a/1", type: "Movie", posterUrl: "https://img/d.jpg" },
    { name: "Arrow", url: "https://a/2", type: "TvSeries", posterUrl: "https://img/a.jpg" },
    { name: "Bein Sports 1", url: "https://a/3", type: "Live", pluginName: "WioSpor", pluginTvTypes: ["Live"] }
  ];
  const withLive = buildUnifiedSearchList(items, () => 1, it => Boolean(it.posterUrl), { includeLive: true });
  assert.equal(withLive.length, 3);

  const chips = buildResultFilterChips(withLive);
  assert.deepEqual(
    chips.map(c => c.key),
    ["all", "movie", "series", "sports", "live"]
  );
  assert.equal(chips[0].count, 3);

  const homeChips = buildHomeFilterChips([
    { name: "WioSpor", internalName: "WioSpor", tvTypes: ["Live"] },
    { name: "WioAnime", internalName: "WioAnime", tvTypes: ["Anime"] }
  ]);
  assert.ok(homeChips.some(c => c.key === "sports"));
  assert.ok(homeChips.some(c => c.key === "anime"));
  assert.ok(homeChips.some(c => c.key === "movie"));
  assert.ok(homeChips.some(c => c.key === "series"));
});

test("collectUninstalledRepoPlugins includes Live and Sports when includeAllCategories is true", () => {
  const repos = [
    {
      id: "r1",
      url: "https://example.com/r1.json",
      name: "Repo 1",
      manifestVersion: 1,
      pluginLists: [],
      updatedAt: "",
      plugins: [
        { id: "m1", name: "Film", internalName: "Film", url: "https://x/m1.cs3", version: 1, apiVersion: 1, status: 1, authors: [], tvTypes: ["Movie"], repositoryUrl: "", runtimeType: "cs3-dex" },
        { id: "s1", name: "WioSpor", internalName: "WioSpor", url: "https://x/s1.cs3", version: 1, apiVersion: 1, status: 1, authors: [], tvTypes: ["Live"], repositoryUrl: "", runtimeType: "cs3-dex" },
        { id: "x1", name: "MegaWio", internalName: "MegaWio", url: "https://x/x1.cs3", version: 1, apiVersion: 1, status: 1, authors: [], tvTypes: ["Others"], repositoryUrl: "", runtimeType: "cs3-dex" },
        { id: "n1", name: "Adult", internalName: "Adult", url: "https://x/n1.cs3", version: 1, apiVersion: 1, status: 1, authors: [], tvTypes: ["NSFW"], repositoryUrl: "", runtimeType: "cs3-dex" }
      ]
    }
  ];
  const all = collectUninstalledRepoPlugins(repos, [], true, { includeAllCategories: true });
  assert.deepEqual(all.map(t => t.plugin.id), ["m1", "s1"]);
});

test("mapCinemetaMeta reads singular genre array and imdb_id rawId", () => {
  const mapped = mapCinemetaMeta(
    {
      id: "tt1234567",
      imdb_id: "tt1234567",
      name: "Doc Sample",
      year: "2026",
      imdbRating: "8.4",
      poster: "https://img/doc.jpg",
      genre: ["Documentary", "Sport"]
    },
    "Movie"
  );
  assert.equal(mapped?.rawId, "tt1234567");
  assert.deepEqual(mapped?.genres, ["Documentary", "Sport"]);
});

test("isDirectLiveItem detects Live and live-plugin Other items without flagging VOD", () => {
  assert.equal(isDirectLiveItem({ type: "Live", name: "TRT 1" }), true);
  assert.equal(
    isDirectLiveItem({
      type: "Other",
      name: "Maç Yayını 1",
      pluginName: "WioSpor",
      pluginTvTypes: ["Live"]
    }),
    true
  );
  assert.equal(
    isDirectLiveItem({
      type: "",
      name: "Kanal HD",
      pluginName: "CloudStream Live Hub",
      pluginTvTypes: ["Others"]
    }),
    true
  );
  assert.equal(
    isDirectLiveItem({
      type: "Movie",
      name: "Formula 1 Movie",
      pluginName: "WioSpor",
      pluginTvTypes: ["Live", "Movie"]
    }),
    false
  );
  assert.equal(
    isDirectLiveItem({
      type: "TvSeries",
      name: "Sports Series",
      pluginName: "WioSpor",
      pluginTvTypes: ["Live"]
    }),
    false
  );
  assert.equal(
    isDirectLiveItem({
      type: "Other",
      name: "Genel İçerik",
      pluginName: "GenelKaynak",
      pluginTvTypes: ["Others"]
    }),
    false
  );
});

test("appendNewUnifiedItems preserves existing indices and appends only new unique sorted items", () => {
  const existing = [
    { name: "Arrow", url: "https://a/1", type: "TvSeries", posterUrl: "https://img/a.jpg" },
    { name: "Arrowhead", url: "https://a/2", type: "TvSeries", posterUrl: "https://img/b.jpg" }
  ];
  const incoming = [
    ...existing,
    { name: "Arrow Türkçe Dublaj", url: "https://b/1", type: "TvSeries", posterUrl: "https://img/dup.jpg" },
    { name: "Broken Arrow", url: "https://b/2", type: "TvSeries", posterUrl: "https://img/ba.jpg" },
    { name: "Arrow: Legacy", url: "https://b/3", type: "TvSeries", posterUrl: "https://img/al.jpg" }
  ];
  const scores = { "Arrow: Legacy": 80, "Broken Arrow": 50 };
  const merged = appendNewUnifiedItems(
    existing,
    incoming,
    name => scores[name] ?? 0,
    it => Boolean(it.posterUrl),
    { includeLive: true }
  );
  assert.equal(merged.length, 4);
  assert.equal(merged[0].url, "https://a/1");
  assert.equal(merged[1].url, "https://a/2");
  assert.equal(merged[2].name, "Arrow: Legacy");
  assert.equal(merged[3].name, "Broken Arrow");

  const unchanged = appendNewUnifiedItems(
    merged,
    incoming,
    name => scores[name] ?? 0,
    it => Boolean(it.posterUrl),
    { includeLive: true }
  );
  assert.equal(unchanged, merged);
});

test("repoCatalogLogic caches unchanged plugins, records empty queries, and diffs changed/removed repos", () => {
  const cache = createEmptyRepoCatalogCache();
  const metaA = buildPluginMetaFromEntry(
    { id: "pA", name: "SinemaA", url: "https://r/a.cs3", version: 1, tvTypes: ["Movie"] },
    "r1",
    "Repo1"
  );
  const metaB = buildPluginMetaFromEntry(
    { id: "pB", name: "DiziB", url: "https://r/b.cs3", version: 2, tvTypes: ["TvSeries"] },
    "r1",
    "Repo1"
  );

  upsertPluginCatalogItems(cache, metaA, [
    { name: "Dune", url: "https://a/dune", type: "Movie", year: 2021 }
  ]);
  recordPluginQueryResult(cache, metaA, "arrow", [
    { name: "Arrow", url: "https://a/arrow", type: "TvSeries" }
  ]);
  recordPluginQueryResult(cache, metaB, "arrow", []);

  assert.equal(getCachedPluginQueryItems(cache, metaA, "arrow")?.length, 1);
  assert.deepEqual(getCachedPluginQueryItems(cache, metaB, "arrow"), []);
  assert.equal(getCachedPluginQueryItems(cache, metaA, "matrix"), null);
  assert.equal(getAllCachedCatalogItemsMatching(cache, n => n.toLowerCase().includes("dun")).length, 1);
  assert.deepEqual(getRepoCatalogStats(cache), { pluginCount: 2, itemCount: 2, queryCount: 2 });

  // No changes -> keeps everything intact
  const same = syncRepoCatalogWithSources(cache, [metaA, metaB]);
  assert.equal(same.didChange, false);

  // Version bump on pA, removal of pB -> prunes pB, invalidates ONLY pA, leaves pC if unchanged
  const metaAV2 = { ...metaA, version: 2 };
  const diff = syncRepoCatalogWithSources(cache, [metaAV2]);
  assert.equal(diff.didChange, true);
  assert.deepEqual(diff.changedBaseIds, ["pA"]);
  assert.deepEqual(diff.prunedPluginIds, ["pB"]);
  assert.equal(getCachedPluginQueryItems(diff.nextCache, metaAV2, "arrow"), null);
  assert.deepEqual(getRepoCatalogStats(diff.nextCache), { pluginCount: 0, itemCount: 0, queryCount: 0 });
});


