import { beforeEach, describe, expect, it, vi } from "vitest";
import { atStory, grade, nextWord, partNumber, startNextPart, startRun, type Run } from "./engine.ts";
import { openNextPart } from "./opening.ts";

const A = "lesson:a1,a2";
const B = "lesson:b1,b2";
const all = () => true;

let disk: Map<string, string>;
let session: Map<string, string>;

const storage = (m: () => Map<string, string>) => ({
  getItem: (k: string) => m().get(k) ?? null,
  setItem: (k: string, v: string) => void m().set(k, v),
  removeItem: (k: string) => void m().delete(k),
});

// Fresh modules over the same disk = a page reload.
async function boot() {
  vi.resetModules();
  const auth = await import("../data/auth.ts");
  const progress = await import("../data/useProgress.ts");
  const store = await import("./runStore.ts");
  return { auth, progress, ...store, s: () => store.useLessonRuns.getState() };
}

beforeEach(() => {
  disk = new Map();
  session = new Map();
  vi.stubGlobal("localStorage", storage(() => disk));
  vi.stubGlobal("sessionStorage", storage(() => session));
  // Never syncs: timers don't fire.
  vi.stubGlobal("window", {
    addEventListener() {},
    setTimeout: () => 0,
    clearTimeout() {},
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

  it("keeps the fire with its part across devices and reloads, then only for the recap", async () => {
    const app = await boot();
    app.s().open(A);
    while (nextWord(app.s().runs[A].run)) answer(app, A);
    const fire = { row: 12, best: 14 };
    const part = openNextPart({ ...app.s().runs[A].run, fire });
    app.progress.updateProgress(A, (row) => ({
      ...row!,
      data: JSON.stringify({ run: part, at: 1 }),
    }));
    expect(app.s().runs[A].run).toMatchObject({ part: 1, fire });
    const again = await boot();
    expect(again.s().runs[A].run.fire).toEqual(fire);
    again.s().open(B);
    expect(again.s().runs[B].run.fire).toBeUndefined();
    again.s().open(A);
    again.s().finish(A);
    expect(again.s().finished?.run.fire).toEqual(fire);
    expect(again.progress.getProgress(A)?.data).not.toContain("fire");
    again.s().open(A);
    expect(again.s().runs[A].run.fire).toBeUndefined();
  });

  it("starts counting from zero for an older saved lesson without fire", async () => {
    const app = await boot();
    app.s().open(A);
    answer(app, A);
    const { fire: _, ...old } = app.s().runs[A].run;
    app.s().save(A, { run: old });
    const again = await boot();
    expect(again.s().runs[A].run.fire).toBeUndefined();
    answer(again, A);
    expect(again.s().runs[A].run.fire).toEqual({ row: 1, best: 1 });
  });

  it("can be several at once; the last touched is resumed", async () => {
    const app = await boot();
    vi.spyOn(Date, "now").mockReturnValue(1);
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

  it("count as completed once, when the whole lesson is, not for each part", async () => {
    const app = await boot();
    const { listLessons } = await import("./lessonRows.ts");
    const { finishLesson } = await import("./finishLesson.ts");
    const completed = () => listLessons(app.progress.getAllProgress()).filter((l) => l.completed);
    app.s().open(A);
    const play = () => {
      while (nextWord(app.s().runs[A].run)) answer(app, A);
    };
    play();
    app.s().save(A, { run: startNextPart(app.s().runs[A].run) });
    expect(completed()).toEqual([]);
    expect((await boot()).s().runs[A].run.part).toBe(1);
    play();
    app.s().save(A, { run: startNextPart(app.s().runs[A].run) });
    play();
    expect(completed()).toEqual([]); // the story is still to come
    finishLesson(A, app.s().runs[A].run);
    expect(completed()).toMatchObject([{ id: A, results: { award: "perfect" } }]);
  });

  it("remember the closing stories of the last 20, over a reload", async () => {
    const app = await boot();
    const { finishLesson } = await import("./finishLesson.ts");
    for (let i = 0; i < 22; i++) {
      const id = `lesson:w${i}`;
      app.s().open(id);
      app.s().save(id, { storyId: `story${i}` });
      finishLesson(id, app.s().runs[id].run);
    }
    const again = await boot();
    const { lastStoryIds } = await import("../data/extrasStore.ts");
    const ids = lastStoryIds(again.progress.getAllProgress());
    expect(ids).toHaveLength(20);
    expect([ids[0], ids[19]]).toEqual(["story2", "story21"]);
  });

  it("begun when there were three parts go on from where they were", async () => {
    const app = await boot();
    const load = (old: Partial<Run>, stages: number[]) => {
      const { plan: _, ...run } = startRun(["a1", "a2"]);
      app.s().open(A);
      const words = run.words.map((w, i) => ({ ...w, stage: stages[i], misses: 1, state: stages[i] > 3 ? "done" : "active" }));
      app.progress.updateProgress(A, (row) => ({ ...row!, data: JSON.stringify({ run: { ...run, turn: 9, ...old, words }, at: 1 }) }));
      return app.s().runs[A].run;
    };
    expect(partNumber(load({}, [0, 1]))).toBe(1);
    expect(partNumber(load({}, [2, 2]))).toBe(2); // at the stop after it
    expect(load({ part: 1, opening: ["a2"] }, [2, 3])).toMatchObject({ part: 1, opening: ["a2"] });
    const translating = load({ part: 1 }, [3, 4]);
    expect(translating).toMatchObject({ part: 2, turn: 9 });
    expect(translating.words.map((w) => w.misses)).toEqual([1, 1]);
    const waiting = load({ part: 1, opening: ["a1"] }, [4, 4]);
    expect(atStory(waiting)).toBe(true);
    expect(waiting.partFour).toBeUndefined();
    // Saved with the next answer, and then left alone.
    load({ part: 1 }, [3, 4]);
    answer(app, A);
    expect(app.progress.getProgress(A)!.data).toContain('"plan":5');
    expect((await boot()).s().runs[A].run.part).toBe(2);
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

  it("remember the sentences used, for a redo or starting over", async () => {
    const app = await boot();
    const use = (id: string, sentenceId: string) =>
      app.s().save(id, {
        run: grade(app.s().runs[id].run, { outcome: "correct", sentenceId }, all),
      });
    app.s().open(A);
    use(A, "s1");
    app.s().finish(A);
    const again = await boot();
    again.s().open(A);
    expect(again.s().runs[A].run.words.map((w) => w.seen)).toEqual([["s1"], undefined]);
    expect(again.s().runs[A].run.turn).toBe(0);
    again.s().restart(A);
    expect(again.s().runs[A].run.words[0].seen).toEqual(["s1"]);
  });

  it("ignore data that isn't a lesson", async () => {
    const app = await boot();
    const { normalizeProgressRow } = await import("../data/normalizeProgressRow.ts");
    for (const data of ["{oops", "null", "[]", '{"run":null}']) {
      app.progress.updateProgress(A, () => normalizeProgressRow({ id: A, data }));
      expect(app.s().runs).toEqual({});
    }
    app.s().open(A);
    expect(app.s().runs[A].run.turn).toBe(0);
  });

  it("keep the same run object until it changes", async () => {
    const app = await boot();
    app.s().open(A);
    app.s().open(B);
    const before = app.s().runs[A];
    answer(app, B);
    expect(app.s().runs[A]).toBe(before);
  });

  it("carry on from an answer given on another device", async () => {
    const app = await boot();
    app.s().open(A);
    const row = app.progress.getProgress(A)!;
    const theirs = grade(app.s().runs[A].run, { outcome: "correct" }, all);
    app.progress.updateProgress(A, () => ({
      ...row,
      data: JSON.stringify({ run: theirs, at: 1 }),
    }));
    expect(app.s().runs[A].run.turn).toBe(1);
  });

  it("don't cross to another account", async () => {
    const app = await boot();
    app.s().open(A);
    app.progress.resetProgressCache();
    app.auth.logout();
    expect(app.s()).toMatchObject({ activeId: null, runs: {} });
  });

  it("move over from the old device-only list, own account only", async () => {
    const app = await boot();
    app.s().open(A);
    answer(app, A);
    const saved = app.s().runs[A];
    const { newLessonRow } = await import("./lessonRows.ts");
    app.progress.updateProgress(A, () => newLessonRow(A));
    const theirs = { activeId: null, runs: { [B]: saved } };
    disk.set(
      "lesson.runs.v1",
      JSON.stringify({ u1: { activeId: A, runs: { [A]: saved } }, u2: theirs }),
    );
    const again = await boot();
    expect(again.s().runs).toEqual({ [A]: saved });
    expect(JSON.parse(disk.get("lesson.runs.v1")!)).toEqual({ u2: theirs });
  });
});

describe("leaving a lesson for good", () => {
  it("undoing a restart leaves the lesson finished, with its earlier results", async () => {
    const app = await boot();
    const { completeLesson, createLesson } = await import("./lessons.ts");
    const { lessonFromRow } = await import("./lessonRows.ts");
    createLesson(["a1", "a2"]);
    completeLesson(A, { exercises: 9, award: "great", words: ["a1", "a2"].map((id) => ({ id, misses: 0, aside: false })) });
    const before = lessonFromRow(app.progress.getProgress(A)!);
    app.s().open(A);
    answer(app, A);
    expect(app.inProgress(app.s().runs, A)).toBe(true);
    app.s().drop(A);
    expect(app.inProgress(app.s().runs, A)).toBe(false);
    expect(app.s().activeId).toBeNull();
    expect(lessonFromRow(app.progress.getProgress(A)!)).toEqual(before);
  });

  it("marking as complete makes its words known, and can be taken back", async () => {
    const app = await boot();
    const { canUnmark, markComplete, unmark } = await import("./markComplete.ts");
    const { lessonFromRow } = await import("./lessonRows.ts");
    const lesson = () => lessonFromRow(app.progress.getProgress(A)!);
    const status = () => ["a1", "a2"].map((id) => app.progress.getProgress(id)?.status);
    app.s().open(A);
    answer(app, A);
    markComplete(A);
    expect(lesson()).toMatchObject({ marked: true, results: null, completed: expect.any(String) });
    expect(status()).toEqual(["learned", "learned"]);
    expect(app.inProgress(app.s().runs, A)).toBe(false);
    unmark(A);
    expect(lesson()).toMatchObject({ marked: false, completed: null });
    expect(status()).toEqual(["new", "new"]);
    expect(app.inProgress(app.s().runs, A)).toBe(true); // where it was left
    expect(canUnmark(A)).toBe(false);
  });

  it("a marked lesson that is begun and left again is still only marked", async () => {
    const app = await boot();
    const { canUnmark, markComplete } = await import("./markComplete.ts");
    const { lessonFromRow } = await import("./lessonRows.ts");
    const lesson = () => lessonFromRow(app.progress.getProgress(A)!);
    markComplete(A);
    expect(canUnmark(A)).toBe(true);
    app.s().open(A);
    answer(app, A);
    expect(lesson().marked).toBe(true);
    expect(canUnmark(A)).toBe(false);
    app.s().drop(A);
    expect(lesson()).toMatchObject({ marked: true, results: null });
    app.s().open(A);
    app.s().finish(A);
    expect(lesson().marked).toBe(false); // done for real
  });
});

it("a lesson set aside waits, with its parts, until it is opened again", async () => {
  const app = await boot();
  app.s().open(A);
  app.s().save(A, { run: { ...app.s().runs[A].run, turn: 3 } });
  app.s().setAside();
  expect(app.latestInProgress(app.s().runs)).toBeNull();
  app.s().open(B);
  app.s().save(B, { run: { ...app.s().runs[B].run, turn: 1 } });
  app.s().finish(B);
  expect(app.latestInProgress(app.s().runs)).toBeNull();
  expect(app.inProgress(app.s().runs, A)).toBe(true);
  app.s().open(A);
  expect(app.latestInProgress(app.s().runs)).toBe(A);
  expect(app.s().runs[A].run.turn).toBe(3);
});

describe("a part done again", () => {
  const R = "replay:0:" + A;
  const begin = () => startRun(["a1", "a2"]);

  it("leaves the lesson and the one to do now alone, also when it ends", async () => {
    const app = await boot();
    const { finishLesson } = await import("./finishLesson.ts");
    app.s().open(A);
    answer(app, A);
    const lesson = app.s().runs[A];
    const row = app.progress.getProgress(A);
    app.s().replay(R, begin);
    answer(app, R);
    expect(app.s().activeId).toBe(R);
    expect(app.latestInProgress(app.s().runs)).toBe(A);
    app.s().open(B); // something synced meanwhile
    expect(app.s().runs[R].run.turn).toBe(1);
    finishLesson(R, app.s().runs[R].run);
    expect(app.s().runs[R]).toBeUndefined();
    expect(app.s().finished).toBeNull();
    expect(app.s().runs[A]).toEqual(lesson);
    expect(app.progress.getProgress(A)).toEqual(row);
    expect(app.progress.getProgress(R)).toBeNull();
  });

  it("goes on where it was left, also after a reload, but not after logging out", async () => {
    const app = await boot();
    app.s().replay(R, begin);
    answer(app, R);
    const again = await boot();
    again.s().replay(R, begin);
    expect(again.s().runs[R].run.turn).toBe(1);
    again.auth.logout();
    expect(again.s().runs[R]).toBeUndefined();
    expect((await boot()).s().runs[R]).toBeUndefined();
  });
});
