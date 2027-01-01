import { readFileSync } from "node:fs";
import { answerGrammar, answerMeaning, answerRound, answerSentence, answerTones, missFillIn, rateCard, rightChoice } from "./answers.ts";
import type { Page } from "@playwright/test";
import type { Vocab } from "../src/data/types.ts";
import { MAX_REVIEWS } from "../src/lesson/mixedReview.ts";
import { themedLessons } from "../src/lesson/themes.ts";
import { learnOrder } from "../src/review/queries.ts";
import type { Quiz } from "../src/story-quiz/quiz.ts";
import { expect, learned, test, vocab } from "./phone.ts";

const hsk = (level: number) => vocab.filter((v) => v.hsk_level === level);

test("a flashcard session saves every rating", async ({ cloud, phone }) => {
  const due = hsk(1).slice(0, 4);
  cloud.add(...learned(due, { due: "2026-01-01T00:00:00.000Z" }));
  const page = await phone();
  await page.getByText("Due today").click();
  for (const rating of ["Good", "Hard", "Easy"] as const) await rateCard(page, rating);
  await rateCard(page, "Again");
  await expect(() => {
    const rows = due.map((v) => cloud.row(v.id)!);
    expect(rows.map((r) => r.review_count)).toEqual([7, 7, 7, 7]);
    expect(rows.map((r) => r.correct_count).sort()).toEqual([6, 7, 7, 7]);
    expect(rows.every((r) => Date.parse(String(r.due)) > Date.now() - 1000)).toBe(true);
  }).toPass();
});

