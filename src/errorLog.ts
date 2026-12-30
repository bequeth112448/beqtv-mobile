export type ErrorLogEntry = {
  id: string;
  at: string;
  area: "ota" | "player" | "auth" | "epg" | "sync" | "app";
  message: string;
};

const MAX_LOG_ENTRIES = 30;
let entries: ErrorLogEntry[] = [];

export function recordAppError(area: ErrorLogEntry["area"], err: unknown): void {
  const message = (
    err instanceof Error
      ? err.message
      : typeof err === "string"
        ? err
        : String(err || "Bilinmeyen hata")
  )
    .trim()
    .slice(0, 240);
  if (!message) return;
  const now = new Date();
  const id = `${now.getTime()}-${Math.random().toString(36).slice(2, 6)}`;
  entries = [
    { id, at: now.toISOString(), area, message },
    ...entries
  ].slice(0, MAX_LOG_ENTRIES);
}

export function getAppErrorLogs(): ErrorLogEntry[] {
  return [...entries];
}

export function clearAppErrorLogs(): void {
  entries = [];
}

export function formatAppErrorLogText(): string {
  if (entries.length === 0) return "Henüz kayıtlı hata yok.";
  return entries
    .map(e => {
      const t = e.at.replace("T", " ").slice(0, 19);
      return `[${t}] (${e.area.toUpperCase()}) ${e.message}`;
    })
    .join("\n");
}
