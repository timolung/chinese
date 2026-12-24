// Runs the real leaderboard Code.gs against fake Google services, with
// members whose backends run the real personal Code.gs.
//   npx vitest run scripts/leaderboard-script

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { NAME_CASES } from "../../src/leaderboard/name.cases.ts";
import { PROFILES } from "../../src/login/profiles.ts";
import { fakeSheet, runScript } from "../lib/fake-google.mjs";

const CODE = new URL("./Code.gs", import.meta.url);
const PERSONAL = new URL("../apps-script/Code.gs", import.meta.url);

const urlOf = (id) => `https://script.google.com/macros/s/${id}/exec`;
const JOIN_PASSWORD = "red panda 88";
const JOIN_PWD_HASH = createHash("sha256").update(JOIN_PASSWORD).digest("hex");
const EMPTY = { learned: 0, timed: [0, 0, 0], lookalikes: [0, 0, 0] };
const NO_STATS = {
  streak: 0, longest: 0, sentences: 0, stories: 0, lessons: 0, perfect: 0, great: 0,
  lastDay: "", overall: EMPTY, levels: {},
};
const learned = (n) => ({ ...NO_STATS, overall: { ...EMPTY, learned: n } });

// A member's backend: the real script over a sheet with their two rows.
function personal(name, stats = {}) {
  const row = (id, data) => [id, data === undefined ? "" : JSON.stringify(data)];
  const progress = fakeSheet([
    ["id", "data"],
    row("profile:name", name === null ? undefined : { name }),
    row("profile:stats", stats),
  ]);
  const script = runScript(PERSONAL, { sheets: { progress } });
  return {
    reply: () => script.getText("profile"),
    set(name, stats) {
      progress.grid[1] = row("profile:name", name === null ? undefined : { name });
      if (stats) progress.grid[2] = row("profile:stats", stats);
    },
  };
}

// `members` by deployment id: a personal(), or a function returning the text
// of the reply.
function leaderboard(members = {}, { lockFree, joinHash = JOIN_PWD_HASH } = {}) {
  const sheets = {};
  const requests = [];
  const clock = { now: 1_800_000_000_000 };
  const script = runScript(CODE, {
    sheets,
    clock,
    lockFree,
    properties: { JOIN_PWD_HASH: joinHash },
    fetch(url, params) {
      requests.push(url);
      expect(params).toEqual({ muteHttpExceptions: true, timeoutSeconds: 20 });
      const member = members[/\/s\/([^/]+)\/exec\?action=profile$/.exec(url)[1]];
      if (!member) throw new Error("no such address");
      return typeof member === "function" ? member() : member.reply();
    },
  });
  script.context.setup();
  const grid = () => sheets.members.grid;
  return {
    ...script,
    members,
    requests,
    clock,
    refresh: (id, more) =>
      script.post({ action: "refresh", url: urlOf(id), password: JOIN_PASSWORD, ...more }),
    checkPassword: (password) => script.post({ action: "check_password", password }),
    list: () => script.get("list").data,
    names: () => script.get("list").data.map((m) => m.name),
    grid,
    row: (id) => grid().find((r) => r[0] === urlOf(id)),
    fill(count) {
      while (grid().length - 1 < count)
        grid().push([urlOf(`x${grid().length}`), `user ${grid().length}`, "", "{}", ""]);
    },
  };
}
const listed = (name) => ({ ok: true, data: { status: "listed", name } });
const refused = (code, more) => ({ ok: false, code, ...more });

