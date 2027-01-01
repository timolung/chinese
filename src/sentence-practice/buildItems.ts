// Deck word ids → exercise items. Pure given an Rng.

import type { ProgressRow, Vocab } from "../data/types.ts";
import { isUnseen } from "../review/sm2.ts";
import type { Corpus } from "../sentences/corpusStore.ts";
import type { WordMeaning } from "../word-card/useWordMeanings.ts";
import { inText } from "../sentences/inText.ts";
import type { Sentence } from "../sentences/types.ts";
import { pickDecoys } from "./decoys.ts";
import { chooseBlanks } from "./blanks.ts";
import { glossWords, pickDistractors, pickLookalike, pickPeers } from "./distractors.ts";
import { pickSentence } from "./pickSentence.ts";
import { listenDecoys } from "./listenDecoys.ts";
import { shuffle } from "./rng.ts";
import type { ExerciseType, Item, Rng, Tile, TypeChoice } from "./types.ts";

export type BuildCtx = {
  corpus: Pick<Corpus, "byWord" | "byId">;
  vocab: Vocab[];
  vocabById: Map<string, Vocab>;
  vocabByHeadword: Map<string, Vocab>;
  progress: Record<string, ProgressRow>;
  rng: Rng;
  meanings?: (word: string) => WordMeaning[]; // those to practice
  coming?: (word: string) => WordMeaning[]; // locked still, of a level that was reached
  // Only in lessons: how far a word is through its wait to come back, from 1 on over it
  // (src/past-words). Between equally easy sentences the one with more of those words is used, and
  // one of them is the second blank.
  waiting?: (word: string) => number;
};

const BEGINNER = 200; // words met: the first lessons have 150

const ALL: ExerciseType[] = ["fill", "order", "translate"];

export function fallbackOrder(preferred: ExerciseType): ExerciseType[] {
  return [preferred, ...ALL.filter((t) => t !== preferred)];
}

function shuffledTiles(s: Sentence, decoys: string[], rng: Rng): Tile[] {
  const real = s.tok.map((text) => ({ text, decoy: false }));
  const all = [...real, ...decoys.map((text) => ({ text, decoy: true }))];
  for (let i = 0; i < 20; i++) {
    const t = shuffle(all, rng);
    const order = t.filter((x) => !x.decoy).map((x) => x.text);
    if (order.join("\u0000") !== s.tok.join("\u0000")) return t;
  }
  // All real tokens identical (e.g. 谢谢 split oddly): accept as-is.
  return shuffle(all, rng);
}

// Wrong choices for a lesson, most important first: a word that looks like the
// answer, another lesson word, and one that looks like that. Two pairs, as the
// answer would stand out if it alone had a look-alike.
function pickHard(
  ctx: BuildCtx,
  args: {
    target: Vocab;
    peers: Vocab[];
    exclude: Set<string>;
    avoidGloss: Set<string>;
    known: (v: Vocab) => boolean;
  },
): Vocab[] {
  const { target, peers } = args;
  const exclude = new Set([...args.exclude, ...peers.map((p) => p.simplified)]);
  const lookalike = (to: Vocab) => {
    const v = pickLookalike({ ...args, to, exclude, vocab: ctx.vocab, rng: ctx.rng });
    if (v) exclude.add(v.simplified);
    return v;
  };
  const first = lookalike(target);
  const [peer] = pickPeers({ ...args, k: 1, rng: ctx.rng });
  return [first, peer, peer && lookalike(peer)].filter((v) => !!v);
}

