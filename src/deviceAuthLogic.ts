export type DeviceRecord = {
  code: string;
  label?: string;
  addedAt: string;
  expiresAt?: string;
};

export type DeviceRegistry = {
  gateEnabled: boolean;
  updatedAt: string;
  approved: DeviceRecord[];
  blocked: DeviceRecord[];
};

export type DeviceAccessResult = {
  allowed: boolean;
  reason: "admin" | "gate_disabled" | "approved" | "pending" | "blocked" | "expired";
  entry?: DeviceRecord;
};

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

// Pure-JS SHA-256 (sync, zero native/WebCrypto dependencies — works in Hermes & Node tests)
const SHA256_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
];

function rotr(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits));
}

export function sha256Hex(input: string): string {
  const bytes: number[] = [];
  for (let i = 0; i < input.length; i++) {
    let code = input.charCodeAt(i);
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
  }
  const bitLen = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  bytes.push(
    (highBits >>> 24) & 0xff,
    (highBits >>> 16) & 0xff,
    (highBits >>> 8) & 0xff,
    highBits & 0xff,
    (lowBits >>> 24) & 0xff,
    (lowBits >>> 16) & 0xff,
    (lowBits >>> 8) & 0xff,
    lowBits & 0xff
  );

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;
  const w = new Array<number>(64).fill(0);

  for (let offset = 0; offset < bytes.length; offset += 64) {
    for (let i = 0; i < 16; i++) {
      const idx = offset + i * 4;
      w[i] =
        ((bytes[idx] << 24) |
          (bytes[idx + 1] << 16) |
          (bytes[idx + 2] << 8) |
          bytes[idx + 3]) >>>
        0;
    }
    for (let i = 16; i < 64; i++) {
      const s0 = (rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3)) >>> 0;
      const s1 = (rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10)) >>> 0;
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) >>> 0;
      const ch = ((e & f) ^ (~e & g)) >>> 0;
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) >>> 0;
      const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map(n => n.toString(16).padStart(8, "0"))
    .join("");
}

const ADMIN_PIN_SALT = "beqtv-admin-v1:";
// SHA-256 of "beqtv-admin-v1:112448"
export const ADMIN_PIN_HASH =
  "739bf9c370bf769deaf16383461f2635abee2f6b722fb00070de79a3bf5559d7";

export function verifyAdminPin(pin: string): boolean {
  const clean = (pin || "").trim();
  if (!clean) return false;
  return sha256Hex(`${ADMIN_PIN_SALT}${clean}`) === ADMIN_PIN_HASH;
}

export function normalizeDeviceCode(raw?: string): string {
  const cleaned = (raw || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .replace(/^BTV/, "");
  if (cleaned.length <= 4) {
    return cleaned ? `BTV-${cleaned}` : "";
  }
  const part1 = cleaned.slice(0, 4);
  const part2 = cleaned.slice(4, 6);
  return part2 ? `BTV-${part1}-${part2}` : `BTV-${part1}`;
}

export function generateDeviceCode(): string {
  let chars = "";
  for (let i = 0; i < 6; i++) {
    const idx = Math.floor(Math.random() * CODE_ALPHABET.length);
    chars += CODE_ALPHABET[idx];
  }
  return `BTV-${chars.slice(0, 4)}-${chars.slice(4, 6)}`;
}

export const EMPTY_DEVICE_REGISTRY: DeviceRegistry = {
  gateEnabled: true,
  updatedAt: "2026-12-30T00:00:00Z",
  approved: [],
  blocked: []
};

function sanitizeRecord(raw: unknown): DeviceRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const code = normalizeDeviceCode(typeof r.code === "string" ? r.code : "");
  if (!code) return null;
  return {
    code,
    label: typeof r.label === "string" && r.label.trim() ? r.label.trim() : undefined,
    addedAt:
      typeof r.addedAt === "string" && r.addedAt.trim()
        ? r.addedAt.trim()
        : new Date().toISOString(),
    expiresAt:
      typeof r.expiresAt === "string" && r.expiresAt.trim()
        ? r.expiresAt.trim()
        : undefined
  };
}

