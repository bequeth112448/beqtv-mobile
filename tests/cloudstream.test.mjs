import assert from "node:assert/strict";
import test from "node:test";
import {
  deduplicateRepos,
  detectRuntimeType,
  doesPluginBelongToRepo,
  isSamePlugin,
  isSameRepo,
  isNuvioManifest,
  isStremioAddonManifest,
  normalizeRepoUrl,
  parseDefaultReposList,
  parseNuvioManifest,
  parsePluginList,
  parseRepoManifest,
  pruneOrphanedAndDuplicatePlugins
} from "../src/cloudstream/repo.ts";
import {
  compileJsProvider,
  createCloudStreamBridge
} from "../src/cloudstream/runtime.ts";
import {
  CATALOG_CACHE_TTL_MS,
  createEmptyCatalogCache,
  getCatalogCacheStats,
  isCachedPluginStale,
  queryCatalogCacheSearch,
  sanitizeCatalogCache,
  upsertCachedPluginHome,
  upsertCachedSearchItems
} from "../src/catalogCacheLogic.ts";
import {
  detectDevicePerfTier,
  getAdaptivePerfProfile,
  getPluginHealthScore,
  isPluginCircuitOpen,
  recordPluginFailure,
  recordPluginSuccess,
  resetPluginCircuitBreaker
} from "../src/adaptivePerf.ts";
import {
  SearchScheduler,
  isSearchSchedulerCancelledError
} from "../src/searchScheduler.ts";
import {
  buildCanonicalSourceKey,
  lookupSharedSources,
  lookupSharedSourcesBatch,
  reportVerifiedSource,
  resetSourceIndexClientForTests,
  setSourceIndexBaseUrl,
  setSourceIndexDeviceCode
} from "../src/sourceIndexClient.ts";
import {
  buildProviderQueryVariants,
  buildSearchRootQueries,
  extractYearFromTitle,
  isLikelyMovieCollectionTitle,
  matchesFlexibleTitle,
  matchesSearchQuery,
  normalizeSearchText,
  scoreSearchRelevance,
  scoreTitleMatchQuality
} from "../src/searchUtils.ts";
import {
  buildStreamHeaders,
  cacheStreamContentType,
  cacheStreamUaMode,
  clearStreamProbeCache,
  detectStreamContentTypeFromResponse,
  filterSourcesByVideoLang,
  formatPlaybackErrorMessage,
  getCachedStreamContentType,
  getCachedStreamUaMode,
  getFallbackContentTypes,
  getSourceHostReliabilityScore,
  inferInitialContentType,
  isCodecUnsupportedError,
  isExactPreferredPlugin,
  isExtractorFormatError,
  recordSourceHostFailure,
  recordSourceHostSuccess,
  resetSourceHostHealth,
  isHardNotFoundError,
  isHtmlOrInvalidStreamResponse,
  isLikelyDolbyVisionSource,
  isLikelyPromoClipDuration,
  isLikelyPromoSourceLabel,
  isStreamMarkedUnplayable,
  isStrictlyWrongVideoLangSource,
  isUnsupportedProtocolUrl,
  isUserAgentBlockedError,
  markStreamUnplayable,
  matchesAudioTrackVideoLang,
  matchesPreferredSourceServer,
  parseShortHlsVodDurationSec,
  prioritizePreferredSource,
  probeStreamReachable,
  rankSourcesForPlayback,
  scorePluginVideoLanguage,
  scoreSourceVideoLanguage,
  shouldIncludePluginForVideoLang
} from "../src/streamHelper.ts";
import { buildCuratedPayloadFromMetas } from "../src/curatedCatalog.ts";
import {
  buildPlatformSeedSections,
  clearPlatformCatalogCaches,
  fetchPlatformCatalog,
  getPlatformSeedItems,
  mapJustWatchNodeToItem,
  matchJustWatchProviderCodes,
  parseJustWatchProviderHtml,
  resolveJustWatchImageUrl
} from "../src/platformCatalog.ts";
import {
  appendNewUnifiedItems,
  buildShowcasePlatformChips,
  buildSourceShowcaseRows,
  buildUnifiedSearchList,
  classifyShowcaseSectionKeys,
  createUnifiedMergeIndex,
  extractCompactTitleAliases,
  mergeShowcaseAndCuratedItems,
  normalizeTitleKey,
  rebuildUnifiedMergeIndex
} from "../src/unifiedSearchLogic.ts";
import {
  extractReleaseTagFromAtom,
  extractReleaseTagFromUrl,
  isRemoteVersionNewer
} from "../src/versionUtils.ts";
import { parseHostAndPort } from "../src/remote/remoteBridge.ts";

test("normalizes cloudstreamrepo://, cs.repo share links, and GitHub blob URLs", () => {
  assert.equal(
    normalizeRepoUrl("cloudstreamrepo://raw.githubusercontent.com/user/repo/main/repo.json"),
    "https://raw.githubusercontent.com/user/repo/main/repo.json"
  );
  assert.equal(
    normalizeRepoUrl("https://cs.repo/?https://raw.githubusercontent.com/Wiojelt/WioLand/builds/repo.json"),
    "https://raw.githubusercontent.com/Wiojelt/WioLand/builds/repo.json"
  );
  assert.equal(
    normalizeRepoUrl("https://github.com/Wiojelt/WioSinema/blob/main/repo.json"),
    "https://raw.githubusercontent.com/Wiojelt/WioSinema/main/repo.json"
  );
});

test("rejects invalid or unsupported repo URLs", () => {
  assert.throws(() => normalizeRepoUrl(""));
  assert.throws(() => normalizeRepoUrl("ftp://example.com/repo.json"));
});

test("parses repo.json manifest and resolves relative pluginLists", () => {
  const manifest = parseRepoManifest(
    {
      name: "Türkçe Repo",
      description: "Test deposu",
      manifestVersion: 1,
      pluginLists: ["./plugins.json"]
    },
    "https://example.test/cs/repo.json"
  );

  assert.equal(manifest.name, "Türkçe Repo");
  assert.deepEqual(manifest.pluginLists, ["https://example.test/cs/plugins.json"]);
});

test("parses plugins.json entries and distinguishes JS vs .cs3 DEX runtimes", () => {
  const plugins = parsePluginList(
    [
      {
        name: "DiziBox JS",
        internalName: "DiziBoxJS",
        url: "./dizibox.js",
        status: 1,
        language: "tr",
        tvTypes: ["TvSeries", "Movie"],
        version: 2
      },
      {
        name: "Klasik CS3",
        internalName: "KlasikCS3",
        url: "https://example.test/Klasik.cs3",
        status: 2,
        language: "tr",
        tvTypes: ["Movie"],
        version: 5
      }
    ],
    "https://example.test/repo/repo.json"
  );

  assert.equal(plugins.length, 2);
  assert.equal(plugins[0].runtimeType, "js-provider");
  assert.equal(plugins[0].url, "https://example.test/repo/dizibox.js");
  assert.equal(plugins[1].runtimeType, "cs3-dex");
  assert.equal(detectRuntimeType("https://example.test/feed.json"), "js-provider");
});

test("compiles and runs declarative JSON provider and custom CommonJS provider", async () => {
  const bridge = createCloudStreamBridge();

  // 1. Declarative JSON provider
  const sampleJson = JSON.stringify({
    name: "Test Sinema",
    lang: "tr",
    categories: [
      {
        name: "Filmler",
        items: [
          {
            id: "big-buck-bunny",
            name: "Big Buck Bunny",
            type: "Movie",
            links: [
              {
                name: "Mux HLS",
                source: "Mux",
                url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
                isM3u8: true
              }
            ]
          }
        ]
      }
    ]
  });
  const demo = compileJsProvider(sampleJson, "Demo");
  const pages = await demo.getMainPage(bridge);
  assert.equal(pages.length, 1);
  assert.equal(pages[0].list.length, 1);

  const searchRes = await demo.search("Bunny", bridge);
  assert.equal(searchRes.length, 1);
  assert.equal(searchRes[0].name, "Big Buck Bunny");

  const loaded = await demo.load(searchRes[0].url, bridge);
  assert.ok(loaded.dataUrl);
  const links = await demo.loadLinks(loaded.dataUrl, bridge);
  assert.ok(links.length >= 1);
  assert.ok(links[0].url.startsWith("https://"));

  // 2. Custom CommonJS JS provider
  const customJs = `
    module.exports = {
      name: "Özel JS Sağlayıcı",
      lang: "tr",
      async getMainPage() {
        return [{ name: "Canlı", list: [{ name: "Test Kanal", url: "https://example.test/1", type: "Live" }] }];
      },
      async search(q) {
        return [{ name: "Arama: " + q, url: "https://example.test/1", type: "Movie" }];
      },
      async load(url) {
        return { name: "Test İçerik", url, type: "Movie", dataUrl: "https://example.test/stream.m3u8" };
      },
      async loadLinks(data) {
        return [{ name: "Ana Akış", source: "Özel", url: data, isM3u8: true }];
      }
    };
  `;

  const custom = compileJsProvider(customJs, "Fallback");
  assert.equal(custom.name, "Özel JS Sağlayıcı");
  const customSearch = await custom.search("deneme", bridge);
  assert.equal(customSearch[0].name, "Arama: deneme");
  const customLoaded = await custom.load("https://example.test/1", bridge);
  const customLinks = await custom.loadLinks(customLoaded.dataUrl || "", bridge);
  assert.equal(customLinks[0].url, "https://example.test/stream.m3u8");
  assert.equal(customLinks[0].isM3u8, true);
});

test("matches Turkish and case-insensitive queries across İ/I/ı/i and diacritics", () => {
  assert.equal(normalizeSearchText("BEİN SPORTS 1 HD"), "bein sports 1 hd");
  assert.ok(matchesSearchQuery("beIN SPORTS 1 HD", "BEİN 1"));
  assert.ok(matchesSearchQuery("BEIN SPORTS HABER", "bein haber"));
  assert.ok(matchesSearchQuery("Recep İvedik 6", "RECEP IVEDIK"));
  assert.ok(matchesSearchQuery("Düğün Dernek 2: Sünnet", "dugun sunnet"));
  assert.ok(matchesSearchQuery("İçerde", "ICERDE"));
  assert.equal(matchesSearchQuery("Recep İvedik", "kurtlar vadisi"), false);
  assert.ok(buildProviderQueryVariants("recep ivedik").includes("Recep İvedik"));
});

test("synchronizes installed plugins with repos, deduplicates GitHub branches, and cascades repo removal", () => {
  assert.ok(
    isSameRepo(
      "https://raw.githubusercontent.com/Wiojelt/WioAnime/main/repo.json",
      "https://raw.githubusercontent.com/Wiojelt/WioAnime/builds/repo.json?t=123"
    )
  );

  // Legacy index-based ID matches URL-hashed ID when pointing to same .cs3 URL
  assert.ok(
    isSamePlugin(
      { id: "wiospor-0", url: "https://example.test/WioSpor.cs3?v=1" },
      { id: "wiospor-abc123", url: "https://example.test/WioSpor.cs3?v=2" }
    )
  );

  const repoA = {
    id: "repo-a",
    url: "https://raw.githubusercontent.com/Wiojelt/WioSpor/main/repo.json",
    name: "WioSpor",
    manifestVersion: 1,
    pluginLists: [],
    plugins: [
      {
        id: "wiospor-abc123",
        name: "0 WioSpor",
        internalName: "WioSpor",
        url: "https://raw.githubusercontent.com/Wiojelt/WioSpor/builds/WioSpor.cs3?v=99",
        version: 1,
        apiVersion: 1,
        status: 1,
        authors: [],
        tvTypes: ["Live"],
        repositoryUrl: "https://github.com/Wiojelt/WioSpor",
        runtimeType: "cs3-dex"
      }
    ],
    updatedAt: "2026-12-24T00:00:00Z"
  };

  const repoADup = {
    ...repoA,
    id: "repo-a-dup",
    url: "https://raw.githubusercontent.com/Wiojelt/WioSpor/builds/repo.json"
  };
  assert.equal(deduplicateRepos([repoA, repoADup]).length, 1);

  const installedFromA = {
    ...repoA.plugins[0],
    id: "wiospor-0", // even with legacy ID!
    installedAt: "2026-12-24T00:00:00Z",
    enabled: true,
    repoName: "WioSpor"
  };
  const orphanFromDeletedRepo = {
    ...repoA.plugins[0],
    id: "oldplugin-0",
    name: "Eski Eklenti",
    internalName: "OldPlugin",
    url: "https://example.test/deleted-repo/OldPlugin.cs3",
    installedAt: "2026-12-24T00:00:00Z",
    enabled: true,
    repoName: "Silinmiş Repo"
  };

  assert.ok(doesPluginBelongToRepo(installedFromA, repoA));
  assert.equal(doesPluginBelongToRepo(orphanFromDeletedRepo, repoA), false);

  const pruned = pruneOrphanedAndDuplicatePlugins(
    [repoA],
    [installedFromA, orphanFromDeletedRepo]
  );
  assert.equal(pruned.validPlugins.length, 1);
  assert.equal(pruned.validPlugins[0].id, "wiospor-0");
  assert.deepEqual(pruned.removedBaseIds, ["oldplugin-0"]);
});

