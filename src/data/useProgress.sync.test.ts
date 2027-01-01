// When rows are sent and merged, against a fake sheet with slow replies.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { normalizeProgressRow } from "./normalizeProgressRow.ts";
import { packRows } from "./packRow.ts";
import type { ProgressRow } from "./types.ts";

const GET_MS = 3000;
const POST_MS = 4000;

let sheet: Record<string, ProgressRow>;
let posts: ProgressRow[][];
let online: boolean;
let loads: boolean;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fakeFetch(_url: string, init?: RequestInit) {
  const body = init?.method === "POST" ? JSON.parse(init.body as string) : null;
  const rows: ProgressRow[] | null = body?.action === "progress" ? body.data : null;
  if (rows) posts.push(rows);
  if (!online || (!rows && !loads)) throw new Error("offline");
  const snapshot = structuredClone(sheet);
  await wait(rows ? POST_MS : GET_MS);
  for (const r of rows ?? []) sheet[r.id] = r;
  return { json: async () => ({ ok: true, data: rows ? {} : snapshot }) };
}

async function boot() {
  vi.resetModules();
  const auth = await import("./auth.ts");
  auth.setAuth({ profile: "timo", url: "https://sheet.test", password: "p" });
  return import("./useProgress.ts");
}
type App = Awaited<ReturnType<typeof boot>>;

const count = (app: App) => app.getProgress("day:x")?.cards_done;
const card = (app: App) =>
  app.updateProgress("day:x", (prev) => ({
    ...(prev ?? normalizeProgressRow({ id: "day:x" })),
    cards_done: (prev?.cards_done ?? 0) + 1,
  }));

