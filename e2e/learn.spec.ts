import { answerSentence, rateCard } from "./answers.ts";
import type { Page } from "@playwright/test";
import type { Vocab } from "../src/data/types.ts";
import { themedLessons } from "../src/lesson/themes.ts";
import { learnOrder } from "../src/review/queries.ts";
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

for (const type of ["Fill-in", "Word order", "Translate"])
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

test("a lesson runs from the first card to the recap", async ({ cloud, phone }) => {
  test.setTimeout(60_000);
  cloud.add(...learned([...hsk(1), ...hsk(2)]));
  const page = await phone("/review/lessons/more");
  await page.getByText("New lesson").first().click();
  const main = page.locator("main");
  const card = page.getByText("Tap the card to reveal.");
  const exercise = main.getByRole("heading", { name: /blank|in order|^Translate/ });
  const onward = page.getByRole("button", { name: /^(Start part \d|Skip story|Finish lesson)$/ });
  const done = page.getByText(/^\d+ exercises\./); // the recap
  let sentences = 0;
  for (let step = 0; step < 90; step++) {
    await expect(card.or(exercise).or(onward).or(done).first()).toBeVisible();
    if (await done.isVisible()) break;
    if (await card.isVisible()) await rateCard(page, "Good");
    else if (await exercise.isVisible()) {
      if (++sentences === 5) {
        await expect(main.locator(".lesson-flame")).toHaveCount(0);
        await answerSentence(page, { advance: false });
        await expect(main.getByRole("img", { name: "Fire level 1 of 5" })).toBeVisible();
        await page.getByRole("button", { name: "Next", exact: true }).click();
      } else await answerSentence(page);
    } else await onward.click();
  }
  await expect(done).toBeVisible();
  await expect(main.getByText("Finished with fire at level 5 of 5.")).toBeVisible();
  await expect.poll(() => cloud.find("lesson:")?.last_reviewed).toBeTruthy();
});

const tile = (page: Page, title: string) => page.getByRole("button", { name: new RegExp(`^${title}`) });
const simplified = (words: Vocab[]) => new RegExp(words.map((v) => v.simplified).join("\\s*"));
const path = themedLessons(learnOrder(vocab).filter((v) => v.hsk_level > 1), 2).flat()
  .map((id) => vocab.find((v) => v.id === id)!); // with HSK 1 learned

test("five starred words get a lesson of their own, and the next five stay", async ({ cloud, phone }) => {
  const yours = learnOrder(hsk(5)).slice(20, 25);
  cloud.add(...learned(hsk(1)), ...yours.slice(1).map(({ id }) => ({ id, starred: true, status: "new" })));
  const page = await phone("/review/lessons/more");
  await expect(tile(page, "Your words")).toBeDisabled();
  await expect(tile(page, "Your words")).toContainText("Star 1 more new word");
  await expect(tile(page, "New lesson")).toContainText(simplified(path.slice(0, 5)));

  await page.goto(`./#/word/${yours[0].id}`);
  await page.getByRole("button", { name: "Star", exact: true }).click();
  await page.goto("./#/review/lessons/more");
  await expect(tile(page, "Your words")).toContainText(simplified(yours));
  await tile(page, "Your words").click();
  // Up to the first sentence: the five, and a known word mixed in.
  const card = page.getByText("Tap the card to reveal.");
  const sentence = page.locator("main").getByRole("heading", { name: /blank/ });
  while (await card.or(sentence).first().waitFor().then(() => card.isVisible())) await rateCard(page, "Good");
  await expect.poll(() => cloud.find("lesson:")?.id).toBe(`lesson:${yours.map((v) => v.id)}`);
  for (const { id } of yours) await expect.poll(() => cloud.row(id)?.status).toBe("learning");

  await page.goto("./#/review/lessons/more");
  await expect(tile(page, "Your words")).toContainText("Star five words");
  await expect(tile(page, "New lesson")).toContainText(simplified(path.slice(0, 5)));
});

test("a lesson left early keeps its words out of the next one", async ({ cloud, phone }) => {
  cloud.add(...learned(hsk(1)));
  const page = await phone("/review/lessons/more");
  await tile(page, "New lesson").click();
  await rateCard(page, "Good");
  await rateCard(page, "Again");
  await expect(page.getByText("Tap the card to reveal.")).toBeVisible();
  await page.goto("./#/review/lessons/more");
  await expect(tile(page, "New lesson")).toContainText(simplified(path.slice(5, 10)));
  await page.goto("./#/review");
  await page.getByText("Learn 5 new").click();
  await expect.poll(() => cloud.row(`lesson:${path.slice(5, 10).map((v) => v.id)}`)?.id).toBeTruthy();
});

test("photo words are chosen once and saved in text order", async ({ cloud, phone }) => {
  const page = await phone("/review/lessons/more");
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
  const page = await phone("/review/lessons/more");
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
