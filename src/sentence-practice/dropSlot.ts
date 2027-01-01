// Where a word dragged over the sentence would land.

export type Box = { left: number; top: number; width: number; height: number };

// Before which of the other words, in reading order: after every word of the rows above the point,
// and those of its own row whose middle is to the left. Above the sentence counts as its first row.
export function dropSlot(words: Box[], x: number, y: number): number {
  const at = Math.max(y, Math.min(...words.map((w) => w.top)));
  return words.filter(({ left, top, width, height }) => at > top + height || (at >= top && x > left + width / 2)).length;
}