beforeEach(() => {
  vi.useFakeTimers();
  sheet = {};
  posts = [];
  loads = true;
  online = true;
  const disk = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => disk.get(k) ?? null,
    setItem: (k: string, v: string) => void disk.set(k, v),
    removeItem: (k: string) => void disk.delete(k),
  });
  vi.stubGlobal("window", {
    addEventListener() {},
    setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms),
    clearTimeout: (t: number) => clearTimeout(t),
  });
  vi.stubGlobal("fetch", fakeFetch);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("syncing progress", () => {
  it("keeps a change made while an older one is sending and a snapshot lands", async () => {
    const app = await boot();
    card(app);
    const sent = app.flushProgressNow();
    await vi.advanceTimersByTimeAsync(100); // first count is on its way
    card(app);
    void app.pullProgress();
    await vi.advanceTimersByTimeAsync(3200); // snapshot landed
    expect(count(app)).toBe(2);
    card(app);
    await vi.advanceTimersByTimeAsync(30_000);
    await sent;
    expect(count(app)).toBe(3);
    expect(sheet["day:x"].cards_done).toBe(3);
  });

  it("sends changes made during a save without waiting for another one", async () => {
    const app = await boot();
    card(app);
    await vi.advanceTimersByTimeAsync(1600);
    card(app);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(app.hasPendingWrites()).toBe(false);
    expect(sheet["day:x"].cards_done).toBe(2);
  });

  it("keeps rows that couldn't be sent, retrying every 30 seconds", async () => {
    const app = await boot();
    online = false;
    card(app);
    await app.flushProgressNow(); // doesn't throw
    expect(app.hasPendingWrites()).toBe(true);
    await vi.advanceTimersByTimeAsync(61_000);
    expect(posts).toHaveLength(3);
    online = true;
    await vi.advanceTimersByTimeAsync(40_000);
    expect(app.hasPendingWrites()).toBe(false);
  });

  const onSheet = (over: Partial<ProgressRow>) => {
    const row = normalizeProgressRow({ id: "day:x", updated_at: later(), ...over });
    sheet[row.id] = row;
  };
  const later = () => new Date(Date.now() + 1).toISOString();
  async function behind(over: Partial<ProgressRow> = {}) {
    const app = await boot();
    card(app);
    await vi.advanceTimersByTimeAsync(20_000);
    onSheet({ cards_done: 40, ...over }); // from another device
    await vi.advanceTimersByTimeAsync(1000);
    void app.pullProgress();
    await vi.advanceTimersByTimeAsync(100);
    return app;
  }

  it("adds an answer made before the sheet loaded to another device's newer row", async () => {
    const app = await behind();
    card(app);
    expect(count(app)).toBe(2);
    card(app);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(count(app)).toBe(42);
    expect(sheet["day:x"].cards_done).toBe(42);
  });

  it("keeps a star chosen before the sheet loaded, even if it was already starred there", async () => {
    const app = await behind({ starred: true });
    app.updateProgress("day:x", (prev) => ({ ...prev!, starred: !prev!.starred }));
    await vi.advanceTimersByTimeAsync(20_000);
    expect(sheet["day:x"].starred).toBe(true);
  });

  it("doesn't replace another device's newer lesson with an older one", async () => {
    await behind({ data: '{"turn":9}' });
    const { writeData, changeData } = await import("./rowData.ts");
    writeData("day:x", { turn: 1 });
    writeData("day:x", { turn: 2 });
    await vi.advanceTimersByTimeAsync(20_000);
    expect(sheet["day:x"].data).toBe('{"turn":9}');
    changeData<{ part?: number }>("day:x", (d) => ({ ...d, part: 3 }));
    await vi.advanceTimersByTimeAsync(20_000);
    expect(sheet["day:x"].data).toBe('{"turn":9,"part":3}');
  });

  it("saves anyway when the sheet can't be loaded", async () => {
    const app = await boot();
    loads = false;
    void app.pullProgress();
    card(app);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(sheet["day:x"].cards_done).toBe(1);
    card(app);
    loads = true;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(sheet["day:x"].cards_done).toBe(2);
    expect(count(app)).toBe(2);
  });

  it("still sends once a failed load works again", async () => {
    const app = await boot();
    online = false;
    void app.pullProgress();
    card(app);
    await vi.advanceTimersByTimeAsync(100);
    online = true;
    await vi.advanceTimersByTimeAsync(40_000);
    expect(sheet["day:x"].cards_done).toBe(1);
  });

  it("drops a failed save's rows if the account changed meanwhile", async () => {
    const app = await boot();
    card(app);
    void app.flushProgressNow();
    await vi.advanceTimersByTimeAsync(100);
    app.resetProgressCache();
    app.updateProgress("mine", () => normalizeProgressRow({ id: "mine" }));
    await vi.advanceTimersByTimeAsync(20_000);
    expect(app.getProgress("day:x")).toBeNull();
    expect(posts.at(-1)!.map((r) => r.id)).toEqual(["mine"]);
  });

  it("reloads instead of saving after another tab switched account", async () => {
    const app = await boot();
    const reload = vi.fn();
    Object.assign(window, { location: { reload } });
    card(app);
    expect(reload).not.toHaveBeenCalled();
    localStorage.setItem("auth.v1", '{"profile":"shay","url":"https://other.test","password":"p"}');
    localStorage.removeItem("progress_cache_v2");
    card(app);
    expect(reload).toHaveBeenCalled();
    expect(localStorage.getItem("progress_cache_v2")).toBeNull();
  });
});

