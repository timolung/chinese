// The four kinds of Select all round: tap every tile that fits.
//   sound    every "shi" word, any tone
//   reading  every way to say 还
//   meaning  every word similar in meaning to 高兴
//   senses   every meaning of 花
// Every word on a tile comes from `pool`: words the learner knows or is
// learning. A round the pool can't fill is null. Pure.

import type { Progress, Vocab } from "../data/types.ts";
import { overlaps, shortMeaning, toMeaning } from "../games/meaning.ts";
import { taughtMeanings } from "../word-card/taughtMeanings.ts";
import type { WordMeaning } from "../word-card/useWordMeanings.ts";
import { bare, splitSyllables, toneOf, withTone } from "./pinyin.ts";

export type Tile = {
  main: string; // what it says; no two alike in a round
  right: boolean;
  id?: string; // of the word, when it is one
  sub?: string; // once checked: how it is said, or what the reading means
  use?: string; // once checked: when to use the word
};

export type Round = {
  kind: "sound" | "reading" | "meaning" | "senses";
  target: string; // the syllable, or the word
  word: Vocab; // the one it is about
  use?: string; // meaning: when to use that word
  tiles: Tile[];
};

export type Data = {
  readings: Record<string, { pinyin: string; english: string[] }[]>; // word-readings.json
  rare: Record<string, string[]>; // rare-readings.json: real, but not taught
  sets: { w: string; use: string }[][]; // similar-words.json
  meanings: Record<string, WordMeaning[]>; // word-meanings.json
};

export type Rand = () => number;

// Known or learning. The Games filter can also let in starred words not studied yet.
export const studied = (words: Vocab[], progress: Progress): Vocab[] =>
  words.filter((v) => (progress[v.id]?.status ?? "new") !== "new");

const TILES = 6;
const MAX_RIGHT = 4; // so at least two are wrong

export function shuffle<T>(items: T[], rand: Rand): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function unique(pool: Vocab[]): Vocab[] {
  const seen = new Set<string>();
  return pool.filter((v) => !seen.has(v.simplified) && seen.add(v.simplified));
}

function mix(right: Tile[], wrong: Tile[], rand: Rand): Tile[] | null {
  const some = right.slice(0, MAX_RIGHT);
  const rest = wrong.slice(0, TILES - some.length);
  return rest.length < 2 ? null : shuffle([...some, ...rest], rand);
}

