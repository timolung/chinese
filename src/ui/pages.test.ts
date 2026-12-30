import { expect, it } from "vitest";
import { GROUPS, isIn, pageOf } from "./pages.ts";

const groupOf = (path: string) => GROUPS.find((g) => isIn(g, pageOf(path)))?.label;

it("knows which part of the menu every page is in", () => {
  expect(groupOf("/review/lessons")).toBe("Home");
  expect(groupOf("/review/lessons/session")).toBe("Home");
  expect(groupOf("/review")).toBe("Review");
  expect(groupOf("/review/session")).toBe("Review");
  expect(groupOf("/review/games/timed")).toBe("Games");
  expect(groupOf("/library/grammar")).toBe("Review");
  expect(groupOf("/stories/some-story")).toBe("Media");
  expect(groupOf("/reels")).toBe("Media");
  expect(groupOf("/leaderboard")).toBeUndefined();
});

it("tells the pages of a group apart", () => {
  expect(pageOf("/review/session")).toBe("/review");
  expect(pageOf("/review/sentences/session")).toBe("/review/sentences");
});
