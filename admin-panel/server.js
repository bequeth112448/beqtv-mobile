import express from "express";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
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

// Public endpoint called by BeqTV mobile/TV app: auto-registers unknown devices as "pending"
app.post("/api/device/check", async (req, res) => {
  try {
    const code = normalizeDeviceCode(req.body?.code);
    if (!CODE_RE.test(code)) {
      res.status(400).json({ error: "Geçersiz cihaz kodu." });
      return;
    }
    const deviceType = req.body?.deviceType === "tv" ? "tv" : "mobile";
    const appVersion = String(req.body?.appVersion || "").trim().slice(0, 24);
    const nowIso = new Date().toISOString();

    const [gate, devSnap] = await Promise.all([
      getGateConfig(),
      db.collection("devices").doc(code).get()
    ]);

    const ref = db.collection("devices").doc(code);
    let record;
    if (!devSnap.exists) {
      record = {
        code,
        status: "pending",
        deviceType,
        ownerUid: `device:${code}`,
        ...(appVersion ? { appVersion } : {}),
        createdAt: nowIso,
        updatedAt: nowIso,
        lastSeenAt: nowIso
      };
      await ref.set(record);
    } else {
      record = devSnap.data() || {};
      const patch = { lastSeenAt: nowIso, updatedAt: nowIso };
      if (appVersion) patch.appVersion = appVersion;
      await ref.update(patch).catch(() => {});
      record = { ...record, ...patch };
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
    res.json({ gateEnabled: gate.gateEnabled, updatedAt: gate.updatedAt, devices });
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
    const expiresAt = String(req.body?.expiresAt || "").trim().slice(0, 40);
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

app.use(express.static(path.join(__dirname, "public")));
app.use((_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

const port = Number(process.env.PORT || 8080);
app.listen(port, "0.0.0.0", () => {
  console.log(`BeqTV Admin Panel listening on :${port} (db: ${DATABASE_ID})`);
});