test("closing a sentence word returns to the same sentences on a flashcard", async ({ cloud, phone }) => {
  const bag = vocab.find(({ simplified }) => simplified === "书包")!;
  cloud.add(...learned([bag], { due: "2026-01-01T00:00:00.000Z" }));
  const page = await phone();
  await page.getByText("Due today").click();
  await page.getByText(bag.simplified, { exact: true }).click();
  await page.getByRole("button", { name: /^Sentences \(/ }).click();

  const sheets = page.locator('dialog[open][aria-label="Word definition"]');
  const row = sheets.first().getByRole("listitem").first();
  await row.getByRole("button", { name: "Show pinyin" }).click();
  const word = row.locator("p.zh button").first();
  const text = await word.innerText();
  await word.tap();
  await expect(sheets).toHaveCount(2);
  const definition = sheets.last();
  const glyph = definition.getByText(text, { exact: true }).first();
  await expect(glyph).toBeVisible();
  await definition.getByRole("button", { name: "Star", exact: true }).tap();
  await expect(definition.getByRole("button", { name: "Unstar", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(sheets).toHaveCount(2);
  await glyph.tap();

  await expect(sheets).toHaveCount(1);
  await expect(row.getByRole("button", { name: "Show English" })).toBeVisible();

  await word.tap();
  await expect(sheets).toHaveCount(2);
  await sheets.last().getByRole("button", { name: "Close word definition" }).click();

  await expect(sheets).toHaveCount(1);
  await expect(word).toHaveText(text);
  await expect(row.getByRole("button", { name: "Show English" })).toBeVisible();
  await sheets.first().getByRole("button", { name: "Close word definition" }).click();
  await expect(sheets).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Sentences \(/ })).toBeVisible();
});

for (const type of ["Fill-in", "Word order", "Listen", "Translate"])
  test(`sentence practice grades ${type}`, async ({ cloud, phone }) => {
    cloud.add(...learned(hsk(1).slice(0, 200)));
    const page = await phone("/review/sentences");
    await page.getByRole("button", { name: "Learned" }).click();
    await page.getByRole("button", { name: type }).click();
    await page.getByRole("button", { name: "Start" }).click();
    for (let n = 1; n <= 3; n++) {
      await expect(page.getByText(new RegExp(`^${n} / \\d+$`))).toBeVisible();
      await answerSentence(page);
    }
    await expect.poll(() => cloud.find("day:")?.sentences_done).toBe(3);
  });

// A lesson's story to the end, with its questions if it has any. Returns how many it answered.
async function readStory(page: Page): Promise<number> {
  let answered = 0;
  const press = (name: string) => page.getByRole("button", { name, exact: true }).click();
  await press("Read story");
  await press("Done");
  const finish = page.getByRole("button", { name: "Finish lesson" });
  const questions = page.getByRole("button", { name: "Answer questions" });
  await expect(finish.or(questions)).toBeVisible();
  if (await questions.isVisible()) {
    const id = /stories\/([^/]+)/.exec(page.url())![1];
    await questions.click();
    for (const { q, choices } of JSON.parse(readFileSync(`data/story-quiz/${id}.json`, "utf8")) as Quiz) {
      await expect(page.locator("main h1")).toHaveText(q);
      await press(choices[0][0]);
      await press("Next");
      answered++;
    }
  }
  await finish.click();
  return answered;
}

test("a lesson runs from the first card to the recap", async ({ cloud, phone }) => {
  test.setTimeout(120_000);
  cloud.add(...learned([...hsk(1), ...hsk(2)]));
  const page = await phone("/review/lessons");
  await page.getByRole("button", { name: "Start lesson" }).click();
  const main = page.locator("main");
  const card = page.getByText("Tap the card to reveal.");
  const exercise = main.getByRole("heading", { name: /blank|in order|reply|hear|^Translate/ });
  const onward = page.getByRole("button", { name: /^(Start part \d|Skip|Read story|Finish lesson)$/ });
  const done = page.getByText(/^\d+ exercises\./); // the recap
  const tones = main.getByRole("heading", { name: /^Which tones?\?$/ });
  const meaning = main.getByRole("heading", { name: /mean here\?$/ });
  const round = main.getByRole("heading", { name: /^Tap every/ });
  const back = main.getByRole("heading", { name: /^A word you know/ });
  const grammar = main.getByRole("heading", { name: "Which one is right?" });
  const next = page.getByRole("button", { name: "Next", exact: true });
  let row = 0; // right in a row, cards and sentences
  let checks = 0;
  const starts: string[] = [];
  for (let step = 0; step < 130; step++) {
    await expect(card.or(exercise).or(tones).or(meaning).or(round).or(back).or(grammar).or(onward).or(done).first()).toBeVisible();
    if (await done.isVisible()) break;
    if (await back.isVisible()) {
      await next.click();
      continue;
    }
    if (await tones.or(meaning).or(round).or(grammar).isVisible()) {
      checks++;
      if (await tones.isVisible()) {
        const word = main.locator("p.zh").first().getByRole("button");
        await expect(word).toBeDisabled();
        await answerTones(page);
        if (checks === 1) {
          await word.click();
          await page.getByRole("button", { name: "Close word definition" }).click();
        }
      }
      else if (await meaning.isVisible()) await answerMeaning(page);
      else if (await grammar.isVisible()) await answerGrammar(page);
      else await answerRound(page);
      if (++row >= 5) await expect(main.locator(".fire-count")).toHaveText(`${row} in a row`);
      await next.click();
      continue;
    }
    const streak = main.locator(".fire-count");
    if (await card.isVisible()) {
      await rateCard(page, "Good");
      if (++row === 5) await expect(streak).toHaveText("5 in a row");
    } else if (await exercise.isVisible()) {
      if (++row % 5 === 0) {
        await expect(streak).toHaveCount(row === 5 ? 0 : 1);
        await answerSentence(page, { advance: false });
        // At once, and on screen however far down the answer is.
        await expect(streak).toHaveText(`${row} in a row`);
        await expect(streak).toHaveAttribute("data-stage", String(Math.min(4, row / 5)));
        await expect(streak).toBeInViewport();
        await next.click();
      } else await answerSentence(page);
    } else {
      const name = await onward.first().innerText();
      starts.push(name);
      if (name === "Read story") row += await readStory(page);
      else if (name === "Skip") {
        await page.getByRole("button", { name: "Start", exact: true }).click();
        await expect(page.getByText(/^0 \/ \d+$/)).toBeVisible();
        await main.getByRole("button", { name: await rightChoice(page, "timed"), exact: true }).first().click();
        await expect(page.getByText(/^1 \/ \d+$/)).toBeVisible();
        row++;
        await onward.first().click();
      }
      else await onward.first().click();
    }
  }
  await expect(done).toBeVisible();
  expect(starts.slice(0, 4)).toEqual(["Start part 2", "Start part 3", "Start part 4", "Skip"]); // the game
  expect(checks).toBeGreaterThanOrEqual(5); // the tones of each word, or its readings
  await expect(main.getByText(`${row} right in a row, your best so far.`)).toBeVisible();
  await expect.poll(() => cloud.row("streak:lesson")?.correct_count).toBe(row);
  await expect.poll(() => cloud.find("lesson:")?.last_reviewed).toBeTruthy();
  // What was asked is saved for when to ask it again, and the lesson's game sets no record.
  const five = cloud.find("lesson:")!.id.toString().slice("lesson:".length).split(",");
  for (const id of five) expect(cloud.row(id)?.data).toContain("past");
  expect(cloud.row("game:timed")).toBeUndefined();
});

test("a wrong fill-in puts the fire out, brings its flashcard and comes back until right", async ({ cloud, phone }) => {
  const ids = learnOrder(vocab).filter((v) => v.hsk_level > 2).slice(0, 5).map((v) => v.id);
  const word = (id: string) => ({ id, stage: 1, credit: 0, shown: 1, last: -1, misses: 0, lapsed: false, state: "active", used: [] });
  // As many sentences of other words as a lesson mixes in, so only its own come up.
  const reviews = hsk(1).slice(0, MAX_REVIEWS).map(({ id }) => ({ id, turn: 5 }));
  const run = { turn: 5, plan: 5, fire: { row: 16, best: 16 }, words: ids.map(word), checks: [], reviews, cards: [] };
  cloud.add(...learned([...hsk(1), ...hsk(2)]), {
    id: `lesson:${ids}`, status: "new", due: "2026-12-20T10:00:00.000Z", updated_at: "2026-12-20T11:00:00.000Z",
    data: JSON.stringify({ run, at: 1 }),
  });
  const page = await phone("/review/lessons");
  await page.getByRole("button", { name: /^Continue part 1/ }).click();
  const streak = page.locator(".fire-count");
  await expect(streak).toHaveText("16 in a row");
  const main = page.locator("main");
  const blank = main.getByRole("heading", { name: /blank/ });
  await blank.waitFor();
  await missFillIn(page);
  await expect(streak.filter({ hasText: /^1[1-7] / })).toHaveCount(0);

  const card = page.getByText("Tap the card to reveal.");
  const check = main.getByRole("heading", { name: /^Which tones?\?$|mean here\?$|^Tap every/ });
  const stop = page.getByRole("button", { name: "Start part 2" });
  const again = page.getByText("Once more, from earlier in this part");
  let cards = 0;
  let fillIns = 0;
  let redos = 0;
  for (let step = 0; step < 30; step++) {
    await expect(card.or(blank).or(check).or(stop).first()).toBeVisible();
    if (await stop.isVisible()) break;
    if (await card.isVisible()) {
      cards++;
      await rateCard(page, "Good");
    } else if (await check.isVisible()) {
      const title = await check.innerText();
      await (/tone/.test(title) ? answerTones : /mean here/.test(title) ? answerMeaning : answerRound)(page);
      await page.getByRole("button", { name: "Next", exact: true }).click();
    } else if (await again.isVisible()) {
      if (redos++) await answerSentence(page);
      else await missFillIn(page);
    } else {
      fillIns++;
      await answerSentence(page);
    }
  }
  await expect(stop).toBeVisible();
  expect({ cards, fillIns, redos }).toEqual({ cards: 1, fillIns: 5, redos: 2 }); // four words, and a new one for the missed word
});

test("a close and a missed translation come back until right in the same part", async ({ cloud, phone }) => {
  const [v, ...others] = learnOrder(vocab).filter((x) => x.hsk_level === 3).slice(0, 5);
  const word = ({ id }: Vocab) => ({ id, stage: 4, credit: 0, shown: 3, last: -1, misses: 0, lapsed: false, state: "done", used: [] });
  // As many sentences of other words as a lesson mixes in, so only its own come up.
  const reviews = hsk(1).slice(0, MAX_REVIEWS).map(({ id }) => ({ id, turn: 14 }));
  const run = { turn: 15, plan: 5, part: 2, words: [{ ...word(v), stage: 3, state: "active" }, ...others.map(word)], reviews, cards: [] };
  cloud.add(...learned([...hsk(1), ...hsk(2)]), {
    id: `lesson:${[v, ...others].map((x) => x.id)}`, status: "new", due: "2026-12-20T10:00:00.000Z", updated_at: "2026-12-20T11:00:00.000Z",
    data: JSON.stringify({ run, at: 1 }),
  });
  const page = await phone("/review/lessons");
  // The glosses finish loading while the first letter is typed, which must not lose it.
  await page.evaluate(() => {
    const { fetch } = window;
    const typed = new Promise((done) => window.addEventListener("input", done, { capture: true, once: true }));
    window.fetch = (...args) =>
      String(args[0]).includes("sentence-literal")
        ? typed.then(() => ({ ok: true, json: async () => ({}) }) as Response)
        : fetch(...args);
  });
  await page.getByRole("button", { name: /^Continue part 3/ }).click();
  const title = page.locator("main h1");
  const press = (name: string) => page.getByRole("button", { name, exact: true }).click();
  const isAt = async (kind: RegExp) => {
    await expect(title).toHaveText(kind);
    await expect(page.getByText(/^Part 3 of 5/)).toBeVisible();
  };
  const grade = async (rating: string) => {
    await isAt(/^Translate/);
    await page.locator("main textarea").fill("不");
    await press("Check");
    await press(rating);
  };
  await grade("Close");
  await grade("Missed");
  await isAt(/^Translate/);
  for (const next of ["Start part 4", "Skip", "Read story"]) {
    const button = page.getByRole("button", { name: next, exact: true });
    const card = page.getByText("Tap the card to reveal.");
    for (let i = 0; i < 16; i++) {
      await expect(button.or(card).or(title.filter({ hasText: /blank|order|reply|hear|^Translate/i })).first()).toBeVisible();
      if (await button.isVisible()) break;
      if (await card.isVisible()) await rateCard(page, "Good");
      else await answerSentence(page);
    }
    if (next === "Read story") await readStory(page);
    else await button.click();
  }
  await expect(page.getByText(/^\d+ exercises\./)).toBeVisible();
  const row = page.getByRole("listitem").filter({ hasText: v.simplified }).first();
  await expect(row).toContainText("1 miss");
});

test("a lesson's story ends with questions, and a missed one comes again", async ({ cloud, phone }) => {
  const five = learnOrder(vocab).filter((v) => v.hsk_level === 3).slice(0, 5).map((v) => v.id);
  const word = (id: string) => ({ id, stage: 4, credit: 0, shown: 3, last: -1, misses: 0, lapsed: false, state: "done", used: [] });
  const story = "laojie-hsk3-ch01";
  const questions = JSON.parse(readFileSync(`data/story-quiz/${story}.json`, "utf8")) as Quiz;
  cloud.add(...learned([...hsk(1), ...hsk(2)]), {
    id: `lesson:${five}`, status: "new", due: "2026-12-20T10:00:00.000Z", updated_at: "2026-12-20T11:00:00.000Z",
    data: JSON.stringify({ run: { turn: 15, plan: 5, part: 4, words: five.map(word) }, at: 1, storyId: story }),
  });
  const open = async () => {
    const page = await phone("/review/lessons");
    const press = (name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" }).click();
    const answer = async (n: number, right: boolean) => {
      const { q, choices } = questions[n];
      await expect(page.locator("main h1")).toHaveText(q);
      await press(choices[right ? 0 : 1][0]);
      await expect(page.locator('[data-result="right"]')).toHaveText(choices[0][0]);
      await press("Next");
    };
    await press(/^Read the story/);
    await press("Read story");
    return { page, press, answer };
  };
  const { press, answer } = await open();
  await press("Done");
  await press("Answer questions");
  await answer(0, false);
  await answer(1, true);
  await expect.poll(() => String(cloud.find("lesson:")?.data)).toContain('"left":[2,0]');
  expect(String(cloud.find("lesson:")?.data)).toContain('"fire":{"row":1,"best":1}');

  // Another device goes on with the two that are left.
  const other = await open();
  await other.press("Answer questions");
  await expect(other.page.getByText("2 left", { exact: true })).toBeVisible();
  await other.answer(2, true);
  await other.press("Show English");
  await expect(other.page.getByText(questions[0].qEn!)).toBeVisible();
  await other.press(new RegExp(`^${questions[0].choices[0][0]}`));
  await other.press("Next");
  await expect(other.page.getByRole("heading", { name: "Story understood" })).toBeVisible();
  await other.press("Finish lesson");
  await expect(other.page.getByRole("heading", { name: "Perfect lesson" })).toBeVisible();
});

const tile = (page: Page, title: string) => page.getByRole("button", { name: new RegExp(`^${title}`) });
const simplified = (words: Vocab[]) => new RegExp(words.map((v) => v.simplified).join("\\s*"));
const path = themedLessons(learnOrder(vocab).filter((v) => v.hsk_level > 1), 2).flat()
  .map((id) => vocab.find((v) => v.id === id)!); // with HSK 1 learned

test("a lesson left early keeps its words out of the next one", async ({ cloud, phone }) => {
  cloud.add(...learned(hsk(1)));
  const page = await phone("/review/lessons");
  await page.getByRole("button", { name: "Start lesson" }).click();
  await rateCard(page, "Good");
  await rateCard(page, "Again");
  await expect(page.getByText("Tap the card to reveal.")).toBeVisible();
  await page.goto("./#/review/lessons");
  await expect(page.getByRole("button", { name: /Next lesson/ })).toContainText(simplified(path.slice(5, 10)));
  await page.goto("./#/review");
  await page.getByText("Learn 5 new").click();
  await expect.poll(() => cloud.row(`lesson:${path.slice(5, 10).map((v) => v.id)}`)?.id).toBeTruthy();
});

test("photo words are chosen once and saved in text order", async ({ cloud, phone }) => {
  const page = await phone("/review");
  await expect(tile(page, "Your words")).toHaveCount(0);
  await tile(page, "Lesson from a photo").click();
  await page.getByPlaceholder("Paste Chinese text").fill("衣服，苹果，衣服");
  await expect(page.getByText("You know 0% of the characters.")).toBeVisible();
  await tile(page, "苹果").click();
  await tile(page, "衣服").click();
  await tile(page, "Start lesson · 2 of 14").click();
  await rateCard(page, "Good");
  const ids = ["衣服", "苹果"].map((s) => vocab.find((v) => v.simplified === s)!.id);
  await expect.poll(() => cloud.find("lesson:")?.id).toBe(`lesson:${ids}`);
});

test("camera and library photos supply editable lesson words", async ({ cloud, phone }) => {
  const page = await phone("/review");
  let ocrRequests = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/chinese/ocr/")) ocrRequests++;
  });
  await tile(page, "Lesson from a photo").tap();
  const editor = page.getByPlaceholder("Paste Chinese text");
  await expect(editor).toBeVisible();
  expect(ocrRequests).toBe(0);

  const openPicker = async (name: string) => {
    const [picker] = await Promise.all([
      page.waitForEvent("filechooser"),
      page.getByRole("button", { name }).tap(),
    ]);
    expect(await picker.element().getAttribute("accept")).toBe("image/*");
    return picker;
  };
  const camera = await openPicker("Take photo");
  expect(await camera.element().getAttribute("capture")).toBe("environment");
  await camera.setFiles({
    name: "invalid.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from("invalid image"),
  });
  await expect(page.getByRole("alert").filter({ hasText: "Couldn’t open this photo" })).toBeVisible();

  const library = await openPicker("Choose photo");
  expect(await library.element().getAttribute("capture")).toBeNull();
  await library.setFiles("e2e/fixtures/photo-lesson.png");
  await expect(editor).toHaveValue(/苹果[\s\S]*衣服/, { timeout: 20_000 });
  expect(ocrRequests).toBeGreaterThan(0);
  await expect(tile(page, "苹果")).toBeVisible();
  await expect(tile(page, "衣服")).toBeVisible();

  await editor.fill("苹果");
  await expect(tile(page, "衣服")).toHaveCount(0);
  await tile(page, "苹果").tap();
  await tile(page, "Start lesson · 1 of 14").tap();
  await rateCard(page, "Good");
  const apple = vocab.find((v) => v.simplified === "苹果")!;
  await expect.poll(() => cloud.find("lesson:")?.id).toBe(`lesson:${apple.id}`);
});