describe("erasing progress", () => {
  const word = (id: string, more: Partial<ProgressRow> = {}) =>
    normalizeProgressRow({ id, status: "learned", updated_at: "2026-01-01T00:00:00.000Z", ...more });
  const settle = () => vi.advanceTimersByTimeAsync(20_000);

  it("is gone here, after a reload, and on a device that still had it", async () => {
    sheet = { a: word("a"), "day:x": word("day:x", { cards_done: 5 }) };
    const old = await boot();
    void old.pullProgress();
    await settle();
    const phone = await import("./useProgress.ts"); // the same device
    phone.eraseProgress(["a", "day:x"]);
    expect(phone.getAllProgress()).toEqual({});
    const reloaded = await boot(); // before anything was sent
    expect(reloaded.getAllProgress()).toEqual({});
    await settle();
    void reloaded.pullProgress();
    await settle();
    expect(reloaded.getAllProgress()).toEqual({});
    expect(sheet.a).toMatchObject({ status: "erased", data: "", cards_done: 0 });

    localStorage.setItem("progress_cache_v2", packRows({ a: word("a") })); // another device, behind
    const other = await boot();
    void other.pullProgress();
    await settle();
    expect(other.getAllProgress()).toEqual({});
  });

  it("what is learned right after starts from nothing, and leaves no old field in the sheet", async () => {
    sheet = { "day:x": word("day:x", { cards_done: 5, data: "{}" }) };
    const app = await boot();
    void app.pullProgress();
    await settle();
    app.eraseProgress(["day:x"]);
    card(app);
    expect(count(app)).toBe(1);
    await settle();
    expect(posts.at(-1)![0]).toMatchObject({ id: "day:x", cards_done: 1, data: "", story_seen_count: 0 });
  });

  it("a change made on a device that hasn't loaded the reset yet starts from nothing too", async () => {
    sheet = { "day:x": { ...word("day:x"), status: "erased" as never, cards_done: 0, updated_at: "2026-02-01T00:00:00.000Z" } };
    localStorage.setItem("progress_cache_v2", packRows({ "day:x": word("day:x", { cards_done: 5 }) }));
    const app = await boot();
    void app.pullProgress();
    await vi.advanceTimersByTimeAsync(100);
    card(app);
    await settle();
    expect(count(app)).toBe(1);
  });
});

describe("progress saved before rows were packed", () => {
  const word = (id: string, more: Partial<ProgressRow> = {}) => normalizeProgressRow({ id, status: "learned", ...more });
  const old = (key: string, rows: ProgressRow[]) =>
    localStorage.setItem(`progress_${key}_v1`, JSON.stringify(Object.fromEntries(rows.map((r) => [r.id, r]))));

  it("is all still there, with what wasn't sent yet, and the old copy goes", async () => {
    online = false;
    const a = word("a", { updated_at: "2026-01-01T00:00:00.000Z", data: '{"meanings":["爱好|hobby"]}' });
    const [unsent, undated] = [word("b", { updated_at: "2026-01-02T00:00:00.000Z" }), word("c")];
    old("cache", [a]);
    old("pending", [unsent, undated]);
    for (const app of [await boot(), await boot()]) {
      expect(app.getAllProgress()).toEqual({ a, b: unsent, c: undated });
      expect(app.hasPendingWrites()).toBe(true);
      expect(localStorage.getItem("progress_cache_v1")).toBeNull();
      expect(localStorage.getItem("progress_pending_v1")).toBeNull();
    }
    online = true;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(Object.keys(sheet).sort()).toEqual(["b", "c"]);
  });

  it("from an older version open at the same time only adds what it hasn't sent", async () => {
    online = false;
    const app = await boot();
    app.updateProgress("a", () => word("a", { reps: 2 }));
    old("cache", [word("a", { reps: 1 })]);
    old("pending", [word("a", { reps: 1, updated_at: "2026-01-01T00:00:00.000Z" }), word("b")]);
    const again = await boot();
    expect(again.getProgress("a")?.reps).toBe(2);
    expect(again.getProgress("b")?.status).toBe("learned");
  });

  it("stays as it was while the packed one can't be saved", async () => {
    online = false;
    old("cache", [word("a")]);
    old("pending", [word("b")]);
    const { setItem } = localStorage;
    localStorage.setItem = (key, value) => {
      if (key.startsWith("progress_")) throw new Error("full");
      setItem(key, value);
    };
    const app = await boot();
    expect(Object.keys(app.getAllProgress())).toEqual(["a", "b"]);
    expect(localStorage.getItem("progress_pending_v1")).not.toBeNull();
    expect(localStorage.getItem("progress_cache_v1")).not.toBeNull();
  });
});
