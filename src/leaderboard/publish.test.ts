// Taking a name and publishing, with the real sync code against
// the real scripts: two personal backends and the leaderboard. Each device is
// a fresh copy of the app with its own storage.

import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeSheet, runScript } from "../../scripts/lib/fake-google.mjs";
import { PROFILES } from "../login/profiles.ts";
import type { Stats } from "./publicProfile.ts";

const CODE = new URL("../../scripts/apps-script/Code.gs", import.meta.url);
const BOARD_CODE = new URL("../../scripts/leaderboard-script/Code.gs", import.meta.url);
const BOARD_URL = "https://board.test/exec";
// Timo and Shay have their real addresses, which join without the password.
const urlOf = (id: string) =>
  PROFILES.find((p) => p.id === id)?.url ?? `https://script.google.com/macros/s/${id}/exec`;
const PASSWORD = "secret-password";
const JOIN_PASSWORD = "red panda 88";
const COLUMNS = ["id", "status", "updated_at", "data"];

// Set per test: how the network behaves.
let online: boolean; // the leaderboard
let sheetsOnline: boolean; // the personal backends
let boardRequests: string[];
let onRefresh: (() => unknown) | null; // runs once, just before the next one is answered
let board: ReturnType<typeof runScript>;
let boardSheets: Record<string, { grid: unknown[][] }>;
let people: Record<string, { sheet: { grid: unknown[][] }; script: ReturnType<typeof runScript> }>;

function addPerson(id: string, columns = COLUMNS) {
  const sheet = fakeSheet([columns]);
  const properties = { WRITE_PWD_HASH: createHash("sha256").update(PASSWORD).digest("hex") };
  people[urlOf(id)] = { sheet, script: runScript(CODE, { sheets: { progress: sheet }, properties }) };
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fakeFetch(target: string, init?: RequestInit) {
  const url = target.split("?")[0];
  const action = new URL(target).searchParams.get("action");
  const text = init?.body as string | undefined;
  await wait(1000);
  if (url !== BOARD_URL) {
    if (!sheetsOnline) throw new Error("offline");
    const { script } = people[url];
    const reply = text ? script.postRaw(text) : script.get(action);
    await wait(1000);
    return { json: async () => reply };
  }
  boardRequests.push(text ?? action ?? "");
  if (!online) throw new Error("offline");
  if (text && onRefresh) {
    const run = onRefresh;
    onRefresh = null;
    await run();
  }
  const reply = text ? board.postRaw(text) : board.get(action);
  await wait(1000);
  return { json: async () => reply };
}

type Device = Awaited<ReturnType<typeof startApp>>;

// `disk` is the device's storage; the same one again is a restart.
async function startApp(id: string, disk = new Map<string, string>()) {
  const use = () => {
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => disk.get(k) ?? null,
      setItem: (k: string, v: string) => void disk.set(k, v),
      removeItem: (k: string) => void disk.delete(k),
    });
  };
  use();
  vi.resetModules();
  const auth = await import("../data/auth.ts");
  auth.setAuth({ profile: "custom", url: urlOf(id), password: PASSWORD });
  const progress = await import("../data/useProgress.ts");
  const profile = await import("./publicProfile.ts");
  const { publish, oneAtATime, needsPublishing } = await import("./publish.ts");
  const { takeName, joinAs } = await import("./join.ts");
  const { keepPublished } = await import("./keepPublished.ts");
  const { tryPassword } = await import("./joinPassword.ts");
  // Each runs with this device's storage.
  const on = <A extends unknown[], T>(fn: (...args: A) => Promise<T>) => (...args: A) => {
    use();
    return settle(fn(...args));
  };
  const device = {
    disk,
    auth,
    progress,
    join: on(takeName),
    joinAs: on(joinAs),
    tryPassword: on(tryPassword),
    keepPublished,
    startJoining: (name: string, stats: Stats) => (use(), takeName(name, stats)),
    publish: on((stats: Stats) => oneAtATime(() => publish(stats))),
    sync: on(progress.syncProgressNow),
    username: () => profile.readUsername(),
    needsPublishing: (stats: Stats) => (use(), needsPublishing(profile.readUsername(), stats)),
  };
  await device.sync();
  return device;
}

async function settle<T>(work: Promise<T>): Promise<T> {
  await vi.advanceTimersByTimeAsync(120_000);
  return work;
}

