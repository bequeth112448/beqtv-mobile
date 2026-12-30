import express from "express";
import crypto from "node:crypto";
import { EventEmitter } from "node:events";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";
import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const configPath = path.join(__dirname, "firebase-applet-config.json");
const firebaseConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));

const ADMIN_EMAIL = "bequeth112448@gmail.com";
const CODE_RE = /^BTV-[A-Z0-9]{4}-[A-Z0-9]{2}$/;
const DATABASE_ID = firebaseConfig.firestoreDatabaseId || "beqtv-devices-db";

const firebaseApp = initializeApp({
  credential: applicationDefault(),
  projectId: firebaseConfig.projectId
});

const db = getFirestore(firebaseApp, DATABASE_ID);
const auth = getAuth(firebaseApp);

// Shared real-time Firestore listener hub (1 listener total for entire Cloud Run instance)
const liveEmitter = new EventEmitter();
liveEmitter.setMaxListeners(250);
let liveVersion = 1;
let liveDefaultsVersion = 0;
let liveGate = { gateEnabled: true, updatedAt: new Date().toISOString() };
const liveDevices = new Map();
let liveReady = false;

function bumpLiveState(reason) {
  liveVersion += 1;
  liveEmitter.emit("change", { version: liveVersion, reason });
}

function getSortedLiveDevices() {
  const list = Array.from(liveDevices.values());
  list.sort((a, b) =>
    String(b.lastSeenAt || b.updatedAt || b.createdAt || "").localeCompare(
      String(a.lastSeenAt || a.updatedAt || a.createdAt || "")
    )
  );
  return list;
}

function computeDeviceStateResponse(code) {
  const record = liveDevices.get(code) || null;
  if (!liveGate.gateEnabled) {
    return {
      gateEnabled: false,
      allowed: true,
      reason: "gate_disabled",
      entry: record || { code, status: "pending" },
      deleted: !record
    };
  }
  if (!record) {
    return {
      gateEnabled: true,
      allowed: false,
      reason: "pending",
      entry: null,
      deleted: true
    };
  }
  if (record.status === "blocked") {
    return { gateEnabled: true, allowed: false, reason: "blocked", entry: record, deleted: false };
  }
  if (record.status === "approved") {
    if (record.expiresAt) {
      const expMs = Date.parse(record.expiresAt);
      if (Number.isFinite(expMs) && Date.now() > expMs) {
        return { gateEnabled: true, allowed: false, reason: "expired", entry: record, deleted: false };
      }
    }
    return { gateEnabled: true, allowed: true, reason: "approved", entry: record, deleted: false };
  }
  return { gateEnabled: true, allowed: false, reason: "pending", entry: record, deleted: false };
}

function buildDeviceSig(payload) {
  return [
    payload.gateEnabled ? "1" : "0",
    payload.reason,
    payload.deleted ? "del" : "ok",
    payload.entry?.label || "",
    payload.entry?.expiresAt || "",
    `dv${liveDefaultsVersion}`
  ].join("|");
}

function startFirestoreWatchers() {
  try {
    db.collection("config").doc("gate").onSnapshot(
      snap => {
        if (snap.exists) {
          const data = snap.data() || {};
          liveGate = {
            gateEnabled: data.gateEnabled !== false,
            updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : new Date().toISOString()
          };
        }
        liveReady = true;
        bumpLiveState("gate");
      },
      err => console.error("gate onSnapshot error:", err?.message || err)
    );

    db.collection("devices").limit(500).onSnapshot(
      snap => {
        liveDevices.clear();
        for (const doc of snap.docs) {
          const data = doc.data() || {};
          if (data.code) liveDevices.set(data.code, data);
        }
        liveReady = true;
        bumpLiveState("devices");
      },
      err => console.error("devices onSnapshot error:", err?.message || err)
    );
  } catch (err) {
    console.error("startFirestoreWatchers error:", err);
  }
}

startFirestoreWatchers();

function normalizeDeviceCode(raw) {
  const cleaned = String(raw || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .replace(/^BTV/, "");
  if (cleaned.length < 6) return "";
  return `BTV-${cleaned.slice(0, 4)}-${cleaned.slice(4, 6)}`;
}

async function getGateConfig() {
  const ref = db.collection("config").doc("gate");
  const snap = await ref.get();
  if (!snap.exists) {
    const initial = { gateEnabled: true, updatedAt: new Date().toISOString() };
    await ref.set(initial);
    return initial;
  }
  const data = snap.data() || {};
  return {
    gateEnabled: data.gateEnabled !== false,
    updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : new Date().toISOString()
  };
}

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const PAIR_TTL_MS = 10 * 60 * 1000;

function sha256Hex(value) {
  return crypto.createHash("sha256").update(String(value || ""), "utf8").digest("hex");
}

function safeEqualHex(a, b) {
  const bufA = Buffer.from(String(a || ""), "utf8");
  const bufB = Buffer.from(String(b || ""), "utf8");
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function verifyFirebaseAdminBearer(token) {
  const decoded = await auth.verifyIdToken(token);
  if (decoded.email !== ADMIN_EMAIL || decoded.email_verified !== true) {
    const err = new Error("Bu panel yalnızca yönetici hesabına açıktır.");
    err.status = 403;
    throw err;
  }
  return decoded;
}

async function requireAdmin(req, res, next) {
  try {
    const header = String(req.headers.authorization || "");
    const match = header.match(/^Bearer\s+(.+)$/i);
    if (!match) {
      res.status(401).json({ error: "Yönetici oturumu gerekli." });
      return;
    }
    const token = match[1].trim();
    if (token.startsWith("btv_adm_")) {
      const tokenHash = sha256Hex(token);
      const snap = await db.collection("adminSessions").doc(tokenHash).get();
      if (!snap.exists) {
        res.status(401).json({ error: "Uygulama oturumu geçersiz. Lütfen Google ile tekrar giriş yapın." });
        return;
      }
      const data = snap.data() || {};
      const expMs = Date.parse(data.expiresAt || "");
      if (data.email !== ADMIN_EMAIL || !Number.isFinite(expMs) || Date.now() > expMs) {
        await db.collection("adminSessions").doc(tokenHash).delete().catch(() => {});
        res.status(401).json({ error: "Oturum süresi doldu. Lütfen Google ile tekrar giriş yapın." });
        return;
      }
      req.adminUser = { email: data.email, sessionHash: tokenHash };
      next();
      return;
    }
    const decoded = await verifyFirebaseAdminBearer(token);
    req.adminUser = decoded;
    next();
  } catch (err) {
    const status = err && err.status === 403 ? 403 : 401;
    res.status(status).json({
      error: status === 403 ? err.message : "Geçersiz veya süresi dolmuş oturum."
    });
  }
}

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "64kb" }));

// CORS for mobile/web fetch clients
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }
  next();
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, databaseId: DATABASE_ID });
});

app.get("/api/config", (_req, res) => {
  res.json(firebaseConfig);
});

