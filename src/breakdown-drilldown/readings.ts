// Which reading of a character a word uses (行 is háng in 银行), and which
// other readings are worth a mention. Pure, for useCharBreakdown.

// The first in a character's list is its usual reading; its english is
// empty because the popup already has it.
export type CharReading = { pinyin: string; english: string[]; words: string[] };

export type OtherReading = {
  pinyin: string;
  word: string | null; // an example; null = the character on its own
};

export function readingsIn(
  readings: CharReading[] | undefined,
  word: string,
  standsAlone: boolean, // the character is an HSK word by itself
): { here: CharReading | null; others: OtherReading[] } {
  if (!readings) return { here: null, others: [] };
  const [usual] = readings;
  const current = readings.find((r) => r.words.includes(word)) ?? usual;
  return {
    here: current === usual ? null : current, // null = the usual one
    others: readings
      .filter((r) => r !== current && (r.words.length > 0 || standsAlone))
      .map((r) => ({ pinyin: r.pinyin, word: r.words[0] ?? null })),
  };
}
