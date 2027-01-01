// Finds the right answer to what is on screen, in the app's own data.

import { readFileSync } from "node:fs";
import { expect, type Locator, type Page } from "@playwright/test";
import { shortMeaning } from "../src/games/meaning.ts";
import { bare, splitSyllables, toneOf } from "../src/select-all/pinyin.ts";
import { readingsOf, type Data } from "../src/select-all/rounds.ts";
import { patternIn } from "../src/sentences/patterns.ts";
import { hasRecording } from "../src/sentences/recording.ts";
import { vocab } from "./phone.ts";

type Sentence = { id: string; zh: string; en: string; tok: string[] };
const FILES = ["sentence-corpus", "sentences-tatoeba", "sentences-wiktionary", "sentences-adapted", "sentences-first", "sentences-more"];
const sentences: Sentence[] = FILES.flatMap(
  (file) => JSON.parse(readFileSync(`data/${file}.json`, "utf8")).sentences,
);

const json = (file: string) => JSON.parse(readFileSync(`data/${file}.json`, "utf8"));
const questions: { for: string; q: Sentence }[] = json("reply-questions").questions;
const roundData: Data = { readings: json("word-readings"), rare: json("rare-readings"), sets: json("similar-words"), meanings: json("word-meanings") };

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });

// Turns over the card on screen and rates it.
export async function rateCard(page: Page, rating: "Again" | "Hard" | "Good" | "Easy") {
  const turn = page.getByText("Tap the card to reveal.");
  await turn.waitFor(); // or this taps a word on the page before
  await page.locator("[data-flashcard]").click();
  await expect(turn).toBeHidden();
  await button(page, new RegExp(`^${rating}`)).click();
}

// The Chinese of each, without the pinyin and meaning on new words.
const chinese = (all: Locator) =>
  all.evaluateAll((els) =>
    els.map((el) => {
      const copy = el.cloneNode(true) as Element;
      copy.querySelectorAll("[data-hinted] > span").forEach((hint) => hint.remove());
      return copy.textContent!.replace(/\s/g, "");
    }),
  );

// Answers the sentence exercise on screen, right, and goes on to the next.
export async function answerSentence(page: Page, { advance = true } = {}) {
  const main = page.locator("main");
  const kind = await main.locator("h1").innerText();
  if (/blank/i.test(kind)) {
    if (await button(page, "Show English").isVisible()) await button(page, "Show English").click();
    const [line] = await chinese(main.locator("p.zh").first());
    const choices = await chinese(main.locator(".grid button"));
    for (const choice of blanksOf(line, choices, await main.innerText()))
      await main.locator(".grid button").nth(choices.indexOf(choice)).click();
  } else if (/order|reply|hear/i.test(kind)) {
    const tiles = main.locator("button.zh");
    const words = await chinese(tiles);
    const shown = await main.innerText();
    const fits = sentences.filter((s) => s.tok.every((t) => words.includes(t)));
    const asked = /reply/i.test(kind) && (await main.locator("p.zh").first().innerText()).replace(/\s/g, "");
    const replies = questions.filter((r) => r.q.zh === asked).map((r) => r.for);
    // The sound can't be told here, so the one that uses as many words.
    const count = Number(/Use (\d+) of/.exec(shown)?.[1]);
    const heard = /hear/i.test(kind) && fits.find((s) => s.tok.length === count && hasRecording(s.id));
    const sentence = heard ? heard : asked ? fits.find((s) => replies.includes(s.id))! : fits.find((s) => shown.includes(s.en)) ?? fits.find((s) => s.tok.length === words.length)!;
    if (!sentence) throw new Error(`no sentence for ${words} in: ${shown}`);
    const used = new Set<number>();
    for (const [placed, word] of sentence.tok.entries()) {
      const i = words.findIndex((w, n) => w === word && !used.has(n));
      used.add(i);
      await tiles.nth(placed + i).click(); // the placed ones come first
    }
    await button(page, "Check").click();
  } else {
    const shown = await main.innerText();
    const toChinese = /into Chinese/i.test(kind);
    const sentence = sentences.find((s) => shown.includes(toChinese ? s.en : s.zh))!;
    await main.locator("textarea").fill(toChinese ? sentence.zh : sentence.en);
    await button(page, "Check").click();
  }
  // Marked right. Two sentences can have the same meaning; then the learner grades.
  await expect(main.locator(".animate-right").or(button(page, "Got it")).first()).toBeVisible();
  if (advance) await button(page, /^(Next|Got it)$/).click();
}

