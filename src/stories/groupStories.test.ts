import { expect, it } from "vitest";
import { firstOf, type StoryGroup } from "./groupStories.ts";

it("shows the first stories across groups, in order, without empty groups", () => {
  const group = (key: string, ids: string[]) =>
    ({ key, title: key, note: "", entries: ids.map((id) => ({ id })) }) as StoryGroup;
  const groups = [group("a", ["1", "2"]), group("b", ["3", "4"]), group("c", ["5"])];
  const shown = (limit: number) => firstOf(groups, limit).map((g) => [g.key, ...g.entries.map((e) => e.id)]);
  expect(shown(2)).toEqual([["a", "1", "2"]]);
  expect(shown(3)).toEqual([["a", "1", "2"], ["b", "3"]]);
  expect(shown(99)).toEqual([["a", "1", "2"], ["b", "3", "4"], ["c", "5"]]);
});