// Simple in-memory IP rate limiter to prevent spam device registrations
const rateBuckets = new Map();
function getClientIp(req) {
  const fwd = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return fwd || req.ip || req.socket?.remoteAddress || "unknown";
}
function checkRateLimit(bucketKey, maxCount, windowMs) {
  const now = Date.now();
  const entry = rateBuckets.get(bucketKey);
  if (!entry || now > entry.resetAt) {
    if (rateBuckets.size > 2000) rateBuckets.clear();
    rateBuckets.set(bucketKey, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxCount) return false;
  entry.count += 1;
  return true;
}

const LAST_SEEN_WRITE_MIN_MS = 90_000;

// Public endpoint called by BeqTV mobile/TV app: auto-registers unknown devices as "pending"
app.post("/api/device/check", async (req, res) => {
  try {
    const ip = getClientIp(req);
    if (!checkRateLimit(`chk:${ip}`, 40, 60_000)) {
      res.status(429).json({ error: "Çok fazla istek gönderildi. Lütfen biraz bekleyin." });
      return;
    }
    const code = normalizeDeviceCode(req.body?.code);
    if (!CODE_RE.test(code)) {
      res.status(400).json({ error: "Geçersiz cihaz kodu." });
      return;
    }
    const deviceType = req.body?.deviceType === "tv" ? "tv" : "mobile";
    const appVersion = String(req.body?.appVersion || "").trim().slice(0, 24);
    const deviceName = String(req.body?.deviceName || "").trim().slice(0, 60);
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    const [gate, devSnap] = await Promise.all([
      getGateConfig(),
      db.collection("devices").doc(code).get()
    ]);

    const ref = db.collection("devices").doc(code);
    let record;
    if (!devSnap.exists) {
      if (!checkRateLimit(`reg:${ip}`, 10, 60 * 60_000)) {
        res.status(429).json({ error: "Yeni cihaz kayıt limiti aşıldı." });
        return;
      }
      record = {
        code,
        status: "pending",
        deviceType,
        ownerUid: `device:${code}`,
        ...(deviceName ? { deviceName } : {}),
        ...(appVersion ? { appVersion } : {}),
        createdAt: nowIso,
        updatedAt: nowIso,
        lastSeenAt: nowIso
      };
      await ref.set(record);
    } else {
      record = devSnap.data() || {};
      const prevSeenMs = Date.parse(record.lastSeenAt || "");
      const metaChanged =
        (appVersion && appVersion !== record.appVersion) ||
        (deviceName && deviceName !== record.deviceName);
      const shouldWriteDb =
        metaChanged || !Number.isFinite(prevSeenMs) || nowMs - prevSeenMs >= LAST_SEEN_WRITE_MIN_MS;
      const patch = { lastSeenAt: nowIso, updatedAt: nowIso };
      if (appVersion) patch.appVersion = appVersion;
      if (deviceName) patch.deviceName = deviceName;
      record = { ...record, ...patch };
      // Always keep live in-memory presence fresh
      liveDevices.set(code, record);
      if (shouldWriteDb) {
        await ref.update(patch).catch(() => {});
      }
    }

    if (!gate.gateEnabled) {
      res.json({
        gateEnabled: false,
        allowed: true,
        reason: "gate_disabled",
        entry: record
      });
      return;
    }

    if (record.status === "blocked") {
      res.json({
        gateEnabled: true,
        allowed: false,
        reason: "blocked",
        entry: record
      });
      return;
    }

    if (record.status === "approved") {
      if (record.expiresAt) {
        const expMs = Date.parse(record.expiresAt);
        if (Number.isFinite(expMs) && Date.now() > expMs) {
          res.json({
            gateEnabled: true,
            allowed: false,
            reason: "expired",
            entry: record
          });
          return;
        }
      }
      res.json({
        gateEnabled: true,
        allowed: true,
        reason: "approved",
        entry: record
      });
      return;
    }

    res.json({
      gateEnabled: true,
      allowed: false,
      reason: "pending",
      entry: record
    });
  } catch (err) {
    console.error("device/check error:", err);
    res.status(500).json({ error: "Cihaz durumu kontrol edilemedi." });
  }
});

// Browser-paired Google Sign-In flow for the in-app BeqTV Admin Panel (no WebView OAuth block)
app.post("/api/admin/pair/start", async (req, res) => {
  try {
    const ip = getClientIp(req);
    if (!checkRateLimit(`pair:${ip}`, 15, 10 * 60_000)) {
      res.status(429).json({ error: "Çok fazla giriş denemesi. Lütfen biraz bekleyin." });
      return;
    }
    const sessionId = crypto.randomBytes(12).toString("hex");
    const pollSecret = crypto.randomBytes(16).toString("hex");
    const now = Date.now();
    const createdAt = new Date(now).toISOString();
    const expiresAt = new Date(now + PAIR_TTL_MS).toISOString();

    await db.collection("adminPairSessions").doc(sessionId).set({
      status: "pending",
      pollSecretHash: sha256Hex(pollSecret),
      createdAt,
      expiresAt
    });

    const host = req.get("x-forwarded-host") || req.get("host");
    const proto = req.get("x-forwarded-proto") || req.protocol || "https";
    const origin = `${proto}://${host}`;
    res.json({
      sessionId,
      pollSecret,
      expiresAt,
      pairUrl: `${origin}/?pair=${encodeURIComponent(sessionId)}`
    });
  } catch (err) {
    console.error("pair/start error:", err);
    res.status(500).json({ error: "Giriş oturumu başlatılamadı." });
  }
});

app.post("/api/admin/pair/authorize", async (req, res) => {
  try {
    const header = String(req.headers.authorization || "");
    const match = header.match(/^Bearer\s+(.+)$/i);
    if (!match) {
      res.status(401).json({ error: "Google oturumu gerekli." });
      return;
    }
    const decoded = await verifyFirebaseAdminBearer(match[1].trim());
    const sessionId = String(req.body?.sessionId || "").trim();
    if (!/^[a-f0-9]{24}$/.test(sessionId)) {
      res.status(400).json({ error: "Geçersiz eşleştirme kodu." });
      return;
    }
    const pairRef = db.collection("adminPairSessions").doc(sessionId);
    const snap = await pairRef.get();
    if (!snap.exists) {
      res.status(404).json({ error: "Eşleştirme oturumu bulunamadı." });
      return;
    }
    const data = snap.data() || {};
    const expMs = Date.parse(data.expiresAt || "");
    if (!Number.isFinite(expMs) || Date.now() > expMs) {
      await pairRef.delete().catch(() => {});
      res.status(410).json({ error: "Eşleştirme süresi doldu. Uygulamadan tekrar deneyin." });
      return;
    }
    if (data.status !== "pending") {
      res.status(409).json({ error: "Bu eşleştirme oturumu zaten kullanıldı." });
      return;
    }

    const adminToken = `btv_adm_${crypto.randomBytes(24).toString("hex")}`;
    const now = Date.now();
    const tokenCreatedAt = new Date(now).toISOString();
    const tokenExpiresAt = new Date(now + SESSION_TTL_MS).toISOString();

    await db.collection("adminSessions").doc(sha256Hex(adminToken)).set({
      email: decoded.email,
      createdAt: tokenCreatedAt,
      expiresAt: tokenExpiresAt
    });

    await pairRef.update({
      status: "authorized",
      token: adminToken,
      email: decoded.email,
      authorizedAt: tokenCreatedAt
    });

    res.json({ ok: true, email: decoded.email });
  } catch (err) {
    const status = err && err.status === 403 ? 403 : 401;
    res.status(status).json({
      error: status === 403 ? err.message : "Google oturumu doğrulanamadı."
    });
  }
});

app.post("/api/admin/pair/poll", async (req, res) => {
  try {
    const sessionId = String(req.body?.sessionId || "").trim();
    const pollSecret = String(req.body?.pollSecret || "").trim();
    if (!/^[a-f0-9]{24}$/.test(sessionId) || !/^[a-f0-9]{32}$/.test(pollSecret)) {
      res.status(400).json({ error: "Geçersiz eşleştirme bilgisi." });
      return;
    }
    const pairRef = db.collection("adminPairSessions").doc(sessionId);
    const snap = await pairRef.get();
    if (!snap.exists) {
      res.json({ status: "expired" });
      return;
    }
    const data = snap.data() || {};
    if (!safeEqualHex(data.pollSecretHash, sha256Hex(pollSecret))) {
      res.status(403).json({ error: "Eşleştirme doğrulaması başarısız." });
      return;
    }
    const expMs = Date.parse(data.expiresAt || "");
    if (!Number.isFinite(expMs) || Date.now() > expMs) {
      await pairRef.delete().catch(() => {});
      res.json({ status: "expired" });
      return;
    }
    if (data.status === "authorized" && typeof data.token === "string") {
      const token = data.token;
      const email = data.email || ADMIN_EMAIL;
      await pairRef.delete().catch(() => {});
      res.json({ status: "authorized", token, email });
      return;
    }
    res.json({ status: "pending" });
  } catch (err) {
    console.error("pair/poll error:", err);
    res.status(500).json({ error: "Eşleştirme kontrol edilemedi." });
  }
});

app.post("/api/admin/logout", requireAdmin, async (req, res) => {
  try {
    if (req.adminUser && req.adminUser.sessionHash) {
      await db.collection("adminSessions").doc(req.adminUser.sessionHash).delete().catch(() => {});
    }
    res.json({ ok: true });
  } catch {
    res.json({ ok: true });
  }
});

// Public real-time long-poll for BeqTV mobile/TV devices (instant approve/block/delete/gate toggle)
app.get("/api/device/watch", async (req, res) => {
  const code = normalizeDeviceCode(req.query?.code);
  if (!CODE_RE.test(code)) {
    res.status(400).json({ error: "Geçersiz cihaz kodu." });
    return;
  }
  const since = String(req.query?.since || "");
  if (!liveReady) {
    // Fallback brief fetch if server just cold-started
    const [gate, snap] = await Promise.all([
      getGateConfig().catch(() => liveGate),
      db.collection("devices").doc(code).get().catch(() => null)
    ]);
    liveGate = gate;
    if (snap && snap.exists) liveDevices.set(code, snap.data() || {});
  }

  const currentPayload = computeDeviceStateResponse(code);
  const currentSig = buildDeviceSig(currentPayload);
  if (!since || since !== currentSig) {
    res.json({ ...currentPayload, sig: currentSig, changed: true });
    return;
  }

  let finished = false;
  const cleanup = () => {
    clearTimeout(timer);
    liveEmitter.off("change", onChange);
  };
  const sendNow = (payload, changed) => {
    if (finished) return;
    finished = true;
    cleanup();
    res.json({ ...payload, sig: buildDeviceSig(payload), changed });
  };
  const onChange = () => {
    const nextPayload = computeDeviceStateResponse(code);
    if (buildDeviceSig(nextPayload) !== since) {
      sendNow(nextPayload, true);
    }
  };
  const timer = setTimeout(() => {
    sendNow(computeDeviceStateResponse(code), false);
  }, 25_000);

  liveEmitter.on("change", onChange);
  req.on("close", () => {
    if (!finished) {
      finished = true;
      cleanup();
    }
  });
});

// Helper to authorize either Authorization header or ?token= (for browser EventSource SSE)
async function authorizeAdminFromReq(req) {
  const header = String(req.headers.authorization || "");
  const match = header.match(/^Bearer\s+(.+)$/i);
  const token = (match ? match[1] : String(req.query?.token || "")).trim();
  if (!token) {
    const err = new Error("Yönetici oturumu gerekli.");
    err.status = 401;
    throw err;
  }
  if (token.startsWith("btv_adm_")) {
    const tokenHash = sha256Hex(token);
    const snap = await db.collection("adminSessions").doc(tokenHash).get();
    if (!snap.exists) {
      const err = new Error("Uygulama oturumu geçersiz.");
      err.status = 401;
      throw err;
    }
    const data = snap.data() || {};
    const expMs = Date.parse(data.expiresAt || "");
    if (data.email !== ADMIN_EMAIL || !Number.isFinite(expMs) || Date.now() > expMs) {
      const err = new Error("Oturum süresi doldu.");
      err.status = 401;
      throw err;
    }
    return { email: data.email, sessionHash: tokenHash };
  }
  return await verifyFirebaseAdminBearer(token);
}

// Instant long-poll for in-app AdminDevicePanel (React Native Hermes friendly)
app.get("/api/admin/watch", requireAdmin, async (req, res) => {
  const since = Number(req.query?.since || 0);
  if (!since || since !== liveVersion) {
    res.json({
      version: liveVersion,
      gateEnabled: liveGate.gateEnabled,
      updatedAt: liveGate.updatedAt,
      devices: getSortedLiveDevices(),
      changed: true
    });
    return;
  }

  let finished = false;
  const cleanup = () => {
    clearTimeout(timer);
    liveEmitter.off("change", onChange);
  };
  const sendNow = changed => {
    if (finished) return;
    finished = true;
    cleanup();
    res.json({
      version: liveVersion,
      gateEnabled: liveGate.gateEnabled,
      updatedAt: liveGate.updatedAt,
      devices: getSortedLiveDevices(),
      changed
    });
  };
  const onChange = () => sendNow(true);
  const timer = setTimeout(() => sendNow(false), 25_000);
  liveEmitter.on("change", onChange);
  req.on("close", () => {
    if (!finished) {
      finished = true;
      cleanup();
    }
  });
});

// Server-Sent Events stream for Web Admin Panel (instant < 1s updates)
app.get("/api/admin/stream", async (req, res) => {
  try {
    await authorizeAdminFromReq(req);
  } catch (err) {
    res.status(err?.status === 403 ? 403 : 401).json({ error: err?.message || "Yetkisiz." });
    return;
  }
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  const pushSnapshot = () => {
    const payload = JSON.stringify({
      version: liveVersion,
      gateEnabled: liveGate.gateEnabled,
      updatedAt: liveGate.updatedAt,
      devices: getSortedLiveDevices()
    });
    res.write(`event: devices\ndata: ${payload}\n\n`);
  };

  pushSnapshot();
  const onChange = () => pushSnapshot();
  const keepAlive = setInterval(() => res.write(": ping\n\n"), 20_000);
  liveEmitter.on("change", onChange);

  req.on("close", () => {
    clearInterval(keepAlive);
    liveEmitter.off("change", onChange);
  });
});

// Protected Admin Routes (Google Sign-In ID token OR paired app session token verified server-side)
app.get("/api/admin/devices", requireAdmin, async (_req, res) => {
  try {
    const [gate, snap] = await Promise.all([
      getGateConfig(),
      db.collection("devices").limit(500).get()
    ]);
    const devices = snap.docs.map(d => d.data());
    devices.sort((a, b) =>
      String(b.lastSeenAt || b.updatedAt || b.createdAt || "").localeCompare(
        String(a.lastSeenAt || a.updatedAt || a.createdAt || "")
      )
    );
    res.json({
      version: liveVersion,
      gateEnabled: gate.gateEnabled,
      updatedAt: gate.updatedAt,
      devices
    });
  } catch (err) {
    console.error("admin/devices error:", err);
    res.status(500).json({ error: "Cihaz listesi alınamadı." });
  }
});

app.post("/api/admin/devices/approve", requireAdmin, async (req, res) => {
  try {
    const code = normalizeDeviceCode(req.body?.code);
    if (!CODE_RE.test(code)) {
      res.status(400).json({ error: "Geçerli cihaz kodu girin (BTV-XXXX-XX)." });
      return;
    }
    const label = String(req.body?.label || "").trim().slice(0, 60);
    const hasDurationDays = req.body?.durationDays !== undefined && req.body?.durationDays !== null;
    const durationDays = hasDurationDays ? Number(req.body.durationDays) : NaN;
    let expiresAt = String(req.body?.expiresAt || "").trim().slice(0, 40);
    if (Number.isFinite(durationDays)) {
      if (durationDays <= 0) {
        expiresAt = "";
      } else {
        const clampedDays = Math.min(3650, Math.round(durationDays));
        expiresAt = new Date(Date.now() + clampedDays * 86_400_000).toISOString();
      }
    }
    const deviceType = req.body?.deviceType === "tv" ? "tv" : "mobile";
    const nowIso = new Date().toISOString();

    const ref = db.collection("devices").doc(code);
    const snap = await ref.get();
    const prev = snap.exists ? snap.data() || {} : {};
    const next = {
      code,
      status: "approved",
      deviceType: prev.deviceType || deviceType,
      ownerUid: prev.ownerUid || `device:${code}`,
      ...(prev.deviceName ? { deviceName: prev.deviceName } : {}),
      ...(prev.appVersion ? { appVersion: prev.appVersion } : {}),
      ...(label ? { label } : prev.label ? { label: prev.label } : {}),
      ...(expiresAt ? { expiresAt } : {}),
      createdAt: prev.createdAt || nowIso,
      updatedAt: nowIso,
      ...(prev.lastSeenAt ? { lastSeenAt: prev.lastSeenAt } : {})
    };
    await ref.set(next);
    res.json({ ok: true, entry: next });
  } catch (err) {
    console.error("admin/approve error:", err);
    res.status(500).json({ error: "Cihaz onaylanamadı." });
  }
});

app.post("/api/admin/devices/block", requireAdmin, async (req, res) => {
  try {
    const code = normalizeDeviceCode(req.body?.code);
    if (!CODE_RE.test(code)) {
      res.status(400).json({ error: "Geçerli cihaz kodu girin." });
      return;
    }
    const label = String(req.body?.label || "").trim().slice(0, 60);
    const nowIso = new Date().toISOString();
    const ref = db.collection("devices").doc(code);
    const snap = await ref.get();
    const prev = snap.exists ? snap.data() || {} : {};
    const next = {
      code,
      status: "blocked",
      deviceType: prev.deviceType || "mobile",
      ownerUid: prev.ownerUid || `device:${code}`,
      ...(prev.deviceName ? { deviceName: prev.deviceName } : {}),
      ...(prev.appVersion ? { appVersion: prev.appVersion } : {}),
      ...(label ? { label } : prev.label ? { label: prev.label } : {}),
      createdAt: prev.createdAt || nowIso,
      updatedAt: nowIso,
      ...(prev.lastSeenAt ? { lastSeenAt: prev.lastSeenAt } : {})
    };
    await ref.set(next);
    res.json({ ok: true, entry: next });
  } catch (err) {
    console.error("admin/block error:", err);
    res.status(500).json({ error: "Cihaz engellenemedi." });
  }
});

app.delete("/api/admin/devices/:code", requireAdmin, async (req, res) => {
  try {
    const code = normalizeDeviceCode(req.params.code);
    if (!CODE_RE.test(code)) {
      res.status(400).json({ error: "Geçersiz cihaz kodu." });
      return;
    }
    await db.collection("devices").doc(code).delete();
    res.json({ ok: true, code });
  } catch (err) {
    console.error("admin/delete error:", err);
    res.status(500).json({ error: "Cihaz silinemedi." });
  }
});

app.post("/api/admin/gate", requireAdmin, async (req, res) => {
  try {
    const gateEnabled = Boolean(req.body?.gateEnabled);
    const next = { gateEnabled, updatedAt: new Date().toISOString() };
    await db.collection("config").doc("gate").set(next);
    res.json({ ok: true, ...next });
  } catch (err) {
    console.error("admin/gate error:", err);
    res.status(500).json({ error: "Ayar güncellenemedi." });
  }
});

// ============================================================
// Cached Turkish XMLTV EPG Endpoint (auto-fetched, zero user config needed)
// ============================================================
const DEFAULT_EPG_URL = "https://epgshare01.online/epgshare01/epg_ripper_TR1.xml.gz";
const EPG_CACHE_TTL_MS = 2 * 60 * 60 * 1000;
let epgCache = { fetchedAt: 0, updatedAt: "", channels: {} };
let epgFetchPromise = null;

function normalizeEpgChannelName(raw) {
  return String(raw || "")
    .toLowerCase()
    .replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s")
    .replace(/ı/g, "i").replace(/ö/g, "o").replace(/ç/g, "c")
    .replace(/\b(raw|fhd|uhd|4k|hd|sd|hevc|h265|tr|tv|yedek|standart)\b/g, " ")
    .replace(/\(\d+\)/g, " ")
    .replace(/[^a-z0-9]+/g, "")
    .trim();
}

function parseXmltvTimestamp(raw) {
  const m = String(raw || "").trim().match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(?:\s*([+-]\d{4}))?/);
  if (!m) return 0;
  const [, y, mo, d, h, mi, s, tz] = m;
  const tzIso = tz ? `${tz.slice(0, 3)}:${tz.slice(3)}` : "Z";
  const ms = Date.parse(`${y}-${mo}-${d}T${h}:${mi}:${s}${tzIso}`);
  return Number.isFinite(ms) ? ms : 0;
}