const none = { learned: 0, timed: [0, 0, 0], lookalikes: [0, 0, 0] };
const stats = (learned: number) =>
  ({
    streak: 0, longest: 0, lastDay: "", sentences: 0, stories: 0, lessons: 0, perfect: 0, great: 0,
    overall: { ...none, learned }, levels: {},
  }) as Stats;

const listed = () =>
  Object.fromEntries(
    board.get("list").data.map((m: { name: string; stats: Stats }) => [m.name, m.stats.overall.learned]),
  );
const publicProfile = (id: string) => people[urlOf(id)].script.get("profile").data;
const done = { result: "done", hidden: false };

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("VITE_LEADERBOARD_URL", BOARD_URL);
  vi.stubGlobal("window", {
    addEventListener() {},
    setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms),
    clearTimeout: (t: number) => clearTimeout(t),
  });
  vi.stubGlobal("fetch", fakeFetch);
  online = sheetsOnline = true;
  boardRequests = [];
  onRefresh = null;
  people = {};
  for (const id of ["timo", "shay"]) addPerson(id);
  boardSheets = {};
  board = runScript(BOARD_CODE, {
    sheets: boardSheets,
    properties: { JOIN_PWD_HASH: createHash("sha256").update(JOIN_PASSWORD).digest("hex") },
    fetch: (url: string) => {
      const [backend, query] = url.split("?action=");
      return people[backend].script.getText(query);
    },
  });
  board.context.setup();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("joining", () => {
  it("lists them with their totals and settles the name", async () => {
    const app = await startApp("timo");
    expect(app.username()).toBeNull();
    expect(app.needsPublishing(stats(5))).toBe(false);
    expect(await app.join("  Ｔｉｍｏ ", stats(5))).toEqual(done);
    expect(app.username()).toEqual({ name: "Timo" });
    expect(listed()).toEqual({ Timo: 5 });
    expect(app.needsPublishing(stats(5))).toBe(false);
    expect(app.needsPublishing(stats(6))).toBe(true);
  });

  it("never sends the leaderboard a password or totals", async () => {
    const app = await startApp("timo");
    await app.join("Timo", stats(5));
    await app.publish(stats(7));
    await app.join("Tim", stats(7));
    const refresh = JSON.stringify({ action: "refresh", url: urlOf("timo") });
    expect(boardRequests).toEqual(["list", refresh, refresh, "list", refresh]);
  });

  it("is there on a second device without asking again", async () => {
    await (await startApp("timo")).join("Timo", stats(5));
    expect((await startApp("timo")).username()).toEqual({ name: "Timo" });
  });

  it("saves nothing when the name is taken, not allowed or can't be checked", async () => {
    await (await startApp("shay")).join("Shay", stats(5));
    const app = await startApp("timo");
    expect(await app.join("shay_", stats(1))).toEqual({ result: "refused", code: "name_taken", name: "shay_" });
    expect(await app.join("=1", stats(1))).toEqual({ result: "not_allowed" });
    online = false;
    expect(await app.join("Timo", stats(1))).toEqual({ result: "cant_check" });
    expect(app.username()).toBeNull();
    expect(people[urlOf("timo")].sheet.grid).toEqual([COLUMNS]);
  });

  it("is undone when the name goes a moment earlier", async () => {
    const app = await startApp("timo");
    onRefresh = () => {
      people[urlOf("shay")].sheet.grid.push(["profile:name", "new", "2026-01-01", '{"name":"Panda"}']);
      board.post({ action: "refresh", url: urlOf("shay") });
    };
    expect(await app.join("panda", stats(1))).toEqual({ result: "refused", code: "name_taken", name: "panda" });
    expect(app.username()).toBeNull();
    expect(publicProfile("timo")).toBeNull();
    expect(listed()).toEqual({ Panda: 0 });
  });

  it("is refused by a full leaderboard, leaving nothing public", async () => {
    for (let i = 0; i < 1000; i++) boardSheets.members.grid.push([urlOf(`x${i}`), `user ${i}`, "", "{}", ""]);
    const app = await startApp("timo");
    expect(await app.join("Timo", stats(1))).toMatchObject({ result: "refused", code: "full" });
    expect(app.username()).toBeNull();
    expect(publicProfile("timo")).toBeNull();
  });

  it("says so when the sheet has no data column", async () => {
    addPerson("old", COLUMNS.slice(0, 3));
    const app = await startApp("old");
    await app.tryPassword(JOIN_PASSWORD);
    expect(await app.join("Oldie", stats(1))).toMatchObject({ result: "refused", code: "old_backend" });
    expect(app.username()).toBeNull();
    expect(listed()).toEqual({});
  });
});

