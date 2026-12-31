import { useSyncExternalStore } from "react";
import type { RemotePlaybackStatus } from "./remoteBridge";

type Updater =
  | RemotePlaybackStatus
  | null
  | ((prev: RemotePlaybackStatus | null) => RemotePlaybackStatus | null);

// Bağlı cihazın durumu saniyede bir değişir. React state yerine burada tutulur;
// böylece yalnızca durumu gösteren bileşen yeniden çizilir, tüm App değil.
let status: RemotePlaybackStatus | null = null;
const listeners = new Set<() => void>();

export function setRemoteStatus(next: Updater): void {
  const value = typeof next === "function" ? next(status) : next;
  if (value === status) return;
  status = value;
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getSnapshot = () => status;

export function useRemoteStatus(): RemotePlaybackStatus | null {
  return useSyncExternalStore(subscribe, getSnapshot);
}
