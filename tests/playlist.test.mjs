import assert from "node:assert/strict";
import test from "node:test";
import { parseM3U } from "../src/playlist.ts";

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
