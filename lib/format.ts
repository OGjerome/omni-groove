/** 215000 ms → "3:35" */
export function formatDuration(ms: number) {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

/** "3:35" → 215 (secondes). Renvoie 0 si le format est invalide. */
export function parseDuration(value: string | number | undefined | null): number {
  if (typeof value === "number") return Math.max(0, Math.round(value));
  if (!value) return 0;
  const parts = value.split(":").map(Number);
  if (parts.some((n) => Number.isNaN(n))) return 0;
  return parts.reduce((acc, n) => acc * 60 + n, 0);
}