function decodeXmlEntities(str) {
  return String(str || "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)));
}

function parseCompactXmltv(xmlText) {
  const idToNorm = new Map();
  const chanRe = /<channel\b[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/channel>/gi;
  let cm;
  while ((cm = chanRe.exec(xmlText)) !== null) {
    const chId = cm[1];
    const body = cm[2];
    const dn = body.match(/<display-name[^>]*>([\s\S]*?)<\/display-name>/i);
    const label = decodeXmlEntities(dn ? dn[1] : chId).trim();
    const norm = normalizeEpgChannelName(label);
    if (norm) idToNorm.set(chId, norm);
  }

  const now = Date.now();
  const horizon = now + 6 * 60 * 60 * 1000;
  const channels = {};
  const progRe = /<programme\b[^>]*start="([^"]+)"[^>]*stop="([^"]+)"[^>]*channel="([^"]+)"[^>]*>([\s\S]*?)<\/programme>/gi;
  let pm;
  while ((pm = progRe.exec(xmlText)) !== null) {
    const s = parseXmltvTimestamp(pm[1]);
    const e = parseXmltvTimestamp(pm[2]);
    if (!s || !e || e <= now - 5 * 60_000 || s > horizon) continue;
    const norm = idToNorm.get(pm[3]) || normalizeEpgChannelName(pm[3]);
    if (!norm) continue;
    const tm = pm[4].match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = decodeXmlEntities(tm ? tm[1] : "").trim().slice(0, 90);
    if (!title) continue;
    if (!channels[norm]) channels[norm] = [];
    if (channels[norm].length < 4) {
      channels[norm].push({ t: title, s, e });
    }
  }
  for (const key of Object.keys(channels)) {
    channels[key].sort((a, b) => a.s - b.s);
  }
  return channels;
}

