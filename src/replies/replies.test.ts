import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import type { ProgressRow, Vocab } from "../data/types.ts";
import { markLearned } from "../review/sm2.ts";
import { seeded } from "../sentence-practice/rng.ts";
import { hasRecording } from "../sentences/recording.ts";
import { knownBy, makeRound, makeTurn, readable, REPLIES, ROUND } from "./replies.ts";

const raw = JSON.parse(readFileSync("data/vocab.json", "utf8"));
const vocab: Vocab[] = Array.isArray(raw) ? raw : raw.vocab;
const words = new Set(vocab.map((v) => v.simplified));
const han = (s: string) => s.replace(/[^\p{Script=Han}]/gu, "");
const all = () => true;

it("every pair is complete, and its words are in the word list", () => {
  const ids = REPLIES.flatMap((r) => [r.q.id, r.a.id]);
  expect(new Set(ids).size).toBe(ids.length);
  const outside = new Set<string>();
  for (const { from, q, a, decoys } of REPLIES) {
    expect(JSON.parse(readFileSync(`data/stories/${from}.json`, "utf8")).id).toBe(from);
    for (const s of [q, a]) {
      expect(s.tok.join("")).toBe(han(s.zh));
      expect(s.py.split(" ")).toHaveLength(han(s.zh).length);
      expect(s.en).not.toBe("");
      expect(hasRecording(s.id)).toBe(false);
    }
    expect(a.tok.length).toBeGreaterThanOrEqual(4);
    expect(a.tok.length).toBeLessThanOrEqual(10);
    expect(decoys.length).toBeGreaterThan(0);
    for (const d of decoys) expect(a.tok).not.toContain(d);
    for (const w of [...q.tok, ...a.tok, ...decoys]) if (!words.has(w)) outside.add(w);
  }
  expect([...outside].sort()).toEqual(["市中心", "玩"].sort());
});

it("only asks pairs with at most two words not met yet", () => {
  const progress: Record<string, ProgressRow> = {};
  expect(readable(REPLIES, knownBy(vocab, progress))).toEqual([]);
  for (const v of vocab) if (v.hsk_level <= 2) progress[v.id] = markLearned(null, v.id);
  const known = knownBy(vocab, progress);
  const some = readable(REPLIES, known);
  expect(some.length).toBeGreaterThan(5);
  expect(some.length).toBeLessThan(REPLIES.length);
  for (const { q, a } of some)
    expect(new Set([...q.tok, ...a.tok].filter((w) => !known(w))).size).toBeLessThanOrEqual(2);
});

it("a decoy is never a word not met yet", () => {
  const reply = REPLIES[0];
  const turn = makeTurn(reply, (w) => w !== reply.decoys[0], seeded(1));
  expect(turn.item.tiles!.filter((t) => t.decoy).map((t) => t.text)).toEqual(reply.decoys.slice(1));
});

it("the tiles never start in the right order", () => {
  for (let n = 1; n <= 50; n++)
    for (const reply of REPLIES) {
      const { tiles } = makeTurn(reply, all, seeded(n)).item;
      expect(tiles!.filter((t) => !t.decoy).map((t) => t.text)).not.toEqual(reply.a.tok);
    }
});

it("goes through all the pairs before one comes back, then the longest ago first", () => {
  const seen: string[] = [];
  for (let n = 0; n < REPLIES.length / ROUND; n++)
    seen.push(...makeRound(REPLIES, all, seen, seeded(n)).map((t) => t.reply.a.id));
  expect(new Set(seen).size).toBe(REPLIES.length);
  expect(makeRound(REPLIES, all, seen, seeded(9)).map((t) => t.reply.a.id)).toEqual(seen.slice(0, ROUND));
});
