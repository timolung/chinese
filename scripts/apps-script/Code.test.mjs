// Runs the real Code.gs (the file pasted into Apps Script) against fake
// Google services, so a bad edit shows up here and not in the sheet.
//   npx vitest run scripts/apps-script
// It can't tell whether the deployed copies match this file; for that,
// open <url>?action=version.

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setAuth } from "../../src/data/auth.ts";
import { checkAuth, fetchProgress, writeProgress } from "../../src/data/sync.ts";
import { fakeSheet, runScript } from "../lib/fake-google.mjs";

const CODE = new URL("./Code.gs", import.meta.url);
const PASSWORD = "correct horse";
const sha256 = (s) => createHash("sha256").update(s, "utf8").digest("hex");

const HEADERS = ["id", "starred", "status", "ease", "due", "updated_at"];
const T1 = "2026-12-01T00:00:00.000Z";
const T2 = "2026-12-02T00:00:00.000Z";
const T3 = "2026-12-03T00:00:00.000Z";

function backend({
  rows = [],
  headers = HEADERS,
  hash = sha256(PASSWORD),
  tabs,
  lockFree = true,
} = {}) {
  const sheets = tabs ?? { progress: fakeSheet([headers, ...rows]) };
  // No `fetch`: this script must never contact another site.
  const script = runScript(CODE, { sheets, properties: { WRITE_PWD_HASH: hash }, lockFree });
  return {
    ...script,
    sheets,
    read: (password = PASSWORD) => script.post({ action: "read", password }),
    write: (data, password = PASSWORD) => script.post({ action: "progress", password, data }),
    grid: () => sheets.progress.grid,
  };
}

const word = (id, over = {}) => ({
  id, starred: false, status: "learning", ease: 2.5, due: T2, updated_at: T2, ...over,
});
const cells = (id, updated_at, status = "learning") => [id, false, status, 2.5, T2, updated_at];

describe("reading", () => {
  it("returns every row keyed by id", () => {
    const b = backend({ rows: [cells("w1", T1), cells("w2", T2, "learned")] });
    const { ok, data } = b.read();
    expect(ok).toBe(true);
    expect(Object.keys(data)).toEqual(["w1", "w2"]);
    expect(data.w2).toEqual(word("w2", { status: "learned" }));
  });

  it("skips blank rows and handles a sheet with only headers", () => {
    expect(Object.keys(backend({ rows: [cells("", T1), cells("w1", T1)] }).read().data)).toEqual(["w1"]);
    expect(backend().read()).toEqual({ ok: true, data: {} });
  });

  it("without a password, reports its version and nothing else", () => {
    expect(backend().get("version").data.version).toMatch(/\S/);
    for (const action of ["", "auth", "progress", "read", "enrichment", "WRITE_PWD_HASH"])
      expect(backend().get(action)).toEqual({ ok: false, error: "unknown action" });
  });

  it("explains a missing tab or id column", () => {
    expect(backend({ tabs: {} }).read().error).toMatch(/missing sheet/);
    expect(backend({ headers: ["word"], rows: [["x"]] }).read().error).toMatch(/missing id column/);
  });
});

describe("public profile", () => {
  const WITH_DATA = [...HEADERS, "data"];
  const row = (id, data) => [...cells(id, T1), typeof data === "string" ? data : JSON.stringify(data)];
  const stats = { streak: 3, overall: { learned: 12 } };
  const profileOf = (rows, headers = WITH_DATA) => backend({ rows, headers }).get("profile");
  const nobody = { ok: true, data: null };

  it("returns the name and totals, and nothing else", () => {
    const rows = [
      row("w1", { secret: 1 }),
      row("profile:name", { name: "Timo", joining: true, secret: 1 }),
      row("profile:stats", stats),
    ];
    expect(profileOf(rows)).toEqual({ ok: true, data: { name: "Timo", stats } });
    expect(profileOf(rows.slice(0, 2))).toEqual({ ok: true, data: { name: "Timo", stats: {} } });
  });

  it("is empty before joining and after leaving, even with totals saved", () => {
    const totals = row("profile:stats", stats);
    expect(profileOf([totals])).toEqual(nobody);
    for (const data of ["", "{oops", "null", { leaving: true }, { name: "" }, { name: 5 }])
      expect(profileOf([row("profile:name", data), totals])).toEqual(nobody);
  });

  it("is empty in a sheet without the data column", () => {
    const b = backend();
    b.write([{ ...word("profile:name"), data: JSON.stringify({ name: "Timo" }) }]);
    expect(b.get("profile")).toEqual(nobody);
  });

  it("is changed only with the password", () => {
    const b = backend({ headers: WITH_DATA, rows: [row("profile:name", { name: "Timo" })] });
    const rename = { ...word("profile:name"), data: JSON.stringify({ name: "Hacked" }) };
    expect(b.write(rename, "nope").code).toBe("unauthorized");
    expect(b.get("profile").data.name).toBe("Timo");
    b.write(rename);
    expect(b.get("profile").data.name).toBe("Hacked");
  });

  it("needs no Google permission beyond its own sheet", () => {
    const source = readFileSync(CODE, "utf8");
    expect(source.split("\n")[0].trim()).toBe("/* @OnlyCurrentDoc */");
    expect(source).not.toMatch(/UrlFetchApp|openById|openByUrl|DriveApp/);
  });
});