export function makeItem(
  ctx: BuildCtx,
  wordId: string,
  types: ExerciseType[],
  attempt: 1 | 2,
  exclude?: Set<string>,
  maxUnknown?: number, // see pickSentence
  // The lesson's words. With them, wrong choices are harder to tell apart.
  peers?: Vocab[],
): Item | null {
  const listed = ctx.vocabById.get(wordId);
  if (!listed) return null;
  const v = { ...listed, simplified: inText(listed.simplified) };
  const candidates = ctx.corpus.byWord.get(listed.simplified) ?? [];
  const known = (w: Vocab) => !isUnseen(ctx.progress[w.id]);
  // With few words met, a lesson on HSK 1 words only offers those, even if that makes for fewer
  // or easier choices.
  const met = peers ? ctx.vocab.filter((w) => known(w) || peers.includes(w)) : [];
  const beginner = !!peers && met.length <= BEGINNER && peers.every((w) => w.hsk_level === 1);
  const offered = beginner ? met : ctx.vocab;
  for (const type of types) {
    const s = pickSentence({
      candidates,
      word: v.simplified,
      wordLevel: v.hsk_level,
      type,
      exclude,
      progress: ctx.progress,
      vocabByHeadword: ctx.vocabByHeadword,
      rng: ctx.rng,
      maxUnknown,
      meanings: ctx.meanings?.(listed.simplified),
      waiting: ctx.waiting,
    });
    if (!s) continue;
    const item: Item = {
      wordId,
      word: v.simplified,
      type,
      sentenceId: s.id,
      attempt,
    };
    if (type === "fill") {
      const blanks = chooseBlanks({
        sentence: s,
        target: v.simplified,
        progress: ctx.progress,
        vocabByHeadword: ctx.vocabByHeadword,
        rng: ctx.rng,
        waiting: ctx.waiting,
      });
      const answers = blanks.map((i) => ctx.vocabByHeadword.get(s.tok[i]) ?? v);
      // 1 blank: 3 distractors (4 choices). 2 blanks: 2 each (6 choices).
      const per = blanks.length === 1 ? 3 : 2;
      const least = beginner ? 2 : per;
      const exclude = new Set(s.tok);
      const avoidGloss = new Set(answers.flatMap((a) => [...glossWords(a)]));
      const ds: Vocab[] = [];
      for (const a of answers) {
        const mixed =
          peers && a.simplified === v.simplified
            ? pickHard({ ...ctx, vocab: offered }, { target: a, peers, exclude, avoidGloss, known }).slice(0, per)
            : [];
        for (const d of mixed) exclude.add(d.simplified);
        const got = [...mixed];
        const add = (vocab: Vocab[], k: number) => {
          const more = pickDistractors({ target: a, vocab, k, exclude, avoidGloss, rng: ctx.rng, known });
          for (const d of more) exclude.add(d.simplified);
          got.push(...more);
        };
        add(offered, per - got.length);
        if (got.length < least) add(ctx.vocab, least - got.length);
        ds.push(...got);
      }
      if (ds.length < least * answers.length) continue;
      item.blanks = blanks;
      item.choices = shuffle(
        [...answers.map((a) => a.simplified), ...ds.map((d) => d.simplified)],
        ctx.rng,
      );
    } else if (type === "order" || type === "listen") {
      const decoys = pickDecoys({
        sentence: s,
        target: v,
        vocab: offered,
        vocabByHeadword: ctx.vocabByHeadword,
        rng: ctx.rng,
        known,
        peers,
      });
      const wrong =
        type === "order"
          ? decoys
          : listenDecoys({
              decoys,
              sentence: s,
              target: v,
              vocab: ctx.vocab.filter((w) => known(w) || peers?.includes(w)),
              vocabByHeadword: ctx.vocabByHeadword,
              rng: ctx.rng,
            });
      item.tiles = shuffledTiles(s, wrong, ctx.rng);
    }
    return item;
  }
  return null;
}

export function preferredType(
  choice: TypeChoice,
  status: ProgressRow["status"] | undefined,
  learnedIndex: number,
): ExerciseType {
  if (choice !== "mix") return choice;
  if (status !== "learned") return "fill";
  return learnedIndex % 2 === 0 ? "order" : "translate";
}

export function buildItems(
  ctx: BuildCtx,
  wordIds: string[],
  choice: TypeChoice,
  limit: number,
): Item[] {
  const items: Item[] = [];
  let learnedIndex = 0;
  for (const id of wordIds) {
    if (items.length >= limit) break;
    const status = ctx.progress[id]?.status;
    const pref = preferredType(choice, status, learnedIndex);
    if (choice === "mix" && status === "learned") learnedIndex++;
    // Only Mix may switch types; an explicit choice skips unusable words.
    const types = choice === "mix" ? fallbackOrder(pref) : [pref];
    const item = makeItem(ctx, id, types, 1);
    if (item) items.push(item);
  }
  return items;
}

// The context with one sentence for the word, to make an exercise on it.
export function onlySentence(ctx: BuildCtx, word: string, sentence: Sentence): BuildCtx {
  return { ...ctx, corpus: { ...ctx.corpus, byWord: new Map([[word, [sentence]]]) } };
}

// What a first miss adds to the round: the same sentence again, then a
// different one for the same word; prefer the same type, then fill-in. The
// other way round when nothing is left to come between.
export function requeueItems(
  ctx: BuildCtx,
  item: Item,
  { allowTypeSwitch = true, last = false } = {},
): Item[] {
  if (item.attempt !== 1) return [];
  const sentence = ctx.corpus.byId.get(item.sentenceId);
  const same =
    sentence &&
    makeItem(onlySentence(ctx, item.word, sentence), item.wordId, [item.type], 2);
  const types = allowTypeSwitch
    ? [...new Set<ExerciseType>([item.type, "fill"])]
    : [item.type];
  const other = makeItem(ctx, item.wordId, types, 2, new Set([item.sentenceId]));
  return (last ? [other, same] : [same, other]).filter((x) => !!x);
}