async function getCachedEpg() {
  if (epgCache.fetchedAt && Date.now() - epgCache.fetchedAt < EPG_CACHE_TTL_MS) {
    return epgCache;
  }
  if (epgFetchPromise) return epgFetchPromise;
  epgFetchPromise = (async () => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15_000);
      const res = await fetch(DEFAULT_EPG_URL, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) return epgCache;
      const buf = Buffer.from(await res.arrayBuffer());
      const xml = zlib.gunzipSync(buf).toString("utf8");
      const channels = parseCompactXmltv(xml);
      epgCache = {
        fetchedAt: Date.now(),
        updatedAt: new Date().toISOString(),
        channels
      };
      return epgCache;
    } catch (err) {
      console.error("EPG fetch error:", err?.message || err);
      return epgCache;
    } finally {
      epgFetchPromise = null;
    }
  })();
  return epgFetchPromise;
}

app.get("/api/epg", async (req, res) => {
  const ip = getClientIp(req);
  if (!checkRateLimit(`epg:${ip}`, 20, 60_000)) {
    res.status(429).json({ error: "EPG istek limiti aşıldı." });
    return;
  }
  const data = await getCachedEpg();
  res.setHeader("Cache-Control", "public, max-age=900");
  res.json({ updatedAt: data.updatedAt, channels: data.channels });
});

// ============================================================
// Private Device-Gated Live TV Playlist (hidden from public GitHub)
// ============================================================
const PLAYLIST_CACHE_TTL_MS = 10 * 60_000;
let playlistCache = { content: "", updatedAt: "", fetchedAt: 0 };

async function getPrivatePlaylist(force = false) {
  if (!force && playlistCache.content && Date.now() - playlistCache.fetchedAt < PLAYLIST_CACHE_TTL_MS) {
    return playlistCache;
  }
  const snap = await db.collection("privateAssets").doc("playlist").get();
  if (!snap.exists) {
    return { content: "", updatedAt: "", fetchedAt: Date.now() };
  }
  const data = snap.data() || {};
  playlistCache = {
    content: typeof data.content === "string" ? data.content : "",
    updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : "",
    fetchedAt: Date.now()
  };
  return playlistCache;
}

