export type DevicePerfTier = "low" | "mid" | "high";

export type AdaptivePerfProfile = {
  tier: DevicePerfTier;
  fastSearchConcurrency: number;
  coldSearchConcurrency: number;
  coldSearchCap: number;
  activeColdSearches: number;
  altVerifyWorkers: number;
  movieBgStreamWorkers: number;
  platformPoolSize: number;
  platformTitleConcurrency: number;
  searchFlushFirstMs: number;
  searchFlushIntervalMs: number;
  platformFlushIntervalMs: number;
  playerBufferMaxMb: number;
  bgRefreshWorkers: number;
};

export type DeviceHardwareHints = {
  isTv: boolean;
  screenWidth: number;
  screenHeight: number;
  pixelRatio?: number;
  memoryClassMb?: number;
  cpuCores?: number;
  isLowRamDevice?: boolean;
};

const TIER_PROFILES: Record<DevicePerfTier, AdaptivePerfProfile> = {
  low: {
    tier: "low",
    fastSearchConcurrency: 8,
    coldSearchConcurrency: 3,
    coldSearchCap: 40,
    activeColdSearches: 6,
    altVerifyWorkers: 4,
    movieBgStreamWorkers: 3,
    platformPoolSize: 8,
    platformTitleConcurrency: 2,
    searchFlushFirstMs: 140,
    searchFlushIntervalMs: 550,
    platformFlushIntervalMs: 600,
    playerBufferMaxMb: 18,
    bgRefreshWorkers: 1
  },
  mid: {
    tier: "mid",
    fastSearchConcurrency: 16,
    coldSearchConcurrency: 5,
    coldSearchCap: 60,
    activeColdSearches: 12,
    altVerifyWorkers: 8,
    movieBgStreamWorkers: 6,
    platformPoolSize: 10,
    platformTitleConcurrency: 2,
    searchFlushFirstMs: 90,
    searchFlushIntervalMs: 400,
    platformFlushIntervalMs: 360,
    playerBufferMaxMb: 32,
    bgRefreshWorkers: 2
  },
  high: {
    tier: "high",
    fastSearchConcurrency: 20,
    coldSearchConcurrency: 6,
    coldSearchCap: 80,
    activeColdSearches: 16,
    altVerifyWorkers: 10,
    movieBgStreamWorkers: 8,
    platformPoolSize: 12,
    platformTitleConcurrency: 3,
    searchFlushFirstMs: 70,
    searchFlushIntervalMs: 320,
    platformFlushIntervalMs: 280,
    playerBufferMaxMb: 64,
    bgRefreshWorkers: 2
  }
};

let runtimeStallScore = 0;
let runtimeLastCheckAt = 0;

/**
 * Classifies a device into low / mid / high performance tiers safely.
 * Uses exact hardware hints when available (native APK), or conservative
 * JS-only heuristics (Platform.isTV, resolution, pixelRatio) so OTA works everywhere.
 */
export function detectDevicePerfTier(
  hints: DeviceHardwareHints,
  stallPressure = runtimeStallScore
): DevicePerfTier {
  let tier: DevicePerfTier = "mid";

  if (hints.isLowRamDevice) {
    tier = "low";
  } else if (typeof hints.memoryClassMb === "number" && hints.memoryClassMb > 0) {
    const isMultiCoreNonTv = !hints.isTv && typeof hints.cpuCores === "number" && hints.cpuCores >= 6;
    if (hints.isTv) {
      if (hints.memoryClassMb <= 128) {
        tier = "low";
      } else if (hints.memoryClassMb >= 512 && (!hints.cpuCores || hints.cpuCores >= 6)) {
        tier = "high";
      } else {
        tier = "mid";
      }
    } else if (hints.memoryClassMb <= 192 && !isMultiCoreNonTv) {
      tier = "low";
    } else if (hints.memoryClassMb >= 512 && (!hints.cpuCores || hints.cpuCores >= 8)) {
      tier = "high";
    } else {
      tier = "mid";
    }
  } else if (hints.isTv) {
    tier = "mid";
  } else {
    const pxW = hints.screenWidth * (hints.pixelRatio || 2);
    const pxH = hints.screenHeight * (hints.pixelRatio || 2);
    const totalPixels = Math.max(pxW * pxH, hints.screenWidth * hints.screenHeight);
    if (totalPixels >= 1080 * 2200) {
      tier = "high";
    } else if (totalPixels < 720 * 1280) {
      tier = "low";
    } else {
      tier = "mid";
    }
  }

  // Runtime self-protection: throttle down smoothly if JS frame stalls build up
  if (stallPressure >= 3) {
    if (tier === "high") return "mid";
    return "low";
  }
  return tier;
}

export function getAdaptivePerfProfile(
  hints: DeviceHardwareHints,
  stallPressure = runtimeStallScore
): AdaptivePerfProfile {
  const tier = detectDevicePerfTier(hints, stallPressure);
  return TIER_PROFILES[tier];
}