describe("a listed name", () => {
  let app: Device;
  beforeEach(async () => {
    app = await startApp("timo");
    await app.join("Timo", stats(5));
  });

  it("says when its row is hidden", async () => {
    boardSheets.members.grid[1][2] = "TRUE";
    expect(await app.publish(stats(6))).toEqual({ result: "done", hidden: true });
    expect(app.username()).toEqual({ name: "Timo" });
    expect(listed()).toEqual({});
  });

  it("can be replaced once it is lost, and nothing is undone before", async () => {
    boardSheets.members.grid.splice(1, 1); // the owner deleted the row
    await (await startApp("shay")).join("timo", stats(1));
    expect(await app.publish(stats(6))).toEqual({ result: "refused", code: "name_taken", name: "Timo" });
    expect(app.username()).toEqual({ name: "Timo" });
    expect(await app.join("Timo", stats(6))).toMatchObject({ result: "refused", code: "name_taken" });
    expect(await app.join("Tim", stats(6))).toEqual(done);
    expect(listed()).toEqual({ timo: 1, Tim: 6 });
  });
});

describe("interrupted joining", () => {
  // The leaderboard goes away between checking the name and accepting it.
  const cutOff = () => {
    onRefresh = () => {
      throw new Error("offline");
    };
  };

  it("is finished later, from another device", async () => {
    const phone = await startApp("timo");
    cutOff();
    expect(await phone.join("Timo", stats(5))).toEqual({ result: "waiting" });
    expect(phone.username()).toEqual({ name: "Timo", joining: true });
    expect(listed()).toEqual({});

    const laptop = await startApp("timo");
    expect(laptop.needsPublishing(stats(5))).toBe(true);
    expect(await laptop.publish(stats(5))).toEqual(done);
    expect(laptop.username()).toEqual({ name: "Timo" });
    expect(listed()).toEqual({ Timo: 5 });
  });

  it("is undone later if the name was refused", async () => {
    const app = await startApp("timo");
    cutOff();
    await app.join("Panda", stats(5));
    await (await startApp("shay")).join("panda", stats(1));
    const again = await startApp("timo", app.disk);
    expect(await again.publish(stats(5))).toMatchObject({ result: "refused", code: "name_taken" });
    expect(again.username()).toBeNull();
    expect(publicProfile("timo")).toBeNull();
    expect(listed()).toEqual({ panda: 1 });
  });

  it("doesn't touch the account switched to meanwhile", async () => {
    const app = await startApp("timo");
    onRefresh = () => {
      app.progress.resetProgressCache();
      app.auth.setAuth({ profile: "custom", url: urlOf("shay"), password: PASSWORD });
    };
    expect(await app.join("Timo", stats(5))).toEqual({ result: "switched" });
    await app.sync();
    expect(app.username()).toBeNull();
    expect(publicProfile("shay")).toBeNull();
    const back = await startApp("timo");
    expect(back.username()).toEqual({ name: "Timo", joining: true });
    expect(await back.publish(stats(5))).toEqual(done);
    expect(back.username()).toEqual({ name: "Timo" });
  });

  it("happens once when it overlaps with regular publishing", async () => {
    const app = await startApp("timo");
    const joining = app.startJoining("Timo", stats(5));
    expect(await app.publish(stats(5))).toEqual(done);
    expect(await joining).toEqual(done);
    expect(listed()).toEqual({ Timo: 5 });
  });
});

