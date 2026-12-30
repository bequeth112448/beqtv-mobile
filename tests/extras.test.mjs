import test from "node:test";
import assert from "node:assert/strict";
import {
  cacheStreamContentType,
  getCachedStreamContentType,
  inferInitialContentType
} from "../src/streamHelper.ts";
import {
  clearAppErrorLogs,
  formatAppErrorLogText,
  getAppErrorLogs,
  recordAppError
} from "../src/errorLog.ts";

test("inferInitialContentType detects vavo.php and vavoo resolver links as HLS immediately", () => {
  assert.equal(inferInitialContentType("https://xbyte.lxi.be/vavo.php?ID=1702645191"), "hls");
  assert.equal(inferInitialContentType("http://xbyte.lxi.be/vavo.php?ID=962169494"), "hls");
  assert.equal(
    inferInitialContentType("https://vavoo.alwaysdata.net/resolver.php?url=https%3A%2F%2Fvavoo.to%2Fplay%2F123"),
    "hls"
  );
  assert.equal(inferInitialContentType("https://cdn.example.com/movie.mp4"), "progressive");
});

test("endpoint pattern cache learns .php live stream format across channels on same host/path", () => {
  cacheStreamContentType("https://demo-iptv.test/live.php?id=111", "hls");
  assert.equal(getCachedStreamContentType("https://demo-iptv.test/live.php?id=111"), "hls");
  assert.equal(getCachedStreamContentType("https://demo-iptv.test/live.php?id=999"), "hls");
});

test("error log records, formats, and clears recent entries with ring buffer limit", () => {
  clearAppErrorLogs();
  assert.equal(getAppErrorLogs().length, 0);
  recordAppError("ota", new Error("HTTP 502 Bad Gateway"));
  recordAppError("sync", "Timeout");
  const logs = getAppErrorLogs();
  assert.equal(logs.length, 2);
  assert.equal(logs[0].area, "sync");
  assert.equal(logs[1].area, "ota");
  const formatted = formatAppErrorLogText();
  assert.match(formatted, /\(OTA\) HTTP 502 Bad Gateway/);
  assert.match(formatted, /\(SYNC\) Timeout/);
  clearAppErrorLogs();
  assert.equal(getAppErrorLogs().length, 0);
});
