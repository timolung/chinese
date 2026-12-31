// The replies practiced on this device, the latest last.

const KEY = "replies.seen.v1";

export function loadSeen(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export function markSeen(id: string): void {
  try {
    localStorage.setItem(KEY, JSON.stringify([...loadSeen().filter((s) => s !== id), id]));
  } catch {
    /* not saved */
  }
}