export function recordJsFrameStall(lagMs: number, now = Date.now()): void {
  if (lagMs >= 220) {
    runtimeStallScore = Math.min(6, runtimeStallScore + (lagMs >= 600 ? 2 : 1));
    runtimeLastCheckAt = now;
  } else if (runtimeStallScore > 0 && now - runtimeLastCheckAt > 20_000) {
    runtimeStallScore = Math.max(0, runtimeStallScore - 1);
    runtimeLastCheckAt = now;
  }
}

export function resetAdaptivePerfStalls(): void {
  runtimeStallScore = 0;
  runtimeLastCheckAt = 0;
}

export type PluginHealthRecord = {
  consecutiveFailures: number;
  totalSuccesses: number;
  totalFailures: number;
  avgLatencyMs: number;
  openUntil: number;
  openCount: number;
  lastUpdatedAt: number;
};

const CIRCUIT_FAIL_THRESHOLD = 6;
const CIRCUIT_BASE_COOLDOWN_MS = 2 * 60 * 1000; // 2 minutes
const CIRCUIT_MAX_COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes
const MAX_HEALTH_RECORDS = 160;

const pluginHealthMap = new Map<string, PluginHealthRecord>();

function getOrCreateHealth(pluginId: string, now: number): PluginHealthRecord {
  let rec = pluginHealthMap.get(pluginId);
  if (!rec) {
    rec = {
      consecutiveFailures: 0,
      totalSuccesses: 0,
      totalFailures: 0,
      avgLatencyMs: 0,
      openUntil: 0,
      openCount: 0,
      lastUpdatedAt: now
    };
    if (pluginHealthMap.size >= MAX_HEALTH_RECORDS) {
      const oldestKey = pluginHealthMap.keys().next().value;
      if (oldestKey) pluginHealthMap.delete(oldestKey);
    }
  } else {
    pluginHealthMap.delete(pluginId);
  }
  rec.lastUpdatedAt = now;
  pluginHealthMap.set(pluginId, rec);
  return rec;
}

export function recordPluginSuccess(
  pluginId: string | undefined,
  latencyMs = 0,
  now = Date.now()
): void {
  if (!pluginId) return;
  const rec = getOrCreateHealth(pluginId, now);
  rec.consecutiveFailures = 0;
  rec.totalSuccesses += 1;
  rec.openUntil = 0;
  if (latencyMs > 0) {
    rec.avgLatencyMs =
      rec.avgLatencyMs > 0
        ? Math.round(rec.avgLatencyMs * 0.6 + latencyMs * 0.4)
        : Math.round(latencyMs);
  }
}

export function recordPluginFailure(
  pluginId: string | undefined,
  now = Date.now()
): void {
  if (!pluginId) return;
  const rec = getOrCreateHealth(pluginId, now);
  rec.consecutiveFailures += 1;
  rec.totalFailures += 1;
  if (rec.consecutiveFailures >= CIRCUIT_FAIL_THRESHOLD) {
    rec.openCount += 1;
    const cooldown = Math.min(
      CIRCUIT_MAX_COOLDOWN_MS,
      CIRCUIT_BASE_COOLDOWN_MS * Math.pow(2, Math.max(0, rec.openCount - 1))
    );
    rec.openUntil = now + cooldown;
  }
}

export function isPluginCircuitOpen(
  pluginId: string | undefined,
  now = Date.now()
): boolean {
  if (!pluginId) return false;
  const rec = pluginHealthMap.get(pluginId);
  if (!rec || rec.openUntil <= 0) return false;
  if (now >= rec.openUntil) {
    // Half-open: allow one retry probe after cooldown expires
    rec.openUntil = 0;
    rec.consecutiveFailures = Math.max(0, CIRCUIT_FAIL_THRESHOLD - 1);
    return false;
  }
  return true;
}

export function getPluginHealthScore(pluginId: string | undefined): number {
  if (!pluginId) return 0;
  const rec = pluginHealthMap.get(pluginId);
  if (!rec) return 0;
  if (isPluginCircuitOpen(pluginId)) return -120;
  let score = 0;
  if (rec.totalSuccesses > 0) {
    const ratio = rec.totalSuccesses / (rec.totalSuccesses + rec.totalFailures);
    score += Math.round(ratio * 30);
  }
  if (rec.avgLatencyMs > 0) {
    if (rec.avgLatencyMs < 800) score += 25;
    else if (rec.avgLatencyMs < 1500) score += 10;
    else if (rec.avgLatencyMs >= 2600) score -= 20;
  }
  score -= rec.consecutiveFailures * 15;
  return score;
}

export function resetPluginCircuitBreaker(pluginId?: string): void {
  if (pluginId) {
    pluginHealthMap.delete(pluginId);
  } else {
    pluginHealthMap.clear();
  }
}
