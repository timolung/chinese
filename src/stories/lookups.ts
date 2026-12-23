// Words tapped while reading a story, and how often. Kept per story
// (readingRow.ts), so a long one can be read over several days. Reading it again
// starts a new list, but only from the next day: going back to check a word
// just after finishing adds to the list instead of wiping it.

export type Lookups = Record<string, number>; // word → taps

export type Saved = {
  words: Lookups;
  on: string; // day of the last tap, or of finishing
  done?: boolean; // marked read since the list was started
};

export function addLookup(
  saved: Saved | undefined,
  word: string,
  today: string,
  isRead: boolean, // already marked read, so this is a re-read
): Saved {
  const again = !!saved && (saved.done || isRead) && saved.on !== today;
  if (!saved || again) return { words: { [word]: 1 }, on: today };
  return {
    ...saved,
    words: { ...saved.words, [word]: (saved.words[word] ?? 0) + 1 },
    on: today,
  };
}

// Most looked up first, then in the order they were first tapped.
export function byTaps(words: Lookups): string[] {
  return Object.keys(words).sort((a, b) => words[b] - words[a]);
}