test("detects stream content types, fallback order, headers, and extractor errors", () => {
  assert.equal(inferInitialContentType("https://cdn.example/video/master.txt", true), "hls");
  assert.equal(inferInitialContentType("https://cdn.example/hls/live/index?tok=1"), "hls");
  assert.equal(inferInitialContentType("https://cdn.example/channel.hls?auth=1"), "hls");
  assert.equal(inferInitialContentType("https://cdn.example/live/stream?output=m3u8"), "hls");
  assert.equal(inferInitialContentType("https://cdn.example/stream.mpd"), "dash");
  assert.equal(inferInitialContentType("https://cdn.example/file.mp4?token=abc"), "progressive");
  assert.equal(inferInitialContentType("https://cdn.example/live/12345.ts"), "progressive");
  assert.equal(inferInitialContentType("https://cdn.example/live/stream?output=mpegts"), "progressive");
  assert.equal(inferInitialContentType("https://cdn.example/stream/998877"), "auto");

  assert.deepEqual(getFallbackContentTypes("auto"), ["hls", "progressive", "dash"]);
  assert.deepEqual(getFallbackContentTypes("hls"), ["progressive", "dash", "auto"]);
  assert.deepEqual(getFallbackContentTypes("progressive"), ["hls", "dash", "auto"]);
  assert.deepEqual(getFallbackContentTypes("dash"), ["hls", "progressive", "auto"]);
  assert.deepEqual(getFallbackContentTypes("smoothStreaming"), ["dash", "hls", "progressive", "auto"]);

  assert.equal(isUnsupportedProtocolUrl("rtmp://live.example/app/key"), "RTMP");
  assert.equal(isUnsupportedProtocolUrl("rtmps://live.example/app/key"), "RTMP");
  assert.equal(isUnsupportedProtocolUrl("mms://live.example/stream"), "MMS");
  assert.equal(isUnsupportedProtocolUrl("magnet:?xt=urn:btih:123"), "Torrent/Magnet");
  assert.equal(isUnsupportedProtocolUrl("https://cdn.example/video.m3u8"), null);

  assert.equal(
    detectStreamContentTypeFromResponse("application/vnd.apple.mpegurl", null),
    "hls"
  );
  assert.equal(
    detectStreamContentTypeFromResponse("application/dash+xml", null),
    "dash"
  );
  assert.equal(
    detectStreamContentTypeFromResponse("video/mp2t", null),
    "progressive"
  );
  assert.equal(
    detectStreamContentTypeFromResponse(
      "text/plain",
      new TextEncoder().encode("#EXTM3U\n#EXT-X-VERSION:3\n")
    ),
    "hls"
  );
  assert.equal(
    detectStreamContentTypeFromResponse(
      "text/plain",
      new TextEncoder().encode("#EXT-X-TARGETDURATION:6\n")
    ),
    "hls"
  );
  assert.equal(
    detectStreamContentTypeFromResponse(
      "application/octet-stream",
      new TextEncoder().encode("<?xml version=\"1.0\"?><MPD></MPD>")
    ),
    "dash"
  );
  assert.equal(
    detectStreamContentTypeFromResponse(
      "text/xml",
      new TextEncoder().encode("<SmoothStreamingMedia MajorVersion=\"2\"></SmoothStreamingMedia>")
    ),
    "smoothStreaming"
  );
  assert.equal(
    detectStreamContentTypeFromResponse(
      "application/octet-stream",
      new Uint8Array([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70])
    ),
    "progressive"
  );
  assert.equal(
    detectStreamContentTypeFromResponse(
      "application/octet-stream",
      new Uint8Array([0x47, 0x40, 0x00, 0x10])
    ),
    "progressive"
  );
  // Text starting with 'G' (0x47) longer than 188 bytes without sync byte at +188 must NOT match MPEG-TS
  const gatewayText = new Uint8Array(200).fill(0x20);
  gatewayText[0] = 0x47;
  assert.equal(
    detectStreamContentTypeFromResponse("text/plain", gatewayText),
    null
  );
  assert.equal(
    detectStreamContentTypeFromResponse(
      "application/octet-stream",
      new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x01])
    ),
    "progressive"
  );
  assert.equal(
    detectStreamContentTypeFromResponse(
      "application/octet-stream",
      new Uint8Array([0x46, 0x4c, 0x56, 0x01])
    ),
    "progressive"
  );
  assert.equal(
    detectStreamContentTypeFromResponse(
      "application/octet-stream",
      new Uint8Array([0x4f, 0x67, 0x67, 0x53])
    ),
    "progressive"
  );

  cacheStreamContentType("https://cdn.example/disguised/123", "hls");
  assert.equal(
    getCachedStreamContentType("https://cdn.example/disguised/123"),
    "hls"
  );
  cacheStreamContentType("https://cdn.example/disguised/auto", "auto");
  assert.equal(
    getCachedStreamContentType("https://cdn.example/disguised/auto"),
    null
  );

  assert.ok(
    isExtractorFormatError(
      "A playback exception has occurred: Source error None of the available extractors (FlvExtractor, FlacExtractor, WavExtractor, FragmentedMp4Extractor) could read the stream."
    )
  );
  assert.ok(isHardNotFoundError("Invalid response code: 404 Not Found"));
  assert.equal(isHardNotFoundError("UnrecognizedInputFormatException"), false);
  assert.ok(isUserAgentBlockedError("Invalid response code: 403 Forbidden"));
  assert.equal(isUserAgentBlockedError("Invalid response code: 404"), false);

  const vodHeaders = buildStreamHeaders("https://cdn.example/v", false, {
    Referer: "https://player.example.com/embed/123"
  });
  assert.equal(vodHeaders.Origin, "https://player.example.com");
  assert.ok(vodHeaders["User-Agent"].includes("Chrome"));

  const liveHlsHeaders = buildStreamHeaders("https://cdn.example/live/index.m3u8", true);
  assert.ok(liveHlsHeaders["User-Agent"].includes("Chrome"));

  const liveHeaders = buildStreamHeaders("http://iptv.example/1.ts", true);
  assert.ok(liveHeaders["User-Agent"].includes("VLC"));

  const flippedHeaders = buildStreamHeaders("http://iptv.example/1.ts", true, undefined, "chrome");
  assert.ok(flippedHeaders["User-Agent"].includes("Chrome"));
});

test("ranks playback sources prioritizing true higher resolution, HLS, and HTTPS", () => {
  const ranked = rankSourcesForPlayback([
    { url: "http://example.test/stream/unknown", quality: "480p" },
    { url: "https://cdn.example/video.mp4", quality: "1080p" },
    { url: "https://cdn.example/master.m3u8", isM3u8: true, quality: "720p" },
    { url: "https://cdn.example/4k.m3u8", isM3u8: true, quality: "4K" }
  ]);

  assert.equal(ranked[0].url, "https://cdn.example/4k.m3u8");
  assert.equal(ranked[1].url, "https://cdn.example/video.mp4");
  assert.equal(ranked[2].url, "https://cdn.example/master.m3u8");
  assert.equal(ranked[3].url, "http://example.test/stream/unknown");
});

test("compares semver tags accurately for mandatory APK update gating", () => {
  assert.equal(isRemoteVersionNewer("v1.0.0", "1.0.0"), false);
  assert.equal(isRemoteVersionNewer("1.0.0", "1.0.0"), false);
  assert.equal(isRemoteVersionNewer("v0.9.9", "1.0.0"), false);
  assert.equal(isRemoteVersionNewer("v1.0.1", "1.0.0"), true);
  assert.equal(isRemoteVersionNewer("v1.2.0", "1.1.9"), true);
  assert.equal(isRemoteVersionNewer("v2.0.0", "1.9.9"), true);
  assert.equal(isRemoteVersionNewer("invalid", "1.0.0"), false);
});

test("parses LAN remote peer host and port cleanly", () => {
  assert.deepEqual(parseHostAndPort("192.168.1.42"), { ip: "192.168.1.42", port: 47588 });
  assert.deepEqual(parseHostAndPort("192.168.1.42:47590"), { ip: "192.168.1.42", port: 47590 });
  assert.deepEqual(parseHostAndPort("http://10.0.0.5:48000/ping"), { ip: "10.0.0.5", port: 48000 });
  assert.equal(parseHostAndPort(""), null);
  assert.equal(parseHostAndPort("192.168.1.42:99999"), null);
});

test("extracts release tags from GitHub redirected latest release URLs", () => {
  assert.equal(
    extractReleaseTagFromUrl("https://github.com/bequeth112448/beqtv-mobile/releases/tag/v1.1.0"),
    "v1.1.0"
  );
  assert.equal(
    extractReleaseTagFromUrl("https://github.com/bequeth112448/beqtv-mobile/releases/tag/v1.2.3?ref=app"),
    "v1.2.3"
  );
  assert.equal(
    extractReleaseTagFromUrl("https://github.com/bequeth112448/beqtv-mobile/releases/latest"),
    null
  );
});