describe("changing a name", () => {
  let app: Device;
  beforeEach(async () => {
    app = await startApp("timo");
    await app.join("Timo", stats(5));
    await (await startApp("shay")).join("Shay", stats(1));
  });

  it("keeps the same row and frees the old name", async () => {
    expect(await app.join("Panda", stats(5))).toEqual(done);
    expect(app.username()).toEqual({ name: "Panda" });
    expect(boardSheets.members.grid.map((r) => r[1])).toEqual(["name", "Panda", "Shay"]);
    expect(await (await startApp("shay")).join("Timo", stats(1))).toEqual(done);
    expect(listed()).toEqual({ Panda: 5, Timo: 1 });
  });

  it("may only change its capitals", async () => {
    expect(await app.join("TIMO", stats(5))).toEqual(done);
    expect(listed()).toEqual({ TIMO: 5, Shay: 1 });
  });

  it("changes nothing when the new one is taken, not allowed or can't be checked", async () => {
    expect(await app.join("shay", stats(5))).toEqual({ result: "refused", code: "name_taken", name: "shay" });
    expect(await app.join("=1", stats(5))).toEqual({ result: "not_allowed" });
    online = false;
    expect(await app.join("Panda", stats(5))).toEqual({ result: "cant_check" });
    expect(app.username()).toEqual({ name: "Timo" });
    expect(listed()).toEqual({ Timo: 5, Shay: 1 });
  });

  // Free when checked, refused a moment later.
  const taken = () => void boardSheets.members.grid.push([urlOf("x"), "Panda", "", "{}", ""]);

  it("goes back to the old one when the new one goes a moment earlier", async () => {
    onRefresh = taken;
    expect(await app.join("panda", stats(6))).toEqual({ result: "refused", code: "name_taken", name: "panda" });
    expect(app.username()).toEqual({ name: "Timo" });
    expect(publicProfile("timo").name).toBe("Timo");
    expect(listed()).toEqual({ Timo: 5, Shay: 1, Panda: 0 });
    expect(await app.publish(stats(7))).toEqual(done);
    expect(listed()).toEqual({ Timo: 7, Shay: 1, Panda: 0 });
  });

  it("when cut off is finished or undone later, listed as before until then", async () => {
    const cutOff = () => {
      throw new Error("offline");
    };
    onRefresh = cutOff;
    expect(await app.join("Panda", stats(5))).toEqual({ result: "waiting" });
    onRefresh = cutOff; // and another choice, just as unlucky
    expect(await app.join("Bear", stats(5))).toEqual({ result: "waiting" });
    expect(app.username()).toEqual({ name: "Bear", joining: true, was: "Timo" });
    expect(listed()).toEqual({ Timo: 5, Shay: 1 });
    const laptop = await startApp("timo");
    expect(await laptop.publish(stats(5))).toEqual(done);
    expect(laptop.username()).toEqual({ name: "Bear" });

    onRefresh = cutOff;
    await laptop.join("Panda", stats(5));
    taken();
    expect(await laptop.publish(stats(5))).toMatchObject({ result: "refused", name: "Panda" });
    expect(laptop.username()).toEqual({ name: "Bear" });
    expect(listed()).toEqual({ Bear: 5, Shay: 1, Panda: 0 });
  });

  it("needs the password of the account", async () => {
    // What anyone can send to the leaderboard: which account to look at.
    board.post({ action: "refresh", url: urlOf("timo"), name: "Hacked", profile: { name: "Hacked" } });
    const { script } = people[urlOf("timo")];
    const row = { id: "profile:name", data: '{"name":"Hacked"}', updated_at: "2999-01-01T00:00:00.000Z" };
    expect(script.post({ action: "progress", password: "guess", data: [row] }).ok).toBe(false);
    board.post({ action: "refresh", url: urlOf("timo") });
    expect(listed()).toEqual({ Timo: 5, Shay: 1 });
  });
});

describe("two devices", () => {
  let phone: Device;
  let laptop: Device;
  beforeEach(async () => {
    phone = await startApp("timo");
    await phone.join("Timo", stats(5));
    laptop = await startApp("timo");
    expect(laptop.username()).toEqual({ name: "Timo" });
  });

  it("totals from an old copy don't bring back an old name", async () => {
    await phone.join("Tim", stats(5));
    expect(await laptop.publish(stats(8))).toEqual({ result: "changed" });
    expect(listed()).toEqual({ Tim: 8 });
    expect(laptop.username()).toEqual({ name: "Tim" });
    expect(await laptop.publish(stats(8))).toEqual(done);
  });

  it("the latest choice wins", async () => {
    await phone.join("Tim", stats(5));
    expect(await laptop.join("Tom", stats(5))).toEqual(done);
    await phone.sync();
    expect(phone.username()).toEqual({ name: "Tom" });
    expect(listed()).toEqual({ Tom: 5 });
  });
});

