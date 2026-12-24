export const clock = (ms: number) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
export const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`;
export const levelLabel = (level: number, andUp = level === 7) => `${level}${andUp ? "+" : ""}`;