test("extracts latest release tag from GitHub releases.atom XML feed", () => {
  const sampleXml = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <entry>
    <id>tag:github.com,2008:Repository/123/v1.3.0</id>
    <link rel="alternate" type="text/html" href="https://github.com/bequeth112448/beqtv-mobile/releases/tag/v1.3.0"/>
    <title>v1.3.0</title>
  </entry>
  <entry>
    <link rel="alternate" type="text/html" href="https://github.com/bequeth112448/beqtv-mobile/releases/tag/v1.2.0"/>
    <title>v1.2.0</title>
  </entry>
</feed>`;
  assert.equal(extractReleaseTagFromAtom(sampleXml), "v1.3.0");
  assert.equal(extractReleaseTagFromAtom("<feed></feed>"), null);
});

test("ranks exact search matches ahead of whole-word and substring matches", () => {
  const candidates = [
    "Sparrow",
    "Broken Arrow",
    "Arrows of Fate",
    "Arrow Season 1",
    "Arrow"
  ];
  const ranked = [...candidates].sort(
    (a, b) => scoreSearchRelevance(b, "arrow") - scoreSearchRelevance(a, "arrow")
  );
  assert.deepEqual(ranked, [
    "Arrow",
    "Arrow Season 1",
    "Broken Arrow",
    "Arrows of Fate",
    "Sparrow"
  ]);
});

test("rejects unsupported file URLs and HTML/JSON/error responses, caches winning UA mode, and demotes legacy containers", () => {
  assert.ok(isUnsupportedProtocolUrl("https://cdn.example/page.html"));
  assert.ok(isUnsupportedProtocolUrl("https://cdn.example/movie.torrent"));
  assert.ok(isUnsupportedProtocolUrl("https://cdn.example/subs.srt"));
  assert.ok(isUnsupportedProtocolUrl("https://cdn.example/poster.jpg"));
  assert.ok(isUnsupportedProtocolUrl("https://cdn.example/error.json?v=1"));
  assert.ok(isUnsupportedProtocolUrl("rtsp://cam.example/live"));
  assert.equal(isUnsupportedProtocolUrl("https://cdn.example/play.php?id=12"), null);
  assert.equal(isUnsupportedProtocolUrl("https://cdn.example/master.m3u8?tok=1"), null);

  assert.equal(isHtmlOrInvalidStreamResponse("text/html; charset=utf-8", null), true);
  assert.equal(isHtmlOrInvalidStreamResponse("application/json", null), true);
  assert.equal(
    isHtmlOrInvalidStreamResponse("application/octet-stream", "<!DOCTYPE html><html><body>403</body></html>"),
    true
  );
  assert.equal(
    isHtmlOrInvalidStreamResponse("application/octet-stream", "{\"error\":\"expired\"}"),
    true
  );
  assert.equal(
    isHtmlOrInvalidStreamResponse("text/plain", "Access denied"),
    true
  );
  assert.equal(
    isHtmlOrInvalidStreamResponse("text/plain", "#EXTM3U\n#EXT-X-VERSION:3\n"),
    false
  );
  assert.equal(
    isHtmlOrInvalidStreamResponse("application/vnd.apple.mpegurl", null),
    false
  );

  const testUrl = "https://cdn.example/ua-cache-stream";
  cacheStreamUaMode(testUrl, "vlc");
  assert.equal(getCachedStreamUaMode(testUrl), "vlc");
  assert.ok(buildStreamHeaders(testUrl, false)["User-Agent"].includes("VLC"));

  const ranked = rankSourcesForPlayback([
    { url: "https://cdn.example/old.avi", quality: "1080p" },
    { url: "https://cdn.example/clip.wmv", quality: "1080p" },
    { url: "https://cdn.example/master.m3u8", isM3u8: true, quality: "720p" }
  ]);
  assert.equal(ranked[0].url, "https://cdn.example/master.m3u8");
});

test("detects Dolby Vision/MediaCodec errors, blacklists unplayable URLs, and prefers HLS/MP4 over MKV/DV", () => {
  const dvErr =
    "A playback exception has occurred: MediaCodecVideoRenderer error, index=0, format=Format(1, null, video/x-matroska, video/dolby-vision)";
  assert.equal(isCodecUnsupportedError(dvErr), true);
  assert.equal(isCodecUnsupportedError("Invalid response code: 404 Not Found"), false);
  assert.ok(formatPlaybackErrorMessage(dvErr).includes("Dolby Vision"));
  assert.ok(isHtmlOrInvalidStreamResponse("video/dolby-vision", null));

  assert.equal(isLikelyDolbyVisionSource({ name: "Film 4K DV" }), true);
  assert.equal(isLikelyDolbyVisionSource({ url: "https://cdn.example/movie.dvhe.mkv" }), true);
  assert.equal(isLikelyDolbyVisionSource({ quality: "Dolby Vision" }), true);
  assert.equal(isLikelyDolbyVisionSource({ name: "Film DVD Rip" }), false);
  assert.equal(isLikelyDolbyVisionSource({ name: "Adventure Video" }), false);

  const badUrl = "https://cdn.example/broken-dv.mkv";
  assert.equal(isStreamMarkedUnplayable(badUrl), false);
  markStreamUnplayable(badUrl);
  assert.equal(isStreamMarkedUnplayable(badUrl), true);

  const ranked = rankSourcesForPlayback([
    { url: "https://cdn.example/movie.4k.dv.mkv", quality: "4K DV" },
    { url: "https://cdn.example/movie.1080p.mkv", quality: "1080p" },
    { url: "https://cdn.example/movie.1080p.mp4", quality: "1080p" },
    { url: "https://cdn.example/master.1080p.m3u8", isM3u8: true, quality: "1080p" }
  ]);
  assert.equal(ranked[0].url, "https://cdn.example/master.1080p.m3u8");
  assert.equal(ranked[1].url, "https://cdn.example/movie.1080p.mp4");
  assert.equal(ranked[2].url, "https://cdn.example/movie.1080p.mkv");
  assert.equal(ranked[3].url, "https://cdn.example/movie.4k.dv.mkv");
});

test("collapses duplicate movies/series within compatible buckets while keeping Movie, TvSeries, Live, and >=3yr remakes separate", () => {
  assert.equal(normalizeTitleKey("Oppenheimer (2023) Türkçe Dublaj 1080p İzle"), "oppenheimer");
  assert.equal(normalizeTitleKey("İnterstellar BluRay 4K"), "interstellar");
  assert.equal(normalizeTitleKey("The Matrix"), "matrix");
  assert.equal(normalizeTitleKey("John Wick II"), "john wick 2");
  assert.equal(normalizeTitleKey("1917"), "1917");
  assert.equal(normalizeTitleKey("Blade Runner 2049"), "blade runner 2049");
  assert.ok(extractCompactTitleAliases("Esaretin Bedeli / The Shawshank Redemption").includes("esaretinbedeli"));
  assert.ok(extractCompactTitleAliases("Esaretin Bedeli / The Shawshank Redemption").includes("shawshankredemption"));

  const items = [
    // TvSeries + Other (no year) merge into 1 card, while Movie (2024) stays strictly separate!
    {
      name: "Kurtlar Vadisi (2003)",
      url: "https://site-a.test/kv",
      type: "TvSeries",
      posterUrl: "https://img.test/kv.jpg",
      pluginId: "pluginA",
      pluginName: "Site A",
      repoName: "Repo 1",
      year: 2003
    },
    {
      name: "Kurtlar Vadisi 2024 Türkçe Dublaj İzle",
      url: "https://site-b.test/kv",
      type: "Movie",
      pluginId: "pluginB",
      pluginName: "Site B",
      repoName: "Repo 2",
      year: 2024
    },
    {
      name: "Kurtlar Vadisi",
      url: "https://site-c.test/kv",
      type: "Other",
      pluginId: "pluginC",
      pluginName: "Site C",
      repoName: "Repo 1"
    },
    // Hyphen/space compaction + year drift -> 1 card!
    {
      name: "Spider-Man (2002)",
      url: "https://site-a.test/sm",
      type: "Movie",
      posterUrl: "https://img.test/sm.jpg",
      pluginId: "pluginA",
      pluginName: "Site A",
      repoName: "Repo 1",
      year: 2002
    },
    {
      name: "Spiderman Full HD",
      url: "https://site-b.test/sm",
      type: "Movie",
      pluginId: "pluginB",
      pluginName: "Site B",
      repoName: "Repo 2"
    },
    // Bilingual union-merge regardless of arrival order -> 1 card!
    {
      name: "Esaretin Bedeli",
      url: "https://site-a.test/eb",
      type: "Movie",
      posterUrl: "https://img.test/eb.jpg",
      pluginId: "pluginA",
      pluginName: "Site A",
      repoName: "Repo 1"
    },
    {
      name: "The Shawshank Redemption",
      url: "https://site-b.test/sr",
      type: "Movie",
      pluginId: "pluginB",
      pluginName: "Site B",
      repoName: "Repo 2"
    },
    {
      name: "Esaretin Bedeli / The Shawshank Redemption",
      url: "https://site-c.test/ebsr",
      type: "Movie",
      pluginId: "pluginC",
      pluginName: "Site C",
      repoName: "Repo 3"
    },
    // Sequels must stay distinct!
    {
      name: "Avatar",
      url: "https://site-a.test/av1",
      type: "Movie",
      pluginId: "pluginA",
      pluginName: "Site A",
      repoName: "Repo 1"
    },
    {
      name: "Avatar 2",
      url: "https://site-a.test/av2",
      type: "Movie",
      pluginId: "pluginA",
      pluginName: "Site A",
      repoName: "Repo 1"
    },
    // Distinct Live channel with same title stays separate from VOD
    {
      name: "Kurtlar Vadisi",
      url: "https://live.test/kv",
      type: "Live",
      pluginId: "pluginLive",
      pluginName: "Live TV",
      repoName: "Repo Live"
    }
  ];

  const hasPoster = it => Boolean(it.posterUrl);
  const score = () => 100;
  const merged = buildUnifiedSearchList(items, score, hasPoster, { includeLive: true });
  assert.equal(merged.length, 7);

  const kvSeries = merged.find(
    it => it.type === "TvSeries" && normalizeTitleKey(it.name) === "kurtlar vadisi"
  );
  const kvMovie = merged.find(
    it => it.type === "Movie" && normalizeTitleKey(it.name) === "kurtlar vadisi"
  );
  assert.ok(kvSeries);
  assert.ok(kvMovie);
  assert.equal(kvSeries.altSources?.length, 1);
  assert.equal(kvSeries.altSources?.[0]?.pluginId, "pluginC");
  assert.equal(kvMovie.altSources?.length ?? 0, 0);

  const sm = merged.find(it => it.name.toLowerCase().includes("spider"));
  assert.ok(sm);
  assert.equal(sm.altSources?.length, 1);

  const eb = merged.find(it => it.name.includes("Esaretin Bedeli") || it.name.includes("Shawshank"));
  assert.ok(eb);
  assert.equal(eb.name, "Esaretin Bedeli");
  assert.equal(eb.altSources?.length, 2);

  // Late-arriving alias duplicate attaches to existing card without reordering
  const mergeIndex = createUnifiedMergeIndex();
  rebuildUnifiedMergeIndex(merged, mergeIndex);
  const ebIdxBefore = merged.indexOf(eb);
  const ebPrimaryBefore = `${eb.pluginId}@@${eb.url}`;

  const updated = appendNewUnifiedItems(
    merged,
    [
      {
        name: "Shawshank Redemption 1080p Altyazılı",
        url: "https://site-d.test/sr",
        type: "Movie",
        pluginId: "pluginD",
        pluginName: "Site D",
        repoName: "Repo 4"
      },
      {
        name: "İnterstellar",
        url: "https://site-d.test/interstellar",
        type: "Movie",
        pluginId: "pluginD",
        pluginName: "Site D",
        repoName: "Repo 4",
        year: 2014
      }
    ],
    score,
    hasPoster,
    { includeLive: true, mergeIndex }
  );

  assert.equal(updated.length, 8);
  assert.equal(`${updated[ebIdxBefore].pluginId}@@${updated[ebIdxBefore].url}`, ebPrimaryBefore);
  assert.equal(updated[ebIdxBefore].altSources?.length, 3);
  assert.equal(updated[7].name, "İnterstellar");
});

test("caches probeStreamReachable working and dead verdicts to skip repeat probes", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async url => {
    calls += 1;
    if (String(url).includes("dead-cache")) {
      return new Response("not found", { status: 404 });
    }
    return new Response("#EXTM3U\n", {
      status: 200,
      headers: { "content-type": "application/vnd.apple.mpegurl" }
    });
  };
  try {
    const okUrl = "https://cache-test.example/ok-stream.m3u8";
    const deadUrl = "https://cache-test.example/dead-cache.m3u8";
    assert.equal(await probeStreamReachable(okUrl, undefined, 500, false), "working");
    assert.equal(await probeStreamReachable(okUrl, undefined, 500, false), "working");
    assert.equal(await probeStreamReachable(deadUrl, undefined, 500, false), "dead");
    assert.equal(await probeStreamReachable(deadUrl, undefined, 500, false), "dead");
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("classifies 403 as blocked and 400/405/5xx as unknown instead of false dead, and honors skipCache", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  let recovered = false;
  globalThis.fetch = async url => {
    calls += 1;
    const s = String(url);
    if (s.includes("forbidden-cdn")) return new Response("forbidden", { status: 403 });
    if (s.includes("no-range-400")) return new Response("bad range", { status: 400 });
    if (s.includes("method-405")) return new Response("method not allowed", { status: 405 });
    if (s.includes("gateway-502")) return new Response("bad gateway", { status: 502 });
    if (s.includes("gone-410")) return new Response("gone", { status: 410 });
    if (s.includes("recover-url")) {
      return recovered
        ? new Response("#EXTM3U\n", {
            status: 200,
            headers: { "content-type": "application/vnd.apple.mpegurl" }
          })
        : new Response("not found", { status: 404 });
    }
    return new Response("not found", { status: 404 });
  };
  try {
    clearStreamProbeCache();
    assert.equal(await probeStreamReachable("https://probe.example/forbidden-cdn.m3u8", undefined, 500, false), "blocked");
    assert.equal(await probeStreamReachable("https://probe.example/no-range-400.m3u8", undefined, 500, false), "unknown");
    assert.equal(await probeStreamReachable("https://probe.example/method-405.m3u8", undefined, 500, false), "unknown");
    assert.equal(await probeStreamReachable("https://probe.example/gateway-502.m3u8", undefined, 500, false), "unknown");
    assert.equal(await probeStreamReachable("https://probe.example/gone-410.m3u8", undefined, 500, false), "dead");

    const recUrl = "https://probe.example/recover-url.m3u8";
    assert.equal(await probeStreamReachable(recUrl, undefined, 500, false), "dead");
    const callsBeforeRetry = calls;
    recovered = true;
    // Cached dead without skipCache
    assert.equal(await probeStreamReachable(recUrl, undefined, 500, false), "dead");
    assert.equal(calls, callsBeforeRetry);
    // skipCache re-checks and picks up working stream immediately
    assert.equal(await probeStreamReachable(recUrl, undefined, 500, false, true), "working");
    assert.equal(calls, callsBeforeRetry + 1);
  } finally {
    globalThis.fetch = originalFetch;
    clearStreamProbeCache();
  }
});

test("detects short promo/paywall labels, complete short VOD HLS manifests, and runtime clip durations", async () => {
  assert.equal(isLikelyPromoSourceLabel({ name: "Fragman 1080p", url: "https://cdn.example/v.m3u8" }), true);
  assert.equal(isLikelyPromoSourceLabel({ name: "TANITIM / ÜYELİK", url: "https://cdn.example/v.m3u8" }), true);
  assert.equal(isLikelyPromoSourceLabel({ serverName: "Paywall Uyarı", url: "https://cdn.example/v.m3u8" }), true);
  assert.equal(isLikelyPromoSourceLabel({ name: "Türkçe Dublaj 1080p", url: "https://cdn.example/movie.m3u8" }), false);

  const shortVodPlaylist = [
    "#EXTM3U",
    "#EXT-X-VERSION:3",
    "#EXT-X-TARGETDURATION:10",
    "#EXTINF:10.0,",
    "seg1.ts",
    "#EXTINF:10.0,",
    "seg2.ts",
    "#EXTINF:10.0,",
    "seg3.ts",
    "#EXT-X-ENDLIST"
  ].join("\n");
  assert.equal(parseShortHlsVodDurationSec(shortVodPlaylist), 30);

  const masterPlaylist = [
    "#EXTM3U",
    "#EXT-X-STREAM-INF:BANDWIDTH=3000000,RESOLUTION=1920x1080",
    "1080p.m3u8"
  ].join("\n");
  assert.equal(parseShortHlsVodDurationSec(masterPlaylist), null);

  const liveOrIncompletePlaylist = [
    "#EXTM3U",
    "#EXTINF:10.0,",
    "seg1.ts",
    "#EXTINF:10.0,",
    "seg2.ts"
  ].join("\n");
  assert.equal(parseShortHlsVodDurationSec(liveOrIncompletePlaylist), null);

  // Landscape movies <= 45s and non-portrait episodes <= 25s (when alternatives exist) are flagged
  assert.equal(isLikelyPromoClipDuration(30, false), true);
  assert.equal(isLikelyPromoClipDuration(20, true), true);
  // Short drama / vertical shorts episodes (35s–110s) and portrait videos must NOT be skipped
  assert.equal(isLikelyPromoClipDuration(45, true), false);
  assert.equal(isLikelyPromoClipDuration(30, true, { isPortrait: true }), false);
  assert.equal(isLikelyPromoClipDuration(20, false, { isPortrait: true }), false);
  assert.equal(isLikelyPromoClipDuration(30, true, { title: "Reels Mini Dizi - Bölüm 1" }), false);
  assert.equal(isLikelyPromoClipDuration(25, false, { isSingleSource: true }), false);
  // Explicit promo/paywall labels up to 180s are still flagged
  assert.equal(
    isLikelyPromoClipDuration(120, true, { hasExplicitPromoLabel: true }),
    true
  );
  assert.equal(isLikelyPromoClipDuration(150, false), false);
  assert.equal(isLikelyPromoClipDuration(150, true), false);
  assert.equal(isLikelyPromoClipDuration(2400, true), false);
  assert.equal(isLikelyPromoClipDuration(0, false), false);

  const ranked = rankSourcesForPlayback([
    { url: "https://cdn.example/promo.m3u8", isM3u8: true, quality: "1080p", name: "TANITIM Fragman" },
    { url: "https://cdn.example/full.mp4", quality: "720p", name: "Ana Kaynak" }
  ]);
  assert.equal(ranked[0].url, "https://cdn.example/full.mp4");
  assert.equal(ranked[1].url, "https://cdn.example/promo.m3u8");

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async url => {
    const s = String(url);
    if (s.includes("fake-paywall-30s")) {
      return new Response(shortVodPlaylist, {
        status: 200,
        headers: { "content-type": "application/vnd.apple.mpegurl" }
      });
    }
    return new Response(masterPlaylist, {
      status: 200,
      headers: { "content-type": "application/vnd.apple.mpegurl" }
    });
  };
  try {
    clearStreamProbeCache();
    // Short complete VOD HLS playlists (e.g. vertical shorts/dramas) are no longer killed during HTTP probe
    assert.equal(
      await probeStreamReachable("https://promo.example/fake-paywall-30s.m3u8", undefined, 500, false),
      "working"
    );
    assert.equal(
      await probeStreamReachable("https://promo.example/real-master.m3u8", undefined, 500, false),
      "working"
    );
    assert.equal(
      await probeStreamReachable("https://promo.example/fake-paywall-30s.m3u8", undefined, 500, true, true),
      "working"
    );
  } finally {
    globalThis.fetch = originalFetch;
    clearStreamProbeCache();
  }
});

test("parses default-repos.json and Nuvio/Stremio manifests and executes Nuvio getStreams scrapers", async () => {
  const fs = await import("node:fs");
  const defaultReposRaw = JSON.parse(
    fs.readFileSync(new URL("../default-repos.json", import.meta.url), "utf8")
  );
  const parsedDefaults = parseDefaultReposList(defaultReposRaw);
  assert.deepEqual(parsedDefaults, [
    "https://raw.githubusercontent.com/Wiojelt/WioLand/builds/repo.json",
    "https://repo.bigbullapp.com/repo.json"
  ]);
  assert.deepEqual(
    parseDefaultReposList(["https://github.com/u/r/blob/main/repo.json", "invalid", "https://raw.githubusercontent.com/u/r/main/repo.json"]),
    ["https://raw.githubusercontent.com/u/r/main/repo.json"]
  );

  const nuvioManifest = {
    name: "Turkish Nuvio",
    description: "TR Nuvio scrapers",
    scrapers: [
      {
        id: "tr-demo",
        name: "TR Demo",
        filename: "providers/tr-demo.js",
        supportedTypes: ["movie", "tv"],
        contentLanguage: "tr",
        version: "1.2",
        enabled: true
      }
    ]
  };
  assert.equal(isNuvioManifest(nuvioManifest), true);
  assert.equal(isStremioAddonManifest(nuvioManifest), false);
  const nuvioRepo = parseNuvioManifest(
    nuvioManifest,
    "https://raw.githubusercontent.com/example/turkish-nuvio/main/manifest.json"
  );
  assert.ok(nuvioRepo);
  assert.equal(nuvioRepo.name, "Turkish Nuvio");
  assert.equal(nuvioRepo.plugins.length, 1);
  assert.equal(nuvioRepo.plugins[0].runtimeType, "js-provider");
  assert.equal(
    nuvioRepo.plugins[0].url,
    "https://raw.githubusercontent.com/example/turkish-nuvio/main/providers/tr-demo.js"
  );
  assert.deepEqual(nuvioRepo.plugins[0].tvTypes, ["Movie", "TvSeries"]);

  // compileJsProvider must reject raw Nuvio repo manifest & empty unrelated JSON objects
  assert.throws(() => compileJsProvider(JSON.stringify(nuvioManifest), "Nuvio"));
  assert.throws(() => compileJsProvider(JSON.stringify({ hello: "world" }), "Empty"));

  // Nuvio single-file scraper exporting getStreams()
  const nuvioScript = `
    module.exports = {
      name: "Nuvio Test",
      lang: "tr",
      async getStreams(tmdbId, mediaType, season, episode) {
        return [{
          name: "1080p",
          title: "Türkçe " + mediaType + " " + tmdbId + (season ? " S" + season + "E" + episode : ""),
          url: "https://cdn.example/nuvio-stream.m3u8",
          quality: "1080p",
          provider: "TestCDN",
          type: "m3u8"
        }];
      }
    };
  `;
  const bridge = createCloudStreamBridge();
  const compiledNuvio = compileJsProvider(nuvioScript, "Fallback");
  assert.equal(compiledNuvio.name, "Nuvio Test");
  const links = await compiledNuvio.loadLinks(
    JSON.stringify({ tmdbId: "603", mediaType: "movie" }),
    bridge
  );
  assert.equal(links.length, 1);
  assert.equal(links[0].url, "https://cdn.example/nuvio-stream.m3u8");
  assert.equal(links[0].isM3u8, true);

  // Stremio addon manifest detection + compilation
  const stremioManifest = {
    id: "com.example.addon",
    name: "Test Stremio Addon",
    resources: ["catalog", "meta", "stream"],
    types: ["movie", "series"],
    catalogs: [{ type: "movie", id: "top", name: "Popüler" }]
  };
  assert.equal(isStremioAddonManifest(stremioManifest), true);
  const compiledStremio = compileJsProvider(
    JSON.stringify(stremioManifest),
    "Fallback",
    "https://addon.example/manifest.json"
  );
  assert.equal(compiledStremio.name, "Test Stremio Addon");
});

test("builds expanded Netflix-style curated showcase with Top 10, wide releases, featured carousel, and genre rows", () => {
  const curYear = new Date().getFullYear();
  const makeMovie = (id, name, year, rating, genres) => ({
    id,
    name,
    year: String(year),
    imdbRating: rating,
    poster: `https://img/${id}.jpg`,
    background: `https://img/${id}-bg.jpg`,
    genres
  });
  const makeSeries = (id, name, year, rating, genres) => ({
    id,
    name,
    year: `${year}–`,
    imdbRating: rating,
    poster: `https://img/${id}.jpg`,
    background: `https://img/${id}-bg.jpg`,
    genres
  });

  const movies = [
    makeMovie("m1", "Galactic Horizon", curYear, "8.6", ["Sci-Fi", "Action"]),
    makeMovie("m2", "Iron Strike", curYear, "7.9", ["Action", "Adventure"]),
    makeMovie("m3", "Shadow Trial", curYear - 1, "8.4", ["Crime", "Drama"]),
    makeMovie("m4", "Cosmic Pulse", curYear - 1, "8.1", ["Sci-Fi", "Thriller"]),
    makeMovie("m5", "Dark Verdict", curYear - 2, "8.3", ["Crime", "Drama"]),
    makeMovie("m6", "Fast Frontier", curYear, "7.8", ["Action", "Sci-Fi"])
  ];
  const series = [
    makeSeries("s1", "City of Ash", curYear, "8.8", ["Crime", "Drama"]),
    makeSeries("s2", "Starward", curYear, "8.5", ["Sci-Fi", "Action"]),
    makeSeries("s3", "Zero Hour", curYear - 1, "8.2", ["Thriller", "Action"]),
    makeSeries("s4", "Harbor Lies", curYear - 1, "8.0", ["Crime", "Drama"]),
    makeSeries("s5", "Neon Echo", curYear - 2, "8.4", ["Sci-Fi", "Drama"]),
    makeSeries("s6", "Night Watch", curYear, "7.7", ["Action", "Thriller"])
  ];

  const payload = buildCuratedPayloadFromMetas(movies, series, [], []);
  assert.ok(Array.isArray(payload.featuredItems));
  assert.ok(payload.featuredItems.length >= 4 && payload.featuredItems.length <= 6);

  const top10 = payload.sections.find(s => s.id === "curated-top10");
  assert.ok(top10);
  assert.equal(top10.layout, "top10");
  assert.ok(top10.items.length >= 6 && top10.items.length <= 10);

  const wide = payload.sections.find(s => s.id === "curated-new-releases");
  assert.ok(wide);
  assert.equal(wide.layout, "wide");
  assert.ok(wide.items.length >= 4);

  assert.ok(payload.sections.some(s => s.name.includes("Aksiyon")));
  assert.ok(payload.sections.some(s => s.name.includes("Bilim Kurgu")));
  assert.ok(payload.sections.some(s => s.name.includes("Suç")));
});