app.get("/api/playlist", async (req, res) => {
  try {
    const ip = getClientIp(req);
    if (!checkRateLimit(`playlist:${ip}`, 20, 60_000)) {
      res.status(429).send("Çok fazla istek.");
      return;
    }
    const code = String(req.query?.code || "").trim().toUpperCase();
    if (!CODE_RE.test(code)) {
      res.status(403).send("Yetkisiz cihaz.");
      return;
    }
    const state = computeDeviceStateResponse(code);
    if (!state.allowed) {
      res.status(403).send("Cihaz onaylı değil.");
      return;
    }
    const data = await getPrivatePlaylist(false);
    if (!data.content) {
      res.status(404).send("Kanal listesi bulunamadı.");
      return;
    }
    res.setHeader("Content-Type", "application/x-mpegURL; charset=utf-8");
    res.setHeader("Cache-Control", "private, max-age=300");
    res.send(data.content);
  } catch (err) {
    console.error("playlist GET error:", err?.message || err);
    res.status(500).send("Kanal listesi alınamadı.");
  }
});

app.post("/api/admin/playlist", express.json({ limit: "1mb" }), requireAdmin, async (req, res) => {
  try {
    const content = typeof req.body?.content === "string" ? req.body.content : "";
    if (!content.trim() || !content.includes("#EXTINF")) {
      res.status(400).json({ error: "Geçersiz M3U içeriği." });
      return;
    }
    if (content.length > 900_000) {
      res.status(413).json({ error: "Kanal listesi boyutu sınırı aştı." });
      return;
    }
    const updatedAt = new Date().toISOString();
    await db.collection("privateAssets").doc("playlist").set({
      content,
      updatedAt
    });
    playlistCache = { content, updatedAt, fetchedAt: Date.now() };
    res.json({ ok: true, updatedAt, bytes: content.length });
  } catch (err) {
    console.error("playlist POST error:", err?.message || err);
    res.status(500).json({ error: "Kanal listesi kaydedilemedi." });
  }
});

app.delete("/api/admin/playlist", requireAdmin, async (_req, res) => {
  try {
    await db.collection("privateAssets").doc("playlist").delete().catch(() => {});
    playlistCache = { content: "", updatedAt: "", fetchedAt: Date.now() };
    res.json({ ok: true });
  } catch (err) {
    console.error("playlist DELETE error:", err?.message || err);
    res.status(500).json({ error: "Ana kanal listesi silinemedi." });
  }
});

// ============================================================
// Managed Default M3U Lists & CloudStream Repos (Admin -> All Devices)
// ============================================================
const DEFAULT_SEED_REPOS = [
  "https://raw.githubusercontent.com/Wiojelt/WioLand/builds/repo.json",
  "https://repo.bigbullapp.com/repo.json"
];
let defaultsCache = {
  m3uLists: [],
  repoUrls: [...DEFAULT_SEED_REPOS],
  removedRepoUrls: [],
  removedM3uIds: [],
  removedM3uUrls: [],
  pushVersion: 0,
  updatedAt: "",
  fetchedAt: 0
};
const managedM3uContentCache = new Map();

function sanitizeHttpUrl(raw) {
  const s = String(raw || "").trim();
  if (!/^https?:\/\/\S+$/i.test(s) || s.length > 500) return "";
  return s;
}

function sanitizeM3uId(raw) {
  return String(raw || "").trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48);
}

function sanitizeM3uLists(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const item of raw.slice(0, 30)) {
    const sourceType = item?.sourceType === "file" ? "file" : "url";
    const name = String(item?.name || "").trim().slice(0, 60) || "M3U Liste";
    if (sourceType === "file") {
      const id = sanitizeM3uId(item?.id);
      if (!id || seen.has(`file:${id}`)) continue;
      seen.add(`file:${id}`);
      out.push({ id, name, url: "", sourceType: "file", enabled: item?.enabled !== false });
    } else {
      const url = sanitizeHttpUrl(item?.url);
      if (!url || seen.has(`url:${url}`)) continue;
      seen.add(`url:${url}`);
      const id = sanitizeM3uId(item?.id) || sha256Hex(url).slice(0, 12);
      out.push({ id, name, url, sourceType: "url", enabled: item?.enabled !== false });
    }
  }
  return out;
}

function sanitizeRepoUrls(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const item of raw.slice(0, 30)) {
    const url = sanitizeHttpUrl(item);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    out.push(url);
  }
  return out;
}

function sanitizeStringList(raw, max = 100) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const item of raw.slice(0, max)) {
    const s = String(item || "").trim();
    if (!s || seen.has(s)) continue;
    seen.add(s);
    out.push(s);
  }
  return out;
}

async function getManagedDefaults(force = false) {
  if (!force && defaultsCache.fetchedAt > 0 && Date.now() - defaultsCache.fetchedAt < 60_000) {
    return defaultsCache;
  }
  const snap = await db.collection("privateAssets").doc("defaults").get();
  if (!snap.exists) {
    defaultsCache = {
      m3uLists: [],
      repoUrls: [...DEFAULT_SEED_REPOS],
      removedRepoUrls: [],
      removedM3uIds: [],
      removedM3uUrls: [],
      pushVersion: liveDefaultsVersion,
      updatedAt: "",
      fetchedAt: Date.now()
    };
    return defaultsCache;
  }
  const data = snap.data() || {};
  const pv = Number.isFinite(Number(data.pushVersion)) ? Number(data.pushVersion) : 0;
  liveDefaultsVersion = Math.max(liveDefaultsVersion, pv);
  defaultsCache = {
    m3uLists: sanitizeM3uLists(data.m3uLists),
    repoUrls: sanitizeRepoUrls(data.repoUrls),
    removedRepoUrls: sanitizeStringList(data.removedRepoUrls, 100),
    removedM3uIds: sanitizeStringList(data.removedM3uIds, 100),
    removedM3uUrls: sanitizeStringList(data.removedM3uUrls, 100),
    pushVersion: pv,
    updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : "",
    fetchedAt: Date.now()
  };
  return defaultsCache;
}

// Warm up liveDefaultsVersion on startup so device watch signatures match immediately
setTimeout(() => {
  void getManagedDefaults(true).catch(() => {});
}, 1500).unref?.();

