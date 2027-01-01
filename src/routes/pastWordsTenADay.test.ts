// Ten lessons a day: the words of the first day must not be gone by the tenth.
import { expect, it } from "vitest";
import { learn, slowest } from "./pastWords.fixture.ts";

it.each([0, 0.2])("every word is back within three days, with %d of the answers wrong", (misses) => {
  const { asked } = learn(10, 10, misses);
  expect(asked).toHaveLength(500);
  expect(slowest(asked, 10, 3)).toBeLessThanOrEqual(3);
});
