import { expect, it } from "vitest";
import { GROUPS, groupAt, isFull } from "./pages.ts";

const groupOf = (path: string) => GROUPS[groupAt(path)]?.label;

it("knows which group every page is in", () => {
  expect(groupOf("/review/lessons")).toBe("Learn");
  expect(groupOf("/review/lessons/more")).toBe("Learn");
  expect(groupOf("/review")).toBe("Practice");
  expect(groupOf("/review/session")).toBe("Practice");
  expect(groupOf("/review/games/timed")).toBe("Practice");
  expect(groupOf("/library/grammar")).toBe("Practice");
  expect(groupOf("/stories/some-story")).toBe("Immerse");
  expect(groupOf("/reels")).toBe("Immerse");
  expect(groupOf("/profile")).toBe("Me");
  expect(groupOf("/leaderboard")).toBe("Me");
  expect(groupOf("/word/w1")).toBeUndefined();
});

it("the bar is there on every page of the groups, and gone in a session, a game or a story", () => {
  const pages = GROUPS.flatMap((g) => [g.to, ...(g.pages ?? []).map((p) => p.to)]);
  for (const path of [...pages, "/leaderboard", "/library/grammar", "/word/w1", "/review/lessons/more", "/review/lessons/summary/l1"])
    expect([path, isFull(path)]).toEqual([path, false]);
  for (const path of ["/review/session", "/review/sentences/session", "/review/lessons/session", "/review/lessons/jump",
    "/review/lessons/jump/l1", "/review/lessons/photo", "/review/games/timed", "/stories/s1", "/stories/s1/questions", "/video/v1"])
    expect([path, isFull(path)]).toEqual([path, true]);
});
