// A lesson a day, for weeks.
import { expect, it } from "vitest";
import { learn, slowest } from "./pastWords.fixture.ts";

it.each([0, 0.2])("every word is back within a week, and keeps coming back, with %d of the answers wrong", (misses) => {
  const { asked, hardPer } = learn(1, 40, misses);
  expect(slowest(asked, 40, 7)).toBeLessThanOrEqual(7);
  for (const [born, ...later] of asked) if (born < 20) expect(later.length).toBeGreaterThanOrEqual(3);
  // Words missed often take at most 6 of the 23 places, once there are enough others.
  expect(Math.max(...hardPer.slice(20))).toBeLessThanOrEqual(6);
});
