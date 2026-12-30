import type { DevicePerfTier } from "./adaptivePerf";

export type SearchLane = "dex" | "network";
export type SearchPriority = "critical" | "high" | "normal" | "background";
export type SchedulerFocusMode = "idle" | "searching" | "detail" | "playing";

export type SchedulerLimits = {
  tier: DevicePerfTier;
  maxDex: number;
  maxNetwork: number;
  dexSessionSoftCap: number;
  dexSessionHighCap: number;
  providerCacheMax: number;
  maxConcurrentProbes: number;
};

export const SEARCH_PRIORITY_WEIGHT: Record<SearchPriority, number> = {
  critical: 100,
  high: 75,
  normal: 50,
  background: 10
};

const TIER_LIMITS: Record<DevicePerfTier, SchedulerLimits> = {
  low: {
    tier: "low",
    maxDex: 1,
    maxNetwork: 2,
    dexSessionSoftCap: 12,
    dexSessionHighCap: 16,
    providerCacheMax: 6,
    maxConcurrentProbes: 2
  },
  mid: {
    tier: "mid",
    maxDex: 3,
    maxNetwork: 6,
    dexSessionSoftCap: 40,
    dexSessionHighCap: 60,
    providerCacheMax: 24,
    maxConcurrentProbes: 8
  },
  high: {
    tier: "high",
    maxDex: 4,
    maxNetwork: 10,
    dexSessionSoftCap: 80,
    dexSessionHighCap: 120,
    providerCacheMax: 48,
    maxConcurrentProbes: 12
  }
};

export class SearchSchedulerCancelledError extends Error {
  code = "SEARCH_SCHEDULER_CANCELLED";
  constructor(message = "Arama görevi iptal edildi.") {
    super(message);
    this.name = "SearchSchedulerCancelledError";
  }
}

export function isSearchSchedulerCancelledError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  return (
    err instanceof SearchSchedulerCancelledError ||
    (err as { code?: string }).code === "SEARCH_SCHEDULER_CANCELLED"
  );
}

export type ScheduleTaskOptions = {
  lane: SearchLane;
  priority?: SearchPriority;
  tag?: string;
  isCancelled?: () => boolean;
  /** If true and this priority is currently paused by focusMode, cancel immediately instead of waiting. */
  dropIfPaused?: boolean;
  /** Optional max time the task may wait in the queue before cancelling. */
  maxQueueWaitMs?: number;
};

type QueuedTask<T> = {
  id: number;
  lane: SearchLane;
  priority: SearchPriority;
  weight: number;
  tag: string;
  enqueuedAt: number;
  deadlineAt: number;
  isCancelled?: () => boolean;
  fn: () => Promise<T>;
  resolve: (value: T) => void;
  reject: (err: unknown) => void;
};

const MAX_QUEUE_PER_LANE = 120;

export function baseDexPluginId(pluginId: string): string {
  return String(pluginId || "").split("::")[0].trim();
}

export class SearchScheduler {
  private limits: SchedulerLimits = { ...TIER_LIMITS.mid };
  private focusMode: SchedulerFocusMode = "idle";
  private activeDex = 0;
  private activeNetwork = 0;
  private dexQueue: Array<QueuedTask<unknown>> = [];
  private networkQueue: Array<QueuedTask<unknown>> = [];
  private nextId = 1;
  private warmDexBaseIds = new Set<string>();

  configureForTier(tier: DevicePerfTier): SchedulerLimits {
    const next = TIER_LIMITS[tier] || TIER_LIMITS.mid;
    this.limits = { ...next };
    this.pump("dex");
    this.pump("network");
    return this.getLimits();
  }

  getLimits(): SchedulerLimits {
    return { ...this.limits };
  }

  setFocusMode(mode: SchedulerFocusMode): void {
    if (this.focusMode === mode) return;
    this.focusMode = mode;
    this.pump("dex");
    this.pump("network");
  }

  getFocusMode(): SchedulerFocusMode {
    return this.focusMode;
  }

