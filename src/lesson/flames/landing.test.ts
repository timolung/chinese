import { expect, it } from "vitest";
import { Landing } from "./landing.ts";

function start(row: number) {
  const landing = new Landing();
  const sparks: (() => void)[] = [];
  const goTo = (next: number, share: number, lesson = "a", canFly = true) =>
    landing.goTo({ lesson, row: next, share }, (_, onLand) => {
      if (canFly) sparks.push(onLand);
      return canFly;
    });
  goTo(row, 0.1);
  const shown = () => [landing.get()!.row, landing.get()!.share];
  return { landing, sparks, goTo, shown };
}

it("moves the bar and the count only when the spark lands", () => {
  const { sparks, goTo, shown } = start(20);
  goTo(21, 0.2);
  expect(shown()).toEqual([20, 0.1]);
  sparks[0]();
  expect(shown()).toEqual([21, 0.2]);
});

it("keeps waiting when the next exercise draws its own bar", () => {
  const { sparks, goTo, shown } = start(20);
  goTo(21, 0.2);
  goTo(21, 0.25);
  expect(sparks).toHaveLength(1);
  expect(shown()).toEqual([20, 0.1]);
  sparks[0]();
  expect(shown()).toEqual([21, 0.25]);
});

it("goes up once for each of two quick answers", () => {
  const { sparks, goTo, shown } = start(20);
  goTo(21, 0.2);
  goTo(22, 0.3);
  sparks[0]();
  expect(shown()).toEqual([21, 0.2]);
  sparks[1]();
  expect(shown()).toEqual([22, 0.3]);
});

it("shows a miss at once, and a spark still flying changes nothing", () => {
  const { sparks, goTo, shown } = start(20);
  goTo(21, 0.2);
  goTo(0, 0.15);
  expect(shown()).toEqual([0, 0.15]);
  sparks[0]();
  expect(shown()).toEqual([0, 0.15]);
});

it("waits for nothing without a spark: below 5, with the keyboard, in another lesson", () => {
  const { sparks, goTo, shown } = start(3);
  goTo(4, 0.2);
  expect(shown()).toEqual([4, 0.2]);
  goTo(5, 0.3, "a", false);
  expect(shown()).toEqual([5, 0.3]);
  goTo(9, 0.4, "b");
  expect(shown()).toEqual([9, 0.4]);
  expect(sparks).toHaveLength(0);
});