test("classifies streaming platforms, fresh releases, Turkish regional, and genres cleanly without sports/live leaks", () => {
  assert.deepEqual(classifyShowcaseSectionKeys("Netflix Dizileri", "WioSinema"), ["platform-netflix"]);
  assert.deepEqual(classifyShowcaseSectionKeys("Tabii Orijinal", "RecTV"), ["platform-tabii"]);
  assert.deepEqual(classifyShowcaseSectionKeys("Tabi Dizileri", "RecTV"), ["platform-tabii"]);
  assert.deepEqual(classifyShowcaseSectionKeys("Exxen İçerikleri", "DiziBox"), ["platform-exxen"]);
  assert.deepEqual(classifyShowcaseSectionKeys("Exxen Spor Canlı", "WioSpor"), []);
  assert.deepEqual(classifyShowcaseSectionKeys("BluTV & HBO Max", "SiteA"), ["platform-blutv"]);
  assert.deepEqual(classifyShowcaseSectionKeys("Max", "SiteA"), ["platform-blutv"]);
  assert.deepEqual(classifyShowcaseSectionKeys("Mad Max Koleksiyonu", "SiteA"), []);
  assert.deepEqual(classifyShowcaseSectionKeys("Gain", "SiteA"), ["platform-gain"]);
  assert.deepEqual(classifyShowcaseSectionKeys("Disney+ Filmleri", "SiteA"), ["platform-disney"]);
  assert.deepEqual(classifyShowcaseSectionKeys("Prime Video", "SiteA"), ["platform-prime"]);
  assert.deepEqual(classifyShowcaseSectionKeys("Apple TV+ Dizileri", "SiteA"), ["platform-apple"]);
  assert.deepEqual(classifyShowcaseSectionKeys("Son Eklenenler", "Tabii"), ["platform-tabii", "source-new-releases"]);
  assert.deepEqual(classifyShowcaseSectionKeys("Yerli Diziler", "SiteA"), ["source-turkish"]);
  assert.deepEqual(classifyShowcaseSectionKeys("Kore Dizileri", "SiteA"), ["genre-asian"]);
  assert.deepEqual(classifyShowcaseSectionKeys("Canlı TV Kanalları", "WioLive"), []);
});