// One spelling for the vocab's "dì fang" and the readings' "dìfāng".
const joined = (pinyin: string) => pinyin.normalize("NFC").toLowerCase().replace(/[\s'’]/g, "");

// Every way we teach to say a word, the usual one first.
export const readingsOf = (v: Vocab, data: Data): string[] => [
  ...new Set([v.pinyin, ...(data.readings[v.simplified] ?? []).map((r) => r.pinyin)].map(joined)),
];

const isOneChar = (v: Vocab) => /^\p{Script=Han}$/u.test(v.simplified);

// Same start or same end: a wrong tile worth a second look.
const nearness = (a: string, b: string) =>
  Number(a[0] === b[0]) + Number(a.slice(-2) === b.slice(-2));

// `word`: its own syllable, and it is one of the tiles.
export function soundRound(pool: Vocab[], data: Data, rand: Rand, skip: Set<string>, word?: Vocab): Round | null {
  if (word && !isOneChar(word)) return null;
  const words = shuffle(unique(pool).filter(isOneChar), rand);
  const bySound = new Map<string, Map<Vocab, string>>(); // syllable → word → as said there
  for (const v of words)
    for (const said of readingsOf(v, data)) {
      const sound = bare(said);
      if (!bySound.has(sound)) bySound.set(sound, new Map());
      const those = bySound.get(sound)!;
      if (!those.has(v)) those.set(v, said);
    }
  const targets = word ? [bare(word.pinyin)] : shuffle([...bySound.keys()], rand);
  for (const target of targets) {
    const those = bySound.get(target);
    if (!those || those.size < 2 || skip.has(target)) continue;
    let right = [...those.keys()];
    if (word) right = [word, ...right.filter((v) => v.simplified !== word.simplified)];
    const wrong = words
      .filter((v) => !those.has(v) && !(data.rare[v.simplified] ?? []).some((r) => bare(r) === target))
      .sort((a, b) => nearness(target, bare(b.pinyin)) - nearness(target, bare(a.pinyin)));
    const tiles = mix(
      right.map((v) => ({ main: v.simplified, right: true, id: v.id, sub: those.get(v) ?? v.pinyin })),
      wrong.map((v) => ({ main: v.simplified, right: false, id: v.id, sub: v.pinyin })),
      rand,
    );
    if (tiles) return { kind: "sound", target, word: right[0], tiles };
  }
  return null;
}

// Each reading with the tone of one syllable changed. No tone at all only when
// a real one has that too, or it would stand out.
function wrongReadings(real: string[], count: number): string[] {
  const split = real.flatMap((r) => [splitSyllables(r, count) ?? []]);
  const tones = split.flat().some((s) => toneOf(s) === 5) ? [1, 2, 3, 4, 5] : [1, 2, 3, 4];
  return split.flatMap((syllables) =>
    syllables.flatMap((s, i) =>
      tones.map((tone) => syllables.map((x, j) => (j === i ? withTone(s, tone) : x)).join("")),
    ),
  );
}

export function readingRound(pool: Vocab[], data: Data, rand: Rand, skip: Set<string>, word?: Vocab): Round | null {
  for (const v of word ? [word] : shuffle(unique(pool), rand)) {
    if (!data.readings[v.simplified] || skip.has(v.simplified)) continue;
    const real = readingsOf(v, data);
    if (real.length < 2) continue;
    const notWrong = new Set([...real, ...(data.rare[v.simplified] ?? [])]);
    const wrong = [...new Set(wrongReadings(real, [...v.simplified].length))].filter((r) => !notWrong.has(r));
    const means = (r: string) =>
      r === joined(v.pinyin)
        ? v.english[0]
        : data.readings[v.simplified].find((x) => joined(x.pinyin) === r)?.english[0];
    const tiles = mix(
      real.map((r) => ({ main: r, right: true, sub: means(r) })),
      shuffle(wrong, rand).map((r) => ({ main: r, right: false })),
      rand,
    );
    if (tiles) return { kind: "reading", target: v.simplified, word: v, tiles };
  }
  return null;
}

export function meaningRound(pool: Vocab[], data: Data, rand: Rand, skip: Set<string>, word?: Vocab): Round | null {
  const words = shuffle(unique(pool), rand);
  const have = new Set(words.map((v) => v.simplified));
  const inSets = new Set(
    data.sets.filter((s) => s.filter((x) => have.has(x.w)).length >= 2).flatMap((s) => s.map((x) => x.w)),
  );
  for (const v of word ? [word] : words) {
    if (!inSets.has(v.simplified) || skip.has(v.simplified)) continue;
    const uses = new Map<string, string>();
    for (const set of data.sets)
      if (set.some((x) => x.w === v.simplified)) for (const x of set) if (!uses.has(x.w)) uses.set(x.w, x.use);
    const right = words.filter((x) => uses.has(x.simplified) && x.simplified !== v.simplified);
    if (right.length === 0) continue;
    // Nothing that could pass as close too: by its meaning, or as it is in a
    // set with a right one.
    const near = new Set(
      data.sets.filter((s) => s.some((x) => uses.has(x.w))).flatMap((s) => s.map((x) => x.w)),
    );
    const meanings = [v, ...right].map((x) => toMeaning(x.english, x.simplified));
    const wrong: Vocab[] = [];
    for (const x of words) {
      if (wrong.length === TILES) break;
      if (near.has(x.simplified) || x.simplified === v.simplified) continue;
      const m = toMeaning(x.english, x.simplified);
      if (!meanings.some((other) => overlaps(m, other))) wrong.push(x);
    }
    const tile = (x: Vocab, ok: boolean): Tile => ({
      main: x.simplified,
      right: ok,
      id: x.id,
      sub: x.pinyin,
      use: uses.get(x.simplified),
    });
    const tiles = mix(right.map((x) => tile(x, true)), wrong.map((x) => tile(x, false)), rand);
    if (tiles)
      return { kind: "meaning", target: v.simplified, word: v, use: uses.get(v.simplified), tiles };
  }
  return null;
}

// What a word says first on its card. In full, like the right ones: "to play (a ball game)".
const firstMeaning = (v: Vocab, data: Data) => data.meanings[v.simplified]?.[0].en[0] ?? shortMeaning(v.english, v.simplified);

// `count` meanings of other words that can't pass for one of v, in any reading, nor for each other.
export function otherMeanings(pool: Vocab[], data: Data, rand: Rand, v: Vocab, count: number): string[] {
  const all = [...v.english, ...(data.readings[v.simplified] ?? []).flatMap((r) => r.english)];
  const taken = all.map((en) => toMeaning([en]));
  const out: string[] = [];
  for (const x of shuffle(unique(pool), rand)) {
    if (out.length === count) break;
    const label = firstMeaning(x, data);
    const m = toMeaning([label]);
    if (x.simplified === v.simplified || taken.some((t) => overlaps(t, m))) continue;
    taken.push(m);
    out.push(label);
  }
  return out;
}

// Only the meanings taught up to the highest level in the pool: 花 is just "flower" in HSK 1.
export function sensesRound(pool: Vocab[], data: Data, rand: Rand, skip: Set<string>): Round | null {
  const level = Math.max(1, ...pool.map((v) => v.hsk_level));
  for (const v of shuffle(unique(pool), rand)) {
    const right = taughtMeanings(data.meanings[v.simplified], level).map((m) => m.en[0]);
    if (right.length < 2 || skip.has(v.simplified)) continue;
    const wrong = otherMeanings(pool, data, rand, v, TILES);
    const tile = (ok: boolean) => (main: string): Tile => ({ main, right: ok });
    const tiles = mix(right.map(tile(true)), wrong.map(tile(false)), rand);
    if (tiles) return { kind: "senses", target: v.simplified, word: v, tiles };
  }
  return null;
}

const MAKE = { sound: soundRound, reading: readingRound, meaning: meaningRound, senses: sensesRound };

// A round of any kind on something not asked yet; null when there is none left.
export function nextRound(pool: Vocab[], data: Data, rand: Rand, asked: Round[]): Round | null {
  for (const kind of shuffle(["sound", "reading", "meaning", "senses"] as const, rand)) {
    const skip = new Set(asked.filter((r) => r.kind === kind).map((r) => r.target));
    const round = MAKE[kind](pool, data, rand, skip);
    if (round) return round;
  }
  return null;
}

// Every right tile, and nothing else.
export const isRight = (round: Round, picked: Set<string>): boolean =>
  round.tiles.every((t) => t.right === picked.has(t.main));
