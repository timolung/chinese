// Random words spread evenly over a list, so the common and the rare ones both come up.
export function spread<T>(items: T[], count: number, rng: () => number = Math.random): T[] {
  const n = Math.min(count, items.length);
  return Array.from({ length: n }, (_, i) => items[Math.floor(((i + rng()) * items.length) / n)]);
}
