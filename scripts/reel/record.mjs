// Plays the real app and saves every frame of the shots in the reel, with
// where and when it was tapped, so the page around it can follow along.

import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { meaningOf } from "../../src/timed/game.ts";
import { launch, serve } from "./browser.mjs";
import { demoData } from "./demoData.mjs";
import { AT, MONTH } from "./timeline.mjs";

const HERE = import.meta.dirname;
const REPO = join(HERE, "../..");
export const FRAME = 1000 / 30;
export const APP = { width: 390, height: 660, scale: 2.5 };

const today = () => {
  const d = new Date();
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function record({ app, out, only }) {
  const demo = demoData(REPO);
  const bySimplified = new Map(demo.vocab.map((v) => [v.simplified, v]));
  const { sentences } = JSON.parse(readFileSync(join(REPO, "data/sentence-corpus.json"), "utf8"));
  const web = await serve({ "/chinese/": app });
  const chrome = await launch();
  const clips = {};

  // One shot: opens a page of the app and stops the clock.
  async function shot(name, hash, { score = [46, 88_000], seed = 7, storage = {}, wait = 1500 } = {}) {
    const REEL = {
      seed,
      name: demo.name,
      progress: demo.progress,
      members: demo.board(score),
      storage: {
        "auth.v1": { profile: "custom", url: "https://backend.invalid/exec", password: "x" },
        progress_cache_v1: demo.progress,
        "streakBanner.lastShown": today(),
        ...storage,
      },
    };
    const page = await chrome.open({
      ...APP,
      before: `const REEL = ${JSON.stringify(REEL)};\n${readFileSync(join(HERE, "pageClock.js"), "utf8")}`,
    });
    await page.goto(`http://127.0.0.1:${web.port}/chinese/#${hash}`);
    await sleep(wait);
    await page.run(() => document.fonts.ready.then(() => window.reel.freeze()));

    const dir = join(out, name);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    const clip = (clips[name] = { frames: 0, taps: [], notes: [] });
    const self = {
      page,
      run: page.run,
      tick: (ms) => page.run((ms) => window.reel.tick(ms), ms),
      // Film `n` frames, each `ms` of the app's time apart.
      async film(n, ms = FRAME, each) {
        for (let i = 0; i < n; i++) {
          if (each) await each(i / Math.max(1, n - 1));
          await page.shot(join(dir, `${++clip.frames}.jpg`));
          await self.tick(ms);
        }
      },
      // Tap the nth element that matches and starts with the text.
      async tap(sel, { text = "", nth = 0, right = true, prize, quiet = false } = {}) {
        const at = await page.run(
          (sel, text, nth) => {
            const el = [...document.querySelectorAll(sel)].filter((e) => e.textContent.trim().startsWith(text))[nth];
            if (!el) return null;
            const r = el.getBoundingClientRect();
            el.click();
            return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
          },
          sel, text, nth,
        );
        if (!at) throw new Error(`${name}: nothing to tap: ${sel} ${text}`);
        if (!quiet) clip.taps.push({ frame: clip.frames, right, prize, ...at });
        await self.tick(1);
      },
      note: (note) => clip.notes.push({ frame: clip.frames, ...note }),
    };
    return self;
  }

  const shots = {
    // One tap on each hit of the music, closer and closer together. The 60th right
    // answer wins a life back: that question is missed at first, and got next.
    async timed() {
      const s = await shot("timed", "/review/games/timed", { seed: 27 });
      const look = () =>
        s.run(() => ({
          word: document.querySelector("main .zh.whitespace-nowrap")?.textContent,
          choices: [...document.querySelectorAll("main .grid button")].map((b) => b.textContent),
          score: Number(document.querySelector("main .tabular-nums")?.textContent.split("/")[0]),
          gold: !!document.querySelector("main .at-stake.gold"),
          ms: document.querySelector("main .absolute.inset-x-0")?.getAnimations()[0]?.effect.getTiming().duration,
        }));
      const pick = async (right, opts) => {
        const { word, choices, score, gold } = await look();
        const prize = right && gold ? "gold" : undefined;
        const good = choices.indexOf(meaningOf(bySimplified.get(word)));
        if (good < 0) throw new Error(`timed: no answer for ${word}: ${choices}`);
        await s.tap("main .grid button", { nth: right ? good : (good + 1) % choices.length, right, prize, ...opts });
        return { score, prize };
      };
      for (let i = 0; i < 57; i++) {
        await pick(true, { quiet: true });
        await s.tick(750);
      }
      await pick(false, { quiet: true });
      await s.tick(1600);
      const hits = [30, 30, -30, 30, 22, 8, 8, 7, 4, 4, 3, 4]; // frames; minus = a miss
      let pause = 0; // what is left of showing the last result
      let won = false;
      for (const n of hits) {
        const frames = Math.abs(n);
        const shown = pause ? Math.max(1, Math.round(frames * (won ? 0.55 : 0.34))) : 0;
        if (shown) await s.film(shown, pause / shown);
        const { ms } = await look();
        const far = frames > 8 ? 0.62 : 0.8; // how far it falls before the tap
        await s.film(frames - shown, (ms * far) / (frames - shown));
        const { score, prize } = await pick(n > 0);
        s.note({ score });
        won = prize !== undefined;
        pause = n < 0 ? 1505 : won ? 1005 : 705;
      }
      await s.film(2, 1);
    },

    async lookalikes() {
      const s = await shot("lookalikes", "/review/games/lookalikes", { seed: 137 });
      const pick = async (opts) => {
        const q = await s.run(() => {
          const gap = document.querySelector('[aria-label="missing character"]');
          return {
            chars: [...gap.parentElement.children].map((c) => (c === gap ? null : c.textContent)),
            pinyin: document.querySelector("main p.font-display").textContent,
            choices: [...document.querySelectorAll("main .grid button")].map((b) => b.querySelector(".zh").textContent),
          };
        });
        const nth = q.choices.findIndex(
          (c) => bySimplified.get(q.chars.map((x) => x ?? c).join(""))?.pinyin === q.pinyin,
        );
        await s.tap("main .grid button", { nth, ...opts });
      };
      // Of the three after these, the last wins time.
      for (let i = 0; i < 22; i++) {
        await s.tick(1000);
        await pick({ quiet: true });
        await s.tick(260);
      }
      await s.film(30, 60);
      for (const n of [23, 22]) {
        await pick();
        await s.film(9, 28); // the answer in green, which the app shows for 250 ms
        await s.film(n - 9, 60);
      }
      await pick({ prize: "silver" });
      await s.film(17, 58); // it shines for a second
    },

    // The app's own list, with the viewer's row moved up from fourth place.
    async board() {
      const s = await shot("board", "/leaderboard", { score: [68, 124_000] });
      const place = (p) =>
        s.run((p) => {
          const rows = [...document.querySelectorAll("main ol > li")];
          const h = rows[0].getBoundingClientRect().height;
          rows[0].style.cssText = `position:relative;z-index:1;transform:translateY(${3 * h * (1 - p)}px) scale(${1 + 0.06 * Math.sin(Math.PI * p)})`;
          rows.slice(1, 4).forEach((r, i) => {
            const mine = Math.min(1, Math.max(0, p * 3 - (2 - i)));
            r.style.transform = `translateY(${-h * (1 - mine)}px)`;
            r.querySelector(".tabular-nums").textContent = i + 1 + Math.round(mine);
          });
          const passed = [2, 1, 0].filter((i) => Math.min(1, p * 3 - (2 - i)) >= 0.5).length;
          rows[0].querySelector(".tabular-nums").textContent = 4 - passed;
        }, p);
      await place(0);
      await s.film(18);
      await s.film(24, FRAME, (p) => place(1 - (1 - p) ** 3));
      await s.film(20);
    },

    async flashcard() {
      const s = await shot("flashcard", "/review", { seed: 3 });
      await s.tap("main button", { text: "Due today", quiet: true });
      await s.tick(400);
      await s.film(18);
      await s.tap("main .cursor-pointer");
      await s.film(27);
      await s.tap("button", { text: "Easy" });
      await s.film(17);
    },

    async lesson() {
      const s = await shot("lesson", "/review/lessons", { seed: 4 });
      await s.tap("main button", { text: "New lesson", quiet: true });
      await s.tick(600);
      for (let i = 0; i < 20; i++) {
        const card = await s.run(() => !!document.querySelector("main .cursor-pointer.select-none"));
        if (!card) break;
        await s.tap("main .cursor-pointer.select-none", { quiet: true });
        await s.tick(100);
        await s.tap("button", { text: "Easy", quiet: true });
        await s.tick(400);
      }
      await s.film(30);
      const { english, choices } = await s.run(() => ({
        english: document.querySelector("main p.font-display").textContent,
        choices: [...document.querySelectorAll("main .grid button")].map((b) => b.textContent),
      }));
      const { tok } = sentences.find((x) => x.en === english);
      await s.tap("main .grid button", { nth: choices.findIndex((c) => tok.includes(c)) });
      await s.film(32);
    },

    async breakdown() {
      const s = await shot("breakdown", `/word/${bySimplified.get("电脑").id}`);
      await s.film(62);
    },

    async story() {
      const s = await shot("story", "/stories/chengyugushi-hsk1-ch01");
      await s.run(() => window.scrollTo(0, 200));
      await s.film(18);
      await s.tap("main p.zh [role=button], main p.zh button", { text: "兔子" });
      await s.film(44);
    },

    async listen() {
      const s = await shot("listen", "/stories/chengyugushi-hsk1-ch01");
      await s.tap("main button", { text: "Listen", quiet: true });
      await s.tick(300);
      await s.film(62, 50);
    },

    async growth() {
      const s = await shot("growth", "/profile");
      await s.run(() => {
        const title = [...document.querySelectorAll("h2")].find((h) => /Growth/.test(h.textContent));
        title.closest("section").scrollIntoView({ block: "end" });
        window.scrollBy(0, 16);
      });
      // The lines draw themselves, and a finger keeps up with them, day by day.
      const { passes, done, crossing } = MONTH;
      for (let t = 0; t < AT.yourTurn - AT.growth + 2; t++) {
        const part = t < passes ? (t / passes) * crossing : Math.min(1, crossing + ((t - passes) / (done - passes)) * (1 - crossing));
        await s.run((part) => {
          const chart = document.querySelector('[role="slider"][aria-label="Growth over time"]');
          chart.querySelector("svg").style.clipPath = `inset(-4px ${100 - 100 * part}% -4px 0)`;
          const box = chart.getBoundingClientRect();
          const days = Number(chart.getAttribute("aria-valuemax"));
          const day = Math.floor(part * days + 1e-6) / days;
          chart.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: box.x + day * box.width, clientY: box.y + 48 }));
        }, part);
        s.note(
          await s.run((part) => {
            const chart = document.querySelector('[role="slider"][aria-label="Growth over time"]');
            const box = chart.getBoundingClientRect();
            const amount = (name) => Number(chart.getAttribute("aria-valuetext").match(new RegExp(`([\\d,]+) ${name}`))[1].replace(",", ""));
            return { x: box.x + part * box.width, y: box.y, learned: amount("learned"), newWords: amount("new word") };
          }, part),
        );
        await s.film(1);
      }
    },
  };

  try {
    for (const name of only ?? Object.keys(shots)) {
      await shots[name]();
      console.log(`recorded ${name}: ${clips[name].frames} frames`);
    }
  } finally {
    chrome.close();
    web.close();
  }
  let before = {};
  if (only) before = JSON.parse(readFileSync(join(out, "clips.json"), "utf8"));
  writeFileSync(join(out, "clips.json"), JSON.stringify({ ...before, ...clips }));
  const stories = JSON.parse(readFileSync(join(REPO, "data/stories.index.json"), "utf8")).length;
  const wall = demo.vocab.filter((v) => v.simplified.length <= 2).map((v) => v.simplified);
  writeFileSync(join(out, "words.json"), JSON.stringify({ total: demo.vocab.length, stories, wall: wall.filter((_, i) => i % 7 === 0) }));
}