describe("publishing by itself", () => {
  const minutes = (n: number) => vi.advanceTimersByTimeAsync(n * 60_000);
  let app: Device;
  beforeEach(async () => {
    app = await startApp("timo");
    await app.join("Timo", stats(5));
    boardRequests = [];
  });
  afterEach(() => app.keepPublished(null));

  it("sends changed totals, at most every two minutes", async () => {
    app.keepPublished(stats(6));
    await minutes(0.5);
    expect(listed()).toEqual({ Timo: 6 });
    for (let n = 7; n <= 12; n++) {
      app.keepPublished(stats(n)); // a change every ten seconds
      await minutes(1 / 6);
    }
    expect(boardRequests).toHaveLength(1);
    await minutes(2);
    expect(listed()).toEqual({ Timo: 12 });
    expect(boardRequests).toHaveLength(2);
    await minutes(30);
    expect(boardRequests).toHaveLength(2);
  });

  it("sends nothing when unchanged, not ready or without a name", async () => {
    app.keepPublished(stats(5));
    await minutes(10);
    app.keepPublished(null);
    await minutes(10);
    const stranger = await startApp("shay");
    stranger.keepPublished(stats(5));
    await minutes(10);
    expect(boardRequests).toEqual([]);
    expect(people[urlOf("shay")].sheet.grid).toHaveLength(1);
  });

  it("doesn't ask the leaderboard before the totals are saved", async () => {
    sheetsOnline = false;
    app.keepPublished(stats(6));
    await minutes(4);
    expect(boardRequests).toEqual([]);
    sheetsOnline = true;
    await minutes(5);
    expect(listed()).toEqual({ Timo: 6 });
  });

  it("tries again after a failure, not more than every five minutes", async () => {
    online = false;
    app.keepPublished(stats(6));
    await minutes(12);
    expect(boardRequests).toHaveLength(3);
    online = true;
    await minutes(5);
    expect(listed()).toEqual({ Timo: 6 });
  });

  it("finishes interrupted joining after a restart", async () => {
    const shay = await startApp("shay");
    onRefresh = () => {
      throw new Error("offline");
    };
    await shay.join("Shay", stats(1));
    app = await startApp("shay", shay.disk);
    app.keepPublished(stats(1));
    await minutes(1);
    expect(app.username()).toEqual({ name: "Shay" });
    expect(listed()).toEqual({ Timo: 5, Shay: 1 });
  });

  it("asks once per visit while hidden, and carries on afterwards", async () => {
    boardSheets.members.grid[1][2] = "TRUE";
    for (let visit = 1; visit <= 2; visit++) {
      app.keepPublished(null);
      app = await startApp("timo", app.disk);
      app.keepPublished(stats(6));
      await minutes(30);
      expect(boardRequests).toHaveLength(visit);
    }
    boardSheets.members.grid[1][2] = "";
    app = await startApp("timo", app.disk);
    app.keepPublished(stats(6));
    await minutes(1);
    expect(listed()).toEqual({ Timo: 6 });
  });

  it("stops asking for a name that was lost, until another is chosen", async () => {
    boardSheets.members.grid.splice(1, 1);
    boardSheets.members.grid.push([urlOf("x"), "timo", "", "{}", ""]);
    app.keepPublished(stats(6));
    await minutes(30);
    expect(boardRequests).toHaveLength(1);
    await app.join("Tim", stats(6));
    app.keepPublished(stats(7));
    await minutes(5);
    expect(listed()).toEqual({ timo: 0, Tim: 7 });
  });
});

