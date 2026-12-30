import assert from "node:assert/strict";
import test from "node:test";
import {
  blockDevice,
  EMPTY_DEVICE_REGISTRY,
  evaluateDeviceAccess,
  generateDeviceCode,
  normalizeDeviceCode,
  parseDeviceRegistryJson,
  removeDevice,
  setGateEnabled,
  upsertApprovedDevice,
  verifyAdminPin
} from "../src/deviceAuthLogic.ts";

test("verifyAdminPin accepts 112448 and rejects wrong PINs", () => {
  assert.equal(verifyAdminPin("112448"), true);
  assert.equal(verifyAdminPin(" 112448 "), true);
  assert.equal(verifyAdminPin("000000"), false);
  assert.equal(verifyAdminPin("112447"), false);
  assert.equal(verifyAdminPin(""), false);
});

test("normalizeDeviceCode and generateDeviceCode produce consistent BTV-XXXX-XX codes", () => {
  assert.equal(normalizeDeviceCode("btv-4k9m-28"), "BTV-4K9M-28");
  assert.equal(normalizeDeviceCode("4k9m28"), "BTV-4K9M-28");
  assert.equal(normalizeDeviceCode(""), "");
  const generated = generateDeviceCode();
  assert.match(generated, /^BTV-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{2}$/);
});

test("evaluateDeviceAccess enforces admin bypass, gate toggle, approved, pending, blocked, and expired states", () => {
  const base = EMPTY_DEVICE_REGISTRY;

  // Admin is never locked out (first install / new phone)
  assert.deepEqual(
    evaluateDeviceAccess({ deviceCode: "BTV-AAAA-11", isAdminUnlocked: true, registry: base }),
    { allowed: true, reason: "admin" }
  );

  // Pending device is blocked
  assert.equal(
    evaluateDeviceAccess({ deviceCode: "BTV-AAAA-11", isAdminUnlocked: false, registry: base })
      .allowed,
    false
  );
  assert.equal(
    evaluateDeviceAccess({ deviceCode: "BTV-AAAA-11", isAdminUnlocked: false, registry: base })
      .reason,
    "pending"
  );

  // Approved device is allowed
  const withApproved = upsertApprovedDevice(base, {
    code: "BTV-AAAA-11",
    label: "Salon TV",
    nowIso: "2026-12-30T00:00:00Z"
  });
  const ok = evaluateDeviceAccess({
    deviceCode: "btv aaaa 11",
    isAdminUnlocked: false,
    registry: withApproved
  });
  assert.equal(ok.allowed, true);
  assert.equal(ok.reason, "approved");

  // Expired approved device is blocked
  const withExpired = upsertApprovedDevice(base, {
    code: "BTV-BBBB-22",
    expiresAt: "2026-01-01T00:00:00Z",
    nowIso: "2025-12-01T00:00:00Z"
  });
  const expired = evaluateDeviceAccess({
    deviceCode: "BTV-BBBB-22",
    isAdminUnlocked: false,
    registry: withExpired,
    nowMs: Date.parse("2026-12-30T00:00:00Z")
  });
  assert.equal(expired.allowed, false);
  assert.equal(expired.reason, "expired");

  // Blocked device is rejected
  const withBlocked = blockDevice(withApproved, {
    code: "BTV-AAAA-11",
    nowIso: "2026-12-30T01:00:00Z"
  });
  const blocked = evaluateDeviceAccess({
    deviceCode: "BTV-AAAA-11",
    isAdminUnlocked: false,
    registry: withBlocked
  });
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.reason, "blocked");

  // Gate disabled allows everyone
  const disabled = setGateEnabled(withBlocked, false);
  assert.equal(
    evaluateDeviceAccess({ deviceCode: "BTV-CCCC-33", isAdminUnlocked: false, registry: disabled })
      .allowed,
    true
  );

  // Remove clears both approved and blocked
  const removed = removeDevice(withBlocked, "BTV-AAAA-11");
  assert.equal(removed.approved.length, 0);
  assert.equal(removed.blocked.length, 0);
});

test("parseDeviceRegistryJson handles valid and invalid payloads safely", () => {
  const parsed = parseDeviceRegistryJson(
    JSON.stringify({
      gateEnabled: true,
      updatedAt: "2026-12-30T00:00:00Z",
      approved: [{ code: "4k9m28", label: "Telefon" }],
      blocked: [{ code: "9x2a11" }]
    })
  );
  assert.equal(parsed.gateEnabled, true);
  assert.equal(parsed.approved[0]?.code, "BTV-4K9M-28");
  assert.equal(parsed.blocked[0]?.code, "BTV-9X2A-11");

  const fallback = parseDeviceRegistryJson("{invalid");
  assert.equal(fallback.gateEnabled, true);
  assert.deepEqual(fallback.approved, []);
});
