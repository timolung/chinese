import { beforeEach, expect, it, vi } from "vitest";
import { applyRating, toggleStarred } from "./sm2.ts";

async function boot() {
  vi.resetModules();
  const disk = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => disk.get(k) ?? null,
    setItem: (k: string, v: string) => void disk.set(k, v),
    removeItem: (k: string) => void disk.delete(k),
  });
  vi.stubGlobal("window", { addEventListener() {}, setTimeout: () => 0, clearTimeout() {} });
  const progress = await import("../data/useProgress.ts");
  const { toggleKnown } = await import("./toggleKnown.ts");
  return { ...progress, toggleKnown };
}
let app: Awaited<ReturnType<typeof boot>>;
beforeEach(async () => {
  app = await boot();
});
// Each rating on the day the card comes due.
const rate = (...ratings: ("good" | "again")[]) => {
  for (const r of ratings)
    app.updateProgress("w", (prev) =>
      applyRating(prev, "w", r, prev ? new Date(prev.due) : undefined),
    );
  return app.getProgress("w")!;
};

it("gives the history back when un-marked by accident, keeping a new star", () => {
  const before = rate("again", "good", "good", "good");
  expect(before.status).toBe("learned");
  app.toggleKnown("w");
  expect(app.getProgress("w")).toMatchObject({ status: "new", review_count: 0 });
  app.updateProgress("w", (prev) => toggleStarred(prev, "w"));
  app.toggleKnown("w");
  const { updated_at: _a, ...now } = app.getProgress("w")!;
  const { updated_at: _b, ...was } = before;
  expect(now).toEqual({ ...was, starred: true });
});

it("goes back to learning when marked known by accident", () => {
  const { interval_days, due } = rate("good");
  app.toggleKnown("w");
  app.toggleKnown("w");
  expect(app.getProgress("w")).toMatchObject({ status: "learning", interval_days, due });
});

it("doesn't undo past a review", () => {
  rate("good", "good", "good");
  app.toggleKnown("w"); // new
  rate("good"); // learning
  app.toggleKnown("w");
  expect(app.getProgress("w")).toMatchObject({ status: "learned", review_count: 2 });
});