function blanksOf(line: string, choices: string[], shown: string): string[] {
  const parts = line.split("＿");
  for (const { zh, en } of sentences) {
    if (!shown.includes(en)) continue;
    let rest = zh.replace(/\s/g, "");
    const picks: string[] = [];
    for (const [i, part] of parts.entries()) {
      if (!rest.startsWith(part)) break;
      rest = rest.slice(part.length);
      if (i === parts.length - 1) return rest === "" ? picks : [];
      const pick = choices.find((c) => rest.startsWith(c + (parts[i + 1] || "")));
      if (!pick) break;
      picks.push(pick);
      rest = rest.slice(pick.length);
    }
  }
  throw new Error(`no sentence for ${line}`);
}

// Fills in the blanks on screen with wrong words, and goes on to the next.
export async function missFillIn(page: Page) {
  const main = page.locator("main");
  if (await button(page, "Show English").isVisible()) await button(page, "Show English").click();
  const [line] = await chinese(main.locator("p.zh").first());
  const all = main.locator(".grid button");
  const choices = await chinese(all);
  const right = blanksOf(line, choices, await main.innerText());
  const wrong = choices.filter((c) => !right.includes(c)).slice(0, right.length);
  for (const choice of wrong) await all.nth(choices.indexOf(choice)).click();
  await button(page, "Next").click();
}

// Which button is right in a game.
export async function rightChoice(page: Page, game: "timed" | "lookalikes"): Promise<string> {
  const main = page.locator("main");
  const choices = await main.locator(".grid button").allInnerTexts();
  const word = (await main.locator(".zh").first().innerText()).trim();
  if (game === "timed") {
    const meanings = vocab.filter((v) => v.simplified === word).map((v) => shortMeaning(v.english, word));
    return choices.find((c) => meanings.includes(c.trim()))!;
  }
  // The word with a gap, and how it sounds.
  const pinyin = await main.locator("p.font-pinyin").first().innerText();
  return choices.find((c) =>
    vocab.some((v) => v.pinyin === pinyin && v.simplified.replaceAll(c.trim(), "") === word.replace(/\s/g, "")),
  )!;
}

// Picks every right tile of the Select all round on screen, or misses it by
// taking a wrong one too, and checks it.
export async function answerRound(page: Page, right = true) {
  const main = page.locator("main");
  const title = await main.locator("h1").innerText();
  const target = /“(.+)”|(\p{Script=Han}+)/u.exec(title)!.slice(1).find(Boolean)!;
  const find = (word: string) => vocab.find((v) => v.simplified === word)!;
  const fits = (tile: string): boolean => {
    if (/“/.test(title)) return readingsOf(find(tile), roundData).some((r) => bare(r) === target);
    if (/way to say/.test(title)) return readingsOf(find(target), roundData).includes(tile);
    if (/meaning of/.test(title)) return roundData.meanings[target].some((m) => m.en[0] === tile);
    return roundData.sets.some((set) => set.some((x) => x.w === target) && set.some((x) => x.w === tile));
  };
  const tiles = main.locator("button[aria-pressed]");
  const all = (await tiles.allInnerTexts()).map((t) => t.trim());
  for (const [i, tile] of all.entries()) if (fits(tile)) await tiles.nth(i).click();
  if (!right) await tiles.nth(all.findIndex((t) => !fits(t))).click();
  await button(page, "Check").click();
}

// Picks what the word means in the sentence on screen.
export async function answerMeaning(page: Page) {
  const main = page.locator("main");
  const word = /does (.+) mean/.exec(await main.locator("h1").innerText())![1];
  const [line] = await chinese(main.locator("p.zh:not(section p)").first());
  const its = sentences.filter((s) => s.zh.replace(/\s/g, "") === line);
  const pattern = patternIn(its[0]); // the grammar question, if it is about one
  const meaning = roundData.meanings[word]?.find((m) => its.some((s) => m.s.includes(s.id)));
  await button(page, pattern?.zh === word ? pattern.en : meaning!.en[0]).click();
}

// Picks the sentence in the right order.
export async function answerGrammar(page: Page) {
  const choices = page.locator("main .grid button");
  const all = await choices.allInnerTexts();
  await choices.nth(all.findIndex((c) => sentences.some((s) => s.tok.join("") === c.trim()))).click();
}

// Picks the tones of the word on screen.
export async function answerTones(page: Page) {
  const main = page.locator("main");
  const word = await main.locator("p.zh").first().innerText();
  const { pinyin } = vocab.find((v) => v.simplified === word)!;
  const syllables = splitSyllables(pinyin, [...word].length)!.filter((s) => s !== "r");
  const rows = main.getByRole("group", { name: /^Tone of/ });
  for (const [i, s] of syllables.entries()) await rows.nth(i).getByRole("button").nth(toneOf(s) - 1).click();
}