test("aggregates live plugin sections into deduplicated platform/new/genre showcase rows and chips", () => {
  const rawSections = [
    {
      pluginId: "p1",
      pluginName: "WioSinema",
      repoName: "Repo1",
      sectionName: "Netflix Dizileri",
      items: [
        { name: "Wednesday", url: "https://p1/wed", type: "TvSeries", posterUrl: "https://img/w1.jpg", pluginId: "p1", pluginName: "WioSinema", repoName: "Repo1" },
        { name: "Dark", url: "https://p1/dark", type: "TvSeries", posterUrl: "https://img/d1.jpg", pluginId: "p1", pluginName: "WioSinema", repoName: "Repo1" }
      ]
    },
    {
      pluginId: "p2",
      pluginName: "DiziBox",
      repoName: "Repo2",
      sectionName: "Netflix Filmleri",
      items: [
        { name: "Wednesday (2022) Türkçe Dublaj", url: "https://p2/wed", type: "TvSeries", pluginId: "p2", pluginName: "DiziBox", repoName: "Repo2" },
        { name: "Extraction 2", url: "https://p2/ext2", type: "Other", posterUrl: "https://img/e2.jpg", pluginId: "p2", pluginName: "DiziBox", repoName: "Repo2" }
      ]
    },
    {
      pluginId: "p3",
      pluginName: "RecTV",
      repoName: "Repo1",
      sectionName: "Yeni Eklenenler",
      items: [
        { name: "Gassal", url: "https://p3/gassal", type: "TvSeries", posterUrl: "https://img/g.jpg", pluginId: "p3", pluginName: "RecTV", repoName: "Repo1" },
        { name: "Kızıl Goncalar", url: "https://p3/kg", type: "TvSeries", posterUrl: "https://img/kg.jpg", pluginId: "p3", pluginName: "RecTV", repoName: "Repo1" },
        { name: "Canlı Maç", url: "https://p3/live", type: "Live", pluginId: "p3", pluginName: "RecTV", repoName: "Repo1" }
      ]
    },
    {
      pluginId: "p4",
      pluginName: "Tabii",
      repoName: "Repo1",
      sectionName: "Anasayfa",
      items: [
        { name: "Gassal", url: "https://p4/gassal", type: "TvSeries", posterUrl: "https://img/g2.jpg", pluginId: "p4", pluginName: "Tabii", repoName: "Repo1" },
        { name: "Mehmed Fetihler Sultanı", url: "https://p4/mehmed", type: "TvSeries", posterUrl: "https://img/m.jpg", pluginId: "p4", pluginName: "Tabii", repoName: "Repo1" }
      ]
    },
    {
      pluginId: "p5",
      pluginName: "WioSpor",
      repoName: "Repo1",
      sectionName: "Canlı TV",
      items: [
        { name: "TRT 1 HD", url: "https://p5/trt1", type: "Live", pluginId: "p5", pluginName: "WioSpor", repoName: "Repo1" }
      ]
    },
    {
      pluginId: "p1",
      pluginName: "WioSinema",
      repoName: "Repo1",
      sectionName: "Marvel Evreni",
      items: [
        { name: "Avengers Endgame", url: "https://p1/a1", type: "Movie", posterUrl: "https://img/a1.jpg", pluginId: "p1", pluginName: "WioSinema", repoName: "Repo1" },
        { name: "Iron Man", url: "https://p1/a2", type: "Movie", posterUrl: "https://img/a2.jpg", pluginId: "p1", pluginName: "WioSinema", repoName: "Repo1" },
        { name: "Thor Ragnarok", url: "https://p1/a3", type: "Movie", posterUrl: "https://img/a3.jpg", pluginId: "p1", pluginName: "WioSinema", repoName: "Repo1" }
      ]
    }
  ];

  const hasPoster = it => Boolean(it.posterUrl);
  const allRows = buildSourceShowcaseRows(rawSections, hasPoster, { typeFilter: "all" });

  const netflixRow = allRows.find(r => r.bucketKey === "platform-netflix");
  assert.ok(netflixRow);
  assert.equal(netflixRow.subtitle, "Kaynaklarda mevcut • 2 eklenti");
  assert.equal(netflixRow.items.length, 3); // Wednesday deduped into 1 card
  const wed = netflixRow.items.find(it => it.name.includes("Wednesday"));
  assert.equal(wed?.altSources?.length, 1);

  const tabiiRow = allRows.find(r => r.bucketKey === "platform-tabii");
  assert.ok(tabiiRow);
  assert.equal(tabiiRow.items.length, 2);

  const freshRow = allRows.find(r => r.bucketKey === "source-new-releases");
  assert.ok(freshRow);
  assert.equal(freshRow.layout, "wide");
  assert.equal(freshRow.items.length, 2); // Live item excluded

  assert.ok(allRows.some(r => r.name === "Marvel Evreni"));
  assert.equal(allRows.some(r => r.name === "Canlı TV"), false);

  // Movie filter keeps "Other" item inside "Netflix Filmleri"
  const movieRows = buildSourceShowcaseRows(rawSections, hasPoster, { typeFilter: "movie" });
  const netflixMovies = movieRows.find(r => r.bucketKey === "platform-netflix");
  assert.equal(netflixMovies, undefined); // only 1 movie left (< 2 min)
  assert.ok(movieRows.some(r => r.name === "Marvel Evreni"));

  const chips = buildShowcasePlatformChips(allRows);
  assert.equal(chips[0].key, "all");
  assert.ok(chips.some(c => c.key === "source-new-releases" && c.label === "Yeni Çıkanlar"));
  assert.ok(chips.some(c => c.key === "platform-netflix" && c.label === "Netflix" && c.count === 3));
  assert.ok(chips.some(c => c.key === "platform-tabii" && c.label === "Tabii" && c.count === 2));

  // Merge places live playable items ahead of curated picks and drops duplicates
  const mergedGenre = mergeShowcaseAndCuratedItems(
    [{ name: "The Dark Knight", url: "https://p1/dk", type: "Movie", pluginId: "p1" }],
    [
      { name: "Dark Knight", url: "Movie-tt0468569", type: "Movie", pluginId: "__curated__" },
      { name: "Inception", url: "Movie-tt1375666", type: "Movie", pluginId: "__curated__" }
    ]
  );
  assert.equal(mergedGenre.length, 2);
  assert.equal(mergedGenre[0].pluginId, "p1");
  assert.equal(mergedGenre[1].name, "Inception");
});

test("builds Romance and History/War/Biography rows in curated catalog", () => {
  const curYear = new Date().getFullYear();
  const movies = [
    { id: "r1", name: "Love One", year: String(curYear), imdbRating: "7.8", poster: "https://img/r1.jpg", genres: ["Romance", "Drama"] },
    { id: "r2", name: "Love Two", year: String(curYear), imdbRating: "7.5", poster: "https://img/r2.jpg", genres: ["Romance"] },
    { id: "r3", name: "Love Three", year: String(curYear), imdbRating: "7.4", poster: "https://img/r3.jpg", genres: ["Romance", "Comedy"] },
    { id: "h1", name: "Empire One", year: String(curYear), imdbRating: "8.2", poster: "https://img/h1.jpg", genres: ["History", "War"] },
    { id: "h2", name: "Empire Two", year: String(curYear), imdbRating: "8.0", poster: "https://img/h2.jpg", genres: ["Biography", "Drama"] },
    { id: "h3", name: "Empire Three", year: String(curYear), imdbRating: "7.9", poster: "https://img/h3.jpg", genres: ["War"] }
  ];
  const payload = buildCuratedPayloadFromMetas(movies, [], [], []);
  assert.ok(payload.sections.some(s => s.id === "curated-romance" && s.name === "Romantik"));
  assert.ok(payload.sections.some(s => s.id === "curated-history" && s.name.includes("Tarih")));
});

test("resolves JustWatch image templates, matches TR providers cleanly, and maps movie/show nodes", () => {
  assert.equal(
    resolveJustWatchImageUrl("/poster/330524424/{profile}/prens.{format}", "poster"),
    "https://images.justwatch.com/poster/330524424/s592/prens.jpg"
  );
  assert.equal(
    resolveJustWatchImageUrl("/backdrop/9911/{profile}/dune.{format}", "backdrop"),
    "https://images.justwatch.com/backdrop/9911/s1440/dune.jpg"
  );
  assert.equal(resolveJustWatchImageUrl("http://images.justwatch.com/poster/1/s332/a.jpg", "poster"), "https://images.justwatch.com/poster/1/s592/a.jpg");

  const codeMap = matchJustWatchProviderCodes([
    { short_name: "nfx", clear_name: "Netflix", technical_name: "netflix" },
    { short_name: "prv", clear_name: "Amazon Prime Video", technical_name: "amazonprimevideo" },
    { short_name: "dnp", clear_name: "Disney Plus", technical_name: "disneyplus" },
    { short_name: "mxx", clear_name: "HBO Max", technical_name: "hbomax" },
    { short_name: "exn", clear_name: "Exxen", technical_name: "exxen" },
    { short_name: "mbi_ch", clear_name: "MUBI Amazon Channel", technical_name: "mubiamazonchannel" },
    { short_name: "mbi", clear_name: "MUBI", technical_name: "mubi" },
    { short_name: "itu", clear_name: "Apple TV Store", technical_name: "itunes" },
    { short_name: "atp", clear_name: "Apple TV+", technical_name: "appletvplus" },
    { short_name: "phu", clear_name: "puhutv", technical_name: "puhutv" },
    { short_name: "tod", clear_name: "TOD TV", technical_name: "todtv" }
  ]);
  assert.equal(codeMap.get("platform-netflix"), "nfx");
  assert.equal(codeMap.get("platform-prime"), "prv");
  assert.equal(codeMap.get("platform-disney"), "dnp");
  assert.equal(codeMap.get("platform-blutv"), "mxx");
  assert.equal(codeMap.get("platform-exxen"), "exn");
  assert.equal(codeMap.get("platform-mubi"), "mbi");
  assert.equal(codeMap.get("platform-apple"), "atp");
  assert.equal(codeMap.get("platform-puhutv"), "phu");
  assert.equal(codeMap.get("platform-tod"), "tod");

  const mapped = mapJustWatchNodeToItem(
    {
      id: "ts42",
      objectType: "SHOW",
      content: {
        title: "Prens",
        originalTitle: "Prens",
        originalReleaseYear: 2023,
        shortDescription: "Komedi dizisi",
        scoring: { imdbScore: 8.3 },
        externalIds: { imdbId: "tt27920990" },
        posterUrl: "/poster/330524424/{profile}/prens.{format}",
        backdrops: [{ backdropUrl: "/backdrop/12/{profile}/prens.{format}" }]
      }
    },
    "platform-blutv"
  );
  assert.ok(mapped);
  assert.equal(mapped.id, "TvSeries-tt27920990");
  assert.equal(mapped.rawId, "tt27920990");
  assert.equal(mapped.type, "TvSeries");
  assert.equal(mapped.rating, "8.3");
  assert.equal(mapped.originalTitle, undefined);
  assert.equal(mapped.backgroundPosterUrl, "https://images.justwatch.com/backdrop/12/s1440/prens.jpg");
});

test("fetchPlatformCatalog loads all four JustWatch TR shelves with lean GraphQL fallback and handles unavailable platforms", async () => {
  const originalFetch = globalThis.fetch;
  let graphqlFallbackUsed = false;
  globalThis.fetch = async (url, init) => {
    const s = String(url);
    if (s.includes("/content/providers/locale/tr_TR")) {
      return new Response(
        JSON.stringify([
          { short_name: "nfx", clear_name: "Netflix", technical_name: "netflix" },
          { short_name: "exn", clear_name: "Exxen", technical_name: "exxen" }
        ]),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (s.includes("v3-cinemeta.strem.io") || s.includes("api.tvmaze.com") || s.includes("www.justwatch.com")) {
      return new Response("{}", { status: 404 });
    }
    const body = JSON.parse(String(init?.body || "{}"));
    if (String(body.query || "").includes("externalIds")) {
      graphqlFallbackUsed = true;
      return new Response(JSON.stringify({ errors: [{ message: "field not found" }], data: null }), {
        status: 200,
        headers: { "content-type": "application/json" }
      });
    }
    return new Response(
      JSON.stringify({
        data: {
          popularTitles: {
            edges: [
              {
                node: {
                  id: "tm100",
                  objectType: "MOVIE",
                  content: {
                    title: "Örnek Film",
                    scoring: { imdbScore: 8.5 },
                    posterUrl: "/poster/100/{profile}/ornek.{format}"
                  }
                }
              }
            ]
          }
        }
      }),
      { status: 200, headers: { "content-type": "application/json" } }
    );
  };
  try {
    clearPlatformCatalogCaches();
    const nfx = await fetchPlatformCatalog("platform-netflix");
    assert.equal(nfx.source, "justwatch");
    assert.equal(graphqlFallbackUsed, true);
    assert.equal(nfx.sections.length, 4);
    assert.equal(nfx.sections[0].name, "Netflix · En Popülerler");
    assert.equal(nfx.sections[1].name, "Netflix · En İyi Filmler");
    assert.equal(nfx.sections[2].name, "Netflix · En İyi Diziler");
    assert.equal(nfx.sections[3].layout, "wide");
    assert.equal(nfx.featuredItems[0].name, "Örnek Film");

    // Platform returns unavailable only when all 3 tiers return empty
    const tabii = await fetchPlatformCatalog("platform-tabii");
    assert.equal(tabii.source, "unavailable");
    assert.equal(tabii.sections.length, 0);
  } finally {
    globalThis.fetch = originalFetch;
    clearPlatformCatalogCaches();
  }
});

test("parseJustWatchProviderHtml parses JSON-LD and anchor cards and upgrades poster sizes", () => {
  const html = `
    <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "ItemList",
        "itemListElement": [
          {
            "@type": "ListItem",
            "item": {
              "@type": "Movie",
              "name": "Dune &amp; Beyond",
              "url": "https://www.justwatch.com/tr/film/dune-beyond",
              "image": "https://images.justwatch.com/poster/99/s166/dune.jpg"
            }
          }
        ]
      }
    </script>
    <a href="/tr/dizi/bir-baskadir">
      <img alt="Bir Başkadır" data-src="https://images.justwatch.com/poster/123/s332/bir-baskadir.jpg" />
    </a>
  `;
  const parsed = parseJustWatchProviderHtml(html, "platform-netflix");
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].name, "Dune & Beyond");
  assert.equal(parsed[0].type, "Movie");
  assert.equal(parsed[0].posterUrl, "https://images.justwatch.com/poster/99/s592/dune.jpg");
  assert.equal(parsed[1].name, "Bir Başkadır");
  assert.equal(parsed[1].type, "TvSeries");
  assert.equal(parsed[1].posterUrl, "https://images.justwatch.com/poster/123/s592/bir-baskadir.jpg");
});