describe("setup and list", () => {
  it("may only open its own sheet", () => {
    const source = readFileSync(CODE, "utf8");
    expect(source.split("\n")[0]).toBe("/* @OnlyCurrentDoc */");
    expect(source).not.toMatch(/openById|openByUrl|DriveApp/);
  });

  it("starts empty, and setting up twice changes nothing", () => {
    const b = leaderboard({ t: personal("Timo") });
    expect(b.get("version").data.version).toMatch(/\S/);
    expect(b.get("list")).toEqual({ ok: true, data: [] });
    expect(b.grid()).toHaveLength(1); // the headers
    b.refresh("t");
    b.context.setup();
    expect(b.names()).toEqual(["Timo"]);
  });

  it("lists names, totals and times, never a URL or a hidden row", () => {
    const b = leaderboard({ t: personal("Timo", { streak: 3 }), s: personal("Shay") });
    b.refresh("t");
    b.refresh("s");
    b.row("s")[2] = true; // a ticked checkbox
    expect(b.list()).toEqual([
      { name: "Timo", stats: { ...NO_STATS, streak: 3 }, updated_at: expect.stringMatching(/^\d{4}-.*Z$/) },
    ]);
    expect(b.getText("list")).not.toMatch(/script\.google|Shay|Demo/);
  });

  it("counts any mark in the hidden column except FALSE", () => {
    const b = leaderboard({ t: personal("Timo") });
    b.refresh("t");
    for (const [mark, shown] of [["", 1], ["FALSE", 1], [false, 1], ["TRUE", 0], ["x", 0], ["yes", 0]]) {
      b.row("t")[2] = mark;
      expect(b.list()).toHaveLength(shown);
    }
  });

  it("refuses anything else", () => {
    const b = leaderboard();
    for (const action of ["", "members", "refresh"]) expect(b.get(action)).toEqual(refused("unknown_action"));
    expect(b.post({ action: "delete", url: urlOf("t") })).toEqual(refused("unknown_action"));
    expect(b.post(null)).toEqual(refused("unknown_action"));
    expect(b.postRaw("{oops")).toEqual(refused("bad_json"));
  });
});

describe("refreshing a member", () => {
  it("adds them, then updates the same row", () => {
    const b = leaderboard({ t: personal("Timo", { overall: { learned: 5 } }) });
    expect(b.refresh("t")).toEqual(listed("Timo"));
    b.members.t.set("Timo", { overall: { learned: 6 } });
    expect(b.refresh("t")).toEqual(listed("Timo"));
    expect(b.list().map((m) => m.stats)).toEqual([learned(6)]);
  });

  it("ignores any name or totals sent by the caller", () => {
    const b = leaderboard({ s: personal("Shay", { overall: { learned: 5 } }) });
    b.refresh("s", { name: "Loser", stats: learned(0), profile: { name: "Loser" }, data: { name: "Loser" } });
    expect(b.list()).toMatchObject([{ name: "Shay", stats: learned(5) }]);
  });

  it.each([
    "http://script.google.com/macros/s/t/exec",
    "https://evil.test/macros/s/t/exec",
    "https://script.google.com.evil.test/macros/s/t/exec",
    "https://script.google.com@evil.test/macros/s/t/exec",
    "https://evil.test/?https://script.google.com/macros/s/t/exec",
    `${urlOf("t")}?action=read`,
    `${urlOf("t")}/more`,
    `${urlOf("t")}#x`,
    `${urlOf("t")}\n`,
    ` ${urlOf("t")}`,
    urlOf("../t"),
    urlOf(""),
    "", null, undefined, 5, [urlOf("t")],
  ])("refuses %j without contacting it", (url) => {
    const b = leaderboard({ t: personal("Timo") });
    expect(b.post({ action: "refresh", url })).toEqual(refused("bad_url"));
    expect(b.requests).toEqual([]);
  });

  it("applies the same name rule as the form", () => {
    for (const [typed, name] of NAME_CASES) {
      const reply = () => JSON.stringify({ ok: true, data: { name: typed, stats: {} } });
      const b = leaderboard({ t: reply });
      expect([typed, b.refresh("t")]).toEqual([typed, name ? listed(name) : refused("bad_profile")]);
      expect(b.names()).toEqual(name ? [name] : []); // 12-23 stays text, not a date
    }
  });

  it("keeps only known totals, as whole numbers", () => {
    const b = leaderboard({
      t: personal("Timo", {
        streak: "12", longest: -4, sentences: 1e12, stories: 2.4, lessons: 7, perfect: null, great: [3],
        lastDay: "yesterday", password: "secret",
        overall: { learned: 9, timed: [5, 900.4, "x", 1], lookalikes: "lots", hacked: 1 },
        levels: {
          1: { learned: 4, timed: null },
          2: { learned: 0, timed: [0, 0, 0] },
          8: { learned: 5 },
          x: { learned: 5 },
        },
      }),
    });
    b.refresh("t");
    expect(b.list()[0].stats).toEqual({
      ...NO_STATS,
      stories: 2,
      lessons: 7,
      overall: { learned: 9, timed: [5, 900, 0], lookalikes: [0, 0, 0] },
      levels: { 1: { ...EMPTY, learned: 4 } },
    });
    expect(b.row("t").join()).not.toMatch(/secret|hacked/);
  });

  it("fits a member with every total at every level", () => {
    const part = { learned: 11000, timed: [11000, 99999999, 99999], lookalikes: [100, 9999999, 99999] };
    const stats = {
      streak: 9999, longest: 9999, sentences: 999999, stories: 9999, lessons: 99999, perfect: 99999,
      great: 99999, lastDay: "2026-12-23", overall: part,
      levels: Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((n) => [n, part])),
    };
    const b = leaderboard({ t: personal("学".repeat(20), stats) });
    expect(b.refresh("t").ok).toBe(true);
    expect(b.list()[0].stats).toEqual(stats);
  });

  it("refuses an oversized profile and leaves the row alone", () => {
    const b = leaderboard({ t: personal("Timo", { streak: 1 }) });
    b.refresh("t");
    b.members.t.set("Timo", { streak: 2, junk: "x".repeat(2000) });
    expect(b.refresh("t")).toEqual(refused("bad_profile"));
    expect(b.list()[0].stats.streak).toBe(1);
  });
});