  isPriorityPaused(priority: SearchPriority): boolean {
    if (priority === "critical") return false;
    if (this.focusMode === "playing") {
      return priority === "background" || priority === "normal";
    }
    if (this.focusMode === "searching" || this.focusMode === "detail") {
      return priority === "background";
    }
    return false;
  }

  markDexPluginWarm(pluginId: string): void {
    const base = baseDexPluginId(pluginId);
    if (base) this.warmDexBaseIds.add(base);
  }

  isDexPluginWarm(pluginId: string): boolean {
    const base = baseDexPluginId(pluginId);
    return base ? this.warmDexBaseIds.has(base) : false;
  }

  getWarmDexPluginCount(): number {
    return this.warmDexBaseIds.size;
  }

  /**
   * Protects low-RAM Android TVs from loading dozens of DexClassLoaders into JVM Metaspace.
   * Already-warm DEX plugins and explicit "critical" user actions are always allowed.
   */
  canLoadDexPlugin(pluginId: string, priority: SearchPriority = "normal"): boolean {
    const base = baseDexPluginId(pluginId);
    if (!base) return false;
    if (priority === "critical") return true;
    if (this.warmDexBaseIds.has(base)) return true;
    const cap =
      priority === "high"
        ? this.limits.dexSessionHighCap
        : this.limits.dexSessionSoftCap;
    return this.warmDexBaseIds.size < cap;
  }

  schedule<T>(opts: ScheduleTaskOptions, fn: () => Promise<T>): Promise<T> {
    const priority: SearchPriority = opts.priority || "normal";
    if (opts.isCancelled?.()) {
      return Promise.reject(new SearchSchedulerCancelledError());
    }
    if (opts.dropIfPaused && this.isPriorityPaused(priority)) {
      return Promise.reject(new SearchSchedulerCancelledError("Arka plan görevi duraklatıldı."));
    }

    const now = Date.now();
    const weight = SEARCH_PRIORITY_WEIGHT[priority];
    const deadlineAt =
      typeof opts.maxQueueWaitMs === "number" && opts.maxQueueWaitMs > 0
        ? now + opts.maxQueueWaitMs
        : 0;

    return new Promise<T>((resolve, reject) => {
      const task: QueuedTask<T> = {
        id: this.nextId++,
        lane: opts.lane,
        priority,
        weight,
        tag: opts.tag || "",
        enqueuedAt: now,
        deadlineAt,
        isCancelled: opts.isCancelled,
        fn,
        resolve,
        reject
      };
      const queue = opts.lane === "dex" ? this.dexQueue : this.networkQueue;
      this.insertByPriority(queue, task as QueuedTask<unknown>);
      this.trimQueueIfOversized(queue);
      this.pump(opts.lane);
    });
  }

  cancelByTag(tagPrefix: string): number {
    if (!tagPrefix) return 0;
    let cancelled = 0;
    for (const queue of [this.dexQueue, this.networkQueue]) {
      for (let i = queue.length - 1; i >= 0; i -= 1) {
        const task = queue[i];
        if (task.tag === tagPrefix || task.tag.startsWith(tagPrefix)) {
          queue.splice(i, 1);
          cancelled += 1;
          task.reject(new SearchSchedulerCancelledError());
        }
      }
    }
    return cancelled;
  }

  getStats() {
    return {
      tier: this.limits.tier,
      focusMode: this.focusMode,
      activeDex: this.activeDex,
      activeNetwork: this.activeNetwork,
      queuedDex: this.dexQueue.length,
      queuedNetwork: this.networkQueue.length,
      warmDexCount: this.warmDexBaseIds.size
    };
  }

  reset(): void {
    this.limits = { ...TIER_LIMITS.mid };
    this.focusMode = "idle";
    this.activeDex = 0;
    this.activeNetwork = 0;
    for (const queue of [this.dexQueue, this.networkQueue]) {
      while (queue.length > 0) {
        const t = queue.shift();
        t?.reject(new SearchSchedulerCancelledError());
      }
    }
    this.warmDexBaseIds.clear();
  }