test("fetchPlatformCatalog falls back to JustWatch HTML SSR and Cinemeta/TVMaze/local seed hydration", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async url => {
    const s = String(url);
    if (s.includes("/content/providers/locale/tr_TR") || s.includes("apis.justwatch.com/graphql")) {
      return new Response("blocked", { status: 403 });
    }
    if (s.includes("www.justwatch.com/tr/saglayici/disney-plus")) {
      const isSeries = s.endsWith("/tv-dizileri");
      const isMovies = s.endsWith("/filmler");
      if (isMovies) {
        return new Response(
          `<a href="/tr/film/inside-out-2"><img alt="Ters Yüz 2" src="https://images.justwatch.com/poster/55/s276/io2.jpg" /></a>`,
          { status: 200 }
        );
      }
      if (isSeries) {
        return new Response(
          `<a href="/tr/dizi/shogun"><img alt="Shōgun" src="https://images.justwatch.com/poster/66/s332/shogun.jpg" /></a>`,
          { status: 200 }
        );
      }
      return new Response(
        `<a href="/tr/dizi/shogun"><img alt="Shōgun" src="https://images.justwatch.com/poster/66/s332/shogun.jpg" /></a>`,
        { status: 200 }
      );
    }
    if (s.includes("v3-cinemeta.strem.io")) {
      const decoded = decodeURIComponent(s);
      if (decoded.toLowerCase().includes("sahsiyet") || decoded.toLowerCase().includes("şahsiyet")) {
        return new Response(
          JSON.stringify({
            metas: [
              {
                id: "tt7920978",
                imdb_id: "tt7920978",
                name: "Şahsiyet",
                year: "2018",
                imdbRating: "9.0",
                poster: "http://example.com/sahsiyet.jpg",
                background: "http://example.com/sahsiyet-bg.jpg",
                genre: ["Crime", "Drama"]
              }
            ]
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ metas: [] }), { status: 200 });
    }
    if (s.includes("api.tvmaze.com/singlesearch/shows")) {
      const decoded = decodeURIComponent(s).toLowerCase();
      if (decoded.includes("gassal")) {
        return new Response(
          JSON.stringify({
            id: 9001,
            name: "Gassal",
            premiered: "2024-12-21",
            rating: { average: 8.6 },
            summary: "<p>Ölünce beni kim yıkayacak?</p>",
            image: { original: "https://static.tvmaze.com/gassal.jpg" },
            genres: ["Comedy", "Drama"]
          }),
          { status: 200 }
        );
      }
      // Return an unrelated show to verify title mismatch guard rejects it
      return new Response(
        JSON.stringify({
          id: 9999,
          name: "Totally Unrelated American Sitcom",
          image: { original: "https://static.tvmaze.com/wrong.jpg" }
        }),
        { status: 200 }
      );
    }
    return new Response("not found", { status: 404 });
  };

  try {
    clearPlatformCatalogCaches();

    // Tier 2: Disney+ falls back from blocked REST/GraphQL to live JustWatch TR HTML SSR
    const disney = await fetchPlatformCatalog("platform-disney");
    assert.equal(disney.source, "justwatch-html");
    assert.ok(disney.sections.some(sec => sec.items.some(it => it.name === "Shōgun")));
    assert.ok(disney.sections.some(sec => sec.items.some(it => it.name === "Ters Yüz 2")));

    // Tier 3: Tabii hydrates real TVMaze metadata + local plugin poster, rejecting unrelated TVMaze match
    const tabii = await fetchPlatformCatalog("platform-tabii", true, name => {
      if (name === "Siyah Bere") {
        return { posterUrl: "https://plugin.example/siyah-bere.jpg" };
      }
      return undefined;
    });
    assert.equal(tabii.source, "curated-hydrated");
    const tabiiItems = tabii.sections[0]?.items || [];
    const gassal = tabiiItems.find(it => it.name === "Gassal");
    assert.ok(gassal);
    assert.equal(gassal.rating, "8.6");
    assert.equal(gassal.posterUrl, "https://static.tvmaze.com/gassal.jpg");
    assert.equal(gassal.description, "Ölünce beni kim yıkayacak?");
    const siyahBere = tabiiItems.find(it => it.name === "Siyah Bere");
    assert.ok(siyahBere);
    assert.equal(siyahBere.posterUrl, "https://plugin.example/siyah-bere.jpg");
    assert.equal(
      tabiiItems.some(it => it.posterUrl.includes("wrong.jpg")),
      false
    );

    // Tier 3: Gain hydrates via Cinemeta search and upgrades http->https posters
    const gain = await fetchPlatformCatalog("platform-gain", true);
    assert.equal(gain.source, "curated-hydrated");
    const gainItems = gain.sections[0]?.items || [];
    const sahsiyet = gainItems.find(it => it.name === "Şahsiyet");
    assert.ok(sahsiyet);
    assert.equal(sahsiyet.rawId, "tt7920978");
    assert.equal(sahsiyet.posterUrl, "https://example.com/sahsiyet.jpg");
    assert.equal(sahsiyet.backgroundPosterUrl, "https://example.com/sahsiyet-bg.jpg");
    assert.equal(sahsiyet.rating, "9.0");
  } finally {
    globalThis.fetch = originalFetch;
    clearPlatformCatalogCaches();
  }
});

test("matchesFlexibleTitle and buildSearchRootQueries handle Harry Potter 2026 series, Turkish noise, and block sequel mismatches", () => {
  assert.deepEqual(
    buildSearchRootQueries("Harry Potter ve Felsefe Taşı", "Harry Potter and the Philosopher's Stone"),
    ["Harry Potter", "Harry Potter ve Felsefe Taşı"]
  );
  assert.deepEqual(
    buildSearchRootQueries("Çekiç ve Gül: Bir Behzat Ç. Hikayesi", "Behzat Ç."),
    ["Çekiç ve Gül", "Behzat Ç."]
  );

  // 2026 Harry Potter HBO Max TV series matches bare & noisy Turkish plugin titles
  assert.equal(
    matchesFlexibleTitle(
      ["Harry Potter ve Felsefe Taşı", "Harry Potter and the Philosopher's Stone"],
      "Harry Potter (2026) Türkçe Altyazılı İzle",
      { targetType: "TvSeries", targetYear: 2026, candYear: 2026 }
    ),
    true
  );
  assert.equal(
    matchesFlexibleTitle(
      ["Harry Potter ve Felsefe Taşı", "Harry Potter and the Philosopher's Stone"],
      "Harry Potter",
      { targetType: "TvSeries", targetYear: 2026 }
    ),
    true
  );

  // Bilingual exact Dune matches vs sequel rejection
  assert.equal(
    matchesFlexibleTitle(
      ["Dune: Part Two", "Dune: Çöl Gezegeni – Bölüm İki"],
      "Dune: Çöl Gezegeni - Bölüm İki (2024) 1080p",
      { targetType: "Movie", targetYear: 2024, candYear: 2024 }
    ),
    true
  );
  assert.equal(
    matchesFlexibleTitle(
      ["Dune"],
      "Dune: Part Two",
      { targetType: "Movie", targetYear: 2021, candYear: 2024 }
    ),
    false
  );
  assert.equal(
    matchesFlexibleTitle(
      ["Iron Man"],
      "Iron Man 2",
      { targetType: "Movie", targetYear: 2008 }
    ),
    false
  );

  // Different Harry Potter movies must not collide
  assert.equal(
    matchesFlexibleTitle(
      ["Harry Potter and the Goblet of Fire", "Harry Potter ve Ateş Kadehi"],
      "Harry Potter and the Philosopher's Stone",
      { targetType: "Movie", targetYear: 2005, candYear: 2001 }
    ),
    false
  );
  assert.equal(
    matchesFlexibleTitle(
      ["Harry Potter and the Goblet of Fire", "Harry Potter ve Ateş Kadehi"],
      "Harry Potter",
      { targetType: "Movie", targetYear: 2005 }
    ),
    false
  );

  // Word boundary safety
  assert.equal(
    matchesFlexibleTitle(["Prens"], "Prenses", { targetType: "TvSeries", targetYear: 2023 }),
    false
  );
});

test("getPlatformSeedItems and buildPlatformSeedSections return instant Turkish originals and 2026 HBO Max series without network", () => {
  const tabiiItems = getPlatformSeedItems("platform-tabii");
  assert.ok(tabiiItems.length >= 20);
  assert.ok(tabiiItems.some(it => it.name === "Gassal" && it.type === "TvSeries"));
  assert.ok(tabiiItems.some(it => it.name === "Çırak" && it.type === "TvSeries"));
  assert.ok(tabiiItems.some(it => it.name === "Marnalı" && it.type === "TvSeries"));
  assert.ok(tabiiItems.some(it => it.name === "Siyah Bere" && it.type === "TvSeries"));
  assert.ok(tabiiItems.every(it => it.posterUrl === ""));

  const tabiiSections = buildPlatformSeedSections("platform-tabii");
  assert.equal(tabiiSections.length, 4);
  assert.equal(tabiiSections[0].name, "Tabii · En Popülerler");
  assert.equal(tabiiSections[3].layout, "wide");

  const hboItems = getPlatformSeedItems("platform-blutv");
  assert.ok(
    hboItems.some(
      it => it.name === "Harry Potter ve Felsefe Taşı" && it.type === "TvSeries" && it.year === 2026
    )
  );
});

test("strict Harry Potter series/movie separation rejects spinoffs, movie packs, wrong subtitles, and >=3yr drift", () => {
  assert.equal(extractYearFromTitle("Harry Potter ve Felsefe Taşı (2001)"), 2001);
  assert.equal(extractYearFromTitle("Harry Potter [2026] Türkçe Altyazılı"), 2026);
  assert.equal(extractYearFromTitle("Harry Potter 2026"), 2026);
  assert.equal(extractYearFromTitle("Harry Potter"), undefined);

  assert.equal(isLikelyMovieCollectionTitle("Harry Potter Tüm Filmler"), true);
  assert.equal(isLikelyMovieCollectionTitle("Harry Potter Koleksiyonu"), true);
  assert.equal(isLikelyMovieCollectionTitle("Harry Potter Box Set"), true);
  assert.equal(isLikelyMovieCollectionTitle("Harry Potter ve Felsefe Taşı"), false);

  const hpSeriesTargets = [
    "Harry Potter ve Felsefe Taşı",
    "Harry Potter and the Philosopher's Stone"
  ];
  const rejected = [
    "Harry Potter: Wizards of Baking",
    "Harry Potter: Hogwarts Tournament of Houses",
    "Harry Potter 20th Anniversary: Return to Hogwarts",
    "Harry Potter ve Sırlar Odası",
    "Harry Potter ve Ateş Kadehi",
    "Harry Potter Tüm Filmler",
    "Harry Potter Koleksiyonu",
    "Harry Potter ve Felsefe Taşı (2001)",
    "Harry Potter 1 - Felsefe Taşı",
    "Harry Potter: Büyücülerin Pişirme Yarışması"
  ];
  for (const cand of rejected) {
    assert.equal(
      scoreTitleMatchQuality(hpSeriesTargets, cand, {
        targetType: "TvSeries",
        targetYear: 2026
      }),
      0,
      `expected rejection for: ${cand}`
    );
    assert.equal(
      matchesFlexibleTitle(hpSeriesTargets, cand, {
        targetType: "TvSeries",
        targetYear: 2026
      }),
      false,
      `expected matchesFlexibleTitle false for: ${cand}`
    );
  }

  const qExactYear = scoreTitleMatchQuality(
    hpSeriesTargets,
    "Harry Potter ve Felsefe Taşı (2026)",
    { targetType: "TvSeries", targetYear: 2026, candYear: 2026 }
  );
  const qExactNoYear = scoreTitleMatchQuality(
    hpSeriesTargets,
    "Harry Potter ve Felsefe Taşı",
    { targetType: "TvSeries", targetYear: 2026 }
  );
  const qBareYear = scoreTitleMatchQuality(
    hpSeriesTargets,
    "Harry Potter (2026) Türkçe Dublaj",
    { targetType: "TvSeries", targetYear: 2026 }
  );
  const qBareNoYear = scoreTitleMatchQuality(hpSeriesTargets, "Harry Potter", {
    targetType: "TvSeries",
    targetYear: 2026
  });
  assert.equal(qExactYear, 4);
  assert.equal(qExactNoYear, 3);
  assert.equal(qBareYear, 2);
  assert.equal(qBareNoYear, 1);
  assert.ok(qExactYear > qExactNoYear && qExactNoYear > qBareYear && qBareYear > qBareNoYear);
});