describe("when a backend doesn't answer properly", () => {
  const reply = (body) => () => JSON.stringify(body);
  it.each([
    ["is down", () => { throw new Error("timed out"); }, "unreachable"],
    ["sends an error page", () => "<!DOCTYPE html><title>Error</title>", "unreachable"],
    ["sends nothing", () => "", "unreachable"],
    ["reports an error", reply({ ok: false, error: "missing sheet: progress" }), "unreachable"],
    ["is an old version", reply({ ok: false, error: "unknown action" }), "old_backend"],
    ["leaves the profile out", reply({ ok: true }), "bad_profile"],
    ["sends text for a profile", reply({ ok: true, data: "Timo" }), "bad_profile"],
  ])("keeps the row when it %s", (_, broken, code) => {
    const b = leaderboard({ t: personal("Timo") });
    b.refresh("t");
    const before = structuredClone(b.grid());
    b.members.t = broken;
    expect(b.refresh("t")).toEqual(refused(code));
    expect(b.grid()).toEqual(before);
  });

  it("removes the row only when it says there is no profile", () => {
    const b = leaderboard({ t: personal("Timo"), s: personal("Shay") });
    b.refresh("t");
    b.refresh("s");
    b.members.t.set(null);
    expect(b.refresh("t")).toEqual({ ok: true, data: { status: "removed" } });
    expect(b.names()).toEqual(["Shay"]);
    expect(b.refresh("t")).toEqual({ ok: true, data: { status: "removed" } }); // nothing left to remove
    expect(b.names()).toEqual(["Shay"]);
  });
});

