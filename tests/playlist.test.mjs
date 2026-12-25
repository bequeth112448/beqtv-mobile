import assert from "node:assert/strict";
import test from "node:test";
import { findMatchingChannelBackups, parseM3U } from "../src/playlist.ts";

test("parses channel title, category, logo, and HTTPS URL", () => {
  const playlist = [
    "#EXTM3U",
    '#EXTINF:-1 tvg-id="trt-haber" tvg-logo="https://example.test/logo.png" group-title="Haber",TRT Haber',
    "https://example.test/live.m3u8"
  ].join("\n");

  assert.deepEqual(parseM3U(playlist), [{
    id: "trt-haber-0",
    name: "TRT Haber",
    url: "https://example.test/live.m3u8",
    category: "Haber",
    logo: "https://example.test/logo.png"
  }]);
});

test("ignores malformed and unsupported channel URLs", () => {
  const playlist = [
    "#EXTM3U",
    '#EXTINF:-1 group-title="Diğer",FTP source',
    "ftp://example.test/channel.ts",
    '#EXTINF:-1,Invalid source',
    "not-a-url"
  ].join("\n");

  assert.deepEqual(parseM3U(playlist), []);
});

test("finds matching live channel backup URLs ignoring HD/FHD/Yedek suffixes", () => {
  const primary = {
    id: "trt1-0",
    name: "TRT 1 HD",
    url: "https://a.example/trt1.m3u8",
    category: "Ulusal"
  };
  const backup1 = {
    id: "trt1-1",
    name: "TRT 1 FHD (Yedek)",
    url: "https://b.example/trt1.m3u8",
    category: "Yedek"
  };
  const duplicateUrl = {
    id: "trt1-2",
    name: "TR: TRT 1",
    url: "https://a.example/trt1.m3u8",
    category: "Ulusal"
  };
  const other = {
    id: "atv-0",
    name: "ATV HD",
    url: "https://a.example/atv.m3u8",
    category: "Ulusal"
  };

  const matches = findMatchingChannelBackups(primary, [
    primary,
    backup1,
    duplicateUrl,
    other
  ]);
  assert.deepEqual(
    matches.map(m => m.url),
    ["https://a.example/trt1.m3u8", "https://b.example/trt1.m3u8"]
  );
});