test("buildUnifiedSearchList, appendNewUnifiedItems, and mergeShowcaseAndCuratedItems never merge Movie and TvSeries", () => {
  const movie2001 = {
    name: "Harry Potter ve Felsefe Taşı",
    url: "https://site-a.example/movie/hp1",
    type: "Movie",
    year: 2001,
    pluginId: "film-a",
    pluginName: "FilmA",
    posterUrl: "https://img.example/hp-movie.jpg"
  };
  const series2026 = {
    name: "Harry Potter ve Felsefe Taşı",
    url: "https://site-b.example/dizi/hp-2026",
    type: "TvSeries",
    year: 2026,
    pluginId: "dizi-b",
    pluginName: "DiziB",
    posterUrl: "https://img.example/hp-series.jpg"
  };
  const otherAmbiguous = {
    name: "Harry Potter ve Felsefe Taşı",
    url: "https://site-c.example/hp",
    type: "Other",
    pluginId: "other-c",
    pluginName: "OtherC",
    posterUrl: "https://img.example/hp-other.jpg"
  };
  const scoreNeutral = () => 10;
  const hasPoster = it => Boolean(it.posterUrl);

  const built = buildUnifiedSearchList(
    [movie2001, otherAmbiguous, series2026],
    scoreNeutral,
    hasPoster
  );
  assert.equal(built.length, 2);
  const movieCard = built.find(it => it.type === "Movie");
  const seriesCard = built.find(it => it.type === "TvSeries");
  assert.ok(movieCard);
  assert.ok(seriesCard);
  assert.ok(!(movieCard.altSources || []).some(s => s.pluginId === "dizi-b"));
  assert.ok(!(seriesCard.altSources || []).some(s => s.pluginId === "film-a"));

  const mergeIndex = createUnifiedMergeIndex();
  const base = buildUnifiedSearchList([movie2001], scoreNeutral, hasPoster);
  rebuildUnifiedMergeIndex(base, mergeIndex);
  const appended = appendNewUnifiedItems(base, [series2026], scoreNeutral, hasPoster, {
    mergeIndex
  });
  assert.equal(appended.length, 2);
  assert.equal(appended[0].type, "Movie");
  assert.equal(appended[1].type, "TvSeries");
  assert.ok(!(appended[0].altSources || []).some(s => s.pluginId === "dizi-b"));

  const showcase = mergeShowcaseAndCuratedItems(
    [
      movie2001,
      { ...movie2001, name: "Dune", url: "https://site-a.example/dune-2024", year: 2024 },
      { ...movie2001, name: "Dune", url: "https://site-a.example/dune-1984", year: 1984 }
    ],
    [
      series2026,
      { ...movie2001, name: "Dune", url: "https://site-b.example/dune-2025", year: 2025 }
    ],
    20
  );
  assert.equal(showcase.length, 4);
  assert.ok(showcase.some(it => it.name === "Harry Potter ve Felsefe Taşı" && it.type === "Movie"));
  assert.ok(
    showcase.some(it => it.name === "Harry Potter ve Felsefe Taşı" && it.type === "TvSeries")
  );
  assert.equal(showcase.filter(it => it.name === "Dune").length, 2);
});

test("preferredVideoLang strictly filters plugins, sources, and unified search cards while keeping safe fallbacks", () => {
  const trPlugin = { language: "tr", name: "Dizipal" };
  const trInferredPlugin = { language: "", name: "SezonlukDizi" };
  const enTrPlugin = { language: "en,tr", name: "NuvioTR" };
  const enPlugin = { language: "en", name: "StreamHub" };
  const multiPlugin = { language: "multi", name: "Nuvio" };
  const hiPlugin = { language: "hi", name: "HindiFlix" };
  const dePlugin = { language: "de", name: "KinoDE" };

  assert.equal(isExactPreferredPlugin(trPlugin, "tr"), true);
  assert.equal(isExactPreferredPlugin(trInferredPlugin, "tr"), true);
  assert.equal(isExactPreferredPlugin(enTrPlugin, "tr"), true);
  assert.equal(isExactPreferredPlugin(enPlugin, "tr"), false);

  assert.equal(shouldIncludePluginForVideoLang(hiPlugin, "all"), true);
  assert.equal(shouldIncludePluginForVideoLang(hiPlugin, "tr"), false);
  assert.equal(shouldIncludePluginForVideoLang(enPlugin, "tr"), false);
  assert.equal(shouldIncludePluginForVideoLang(trPlugin, "en"), false);
  assert.equal(shouldIncludePluginForVideoLang(dePlugin, "en"), false);
  assert.equal(shouldIncludePluginForVideoLang(trPlugin, "tr"), true);
  assert.equal(shouldIncludePluginForVideoLang(enTrPlugin, "tr"), true);
  assert.equal(shouldIncludePluginForVideoLang(enPlugin, "en"), true);
  assert.equal(shouldIncludePluginForVideoLang(multiPlugin, "tr"), true);

  assert.ok(
    scorePluginVideoLanguage(trPlugin, "tr") > scorePluginVideoLanguage(multiPlugin, "tr") &&
      scorePluginVideoLanguage(multiPlugin, "tr") > scorePluginVideoLanguage(enPlugin, "tr")
  );
  assert.ok(
    scorePluginVideoLanguage(enPlugin, "en") > scorePluginVideoLanguage(multiPlugin, "en") &&
      scorePluginVideoLanguage(multiPlugin, "en") > scorePluginVideoLanguage(trPlugin, "en")
  );

  const sources = [
    {
      url: "https://cdn.example/en-1080.m3u8",
      name: "English Server",
      quality: "1080p",
      isM3u8: true,
      pluginLanguage: "en"
    },
    {
      url: "https://cdn.example/tr-dub-720.m3u8",
      name: "Türkçe Dublaj",
      quality: "720p",
      isM3u8: true,
      pluginLanguage: "tr"
    },
    {
      url: "https://cdn.example/tr-sub-1080.m3u8",
      name: "Türkçe Altyazılı",
      quality: "1080p",
      isM3u8: true,
      pluginLanguage: "tr"
    },
    {
      url: "https://cdn.example/hindi-4k.m3u8",
      name: "Hindi 4K",
      quality: "2160p",
      isM3u8: true,
      pluginLanguage: "hi"
    }
  ];

  assert.equal(isStrictlyWrongVideoLangSource(sources[0], "tr"), true);
  assert.equal(isStrictlyWrongVideoLangSource(sources[1], "tr"), false);
  assert.equal(isStrictlyWrongVideoLangSource(sources[1], "en"), true);
  assert.equal(isStrictlyWrongVideoLangSource(sources[2], "en"), false);

  // Under "tr": English and Hindi sources are dropped when Turkish sources exist
  const rankedTr = rankSourcesForPlayback(sources, "tr");
  assert.equal(rankedTr.length, 2);
  assert.equal(rankedTr[0].url, "https://cdn.example/tr-sub-1080.m3u8");
  assert.equal(rankedTr[1].url, "https://cdn.example/tr-dub-720.m3u8");

  // Equal resolution prefers TR Dub over TR Sub
  const rankedTrEqRes = rankSourcesForPlayback(
    [
      sources[2],
      {
        url: "https://cdn.example/tr-dub-1080.m3u8",
        name: "Türkçe Dublaj",
        quality: "1080p",
        isM3u8: true,
        pluginLanguage: "tr"
      }
    ],
    "tr"
  );
  assert.equal(rankedTrEqRes[0].url, "https://cdn.example/tr-dub-1080.m3u8");

  // Under "en": TR Dub-only and Hindi are dropped when English & TR Sub (original audio) exist
  const rankedEn = rankSourcesForPlayback(sources, "en");
  assert.equal(rankedEn.length, 2);
  assert.equal(rankedEn[0].url, "https://cdn.example/en-1080.m3u8");
  assert.equal(rankedEn[1].url, "https://cdn.example/tr-sub-1080.m3u8");

  // Fallback: if zero Turkish sources exist, keep English source so playback does not break
  const onlyEn = [sources[0]];
  assert.equal(filterSourcesByVideoLang(onlyEn, "tr").length, 1);
  assert.equal(rankSourcesForPlayback([sources[0], sources[3]], "tr").length, 2);

  // Neutral unlabeled stream falls back to pluginLanguage
  assert.ok(
    scoreSourceVideoLanguage({ url: "https://cdn.example/v.m3u8", pluginLanguage: "tr" }, "tr") >
      scoreSourceVideoLanguage({ url: "https://cdn.example/v.m3u8", pluginLanguage: "en" }, "tr")
  );

  // AudioTrack matching
  assert.equal(matchesAudioTrackVideoLang({ language: "tur", label: "Turkish" }, "tr"), true);
  assert.equal(matchesAudioTrackVideoLang({ language: "en-US", label: "English" }, "tr"), false);
  assert.equal(matchesAudioTrackVideoLang({ language: "en-US", label: "English" }, "en"), true);
  assert.equal(matchesAudioTrackVideoLang({ language: "und", label: "Orijinal Ses" }, "en"), true);
  assert.equal(matchesAudioTrackVideoLang({ language: "tr", label: "Türkçe" }, "all"), false);

  // Unified search primary selection and strict wrong-language group exclusion
  const scoreNeutral = () => 100;
  const hasPoster = it => Boolean(it.posterUrl);
  const enCard = {
    name: "Interstellar",
    url: "https://en.example/interstellar",
    type: "Movie",
    year: 2014,
    pluginId: "en-1",
    pluginName: "StreamHub",
    pluginLanguage: "en",
    posterUrl: "https://img.example/en.jpg"
  };
  const enOnlyShow = {
    name: "British Only Show",
    url: "https://en.example/british-only",
    type: "TvSeries",
    year: 2024,
    pluginId: "en-1",
    pluginName: "StreamHub",
    pluginLanguage: "en",
    posterUrl: "https://img.example/en2.jpg"
  };
  const trCard = {
    name: "Interstellar",
    url: "https://tr.example/interstellar",
    type: "Movie",
    year: 2014,
    pluginId: "tr-1",
    pluginName: "Dizipal",
    pluginLanguage: "tr",
    posterUrl: "https://img.example/tr.jpg"
  };
  const mergedTr = buildUnifiedSearchList(
    [enCard, enOnlyShow, trCard],
    scoreNeutral,
    hasPoster,
    { preferredVideoLang: "tr" }
  );
  assert.equal(mergedTr.length, 1);
  assert.equal(mergedTr[0].pluginId, "tr-1");

  const mergedEn = buildUnifiedSearchList([trCard, enCard], scoreNeutral, hasPoster, {
    preferredVideoLang: "en"
  });
  assert.equal(mergedEn.length, 1);
  assert.equal(mergedEn[0].pluginId, "en-1");
});

test("prioritizePreferredSource keeps watched URL, plugin, and server first while preserving fallbacks", () => {
  const s1 = {
    url: "https://cdn.example/a-fast.m3u8",
    pluginId: "plug-a",
    pluginName: "Dizipal",
    serverName: "Rapidrame"
  };
  const s2 = {
    url: "https://cdn.example/b-vidmoly.m3u8",
    pluginId: "plug-b",
    pluginName: "DiziBox",
    serverName: "DiziBox · VidMoly"
  };
  const s3 = {
    url: "https://cdn.example/a-vidmoly.m3u8",
    pluginId: "plug-a",
    pluginName: "Dizipal",
    serverName: "Dizipal · VidMoly (1080p)"
  };
  const s4 = {
    url: "https://cdn.example/c-other.m3u8",
    pluginId: "plug-c",
    pluginName: "FullHD",
    serverName: "Okru"
  };

  assert.equal(
    matchesPreferredSourceServer(s3, {
      pluginId: "plug-a",
      pluginName: "Dizipal",
      serverName: "VidMoly"
    }),
    true
  );

  // Next episode: exact same pluginId + serverName wins over higher-position unrelated servers
  const nextEpOrdered = prioritizePreferredSource([s1, s2, s3, s4], {
    pluginId: "plug-a",
    pluginName: "Dizipal",
    serverName: "VidMoly"
  });
  assert.deepEqual(
    nextEpOrdered.map(s => s.url),
    [s3.url, s1.url, s2.url, s4.url]
  );

  // Resume: exact URL wins first even when another source shares the same plugin/server
  const resumedOrdered = prioritizePreferredSource([s1, s3, s2, s4], {
    url: s2.url,
    pluginId: "plug-a",
    pluginName: "Dizipal",
    serverName: "VidMoly"
  });
  assert.deepEqual(
    resumedOrdered.map(s => s.url),
    [s2.url, s3.url, s1.url, s4.url]
  );

  // Provider-only match keeps all backups from same plugin ahead of other plugins
  const samePluginOrdered = prioritizePreferredSource([s4, s2, s1], {
    pluginId: "plug-a::mirror1",
    pluginName: "Dizipal"
  });
  assert.deepEqual(
    samePluginOrdered.map(s => s.url),
    [s1.url, s4.url, s2.url]
  );
});

