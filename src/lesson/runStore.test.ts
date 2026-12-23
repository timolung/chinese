import { beforeEach, describe, expect, it, vi } from "vitest";
import { grade } from "./engine.ts";

const A = "lesson:a1,a2";
const B = "lesson:b1,b2";
const all = () => true;

let disk: Map<string, string>;

// Fresh modules over the same disk = a page reload.
async function boot() {
  vi.resetModules();
  const auth = await import("../data/auth.ts");
  const store = await import("./runStore.ts");
  return { auth, ...store, s: () => store.useLessonRuns.getState() };
}

beforeEach(() => {
  disk = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => disk.get(k) ?? null,
    setItem: (k: string, v: string) => void disk.set(k, v),
    removeItem: (k: string) => void disk.delete(k),
  });
  disk.set("auth.v1", JSON.stringify({ profile: "timo", url: "u1", password: "p" }));
});

type App = Awaited<ReturnType<typeof boot>>;
const answer = (app: App, id: string) =>
  app.s().save(id, {
    run: grade(app.s().runs[id].run, { outcome: "correct" }, all),
  });

describe("lessons in progress", () => {
  it("survive a reload", async () => {
    const app = await boot();
    app.s().open(A);
    answer(app, A);
    const again = await boot();
    expect(again.s().activeId).toBe(A);
    expect(again.s().runs[A].run).toEqual(app.s().runs[A].run);
    again.s().open(A); // continue, not restart
    expect(again.s().runs[A].run.turn).toBe(1);
  });

  it("can be several at once; the last touched is resumed", async () => {
    const app = await boot();
    vi.spyOn(Date, "now").mockReturnValueOnce(1).mockReturnValueOnce(2);
    app.s().open(A);
    answer(app, A);
    vi.spyOn(Date, "now").mockReturnValue(9);
    app.s().open(B);
    expect(app.latestInProgress(app.s().runs)).toBe(A); // B has no answers yet
    answer(app, B);
    expect(app.latestInProgress(app.s().runs)).toBe(B);
    expect(app.s().runs[A].run.turn).toBe(1);
    vi.restoreAllMocks();
  });

  it("start over from the first flashcard", async () => {
    const app = await boot();
    app.s().open(A);
    answer(app, A);
    app.s().restart(A);
    expect(app.s().runs[A].run.turn).toBe(0);
  });

  it("are deleted when finished, keeping the result for the recap", async () => {
    const app = await boot();
    app.s().open(A);
    answer(app, A);
    app.s().finish(A);
    expect(app.s().finished?.run.turn).toBe(1);
    expect(app.s().runs).toEqual({});
    expect((await boot()).s()).toMatchObject({ activeId: null, runs: {} });
  });

  it("ignore corrupt storage", async () => {
    for (const bad of ["{oops", "null", "[]", '{"u1":{"runs":null}}']) {
      disk.set("lesson.runs.v1", bad);
      const app = await boot();
      expect(app.s().runs).toEqual({});
      app.s().open(A);
      expect((await boot()).s().activeId).toBe(A);
    }
  });

  it("stay with their profile", async () => {
    const app = await boot();
    app.s().open(A);
    app.auth.logout();
    expect(app.s().runs).toEqual({});
    app.auth.setAuth({ profile: "shay", url: "u2", password: "p" });
    expect(app.s()).toMatchObject({ activeId: null, runs: {} });
    app.s().open(B);
    app.auth.setAuth({ profile: "timo", url: "u1", password: "p" });
    expect(Object.keys(app.s().runs)).toEqual([A]);
  });
});