describe("one holder per name", () => {
  it("refuses a name that only looks different", () => {
    const b = leaderboard({ t: personal("Timo", { streak: 9 }), x: personal("timo_") });
    b.refresh("t");
    const before = structuredClone(b.grid());
    expect(b.refresh("x")).toEqual(refused("name_taken", { name: "timo_" }));
    expect(b.grid()).toEqual(before);
  });

  it("lets a member restyle their own name, and rename twice in a row", () => {
    const b = leaderboard({ t: personal("timo"), x: personal("Timmy") });
    b.refresh("t");
    for (const name of ["Timo", "Tmio", "Tim"]) {
      b.members.t.set(name);
      expect(b.refresh("t")).toEqual(listed(name));
      expect(b.names()).toEqual([name]);
    }
    b.members.x.set("timo"); // free again
    expect(b.refresh("x")).toEqual(listed("timo"));
  });

  it("keeps the old row when a rename is refused", () => {
    const b = leaderboard({ t: personal("Timo"), s: personal("Shay") });
    b.refresh("t");
    b.refresh("s");
    b.members.t.set("shay");
    expect(b.refresh("t")).toEqual(refused("name_taken", { name: "shay" }));
    expect(b.names()).toEqual(["Timo", "Shay"]);
  });

  it("gives a name to one of two who claim it at the same moment", () => {
    const b = leaderboard({ s: personal("Panda") });
    let other;
    b.members.t = () => {
      other = b.refresh("s"); // lands while this one is being looked up
      return JSON.stringify({ ok: true, data: { name: "panda", stats: {} } });
    };
    expect(b.refresh("t")).toEqual(refused("name_taken", { name: "panda" }));
    expect(other).toEqual(listed("Panda"));
    expect(b.names()).toEqual(["Panda"]);
  });

  it("writes one at a time, and always unlocks after", () => {
    const busy = leaderboard({ t: personal("Timo") }, { lockFree: false });
    expect(busy.refresh("t")).toEqual(refused("busy"));
    expect(busy.names()).toEqual([]);
    const b = leaderboard({ t: personal("Timo"), x: personal("timo") });
    b.refresh("t");
    b.refresh("x");
    expect(b.lock).toEqual({ held: 2, released: 2 });
  });
});

describe("hidden members", () => {
  it("stay as they are, with their name reserved", () => {
    const b = leaderboard({ t: personal("Rude"), x: personal("rude") });
    b.refresh("t");
    b.row("t")[2] = "TRUE";
    const before = structuredClone(b.grid());
    const hidden = { ok: true, data: { status: "hidden" } };
    expect(b.refresh("t")).toEqual(hidden);
    b.members.t.set("Nice");
    expect(b.refresh("t")).toEqual(hidden);
    b.members.t.set(null);
    expect(b.refresh("t")).toEqual(hidden);
    expect(b.refresh("x")).toEqual(refused("name_taken", { name: "rude" }));
    expect(b.grid()).toEqual(before);
  });

  it("stay as they are when hidden during a refresh", () => {
    const b = leaderboard({ t: personal("Rude", { streak: 1 }) });
    b.refresh("t");
    b.members.t = () => {
      b.row("t")[2] = "TRUE";
      return JSON.stringify({ ok: true, data: null });
    };
    expect(b.refresh("t").data.status).toBe("hidden");
    expect(b.row("t")).toBeDefined();
  });
});

describe("limits", () => {
  it("holds 1000 members, and still updates them when full", () => {
    const b = leaderboard({ t: personal("Timo"), s: personal("Shay") });
    b.refresh("t");
    b.fill(999);
    expect(b.refresh("s")).toEqual(listed("Shay")); // the 1000th, past the sheet's own 1000 rows
    expect(b.grid()).toHaveLength(1001);
    b.members.x = personal("New");
    expect(b.refresh("x")).toEqual(refused("full"));
    b.members.t.set("Tim");
    expect(b.refresh("t")).toEqual(listed("Tim"));
    expect(b.grid()).toHaveLength(1001);
  });

  it("refreshes a member five times in five minutes", () => {
    const b = leaderboard({ t: personal("Timo"), s: personal("Shay") });
    b.refresh("t");
    b.refresh("s");
    for (let i = 0; i < 5; i++) expect(b.refresh("t").ok).toBe(true);
    const before = b.requests.length;
    expect(b.refresh("t")).toEqual(refused("slow_down"));
    expect(b.requests).toHaveLength(before);
    expect(b.refresh("s").ok).toBe(true); // others aren't held up
    b.clock.now += 5 * 60_000 + 1;
    expect(b.refresh("t").ok).toBe(true);
  });

  it("looks up 30 unlisted backends an hour, without holding up members", () => {
    const b = leaderboard({ t: personal("Timo"), s: personal("Shay") });
    b.refresh("t");
    for (let i = 0; i < 29; i++) expect(b.refresh(`x${i}`)).toEqual(refused("unreachable"));
    const before = b.requests.length;
    expect(b.refresh("s")).toEqual(refused("slow_down"));
    expect(b.requests).toHaveLength(before);
    expect(b.refresh("t").ok).toBe(true);
    b.clock.now += 60 * 60_000 + 1;
    expect(b.refresh("s")).toEqual(listed("Shay"));
  });
});