describe("logging in with a name", () => {
  const minutes = (n: number) => vi.advanceTimersByTimeAsync(n * 60_000);
  let app: Device;
  beforeEach(async () => {
    app = await startApp("shay");
  });
  afterEach(() => app.keepPublished(null));

  it("is enough to be on the leaderboard, asking once", async () => {
    app.keepPublished(stats(3), "Shay");
    await minutes(1);
    expect(app.username()).toEqual({ name: "Shay" });
    expect(listed()).toEqual({ Shay: 3 });
    await minutes(30);
    expect(boardRequests).toHaveLength(2); // the names, then the refresh
    app.keepPublished(stats(4), "Shay");
    await minutes(3);
    expect(listed()).toEqual({ Shay: 4 });
  });

  it("doesn't replace a name picked on another device", async () => {
    const phone = await startApp("shay"); // both still without a name
    await phone.join("Panda", stats(3));
    expect(app.username()).toBeNull();
    app.keepPublished(stats(4), "Shay");
    await minutes(1);
    expect(listed()).toEqual({ Panda: 4 });
    expect(app.username()).toEqual({ name: "Panda" });
  });

  it("asks once per visit when the name is taken, until another is picked", async () => {
    await (await startApp("timo")).join("shay", stats(1));
    boardRequests = [];
    app.keepPublished(stats(3), "Shay");
    await minutes(30);
    expect(boardRequests).toEqual(["list"]);
    expect(app.username()).toBeNull();
    expect(publicProfile("shay")).toBeNull();
    await app.join("Shay Xin", stats(3));
    app.keepPublished(stats(4), "Shay");
    await minutes(3);
    expect(listed()).toEqual({ shay: 1, "Shay Xin": 4 });
  });

  it("keeps trying while the leaderboard can't be reached", async () => {
    online = false;
    app.keepPublished(stats(3), "Shay");
    await minutes(12);
    expect(boardRequests).toHaveLength(3);
    expect(app.username()).toBeNull();
    online = true;
    await minutes(5);
    expect(listed()).toEqual({ Shay: 3 });
  });

  it("does nothing for the account logged in to next", async () => {
    app.keepPublished(stats(3), "Shay");
    app.keepPublished(null);
    app = await startApp("timo");
    await minutes(10);
    expect(boardRequests).toEqual([]);
  });

  it("treats someone who left, when that was possible, as new", async () => {
    people[urlOf("shay")].sheet.grid.push(["profile:name", "new", "2026-01-01", '{"leaving":true}']);
    app = await startApp("shay");
    expect(app.username()).toBeNull();
    app.keepPublished(stats(3), "Shay");
    await minutes(1);
    expect(listed()).toEqual({ Shay: 3 });
  });
});

describe("someone without a login name", () => {
  const minutes = (n: number) => vi.advanceTimersByTimeAsync(n * 60_000);
  const refused = { result: "refused", code: "wrong_password", name: "Friend" };
  let app: Device;
  beforeEach(async () => {
    addPerson("friend");
    app = await startApp("friend");
  });
  afterEach(() => app.keepPublished(null));

  it("joins with the leaderboard's password, needed only that once", async () => {
    expect(await app.tryPassword("guess")).toBe("wrong_password");
    expect(await app.join("Friend", stats(3))).toEqual(refused);
    expect(app.username()).toBeNull();
    expect(publicProfile("friend")).toBeNull();

    expect(await app.tryPassword(JOIN_PASSWORD)).toBe("ok");
    expect(await app.join("Friend", stats(3))).toEqual(done);
    expect(listed()).toEqual({ Friend: 3 });

    boardRequests = [];
    const laptop = await startApp("friend");
    expect(await laptop.join("Buddy", stats(4))).toEqual(done);
    expect(await laptop.publish(stats(5))).toEqual(done);
    expect(listed()).toEqual({ Buddy: 5 });
    expect(boardRequests.join()).not.toContain(JOIN_PASSWORD);
  });

  it("is told when the password can't be checked", async () => {
    online = false;
    expect(await app.tryPassword(JOIN_PASSWORD)).toBe("cant_check");
    online = true;
    for (let i = 0; i < 30; i++) board.post({ action: "check_password", password: `guess ${i}` });
    expect(await app.tryPassword(JOIN_PASSWORD)).toBe("slow_down");
  });

  it("needs it again when joining was cut off and the app closed", async () => {
    await app.tryPassword(JOIN_PASSWORD);
    onRefresh = () => {
      throw new Error("offline");
    };
    expect(await app.join("Friend", stats(3))).toEqual({ result: "waiting" });
    const { disk } = app;
    expect([...disk.values()].join()).not.toContain(JOIN_PASSWORD);
    app = await startApp("friend", disk);
    expect(await app.publish(stats(3))).toEqual(refused);
    expect(app.username()).toBeNull();
    expect(listed()).toEqual({});
  });

  it("stays off when the owner deletes the row, until they join again", async () => {
    await app.tryPassword(JOIN_PASSWORD);
    await app.join("Friend", stats(3));
    boardSheets.members.grid.splice(1);
    boardRequests = [];
    app.keepPublished(stats(4));
    await minutes(30);
    expect(boardRequests).toHaveLength(1);
    expect(listed()).toEqual({});

    await app.tryPassword(JOIN_PASSWORD);
    const joining = app.startJoining("Friend", stats(4));
    await vi.advanceTimersByTimeAsync(4_000);
    expect(app.username()).toMatchObject({ joining: true });
    app.keepPublished(stats(4)); // as the app does when the name changes
    expect(await settle(joining)).toEqual(done);
    app.keepPublished(stats(5));
    await minutes(5);
    expect(listed()).toEqual({ Friend: 5 });
  });
});