test("catalogCacheLogic stores metadata, honors TTL, skips Live items, and searches instantly by language", () => {
  const now = 1_700_000_000_000;
  let cache = createEmptyCatalogCache();
  cache = upsertCachedPluginHome(
    cache,
    { id: "tr-1", name: "Dizipal", language: "tr", repoName: "WioLand", tvTypes: ["TvSeries", "Movie"] },
    [
      {
        name: "Trendler",
        list: [
          { name: "Kurtlar Vadisi", url: "https://tr.example/kv", type: "TvSeries", year: 2003, posterUrl: "https://img.example/kv.jpg" },
          { name: "Canlı Maç Yayını", url: "https://tr.example/live.m3u8", type: "Live" }
        ]
      }
    ],
    now
  );
  cache = upsertCachedSearchItems(
    cache,
    [
      {
        name: "Inception",
        url: "https://en.example/inception",
        type: "Movie",
        year: 2010,
        pluginId: "en-1",
        pluginName: "StreamHub",
        pluginLanguage: "en",
        updatedAt: now
      },
      {
        name: "Başlangıç Inception",
        url: "https://tr.example/inception",
        type: "Movie",
        year: 2010,
        pluginId: "tr-1",
        pluginName: "Dizipal",
        pluginLanguage: "tr",
        updatedAt: now
      }
    ],
    now
  );

  const stats = getCatalogCacheStats(cache);
  assert.equal(stats.pluginCount, 1);
  assert.equal(stats.itemCount, 3); // Live item excluded

  assert.equal(isCachedPluginStale(cache.homes["tr-1"], now + 1000), false);
  assert.equal(isCachedPluginStale(cache.homes["tr-1"], now + CATALOG_CACHE_TTL_MS), true);

  const trHits = queryCatalogCacheSearch(cache, "inception", { preferredVideoLang: "tr" });
  assert.equal(trHits.length, 1);
  assert.equal(trHits[0].pluginId, "tr-1");

  const enHits = queryCatalogCacheSearch(cache, "inception", { preferredVideoLang: "en" });
  assert.equal(enHits.length, 1);
  assert.equal(enHits[0].pluginId, "en-1");

  const roundTrip = sanitizeCatalogCache(JSON.parse(JSON.stringify(cache)));
  assert.equal(roundTrip.homes["tr-1"].pages[0].list.length, 2);
  assert.equal(queryCatalogCacheSearch(roundTrip, "kurtlar").length, 1);
  assert.equal(sanitizeCatalogCache({ version: 999 }).searchIndex.length, 0);
});

test("adaptivePerf scales device tiers safely and plugin circuit breaker skips dead plugins", () => {
  assert.equal(detectDevicePerfTier({ isTv: true, screenWidth: 1920, screenHeight: 1080 }), "low");
  assert.equal(detectDevicePerfTier({ isTv: false, screenWidth: 412, screenHeight: 915, pixelRatio: 3 }), "high");
  assert.equal(
    detectDevicePerfTier({ isTv: false, screenWidth: 412, screenHeight: 915, pixelRatio: 3 }, 4),
    "mid"
  );
  assert.ok(
    getAdaptivePerfProfile({ isTv: true, screenWidth: 1280, screenHeight: 720 }).fastSearchConcurrency <
      getAdaptivePerfProfile({ isTv: false, screenWidth: 412, screenHeight: 915, pixelRatio: 3 }).fastSearchConcurrency
  );

  resetPluginCircuitBreaker();
  const t0 = 1_700_000_000_000;
  recordPluginFailure("dead-plug", t0);
  recordPluginFailure("dead-plug", t0 + 100);
  recordPluginFailure("dead-plug", t0 + 200);
  recordPluginFailure("dead-plug", t0 + 300);
  recordPluginFailure("dead-plug", t0 + 400);
  assert.equal(isPluginCircuitOpen("dead-plug", t0 + 450), false);
  recordPluginFailure("dead-plug", t0 + 500);
  assert.equal(isPluginCircuitOpen("dead-plug", t0 + 600), true);
  assert.ok(getPluginHealthScore("dead-plug") < 0);
  // Half-open after cooldown expires (2 min base)
  assert.equal(isPluginCircuitOpen("dead-plug", t0 + 3 * 60 * 1000), false);
  // Success resets breaker
  recordPluginSuccess("dead-plug", 450, t0 + 3 * 60 * 1000 + 500);
  assert.equal(isPluginCircuitOpen("dead-plug", t0 + 3 * 60 * 1000 + 600), false);
  assert.ok(getPluginHealthScore("dead-plug") > 0);
  resetPluginCircuitBreaker();
});

test("source host reliability demotes failing CDN hosts and promotes proven working hosts", () => {
  resetSourceHostHealth();
  const deadUrl = "https://bad-cdn.example/video.m3u8";
  const goodUrl = "https://fast-cdn.example/video.m3u8";
  recordSourceHostFailure(deadUrl);
  recordSourceHostFailure(deadUrl);
  recordSourceHostFailure(deadUrl);
  recordSourceHostSuccess(goodUrl);
  assert.ok(getSourceHostReliabilityScore(deadUrl) < 0);
  assert.ok(getSourceHostReliabilityScore(goodUrl) > 0);

  const ranked = rankSourcesForPlayback([
    { url: deadUrl, quality: "1080p", isM3u8: true },
    { url: goodUrl, quality: "1080p", isM3u8: true }
  ]);
  assert.equal(ranked[0].url, goodUrl);
  resetSourceHostHealth();
});

test("SearchScheduler serializes TV DEX tasks (maxDex=1), honors priority ordering, focus pause, cancellation, and DEX budget", async () => {
  const sched = new SearchScheduler();
  const lowLimits = sched.configureForTier("low");
  assert.equal(lowLimits.maxDex, 1);
  assert.equal(lowLimits.maxNetwork, 2);
  assert.equal(lowLimits.providerCacheMax, 6);

  // Verify strict DEX serialization and priority preemption (critical before background)
  let inFlightDex = 0;
  let maxSeenDex = 0;
  const order = [];
  const delay = ms => new Promise(r => setTimeout(r, ms));

  const p1 = sched.schedule({ lane: "dex", priority: "normal", tag: "run-1" }, async () => {
    inFlightDex += 1;
    maxSeenDex = Math.max(maxSeenDex, inFlightDex);
    order.push("normal-first");
    await delay(25);
    inFlightDex -= 1;
    return "p1";
  });
  const pBg = sched.schedule({ lane: "dex", priority: "background", tag: "bg-1" }, async () => {
    inFlightDex += 1;
    maxSeenDex = Math.max(maxSeenDex, inFlightDex);
    order.push("bg");
    await delay(10);
    inFlightDex -= 1;
    return "bg";
  });
  const pCrit = sched.schedule({ lane: "dex", priority: "critical", tag: "crit-1" }, async () => {
    inFlightDex += 1;
    maxSeenDex = Math.max(maxSeenDex, inFlightDex);
    order.push("critical");
    await delay(10);
    inFlightDex -= 1;
    return "crit";
  });
  const pCancel = sched.schedule({ lane: "dex", priority: "normal", tag: "stale-tag" }, async () => {
    order.push("should-not-run");
    return "nope";
  });

  const cancelledCount = sched.cancelByTag("stale-tag");
  assert.equal(cancelledCount, 1);
  await assert.rejects(pCancel, err => isSearchSchedulerCancelledError(err));

  const [r1, rCrit, rBg] = await Promise.all([p1, pCrit, pBg]);
  assert.equal(r1, "p1");
  assert.equal(rCrit, "crit");
  assert.equal(rBg, "bg");
  assert.equal(maxSeenDex, 1);
  assert.deepEqual(order, ["normal-first", "critical", "bg"]);

  // Focus mode "playing" pauses background & normal tasks while allowing critical immediately
  sched.setFocusMode("playing");
  let bgRanWhilePlaying = false;
  const pausedBg = sched.schedule({ lane: "network", priority: "background", tag: "bg-play" }, async () => {
    bgRanWhilePlaying = true;
    return "resumed";
  });
  const critWhilePlaying = await sched.schedule({ lane: "network", priority: "critical" }, async () => "ok-crit");
  assert.equal(critWhilePlaying, "ok-crit");
  await delay(15);
  assert.equal(bgRanWhilePlaying, false);

  // Returning to idle resumes queued background task
  sched.setFocusMode("idle");
  assert.equal(await pausedBg, "resumed");
  assert.equal(bgRanWhilePlaying, true);

  // DEX session memory budget on TV: softCap=12, warm plugins & critical always allowed
  for (let i = 0; i < lowLimits.dexSessionSoftCap; i += 1) {
    assert.equal(sched.canLoadDexPlugin(`plug-${i}`, "normal"), true);
    sched.markDexPluginWarm(`plug-${i}::SubProvider`);
  }
  assert.equal(sched.isDexPluginWarm("plug-0"), true);
  assert.equal(sched.canLoadDexPlugin("plug-0", "normal"), true); // already warm!
  assert.equal(sched.canLoadDexPlugin("brand-new-cold", "normal"), false); // softCap reached!
  assert.equal(sched.canLoadDexPlugin("brand-new-cold", "high"), true); // highCap (16) still open
  assert.equal(sched.canLoadDexPlugin("brand-new-cold", "critical"), true); // critical always allowed
});

test("sourceIndexClient normalizes Turkish titles, caches lookups, batches, deduplicates reports, and backs off on 404", async () => {
  resetSourceIndexClientForTests();
  assert.equal(buildCanonicalSourceKey("Şahsiyet (2018)", "TvSeries"), "series::sahsiyet");
  assert.equal(buildCanonicalSourceKey("Çukur", "series"), "series::cukur");
  assert.equal(buildCanonicalSourceKey("Inception [2010]", "Movie"), "movie::inception");

  const origFetch = globalThis.fetch;
  const calls = [];
  try {
    setSourceIndexBaseUrl("https://mock-source-index.test");
    setSourceIndexDeviceCode("BTV-ABCD-12");

    globalThis.fetch = async (url, init) => {
      calls.push({ url: String(url), method: init?.method || "GET", body: init?.body ? String(init.body) : "" });
      if (String(url).includes("/api/sources/lookup-batch")) {
        return new Response(
          JSON.stringify({
            results: {
              "series::sahsiyet": [
                {
                  pluginId: "dizibox",
                  pluginName: "DiziBox",
                  url: "https://dizibox.example/sahsiyet",
                  name: "Şahsiyet",
                  type: "TvSeries"
                }
              ]
            }
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (String(url).includes("/api/sources/report")) {
        return new Response(JSON.stringify({ ok: true, wrote: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" }
        });
      }
      return new Response(JSON.stringify({ found: false, sources: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      });
    };

    const batch = await lookupSharedSourcesBatch([
      { title: "Şahsiyet (2018)", type: "TvSeries" },
      { title: "Bilinmeyen Film", type: "Movie" }
    ]);
    assert.equal(batch.get("series::sahsiyet")?.length, 1);
    assert.equal(batch.get("series::sahsiyet")?.[0].pluginId, "dizibox");
    assert.equal(calls.length, 1);

    // Subsequent single lookup hits local cache without another network request
    const cachedSingle = await lookupSharedSources({ title: "Şahsiyet", type: "TvSeries" });
    assert.equal(cachedSingle.length, 1);
    assert.equal(calls.length, 1);

    // Report deduplicates identical source within session
    const rep1 = await reportVerifiedSource({
      title: "Inception",
      type: "Movie",
      year: 2010,
      source: {
        pluginId: "hdfilmcehennemi",
        pluginName: "HDFilmCehennemi",
        url: "https://hdfc.example/inception",
        name: "Inception"
      }
    });
    const rep2 = await reportVerifiedSource({
      title: "Inception",
      type: "Movie",
      year: 2010,
      source: {
        pluginId: "hdfilmcehennemi",
        pluginName: "HDFilmCehennemi",
        url: "https://hdfc.example/inception",
        name: "Inception"
      }
    });
    assert.equal(rep1, true);
    assert.equal(rep2, false);
    assert.equal(calls.length, 2);

    // 404 backoff prevents redundant requests when backend isn't deployed yet
    resetSourceIndexClientForTests();
    setSourceIndexBaseUrl("https://mock-source-index.test");
    let count404 = 0;
    globalThis.fetch = async () => {
      count404 += 1;
      return new Response("Not Found", { status: 404 });
    };
    const r404a = await lookupSharedSources({ title: "Matrix", type: "Movie" });
    const r404b = await lookupSharedSources({ title: "Interstellar", type: "Movie" });
    assert.deepEqual(r404a, []);
    assert.deepEqual(r404b, []);
    assert.equal(count404, 1);
  } finally {
    globalThis.fetch = origFetch;
    resetSourceIndexClientForTests();
  }
});