describe("the password for joining", () => {
  const WRONG = [undefined, null, "", " ", "red panda", "RED PANDA 88", 88, {}, [JOIN_PASSWORD], JOIN_PWD_HASH];

  it("is needed to be added, before anything is looked up", () => {
    const b = leaderboard({ x: personal("New") });
    for (const password of WRONG) expect(b.refresh("x", { password })).toEqual(refused("wrong_password"));
    expect(b.requests).toEqual([]);
    expect(b.list()).toEqual([]);
    expect(b.refresh("x")).toEqual(listed("New"));
  });

  it("isn't needed by those listed, until their row is deleted", () => {
    const b = leaderboard({ x: personal("New") });
    b.refresh("x");
    b.members.x.set("Newer", learned(3));
    expect(b.refresh("x", { password: undefined })).toEqual(listed("Newer"));
    b.grid().splice(1);
    expect(b.refresh("x", { password: undefined })).toEqual(refused("wrong_password"));
  });

  it("isn't needed by the profiles of the site", () => {
    const ids = PROFILES.map((p) => /\/s\/([^/]+)\/exec$/.exec(p.url)[1]);
    const b = leaderboard(Object.fromEntries(ids.map((id, i) => [id, personal(PROFILES[i].label)])));
    for (const id of ids) expect(b.refresh(id, { password: undefined }).ok).toBe(true);
    expect(b.names()).toEqual(["Timo", "Shay", "Demo"]);
  });

  it("can be checked first, whatever spaces were pasted along", () => {
    const b = leaderboard({}, { joinHash: ` ${JOIN_PWD_HASH.toUpperCase()}\n` });
    for (const password of WRONG) expect(b.checkPassword(password)).toEqual(refused("wrong_password"));
    expect(b.checkPassword(` ${JOIN_PASSWORD} `)).toEqual({ ok: true, data: {} });
  });

  it.each([null, "", "  "])("lets nobody new in when its hash is %j", (joinHash) => {
    const b = leaderboard({ x: personal("New") }, { joinHash });
    for (const password of [joinHash, "", "null", undefined]) {
      expect(b.checkPassword(password)).toEqual(refused("wrong_password"));
      expect(b.refresh("x", { password })).toEqual(refused("wrong_password"));
    }
  });

  it("can be tried 30 times an hour, by everyone together and either way", () => {
    const b = leaderboard({ x: personal("New"), t: personal("Timo") });
    b.refresh("t"); // 1
    for (let i = 0; i < 15; i++) b.checkPassword(`guess ${i}`);
    for (let i = 0; i < 14; i++) b.refresh(`y${i}`, { password: `guess ${i}` });
    expect(b.checkPassword(JOIN_PASSWORD)).toEqual(refused("slow_down"));
    expect(b.refresh("x")).toEqual(refused("slow_down"));
    expect(b.refresh("t").ok).toBe(true); // members aren't held up
    b.clock.now += 60 * 60_000 + 1;
    expect(b.checkPassword(JOIN_PASSWORD).ok).toBe(true);
  });
});