  private insertByPriority(
    queue: Array<QueuedTask<unknown>>,
    task: QueuedTask<unknown>
  ): void {
    let idx = queue.length;
    for (let i = 0; i < queue.length; i += 1) {
      if (task.weight > queue[i].weight) {
        idx = i;
        break;
      }
    }
    queue.splice(idx, 0, task);
  }

  private trimQueueIfOversized(queue: Array<QueuedTask<unknown>>): void {
    while (queue.length > MAX_QUEUE_PER_LANE) {
      const dropped = queue.pop();
      dropped?.reject(new SearchSchedulerCancelledError("Kuyruk dolu, düşük öncelikli görev atlandı."));
    }
  }

  private pump(lane: SearchLane): void {
    const queue = lane === "dex" ? this.dexQueue : this.networkQueue;
    const maxSlots = lane === "dex" ? this.limits.maxDex : this.limits.maxNetwork;

    while (true) {
      const active = lane === "dex" ? this.activeDex : this.activeNetwork;
      if (active >= maxSlots) return;

      const now = Date.now();
      let pickedIdx = -1;
      for (let i = 0; i < queue.length; i += 1) {
        const candidate = queue[i];
        if (
          candidate.isCancelled?.() ||
          (candidate.deadlineAt > 0 && now > candidate.deadlineAt)
        ) {
          queue.splice(i, 1);
          i -= 1;
          candidate.reject(new SearchSchedulerCancelledError());
          continue;
        }
        if (this.isPriorityPaused(candidate.priority)) {
          continue;
        }
        pickedIdx = i;
        break;
      }

      if (pickedIdx === -1) return;

      const [task] = queue.splice(pickedIdx, 1);
      if (lane === "dex") this.activeDex += 1;
      else this.activeNetwork += 1;

      Promise.resolve()
        .then(() => {
          if (task.isCancelled?.()) {
            throw new SearchSchedulerCancelledError();
          }
          return task.fn();
        })
        .then(
          val => task.resolve(val),
          err => task.reject(err)
        )
        .finally(() => {
          if (lane === "dex") this.activeDex = Math.max(0, this.activeDex - 1);
          else this.activeNetwork = Math.max(0, this.activeNetwork - 1);
          this.pump(lane);
        });
    }
  }
}

export const globalSearchScheduler = new SearchScheduler();

export function configureSearchSchedulerForTier(tier: DevicePerfTier): SchedulerLimits {
  return globalSearchScheduler.configureForTier(tier);
}

export function getSearchSchedulerLimits(): SchedulerLimits {
  return globalSearchScheduler.getLimits();
}

export function setSearchSchedulerFocusMode(mode: SchedulerFocusMode): void {
  globalSearchScheduler.setFocusMode(mode);
}

export function getSearchSchedulerFocusMode(): SchedulerFocusMode {
  return globalSearchScheduler.getFocusMode();
}

export function scheduleSearchTask<T>(
  opts: ScheduleTaskOptions,
  fn: () => Promise<T>
): Promise<T> {
  return globalSearchScheduler.schedule(opts, fn);
}

export function cancelScheduledTasksByTag(tagPrefix: string): number {
  return globalSearchScheduler.cancelByTag(tagPrefix);
}

export function markDexPluginWarm(pluginId: string): void {
  globalSearchScheduler.markDexPluginWarm(pluginId);
}

export function isDexPluginWarm(pluginId: string): boolean {
  return globalSearchScheduler.isDexPluginWarm(pluginId);
}

export function canLoadDexPlugin(
  pluginId: string,
  priority: SearchPriority = "normal"
): boolean {
  return globalSearchScheduler.canLoadDexPlugin(pluginId, priority);
}

export function getWarmDexPluginCount(): number {
  return globalSearchScheduler.getWarmDexPluginCount();
}

export function getSearchSchedulerStats() {
  return globalSearchScheduler.getStats();
}

export function resetSearchSchedulerForTests(): void {
  globalSearchScheduler.reset();
}
