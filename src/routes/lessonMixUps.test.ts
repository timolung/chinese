import { expect, it } from "vitest";
import type { Run } from "../lesson/engine.ts";
import { cardDone } from "../lesson/partFour.ts";
import type { Pair } from "../mix-ups/pairs.ts";
import { mixUpAt, withMixUps } from "./lessonMixUps.ts";

const due: Pair[] = ["己已", "晴睛", "买卖", "断短"].map(([a, b]) => ({ w: a, a, b, n: 0, on: "2026-12-30" }));
const run = (cards: number) =>
  ({ turn: 9, words: [], partFour: { left: Array.from({ length: cards }, (_, i) => `v${i}`), done: 0 } }) as Run;
const asked = (r: Run) => r.partFour!.left.flatMap((id) => mixUpAt(id, due) ?? []);

it("up to three of the ten cards become a mix-up, and none are added", () => {
  const next = withMixUps(run(10), due);
  expect(next.partFour!.left).toHaveLength(10);
  expect(asked(next)).toEqual(due.slice(0, 3));
  expect(mixUpAt(next.partFour!.left[0], due)).toBeUndefined(); // starts with a card
  expect(asked(withMixUps(run(4), due))).toHaveLength(1);
  expect(withMixUps(run(10), []).partFour).toEqual(run(10).partFour);
  expect(withMixUps({ turn: 9, words: [] } as Run, due).partFour).toBeUndefined();
});

it("one answered counts like a card", () => {
  const next = withMixUps(run(10), due);
  const done = cardDone(next, next.partFour!.left[2], "correct");
  expect(done.partFour).toMatchObject({ done: 1 });
  expect(asked(done)).toEqual(due.slice(1, 3));
});