export function parseDeviceRegistryJson(rawText: string): DeviceRegistry {
  try {
    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object") return EMPTY_DEVICE_REGISTRY;
    const approved = Array.isArray(parsed.approved)
      ? parsed.approved.map(sanitizeRecord).filter((x): x is DeviceRecord => Boolean(x))
      : [];
    const blocked = Array.isArray(parsed.blocked)
      ? parsed.blocked.map(sanitizeRecord).filter((x): x is DeviceRecord => Boolean(x))
      : [];
    return {
      gateEnabled: parsed.gateEnabled !== false,
      updatedAt:
        typeof parsed.updatedAt === "string" && parsed.updatedAt.trim()
          ? parsed.updatedAt.trim()
          : new Date().toISOString(),
      approved,
      blocked
    };
  } catch {
    return EMPTY_DEVICE_REGISTRY;
  }
}

export function evaluateDeviceAccess(input: {
  deviceCode: string;
  isAdminUnlocked: boolean;
  registry: DeviceRegistry | null;
  nowMs?: number;
}): DeviceAccessResult {
  if (input.isAdminUnlocked) {
    return { allowed: true, reason: "admin" };
  }
  const registry = input.registry;
  if (!registry) {
    return { allowed: false, reason: "pending" };
  }
  if (!registry.gateEnabled) {
    return { allowed: true, reason: "gate_disabled" };
  }
  const target = normalizeDeviceCode(input.deviceCode);
  if (!target) {
    return { allowed: false, reason: "pending" };
  }
  const blockedEntry = registry.blocked.find(r => normalizeDeviceCode(r.code) === target);
  if (blockedEntry) {
    return { allowed: false, reason: "blocked", entry: blockedEntry };
  }
  const approvedEntry = registry.approved.find(r => normalizeDeviceCode(r.code) === target);
  if (!approvedEntry) {
    return { allowed: false, reason: "pending" };
  }
  if (approvedEntry.expiresAt) {
    const expMs = Date.parse(approvedEntry.expiresAt);
    const now = input.nowMs ?? Date.now();
    if (Number.isFinite(expMs) && now > expMs) {
      return { allowed: false, reason: "expired", entry: approvedEntry };
    }
  }
  return { allowed: true, reason: "approved", entry: approvedEntry };
}

export function upsertApprovedDevice(
  registry: DeviceRegistry,
  input: { code: string; label?: string; expiresAt?: string; nowIso?: string }
): DeviceRegistry {
  const code = normalizeDeviceCode(input.code);
  if (!code) return registry;
  const nowIso = input.nowIso || new Date().toISOString();
  const nextRecord: DeviceRecord = {
    code,
    label: input.label?.trim() || undefined,
    addedAt: nowIso,
    expiresAt: input.expiresAt?.trim() || undefined
  };
  return {
    ...registry,
    updatedAt: nowIso,
    blocked: registry.blocked.filter(r => normalizeDeviceCode(r.code) !== code),
    approved: [
      nextRecord,
      ...registry.approved.filter(r => normalizeDeviceCode(r.code) !== code)
    ]
  };
}

export function blockDevice(
  registry: DeviceRegistry,
  input: { code: string; label?: string; nowIso?: string }
): DeviceRegistry {
  const code = normalizeDeviceCode(input.code);
  if (!code) return registry;
  const nowIso = input.nowIso || new Date().toISOString();
  const existingLabel =
    input.label?.trim() ||
    registry.approved.find(r => normalizeDeviceCode(r.code) === code)?.label;
  return {
    ...registry,
    updatedAt: nowIso,
    approved: registry.approved.filter(r => normalizeDeviceCode(r.code) !== code),
    blocked: [
      { code, label: existingLabel, addedAt: nowIso },
      ...registry.blocked.filter(r => normalizeDeviceCode(r.code) !== code)
    ]
  };
}

export function removeDevice(
  registry: DeviceRegistry,
  rawCode: string,
  nowIso = new Date().toISOString()
): DeviceRegistry {
  const code = normalizeDeviceCode(rawCode);
  if (!code) return registry;
  return {
    ...registry,
    updatedAt: nowIso,
    approved: registry.approved.filter(r => normalizeDeviceCode(r.code) !== code),
    blocked: registry.blocked.filter(r => normalizeDeviceCode(r.code) !== code)
  };
}

export function setGateEnabled(
  registry: DeviceRegistry,
  enabled: boolean,
  nowIso = new Date().toISOString()
): DeviceRegistry {
  return {
    ...registry,
    gateEnabled: Boolean(enabled),
    updatedAt: nowIso
  };
}