describe("password", () => {
  const rejected = { ok: false, error: "unauthorized", code: "unauthorized" };

  it("accepts the right one, and checking it writes nothing", () => {
    const b = backend({ rows: [cells("w1", T1)] });
    const before = structuredClone(b.grid());
    expect(b.post({ action: "auth", password: PASSWORD, data: word("w9") })).toEqual({ ok: true, data: {} });
    expect(b.grid()).toEqual(before);
  });

  it.each([
    ["wrong", "nope"], ["different case", PASSWORD.toUpperCase()], ["empty", ""], ["missing", undefined],
    ["null", null], ["a number", 0], ["true", true], ["a list", [PASSWORD]], ["an object", {}],
    ["the hash itself", sha256(PASSWORD)],
  ])("rejects %s, and nothing is written", (_, password) => {
    const b = backend({ rows: [cells("w1", T1)] });
    const before = structuredClone(b.grid());
    expect(b.post({ action: "auth", password })).toEqual(rejected);
    expect(b.post({ action: "read", password })).toEqual(rejected);
    expect(b.post({ action: "progress", password, data: word("w1", { updated_at: T3 }) })).toEqual(rejected);
    expect(b.grid()).toEqual(before);
  });

  it("rejects everything while no password is set up", () => {
    for (const hash of [null, "", "   "])
      for (const password of [PASSWORD, "", "null", "undefined"])
        for (const action of ["auth", "read"])
          expect(backend({ hash }).post({ action, password })).toEqual(rejected);
  });

  it("allows stray spaces and capitals in the pasted hash", () => {
    const b = backend({ hash: `  ${sha256(PASSWORD).toUpperCase()}\n` });
    expect(b.post({ action: "auth", password: PASSWORD }).ok).toBe(true);
  });

  it("works with non-English passwords", () => {
    const b = backend({ hash: sha256("学中文é") });
    expect(b.post({ action: "auth", password: "学中文é" }).ok).toBe(true);
  });
});

describe("bad requests", () => {
  it("refuses broken JSON, an empty body and unknown actions", () => {
    const b = backend();
    expect(b.postRaw("{oops")).toEqual({ ok: false, error: "bad json" });
    expect(b.postRaw("").code).toBe("unauthorized");
    expect(b.post({ action: "delete", password: PASSWORD })).toEqual({ ok: false, error: "unknown action" });
    expect(b.grid()).toEqual([HEADERS]);
  });

  it("ignores rows with no id", () => {
    const b = backend();
    expect(b.write([null, {}, { status: "learned" }, word("w1")]).ok).toBe(true);
    expect(b.grid().slice(1).map((r) => r[0])).toEqual(["w1"]);
    expect(b.write(undefined).ok).toBe(true);
    expect(b.grid()).toHaveLength(2);
  });
});

