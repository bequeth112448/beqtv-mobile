import assert from "node:assert/strict";
import test from "node:test";
import {
  detectRuntimeType,
  normalizeRepoUrl,
  parsePluginList,
  parseRepoManifest
} from "../src/cloudstream/repo.ts";
import {
  compileJsProvider,
  createCloudStreamBridge
} from "../src/cloudstream/runtime.ts";
import {
  buildProviderQueryVariants,
  matchesSearchQuery,
  normalizeSearchText
} from "../src/searchUtils.ts";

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