app.get("/api/admin/defaults", requireAdmin, async (_req, res) => {
  try {
    const [data, primary] = await Promise.all([
      getManagedDefaults(true),
      getPrivatePlaylist(false).catch(() => ({ content: "", updatedAt: "" }))
    ]);
    let primaryPlaylist = null;
    if (primary && primary.content) {
      const channelCount = (primary.content.match(/#EXTINF:/gi) || []).length;
      primaryPlaylist = {
        name: "BeqTV Kanallar (Sunucu Ana Listesi)",
        channelCount,
        bytes: primary.content.length,
        updatedAt: primary.updatedAt || ""
      };
    }
    res.json({
      m3uLists: data.m3uLists,
      repoUrls: data.repoUrls,
      primaryPlaylist,
      removedRepoUrls: data.removedRepoUrls,
      removedM3uIds: data.removedM3uIds,
      removedM3uUrls: data.removedM3uUrls,
      pushVersion: data.pushVersion,
      updatedAt: data.updatedAt
    });
  } catch (err) {
    console.error("admin defaults GET error:", err?.message || err);
    res.status(500).json({ error: "Kaynak ayarları alınamadı." });
  }
});

app.post("/api/admin/defaults/m3u", express.json({ limit: "1mb" }), requireAdmin, async (req, res) => {
  try {
    const name = String(req.body?.name || "").trim().slice(0, 60) || "Yüklenen M3U";
    const content = typeof req.body?.content === "string" ? req.body.content : "";
    if (!content.trim() || !content.includes("#EXTINF")) {
      res.status(400).json({ error: "Geçersiz M3U dosyası (#EXTINF bulunamadı)." });
      return;
    }
    if (content.length > 900_000) {
      res.status(413).json({ error: "M3U dosyası 900 KB sınırını aşıyor." });
      return;
    }
    const id = `m3u_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
    const updatedAt = new Date().toISOString();
    await db.collection("privateAssets").doc(`adminM3u_${id}`).set({
      id,
      name,
      content,
      updatedAt
    });
    managedM3uContentCache.set(id, { content, fetchedAt: Date.now() });
    res.json({ id, name, sourceType: "file", bytes: content.length });
  } catch (err) {
    console.error("admin defaults m3u upload error:", err?.message || err);
    res.status(500).json({ error: "M3U dosyası sunucuya yüklenemedi." });
  }
});

app.post("/api/admin/defaults", requireAdmin, async (req, res) => {
  try {
    const current = await getManagedDefaults(true);
    const m3uLists = sanitizeM3uLists(req.body?.m3uLists);
    const repoUrls = sanitizeRepoUrls(req.body?.repoUrls);

    const nextRepoSet = new Set(repoUrls.map(u => u.toLowerCase()));
    const nextM3uIdSet = new Set(m3uLists.map(i => i.id).filter(Boolean));
    const nextM3uUrlSet = new Set(m3uLists.map(i => (i.url || "").toLowerCase()).filter(Boolean));

    const removedRepoSet = new Set(current.removedRepoUrls.filter(u => !nextRepoSet.has(u.toLowerCase())));
    for (const oldUrl of current.repoUrls) {
      if (!nextRepoSet.has(oldUrl.toLowerCase())) removedRepoSet.add(oldUrl);
    }

    const removedM3uIdSet = new Set(current.removedM3uIds.filter(id => !nextM3uIdSet.has(id)));
    const removedM3uUrlSet = new Set(current.removedM3uUrls.filter(u => !nextM3uUrlSet.has(u.toLowerCase())));
    for (const oldItem of current.m3uLists) {
      if (oldItem.sourceType === "file" && oldItem.id && !nextM3uIdSet.has(oldItem.id)) {
        removedM3uIdSet.add(oldItem.id);
        managedM3uContentCache.delete(oldItem.id);
        await db.collection("privateAssets").doc(`adminM3u_${oldItem.id}`).delete().catch(() => {});
      } else if (oldItem.url && !nextM3uUrlSet.has(oldItem.url.toLowerCase())) {
        removedM3uUrlSet.add(oldItem.url);
        if (oldItem.id) removedM3uIdSet.add(oldItem.id);
      }
    }

    const removedRepoUrls = Array.from(removedRepoSet).slice(-100);
    const removedM3uIds = Array.from(removedM3uIdSet).slice(-100);
    const removedM3uUrls = Array.from(removedM3uUrlSet).slice(-100);
    const updatedAt = new Date().toISOString();

    await db.collection("privateAssets").doc("defaults").set({
      m3uLists,
      repoUrls,
      removedRepoUrls,
      removedM3uIds,
      removedM3uUrls,
      pushVersion: current.pushVersion,
      updatedAt
    });
    defaultsCache = {
      m3uLists,
      repoUrls,
      removedRepoUrls,
      removedM3uIds,
      removedM3uUrls,
      pushVersion: current.pushVersion,
      updatedAt,
      fetchedAt: Date.now()
    };
    res.json({
      m3uLists,
      repoUrls,
      removedRepoUrls,
      removedM3uIds,
      removedM3uUrls,
      pushVersion: current.pushVersion,
      updatedAt
    });
  } catch (err) {
    console.error("admin defaults POST error:", err?.message || err);
    res.status(500).json({ error: "Kaynak ayarları kaydedilemedi." });
  }
});

app.post("/api/admin/defaults/push", requireAdmin, async (_req, res) => {
  try {
    const current = await getManagedDefaults(true);
    const nextVersion = Math.max(liveDefaultsVersion, current.pushVersion) + 1;
    const updatedAt = new Date().toISOString();
    await db.collection("privateAssets").doc("defaults").set({
      m3uLists: current.m3uLists,
      repoUrls: current.repoUrls,
      removedRepoUrls: current.removedRepoUrls,
      removedM3uIds: current.removedM3uIds,
      removedM3uUrls: current.removedM3uUrls,
      pushVersion: nextVersion,
      updatedAt
    });
    liveDefaultsVersion = nextVersion;
    defaultsCache = {
      m3uLists: current.m3uLists,
      repoUrls: current.repoUrls,
      removedRepoUrls: current.removedRepoUrls,
      removedM3uIds: current.removedM3uIds,
      removedM3uUrls: current.removedM3uUrls,
      pushVersion: nextVersion,
      updatedAt,
      fetchedAt: Date.now()
    };
    bumpLiveState("defaults_push");
    res.json({
      ok: true,
      m3uLists: current.m3uLists,
      repoUrls: current.repoUrls,
      removedRepoUrls: current.removedRepoUrls,
      removedM3uIds: current.removedM3uIds,
      removedM3uUrls: current.removedM3uUrls,
      pushVersion: nextVersion,
      updatedAt
    });
  } catch (err) {
    console.error("admin defaults push error:", err?.message || err);
    res.status(500).json({ error: "Kaynaklar cihazlara gönderilemedi." });
  }
});

app.get("/api/device/defaults", async (req, res) => {
  try {
    const ip = getClientIp(req);
    if (!checkRateLimit(`defs:${ip}`, 30, 60_000)) {
      res.status(429).json({ error: "Çok fazla istek." });
      return;
    }
    const code = String(req.query?.code || "").trim().toUpperCase();
    if (!CODE_RE.test(code)) {
      res.status(403).json({ error: "Yetkisiz cihaz." });
      return;
    }
    const state = computeDeviceStateResponse(code);
    if (!state.allowed) {
      res.status(403).json({ error: "Cihaz onaylı değil." });
      return;
    }
    const data = await getManagedDefaults(false);
    res.setHeader("Cache-Control", "no-store");
    res.json({
      m3uLists: data.m3uLists,
      repoUrls: data.repoUrls,
      removedRepoUrls: data.removedRepoUrls,
      removedM3uIds: data.removedM3uIds,
      removedM3uUrls: data.removedM3uUrls,
      pushVersion: data.pushVersion,
      updatedAt: data.updatedAt
    });
  } catch (err) {
    console.error("device defaults GET error:", err?.message || err);
    res.status(500).json({ error: "Kaynaklar alınamadı." });
  }
});

app.get("/api/device/defaults/m3u/:id", async (req, res) => {
  try {
    const ip = getClientIp(req);
    if (!checkRateLimit(`defsm3u:${ip}`, 30, 60_000)) {
      res.status(429).send("Çok fazla istek.");
      return;
    }
    const code = String(req.query?.code || "").trim().toUpperCase();
    if (!CODE_RE.test(code)) {
      res.status(403).send("Yetkisiz cihaz.");
      return;
    }
    const state = computeDeviceStateResponse(code);
    if (!state.allowed) {
      res.status(403).send("Cihaz onaylı değil.");
      return;
    }
    const id = sanitizeM3uId(req.params?.id);
    if (!id) {
      res.status(400).send("Geçersiz M3U kimliği.");
      return;
    }
    const cached = managedM3uContentCache.get(id);
    if (cached && Date.now() - cached.fetchedAt < 10 * 60_000) {
      res.setHeader("Content-Type", "application/x-mpegURL; charset=utf-8");
      res.setHeader("Cache-Control", "private, max-age=300");
      res.send(cached.content);
      return;
    }
    const snap = await db.collection("privateAssets").doc(`adminM3u_${id}`).get();
    if (!snap.exists) {
      res.status(404).send("M3U dosyası bulunamadı.");
      return;
    }
    const content = typeof snap.data()?.content === "string" ? snap.data().content : "";
    if (!content) {
      res.status(404).send("M3U içeriği boş.");
      return;
    }
    managedM3uContentCache.set(id, { content, fetchedAt: Date.now() });
    res.setHeader("Content-Type", "application/x-mpegURL; charset=utf-8");
    res.setHeader("Cache-Control", "private, max-age=300");
    res.send(content);
  } catch (err) {
    console.error("device defaults m3u GET error:", err?.message || err);
    res.status(500).send("M3U alınamadı.");
  }
});

// ============================================================
// Cloud Sync Backup (Favorites + Watch History across Phone ↔ TV)
// ============================================================
function normalizeSyncKey(raw) {
  return String(raw || "").trim().toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 32);
}

app.get("/api/device/sync", async (req, res) => {
  try {
    const ip = getClientIp(req);
    if (!checkRateLimit(`syncg:${ip}`, 30, 60_000)) {
      res.status(429).json({ error: "Çok fazla senkronizasyon isteği." });
      return;
    }
    const key = normalizeSyncKey(req.query?.key);
    if (key.length < 6) {
      res.status(400).json({ error: "Geçersiz senkron kodu (en az 6 karakter)." });
      return;
    }
    const snap = await db.collection("deviceSync").doc(sha256Hex(`sync:${key}`)).get();
    if (!snap.exists) {
      res.json({ found: false, payload: null, updatedAt: null });
      return;
    }
    const data = snap.data() || {};
    res.json({ found: true, payload: data.payload || null, updatedAt: data.updatedAt || null });
  } catch (err) {
    console.error("sync GET error:", err?.message || err);
    res.status(500).json({ error: "Bulut yedeği alınamadı." });
  }
});

app.post("/api/device/sync", async (req, res) => {
  try {
    const ip = getClientIp(req);
    if (!checkRateLimit(`syncp:${ip}`, 20, 60_000)) {
      res.status(429).json({ error: "Çok fazla senkronizasyon isteği." });
      return;
    }
    const key = normalizeSyncKey(req.body?.key);
    if (key.length < 6) {
      res.status(400).json({ error: "Geçersiz senkron kodu (en az 6 karakter)." });
      return;
    }
    const rawPayload = req.body?.payload;
    if (!rawPayload || typeof rawPayload !== "object") {
      res.status(400).json({ error: "Geçersiz yedek verisi." });
      return;
    }
    const serialized = JSON.stringify(rawPayload);
    if (serialized.length > 200_000) {
      res.status(413).json({ error: "Yedek verisi çok büyük." });
      return;
    }
    const updatedAt = new Date().toISOString();
    await db.collection("deviceSync").doc(sha256Hex(`sync:${key}`)).set({
      payload: rawPayload,
      updatedAt
    });
    res.json({ ok: true, updatedAt });
  } catch (err) {
    console.error("sync POST error:", err?.message || err);
    res.status(500).json({ error: "Bulut yedeği kaydedilemedi." });
  }
});

// ============================================================
// Shared Crowd Source Index (Instant TV/Mobile Source Lookup)
// ============================================================
const SOURCE_INDEX_CACHE_MAX = 1500;
const SOURCE_INDEX_CACHE_TTL_MS = 15 * 60 * 1000;
const SOURCE_INDEX_ENTRY_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const SOURCE_INDEX_WRITE_DEDUP_MS = 6 * 60 * 60 * 1000;
const SOURCE_INDEX_MAX_PER_TITLE = 12;
const sourceIndexCache = new Map();

function normalizeSourceBucket(type) {
  const t = String(type || "").trim().toLowerCase();
  if (t === "tvseries" || t === "anime" || t === "series" || t === "tv") {
    return "series";
  }
  return "movie";
}

function normalizeSourceTitleSlug(title) {
  return String(title || "")
    .replace(/[İIı]/g, "i")
    .replace(/[Ğğ]/g, "g")
    .replace(/[Üü]/g, "u")
    .replace(/[Şş]/g, "s")
    .replace(/[Öö]/g, "o")
    .replace(/[Çç]/g, "c")
    .toLowerCase()
    .replace(/\((?:19|20)\d{2}\)|\[(?:19|20)\d{2}\]/g, " ")
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 80);
}

function buildCanonicalSourceKey(title, type) {
  const slug = normalizeSourceTitleSlug(title);
  if (slug.length < 2) return "";
  return `${normalizeSourceBucket(type)}::${slug}`;
}

function sourceDocId(key) {
  return sha256Hex(`src:${key}`);
}

function getCachedSourceIndex(key) {
  const hit = sourceIndexCache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.fetchedAt > SOURCE_INDEX_CACHE_TTL_MS) {
    sourceIndexCache.delete(key);
    return null;
  }
  sourceIndexCache.delete(key);
  sourceIndexCache.set(key, hit);
  return hit.sources;
}

function setCachedSourceIndex(key, sources) {
  sourceIndexCache.delete(key);
  sourceIndexCache.set(key, { sources, fetchedAt: Date.now() });
  while (sourceIndexCache.size > SOURCE_INDEX_CACHE_MAX) {
    const oldest = sourceIndexCache.keys().next().value;
    if (!oldest) break;
    sourceIndexCache.delete(oldest);
  }
}

function pruneAndSortSources(list, now = Date.now()) {
  if (!Array.isArray(list)) return [];
  const valid = [];
  const seen = new Set();
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const pluginId = String(item.pluginId || "").trim().slice(0, 120);
    const url = String(item.url || "").trim().slice(0, 500);
    if (!pluginId || !/^https?:\/\/[^\s]{4,}$/i.test(url)) continue;
    const ts = Date.parse(item.lastVerifiedAt || "");
    if (Number.isFinite(ts) && now - ts > SOURCE_INDEX_ENTRY_TTL_MS) continue;
    const dk = `${pluginId}@@${url}`;
    if (seen.has(dk)) continue;
    seen.add(dk);
    valid.push({
      pluginId,
      pluginName: String(item.pluginName || pluginId).trim().slice(0, 100),
      pluginLanguage: String(item.pluginLanguage || "").trim().slice(0, 16),
      repoName: String(item.repoName || "").trim().slice(0, 80),
      url,
      name: String(item.name || "").trim().slice(0, 160),
      type: typeof item.type === "string" ? item.type.trim().slice(0, 24) : undefined,
      year:
        typeof item.year === "number" && item.year >= 1900 && item.year <= 2100
          ? Math.round(item.year)
          : undefined,
      quality: typeof item.quality === "string" ? item.quality.trim().slice(0, 24) : undefined,
      posterUrl:
        typeof item.posterUrl === "string" && /^https?:\/\/[^\s]{4,}$/i.test(item.posterUrl.trim())
          ? item.posterUrl.trim().slice(0, 500)
          : undefined,
      verifiedCount: Math.max(1, Math.min(10000, Number(item.verifiedCount || 1))),
      lastVerifiedAt:
        typeof item.lastVerifiedAt === "string" && item.lastVerifiedAt
          ? item.lastVerifiedAt
          : new Date(now).toISOString()
    });
  }
  valid.sort((a, b) => {
    const countDiff = (b.verifiedCount || 1) - (a.verifiedCount || 1);
    if (countDiff !== 0) return countDiff;
    return String(b.lastVerifiedAt || "").localeCompare(String(a.lastVerifiedAt || ""));
  });
  return valid.slice(0, SOURCE_INDEX_MAX_PER_TITLE);
}

function isAllowedSourceDeviceCode(rawCode) {
  const code = String(rawCode || "").trim().toUpperCase();
  if (!CODE_RE.test(code)) return false;
  return computeDeviceStateResponse(code).allowed;
}

async function loadSourcesForKeys(keys) {
  const result = new Map();
  const uncached = [];
  for (const key of keys) {
    if (!key || result.has(key)) continue;
    const cached = getCachedSourceIndex(key);
    if (cached !== null) {
      result.set(key, cached);
    } else {
      uncached.push(key);
    }
  }
  if (uncached.length > 0) {
    const refs = uncached.map(k => db.collection("sourceIndex").doc(sourceDocId(k)));
    const snaps = await db.getAll(...refs);
    for (let i = 0; i < uncached.length; i += 1) {
      const k = uncached[i];
      const snap = snaps[i];
      const sources = snap && snap.exists ? pruneAndSortSources(snap.data()?.sources) : [];
      setCachedSourceIndex(k, sources);
      result.set(k, sources);
    }
  }
  return result;
}

app.get("/api/sources/lookup", async (req, res) => {
  try {
    const ip = getClientIp(req);
    if (!checkRateLimit(`srcget:${ip}`, 120, 60_000)) {
      res.status(429).json({ error: "Çok fazla kaynak arama isteği." });
      return;
    }
    if (!isAllowedSourceDeviceCode(req.query?.code)) {
      res.status(403).json({ error: "Yetkisiz cihaz." });
      return;
    }
    const title = String(req.query?.title || "").trim();
    const originalTitle = String(req.query?.originalTitle || "").trim();
    const type = normalizeSourceBucket(req.query?.type);
    const primaryKey = buildCanonicalSourceKey(title, type);
    const altKey = originalTitle ? buildCanonicalSourceKey(originalTitle, type) : "";
    const keys = [primaryKey, altKey].filter((k, idx, arr) => Boolean(k) && arr.indexOf(k) === idx);
    if (keys.length === 0) {
      res.json({ found: false, key: "", sources: [] });
      return;
    }
    const loaded = await loadSourcesForKeys(keys);
    const merged = pruneAndSortSources(
      keys.flatMap(k => loaded.get(k) || [])
    );
    res.setHeader("Cache-Control", "private, max-age=180");
    res.json({ found: merged.length > 0, key: primaryKey || altKey, sources: merged });
  } catch (err) {
    console.error("sources lookup GET error:", err?.message || err);
    res.status(500).json({ error: "Kaynak indeksi okunamadı." });
  }
});

app.post("/api/sources/lookup-batch", async (req, res) => {
  try {
    const ip = getClientIp(req);
    if (!checkRateLimit(`srcbatch:${ip}`, 40, 60_000)) {
      res.status(429).json({ error: "Çok fazla toplu kaynak arama isteği." });
      return;
    }
    if (!isAllowedSourceDeviceCode(req.body?.code)) {
      res.status(403).json({ error: "Yetkisiz cihaz." });
      return;
    }
    const rawItems = Array.isArray(req.body?.items) ? req.body.items.slice(0, 40) : [];
    const allKeys = [];
    const keySet = new Set();
    for (const item of rawItems) {
      if (!item || typeof item !== "object") continue;
      const type = normalizeSourceBucket(item.type);
      const k1 = buildCanonicalSourceKey(item.title, type);
      const k2 = item.originalTitle ? buildCanonicalSourceKey(item.originalTitle, type) : "";
      for (const k of [k1, k2]) {
        if (k && !keySet.has(k) && allKeys.length < 60) {
          keySet.add(k);
          allKeys.push(k);
        }
      }
    }
    if (allKeys.length === 0) {
      res.json({ results: {} });
      return;
    }
    const loaded = await loadSourcesForKeys(allKeys);
    const results = {};
    for (const [k, list] of loaded.entries()) {
      if (list.length > 0) results[k] = list;
    }
    res.json({ results });
  } catch (err) {
    console.error("sources lookup-batch POST error:", err?.message || err);
    res.status(500).json({ error: "Toplu kaynak araması başarısız." });
  }
});

app.post("/api/sources/report", async (req, res) => {
  try {
    const ip = getClientIp(req);
    if (!checkRateLimit(`srcrep:${ip}`, 90, 60_000)) {
      res.status(429).json({ error: "Çok fazla kaynak bildirim isteği." });
      return;
    }
    if (!isAllowedSourceDeviceCode(req.body?.code)) {
      res.status(403).json({ error: "Yetkisiz cihaz." });
      return;
    }
    const title = String(req.body?.title || "").trim().slice(0, 160);
    const originalTitle = String(req.body?.originalTitle || "").trim().slice(0, 160);
    const type = normalizeSourceBucket(req.body?.type);
    const rawSource = req.body?.source;
    if (!rawSource || typeof rawSource !== "object") {
      res.status(400).json({ error: "Geçersiz kaynak verisi." });
      return;
    }
    const pluginId = String(rawSource.pluginId || "").trim().slice(0, 120);
    const url = String(rawSource.url || "").trim().slice(0, 500);
    if (!pluginId || !/^https?:\/\/[^\s]{4,}$/i.test(url)) {
      res.status(400).json({ error: "Geçersiz eklenti veya kaynak adresi." });
      return;
    }
    const primaryKey = buildCanonicalSourceKey(title, type);
    const altKey = originalTitle ? buildCanonicalSourceKey(originalTitle, type) : "";
    const keys = [primaryKey, altKey].filter((k, idx, arr) => Boolean(k) && arr.indexOf(k) === idx);
    if (keys.length === 0) {
      res.status(400).json({ error: "Geçersiz içerik başlığı." });
      return;
    }

    const now = Date.now();
    const nowIso = new Date(now).toISOString();
    const incoming = {
      pluginId,
      pluginName: String(rawSource.pluginName || pluginId).trim().slice(0, 100),
      pluginLanguage: String(rawSource.pluginLanguage || "").trim().slice(0, 16),
      repoName: String(rawSource.repoName || "").trim().slice(0, 80),
      url,
      name: String(rawSource.name || title).trim().slice(0, 160),
      type: typeof rawSource.type === "string" ? rawSource.type.trim().slice(0, 24) : undefined,
      year:
        typeof rawSource.year === "number" && rawSource.year >= 1900 && rawSource.year <= 2100
          ? Math.round(rawSource.year)
          : undefined,
      quality:
        typeof rawSource.quality === "string" ? rawSource.quality.trim().slice(0, 24) : undefined,
      posterUrl:
        typeof rawSource.posterUrl === "string" &&
        /^https?:\/\/[^\s]{4,}$/i.test(rawSource.posterUrl.trim())
          ? rawSource.posterUrl.trim().slice(0, 500)
          : undefined,
      verifiedCount: 1,
      lastVerifiedAt: nowIso
    };

    const existingMap = await loadSourcesForKeys(keys);
    let wroteAny = false;
    for (const key of keys) {
      const current = existingMap.get(key) || [];
      const prevMatch = current.find(s => s.pluginId === pluginId && s.url === url);
      if (prevMatch) {
        const prevTs = Date.parse(prevMatch.lastVerifiedAt || "");
        if (Number.isFinite(prevTs) && now - prevTs < SOURCE_INDEX_WRITE_DEDUP_MS) {
          continue;
        }
      }
      const nextEntry = {
        ...incoming,
        verifiedCount: (prevMatch?.verifiedCount || 0) + 1,
        lastVerifiedAt: nowIso
      };
      const merged = pruneAndSortSources(
        [nextEntry, ...current.filter(s => !(s.pluginId === pluginId && s.url === url))],
        now
      );
      await db
        .collection("sourceIndex")
        .doc(sourceDocId(key))
        .set(
          {
            key,
            title: title || originalTitle,
            bucket: type,
            sources: merged,
            updatedAt: nowIso
          },
          { merge: true }
        );
      setCachedSourceIndex(key, merged);
      wroteAny = true;
    }

    res.json({ ok: true, wrote: wroteAny, keys });
  } catch (err) {
    console.error("sources report POST error:", err?.message || err);
    res.status(500).json({ error: "Kaynak indeksi güncellenemedi." });
  }
});

// ============================================================
// Hourly Expired Session Cleanup
// ============================================================
async function cleanupExpiredSessions() {
  const now = Date.now();
  for (const col of ["adminPairSessions", "adminSessions"]) {
    try {
      const snap = await db.collection(col).limit(200).get();
      for (const doc of snap.docs) {
        const expMs = Date.parse(doc.data()?.expiresAt || "");
        if (!Number.isFinite(expMs) || now > expMs) {
          await doc.ref.delete().catch(() => {});
        }
      }
    } catch {
      // ignore cleanup error
    }
  }
}
setInterval(() => void cleanupExpiredSessions(), 60 * 60_000).unref?.();
setTimeout(() => void cleanupExpiredSessions(), 30_000).unref?.();

app.use(express.static(path.join(__dirname, "public")));
app.use((_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

const port = Number(process.env.PORT || 8080);
app.listen(port, "0.0.0.0", () => {
  console.log(`BeqTV Admin Panel listening on :${port} (db: ${DATABASE_ID})`);
});
