// The words of CC-CEDICT that aren't in the HSK list, over 100,000, made ready
// to be searched while typing.

import { needleOf, normalize, scoreFields, stripSpaces } from "./search.ts";

type Entry = { pinyin: string; english: string[] };
export type OtherWord = Entry & { word: string; plain: Entry };

const isChinese = /^\p{Script=Han}+$/u;
// Words first, then names, then what has letters or digits in it.
const rank = (w: OtherWord) => (!isChinese.test(w.word) ? 2 : /^\p{Lu}/u.test(w.pinyin) ? 1 : 0);

// By pinyin.
export function otherWords(dictionary: Map<string, Entry>, known: Set<string>): OtherWord[] {
  const words: OtherWord[] = [];
  for (const [word, { pinyin, english }] of dictionary)
    if (!known.has(word))
      words.push({ word, pinyin, english, plain: { pinyin: stripSpaces(normalize(pinyin)), english: english.map(normalize) } });
  const order = new Map(words.map((w) => [w, rank(w)]));
  return words.sort(
    (a, b) => order.get(a)! - order.get(b)! || (a.plain.pinyin < b.plain.pinyin ? -1 : a.plain.pinyin > b.plain.pinyin ? 1 : 0),
  );
}

// The best matches first, and of equals the shortest.
export function searchOther(words: OtherWord[], q: string): OtherWord[] {
  const needle = needleOf(q);
  if (!needle.compact) return words;
  return words
    .map((w) => ({ w, score: scoreFields({ simplified: w.word, ...w.plain }, needle) }))
    .filter((x) => x.score)
    .sort((a, b) => b.score - a.score || a.w.word.length - b.w.word.length)
    .map((x) => x.w);
}
