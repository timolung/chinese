// A word with several readings (长 cháng and zhǎng): which one a sentence uses,
// and which one a lesson asks for next. Pure.

import type { RankedSentence } from "../sentences/rank.ts";
import type { Sentence } from "../sentences/types.ts";
import type { Rng } from "./types.ts";

// How often a lesson asks for the reading on the word's card, at least. A
// reading more common than that comes up as often as it does in the sentences.
const TAUGHT = 2 / 3;
// Unfamiliar words the easiest sentence of a reading may have beyond the
// easiest of all.
const EXTRA_UNKNOWN = 2;

const HAN = /\p{Script=Han}/gu;
const hanCount = (text: string) => text.match(HAN)?.length ?? 0;
const plain = (pinyin: string) => pinyin.normalize("NFC").toLowerCase().replace(/[\s'’]/g, "");

// The word's pinyin in the sentence, or null where the two don't line up.
export function readingIn(s: Sentence, word: string): string | null {
  const syllables = s.py.split(" ");
  const at = s.tok.indexOf(word);
  if (at < 0 || syllables.length !== hanCount(s.zh)) return null;
  const from = hanCount(s.tok.slice(0, at).join(""));
  return plain(syllables.slice(from, from + hanCount(word)).join(""));
}

// The ranked sentences of one reading. Common readings get more turns, by their
// share of all the word's sentences.
export function ofOneReading(
  ranked: RankedSentence[],
  all: Sentence[],
  word: string,
  pinyin: string,
  rng: Rng,
): RankedSentence[] {
  const taught = plain(pinyin);
  const read = (s: Sentence) => readingIn(s, word) ?? taught;
  const count = new Map<string, number>();
  for (const s of all) count.set(read(s), (count.get(read(s)) ?? 0) + 1);
  if (count.size < 2) return ranked;

  const share = (count.get(taught) ?? 0) / all.length;
  const forTaught = share && Math.max(share, TAUGHT);
  const others = [...count].filter(([reading]) => reading !== taught);
  let left = rng() - forTaught;
  let chosen = taught;
  for (const [reading, n] of others) {
    if (left < 0) break;
    chosen = reading;
    left -= ((n / all.length) * (1 - forTaught)) / (1 - share);
  }
  const some = ranked.filter((r) => read(r.sentence) === chosen);
  return some.length && some[0].unknown <= ranked[0].unknown + EXTRA_UNKNOWN ? some : ranked;
}