describe("saving progress", () => {
  it("adds new rows below the existing ones", () => {
    const b = backend({ rows: [cells("w1", T1)] });
    expect(b.write([word("w2"), word("lesson:a,b"), word("day:2026-12-23")])).toEqual({ ok: true, data: { written: 3 } });
    expect(b.grid().map((r) => r[0])).toEqual(["id", "w1", "w2", "lesson:a,b", "day:2026-12-23"]);
    expect(b.read().data.w2).toEqual(word("w2"));
  });

  it("updates a row in place and leaves the others alone", () => {
    const b = backend({ rows: [cells("w1", T1), cells("w2", T1), cells("w3", T1)] });
    b.write(word("w2", { status: "learned" }));
    expect(b.grid()).toEqual([HEADERS, cells("w1", T1), cells("w2", T2, "learned"), cells("w3", T1)]);
  });

  it("keeps columns the update doesn't mention, but does write empty ones", () => {
    const b = backend({ rows: [["w1", true, "learned", 1.7, T2, T1]] });
    b.write({ id: "w1", ease: 1.9, due: "", updated_at: T2 });
    expect(b.grid()[1]).toEqual(["w1", true, "learned", 1.9, "", T2]);
  });

  it("matches columns by name, whatever their order, and drops unknown fields", () => {
    const b = backend({ headers: ["updated_at", "status", "id"] });
    b.write(word("w1", { hacked: "x" }));
    expect(b.grid()).toEqual([["updated_at", "status", "id"], [T2, "learning", "w1"]]);
  });

  it("adds and updates in one batch", () => {
    const b = backend({ rows: [cells("w1", T1)] });
    b.write([word("w2"), word("w1", { status: "learned" }), word("w3")]);
    expect(b.grid().slice(1).map((r) => [r[0], r[2]])).toEqual([["w1", "learned"], ["w2", "learning"], ["w3", "learning"]]);
  });

  it("makes the sheet longer when its 1,000 rows are full", () => {
    const b = backend();
    const words = (from, count) => Array.from({ length: count }, (_, i) => word(`w${from + i}`));
    for (let from = 0; from < 1600; from += 200) expect(b.write(words(from, 200)).ok).toBe(true);
    expect(b.write([word("w3", { status: "learned", updated_at: T3 }), word("w1600")]).ok).toBe(true);
    expect(new Set(b.grid().map((r) => r[0])).size).toBe(1602);
    expect(b.grid()[4][2]).toBe("learned");
  });

  it("only touches the progress tab", () => {
    const notes = fakeSheet([["id", "note"], ["w1", "mine"]]);
    const b = backend({ tabs: { progress: fakeSheet([HEADERS]), notes } });
    b.write(word("w1"));
    expect(notes.grid).toEqual([["id", "note"], ["w1", "mine"]]);
  });
});

describe("two devices", () => {
  it("newest wins: an older change arriving late is ignored", () => {
    const b = backend({ rows: [cells("w1", T2, "learned")] });
    expect(b.write([word("w1", { status: "new", updated_at: T1 }), word("w2")]).ok).toBe(true);
    expect(b.grid()[1]).toEqual(cells("w1", T2, "learned"));
    expect(b.grid()[2][0]).toBe("w2"); // the rest of the batch still lands
  });

  it("a newer or equally new change is saved", () => {
    for (const updated_at of [T2, T3]) {
      const b = backend({ rows: [cells("w1", T2)] });
      b.write(word("w1", { status: "learned", updated_at }));
      expect(b.grid()[1][2]).toBe("learned");
    }
  });

  it("still compares when Sheets has turned the time into a date cell", () => {
    const b = backend({ rows: [cells("w1", new Date(T2), "learned")] });
    b.write(word("w1", { status: "new", updated_at: T1 }));
    expect(b.grid()[1][2]).toBe("learned");
    b.write(word("w1", { status: "new", updated_at: T3 }));
    expect(b.grid()[1][2]).toBe("new");
  });

  it("stamps a change that has no time", () => {
    const b = backend({ rows: [cells("w1", T1)] });
    b.write({ id: "w1", status: "learned" });
    expect(b.grid()[1][2]).toBe("learned");
    expect(Date.parse(b.grid()[1][5])).toBeGreaterThan(Date.parse(T1));
  });

  it("writes one at a time: busy when locked, and always unlocks after", () => {
    const busy = backend({ lockFree: false });
    expect(busy.write(word("w1"))).toEqual({ ok: false, error: "busy", code: "busy" });
    expect(busy.grid()).toEqual([HEADERS]);

    const fine = backend();
    fine.write(word("w1"));
    expect(fine.lock).toEqual({ held: 1, released: 1 });

    const broken = backend({ tabs: {} });
    expect(broken.write(word("w1")).error).toMatch(/missing sheet/);
    expect(broken.lock).toEqual({ held: 1, released: 1 });
  });
});

describe("with the site's own sync code", () => {
  const url = "https://sheet.test/exec";
  let b;
  beforeEach(() => {
    b = backend({ rows: [cells("w1", T1)] });
    vi.stubGlobal("fetch", async (target, init) => {
      const { origin, pathname, searchParams } = new URL(target);
      expect(origin + pathname).toBe(url);
      const body = init?.method === "POST" ? b.postRaw(init.body) : b.get(searchParams.get("action"));
      return { json: async () => body };
    });
    setAuth({ profile: "custom", url, password: PASSWORD });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("logs in, saves and reads back", async () => {
    expect(await checkAuth(url, PASSWORD)).toBe("ok");
    expect(await checkAuth(url, "nope")).toBe("unauthorized");
    await writeProgress([word("w1", { status: "learned" }), word("w2")], PASSWORD);
    const progress = await fetchProgress();
    expect(progress.w1.status).toBe("learned");
    expect(progress.w2).toEqual(word("w2"));
  });

  it("reports a rejected password when saving or reading", async () => {
    await expect(writeProgress(word("w1"), "nope")).rejects.toThrow("unauthorized");
    setAuth({ profile: "custom", url, password: "nope" });
    await expect(fetchProgress()).rejects.toThrow("unauthorized");
  });
});
