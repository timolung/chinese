// Questions with a reply to build. Which ones come up, and their tiles.

import file from "../../data/replies.json";
import type { ProgressRow, Vocab } from "../data/types.ts";
import { shuffle } from "../sentence-practice/rng.ts";
import type { Item, Rng, Tile } from "../sentence-practice/types.ts";
import type { Sentence } from "../sentences/types.ts";

export type Reply = {
  from?: string; // the story it was taken or adapted from
  q: Sentence;
  a: Sentence;
  decoys: string[]; // picked by hand: none of them can make another good reply
};
export type Turn = { reply: Reply; item: Item };

export const REPLIES = (file as { replies: Reply[] }).replies;
export const ROUND = 10;
const MAX_UNKNOWN = 2;

export type Known = (word: string) => boolean;

// Learning or learned. A word that isn't in the word list counts as known, as
// it can't be learned here.
export function knownBy(vocab: Vocab[], progress: Record<string, ProgressRow>): Known {
  const status = new Map<string, boolean>();
  for (const v of vocab) {
    const s = progress[v.id]?.status;
    status.set(v.simplified, status.get(v.simplified) || s === "learned" || s === "learning");
  }
  return (word) => status.get(word) ?? true;
}

export function readable(replies: Reply[], known: Known): Reply[] {
  return replies.filter(
    ({ q, a }) => [...new Set([...q.tok, ...a.tok])].filter((w) => !known(w)).length <= MAX_UNKNOWN,
  );
}

export function makeTurn(reply: Reply, known: Known, rng: Rng, attempt: 1 | 2 = 1): Turn {
  const real: Tile[] = reply.a.tok.map((text) => ({ text, decoy: false }));
  const decoys: Tile[] = reply.decoys.filter(known).map((text) => ({ text, decoy: true }));
  let tiles = shuffle([...real, ...decoys], rng);
  const solved = () => tiles.filter((t) => !t.decoy).map((t) => t.text).join("") === reply.a.tok.join("");
  for (let i = 0; i < 20 && solved(); i++) tiles = shuffle(tiles, rng);
  return {
    reply,
    item: { wordId: "", word: "", type: "order", sentenceId: reply.a.id, attempt, tiles },
  };
}

// `seen`: ids already practiced, the latest last.
export function makeRound(replies: Reply[], known: Known, seen: string[], rng: Rng): Turn[] {
  return shuffle(readable(replies, known), rng)
    .sort((x, y) => seen.indexOf(x.a.id) - seen.indexOf(y.a.id))
    .slice(0, ROUND)
    .map((r) => makeTurn(r, known, rng));
}
