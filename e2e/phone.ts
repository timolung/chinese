// What every feature test starts from: a phone that is logged in, and a Google
// that is really the two Apps Scripts of this repo over sheets in memory. Nothing
// reaches the internet, so nobody's progress is touched.

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test as base, type BrowserContext, type Page } from "@playwright/test";
import { fakeSheet, runScript } from "../scripts/lib/fake-google.mjs";
import { collapseRepeats } from "../src/data/duplicateWords.ts";
import type { Vocab } from "../src/data/types.ts";
import { PROFILES } from "../src/login/profiles.ts";

export const { vocab } = collapseRepeats(JSON.parse(readFileSync("data/vocab.json", "utf8")));

type Row = Record<string, string | number | boolean>;
type Cloud = ReturnType<typeof startCloud>;
type OpenPhone = (path?: string, storage?: Record<string, string>) => Promise<Page>;

const COLUMNS = "id starred status ease interval_days reps due last_reviewed review_count correct_count updated_at cards_done sentences_done data".split(" ");
const PASSWORD = "test";
const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");
const { id: profile, url: sheetUrl } = PROFILES.find((p) => p.id === "demo")!;

const LONG_AGO = "2026-01-01T00:00:00.000Z";
export const learned = (words: Vocab[], more: Row = {}): Row[] =>
  words.map(({ id }) => ({
    id, status: "learned", ease: 2.5, interval_days: 30, reps: 4, review_count: 6, correct_count: 6,
    due: "2999-01-01T00:00:00.000Z", last_reviewed: LONG_AGO, updated_at: LONG_AGO, ...more,
  }));

// As the app writes it: the streak banner, once a day, has already been shown.
const today = () => new Date().toLocaleDateString("sv");

export const test = base.extend<{ cloud: Cloud; phone: OpenPhone }>({
  cloud: async ({}, use) => {
    await use(startCloud());
  },
  // Can be called more than once: each is another device of the same person.
  phone: async ({ browser, cloud }, use, { project }) => {
    const errors: string[] = [];
    const open: BrowserContext[] = [];
    await use(async (path = "/review", storage = {}) => {
      // Still pictures: a machine without a graphics chip is too slow to draw the fire.
      const context = await browser.newContext({ ...project.use, reducedMotion: "reduce" });
      open.push(context);
      await context.route(/^https?:\/\/(?!localhost)/, async (route) => {
        const request = route.request();
        if (!request.url().includes("script.google.com"))
          return route.fulfill({
            body: "", // fonts, YouTube
            contentType: request.resourceType() === "stylesheet" ? "text/css" : "text/html",
          });
        if (!cloud.isUp) return route.abort();
        const script = request.url().startsWith(sheetUrl) ? cloud.progress : cloud.board;
        const reply =
          request.method() === "POST"
            ? script.postRaw(request.postData())
            : script.get(new URL(request.url()).searchParams.get("action"));
        return route.fulfill({ json: reply, headers: { "access-control-allow-origin": "*" } });
      });
      const auth = JSON.stringify({ profile, url: sheetUrl, password: PASSWORD });
      await context.addInitScript(
        (items) => {
          // Every run picks the same words and questions.
          let seed = 7;
          Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
          if (localStorage.getItem("auth.v1")) return; // a reload keeps what the app saved
          for (const [key, value] of Object.entries(items)) localStorage.setItem(key, value);
        },
        { "auth.v1": auth, "streakBanner.lastShown": today(), ...storage },
      );
      const page = await context.newPage();
      page.on("pageerror", (e) => {
        // Playwright's own check of where a click landed, which can fail in WebKit.
        if (!e.stack?.includes("expectHitTarget")) errors.push(`${e}\n${e.stack}`);
      });
      page.on("console", (m) => {
        // The Chinese OCR model lists legacy settings that the LSTM engine ignores.
        const modelWarning = /^Warning: Parameter not found: \w+$/.test(m.text());
        if (m.type() === "error" && cloud.isUp && !modelWarning) errors.push(m.text());
      });
      await page.goto(path ? `./#${path}` : "./");
      return page;
    });
    await Promise.all(open.map((context) => context.close())); // or they slow down the next test
    expect(errors).toEqual([]);
  },
});

function startCloud() {
  const sheet = fakeSheet([COLUMNS]);
  const progress = runScript("scripts/apps-script/Code.gs", {
    sheets: { progress: sheet },
    properties: { WRITE_PWD_HASH: sha256(PASSWORD) },
  });
  const board = runScript("scripts/leaderboard-script/Code.gs", {
    sheets: {},
    properties: { JOIN_PWD_HASH: sha256(PASSWORD) },
    fetch: (url: string) => progress.getText(new URL(url).searchParams.get("action")),
  });
  board.context.setup();
  const rows = (): Row[] =>
    sheet.grid.slice(1).map((cells: Row[string][]) => Object.fromEntries(COLUMNS.map((c, i) => [c, cells[i]])));
  return {
    progress,
    board,
    isUp: true,
    add: (...more: Row[]) => {
      for (const row of more) {
        sheet.grid.push(COLUMNS.map((c) => row[c] ?? ""));
        sheet.insertRowAfter();
      }
    },
    row: (id: string) => rows().find((r) => r.id === id),
    // By the start of the id.
    find: (prefix: string) => rows().find((r) => String(r.id).startsWith(prefix)),
  };
}

export { expect };
