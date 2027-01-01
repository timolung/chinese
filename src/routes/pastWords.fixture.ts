// For tests: many lessons on the real words and sentences, to see when the words of earlier ones come
// back. Only the words from outside each lesson are asked here, as playing whole ones is slow.
import { expect, vi } from "vitest";
import type { Progress } from "../data/types.ts";
import { startNextPart, startRun, type Run } from "../lesson/engine.ts";
import { addCard, addReview, MAX_CARDS, MAX_REVIEWS } from "../lesson/mixedReview.ts";
import { pathLessons } from "../lesson/nextFive.ts";
import { CARDS, toNextPart } from "../lesson/partFour.ts";
import { applyExtraRating } from "../lesson/schedule.ts";
import { isHard } from "../past-words/order.ts";
import { withAnswer } from "../past-words/store.ts";
import { applyRating } from "../review/sm2.ts";
import { seeded } from "../sentence-practice/rng.ts";
import { withWaiting } from "./lessonPast.ts";
import { contextOf, vocab } from "./lessonPlayer.fixture.ts";
import { lessonCard, lessonReviewItem } from "./lessonReviewItem.ts";

const near = vocab.filter((v) => v.hsk_level <= 3); // all these lessons get to, and faster
const DAY = 86_400_000;
const START = Date.UTC(2026, 11, 31, 8);

// When each word was learned and then asked, in days.
export function learn(perDay: number, days: number, misses: number) {
  vi.useFakeTimers({ toFake: ["Date"] });
  const rng = seeded(perDay * 31 + days);
  const progress: Progress = {};
  const asked = new Map<string, number[]>();
  const hardPer: number[] = [];
  const path = pathLessons(vocab, {}, new Set(), perDay * days);
  path.forEach((ids, i) => {
    const day = Math.floor(i / perDay) + (i % perDay) / 48;
    vi.setSystemTime(START + day * DAY);
    const answer = (id: string, card: boolean) => {
      const right = rng() >= misses;
      const row = progress[id];
      progress[id] = withAnswer(row, card ? applyExtraRating(row, id, right ? "good" : "again") : row, right);
      asked.get(id)!.push(day);
    };
    const peers = ids.map((id) => vocab.find((v) => v.id === id)!);
    const ctx = () => withWaiting({ ...contextOf(progress, rng), vocab: near });
    let run: Run = startRun(ids);
    let hard = 0;
    const count = (id: string) => {
      const is = isHard(progress[id]);
      if (is) hard++;
      return is;
    };
    for (let n = 0; n < MAX_CARDS; n++) {
      const card = lessonCard(ctx(), run, peers);
      if (!card) break;
      run = addCard(run, card.id, "correct", count(card.id));
      answer(card.id, true);
    }
    for (let n = 0; n < MAX_REVIEWS; n++) {
      const item = lessonReviewItem(ctx(), n < 3 ? run : { ...run, part: 1 }, peers);
      if (!item) break;
      run = addReview(run, item.wordId, "correct", count(item.wordId));
      answer(item.wordId, false);
    }
    const four = toNextPart(startNextPart(startNextPart(run)), vocab, progress, rng).partFour?.left ?? [];
    expect(four.length).toBeLessThanOrEqual(CARDS);
    four.forEach(count);
    for (const id of four) answer(id, true);
    hardPer.push(hard);
    for (const id of ids) {
      progress[id] = withAnswer(null, applyRating(null, id, "good"), true);
      asked.set(id, [day]);
    }
  });
  vi.useRealTimers();
  return { asked: [...asked.values()], hardPer };
}

// The longest any word waited for its first return, of those with that long left.
export const slowest = (asked: number[][], days: number, limit: number) =>
  Math.max(...asked.filter(([born]) => born < days - limit - 1).map(([born, first = Infinity]) => first - born));
