// How much of a story you can read: the share of its characters, counting
// repeats, that you know. By character rather than word, because names and
// compounds outside the HSK list would otherwise count against you.

// data/story-chars.json: { storyId: "的12一5人" }, count left out when 1.
export type StoryChars = Record<string, string>;

// 你好，好好 closes the first lessons, when nothing is learned yet: each chapter has
// only words met by then, so for these a word met counts.
export const isFirstStory = (id: string): boolean => id.startsWith("haohao-");

export type CharCounts = { chars: string[]; counts: number[]; total: number };

export type Score = {
  pct: number; // whole percent, rounded down so 94.9 is never "95"
  ratio: number;
  unknown: number; // distinct characters
};

export const READY_PCT = 95;
export const STRETCH_PCT = 90; // below this, reading is a slog

export function parseCounts(packed: string): CharCounts {
  const chars: string[] = [];
  const counts: number[] = [];
  let total = 0;
  for (const [, char, n] of packed.matchAll(/(\D)(\d*)/gu)) {
    const count = n ? Number(n) : 1;
    chars.push(char);
    counts.push(count);
    total += count;
  }
  return { chars, counts, total };
}

// null when the story has no Chinese text to score.
export function scoreStory(s: CharCounts, known: Set<string>): Score | null {
  if (s.total === 0) return null;
  let read = 0;
  let unknown = 0;
  s.chars.forEach((c, i) => {
    if (known.has(c)) read += s.counts[i];
    else unknown++;
  });
  return {
    pct: Math.floor((read * 100) / s.total),
    ratio: read / s.total,
    unknown,
  };
}

export type ReadyGroup<T> = { title: string; hint: string; entries: T[] };

// Only stories worth trying: anything under STRETCH_PCT, or without a score,
// is left out. Ready starts nearest 95%, so each story still teaches
// something; A stretch starts with the most readable.
export function groupByReadiness<T extends { id: string }>(
  entries: T[],
  scoreOf: (id: string) => Score | null,
): ReadyGroup<T>[] {
  const ratio = (e: T) => scoreOf(e.id)?.ratio ?? -1;
  const pct = (e: T) => scoreOf(e.id)?.pct ?? -1;
  const best = [...entries].sort((a, b) => ratio(b) - ratio(a));
  return [
    {
      title: "Ready",
      hint: "95% or more",
      entries: best.filter((e) => pct(e) >= READY_PCT).reverse(),
    },
    {
      title: "A stretch",
      hint: "90–94%",
      entries: best.filter((e) => pct(e) >= STRETCH_PCT && pct(e) < READY_PCT),
    },
  ].filter((g) => g.entries.length > 0);
}
