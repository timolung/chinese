import { shortMeaning } from "../src/games/meaning.ts";
import { answerRound, rightChoice } from "./answers.ts";
import { expect, learned, test, vocab } from "./phone.ts";

const GAMES = [
  { name: "timed", tile: /^Timed/, row: "game:timed" },
  { name: "lookalikes", tile: /^Look-alikes/, row: "game:lookalikes-1m" },
] as const;

for (const language of ["english", "chinese"])
  test(`Look-alikes keeps the selected words around the blanks with ${language} answers`, async ({ cloud, phone }) => {
    const label = (word: string) => shortMeaning(vocab.find((v) => v.simplified === word)!.english, word);
    // Includes a shared target (请), no look-alikes (书), and a word-only meaning (挣扎).
    const examples = [
      ["请", "请", label("请")], ["会计", "会", "to reckon accounts"], ["男朋友", "朋", "friend"],
      ["十字路口", "路", label("路")], ["妈妈", "妈", "ma"],
      ["请假", "请", label("请")], ["书", "书", label("书")], ["挣扎", "挣", "to struggle"],
    ];
    const words = vocab.filter((v) => examples.some(([word]) => word === v.simplified));
    cloud.add(...learned(words, { starred: true }), ...learned([vocab[0]]));
    const page = await phone("/review/games", { "games.answerIn.v1": language });
    await page.getByRole("button", { name: "Starred", exact: true }).click();
    await page.getByRole("button", { name: /^Look-alikes Tell/ }).click();
    await expect(page.getByRole("timer")).toBeVisible();
    const main = page.locator("main");
    const buttons = main.locator(".grid button");
    const remaining = new Set(words.map((w) => w.simplified));
    for (let i = 0; i < examples.length; i++) {
      await expect(buttons.first()).toBeEnabled();
      await expect(buttons).toHaveCount(4);
      const prompt = await main.locator("p.zh").first().evaluate((p) => {
        const copy = p.cloneNode(true) as HTMLElement;
        copy.querySelectorAll('[aria-label="missing character"]').forEach((gap) => gap.replaceWith("_"));
        return copy.textContent;
      });
      const card = main.locator("p.zh").first().locator("..");
      const pinyin = await card.locator("p.font-pinyin").innerText();
      const entry = words.find((w) => w.pinyin === pinyin)!;
      const [word, answer, meaning] = examples.find(([w]) => w === entry.simplified)!;
      expect(remaining.delete(word)).toBe(true);
      expect(prompt).toBe(word.replaceAll(answer, "_"));
      if (language === "english") await expect(card).not.toContainText(entry.english[0]);
      else await expect(card).toContainText(entry.english[0]);
      const right = main.getByRole("button", { name: language === "english" ? meaning : answer, exact: true });
      const revealed = await right.evaluate(async (b: HTMLButtonElement) => {
        b.click();
        await new Promise((shown) => setTimeout(shown)); // not a frame: a slow one comes after the next question
        const word = document.querySelector("main p.zh");
        return { word: word?.textContent, card: word?.parentElement?.textContent };
      });
      expect(revealed.word).toBe(word);
      expect(revealed.card).toContain(entry.english[0]);
    }
    await expect(main.getByText(`Right · ${examples.length}`)).toBeVisible();
  });

test("a question that wins time is silver, shines once it is right, and nothing moves", async ({ cloud, phone }) => {
  cloud.add(...learned(vocab.slice(0, 300)), { id: "game:lookalikes-1m", correct_count: 1, updated_at: "2026-01-01T00:00:00.000Z" });
  const page = await phone("/review/games");
  await page.locator("main button").filter({ hasText: /^Look-alikes/ }).filter({ hasText: "High score" }).click();
  const choices = page.locator("main .grid button");
  const atStake = page.locator("main :has(> .at-stake.silver)").getByText("+5 sec");
  for (let right = 0; right < 5; right++) {
    // Exactly, or it is also in "every 10 right" on the Games page.
    await expect(page.getByText(`${right} right`, { exact: true })).toBeVisible();
    await expect(choices.first()).toBeEnabled();
    await expect(atStake).toHaveCount(right === 4 ? 1 : 0);
    const all = await choices.allInnerTexts();
    const button = choices.nth(all.indexOf(await rightChoice(page, "lookalikes")));
    // Tapped and looked at in one go, as the next question comes a quarter second later.
    const result = await button.evaluate(async (b: HTMLElement) => {
      const y = () => b.parentElement!.getBoundingClientRect().y;
      const before = y();
      b.click();
      await new Promise((shown) => setTimeout(shown)); // not a frame: a slow one comes after the next question
      return {
        atStake: document.querySelector(".at-stake") !== null,
        won: document.querySelector(".won.silver") !== null,
        moved: y() - before,
      };
    });
    expect(result).toEqual({ atStake: false, won: right === 4, moved: 0 });
  }
});

for (const { name, tile, row } of GAMES)
  test(`${name} ends after three misses and saves the high score`, async ({ cloud, phone }) => {
    test.setTimeout(60_000);
    cloud.add(...learned(vocab.slice(0, 300)), { id: row, correct_count: 1, updated_at: "2026-01-01T00:00:00.000Z" });
    const page = await phone("/review/games");
    await page.locator("main button").filter({ hasText: tile }).filter({ hasText: "High score" }).click();
    await expect(page.getByText(/^0 (right|\/ \d+)$/)).toBeVisible(); // the game itself, not its tile
    const choices = page.locator("main .grid button");
    for (let turn = 0; turn < 5; turn++) {
      await expect(choices.first()).toBeEnabled();
      const right = await rightChoice(page, name);
      const all = await choices.allInnerTexts();
      const choice = choices.nth(all.findIndex((c) => (c === right) === turn < 2));
      // In one go too: a busy computer looks too late to see it taken.
      const taken = await choice.evaluate(async (b: HTMLButtonElement) => {
        b.click();
        await new Promise((shown) => setTimeout(shown)); // not a frame: a slow one comes after the next question
        return b.disabled;
      });
      expect(taken).toBe(true);
    }
    await expect(page.getByRole("heading", { name: "New high score" })).toBeVisible();
    await expect.poll(() => cloud.row(row)?.correct_count).toBe(2);
  });

test("leaving the app during Timed doesn't stop the word", async ({ cloud, phone }) => {
  cloud.add(...learned(vocab.slice(0, 300)));
  const page = await phone("/review/games");
  await page.getByRole("button", { name: /^Timed Pick/ }).click();
  const word = page.locator("main [data-fall]");
  const choice = page.locator("main .grid button").first();
  const lives = page.getByLabel(/ li(fe|ves) left/);
  const y = async () => (await word.boundingBox())!.y;
  // Nothing runs while the phone has the app asleep.
  const leave = (ms: number) =>
    page.evaluate(async (ms) => {
      const hidden = (value: boolean) => {
        Object.defineProperty(document, "hidden", { value, configurable: true });
        document.dispatchEvent(new Event("visibilitychange"));
      };
      hidden(true);
      const end = performance.now() + ms;
      while (performance.now() < end);
      hidden(false);
      for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
    }, ms);
  const top = await y();
  await expect.poll(y).toBeGreaterThan(top + 5);

  // Back before it lands: further down, and still open.
  const before = await y();
  await leave(2000);
  expect(await y()).toBeGreaterThan(before + 40);
  await expect(choice).toBeEnabled();
  await expect(lives).toHaveAccessibleName(/^3/);

  // Back much later: that word is lost, and only that one.
  await leave(9000);
  await expect(choice).toBeDisabled();
  await expect(lives).toHaveAccessibleName(/^2/);
  await expect(choice).toBeEnabled();
  expect(await y()).toBeLessThan(top + 100);
  await expect(lives).toHaveAccessibleName(/^2/);
});

test("select all ends after three misses and saves the high score", async ({ cloud, phone }) => {
  cloud.add(...learned(vocab.slice(0, 300)), { id: "game:select-all", correct_count: 1, updated_at: "2026-01-01T00:00:00.000Z" });
  const page = await phone("/review/games");
  await page.locator("main button").filter({ hasText: /^Select all/ }).filter({ hasText: "High score" }).click();
  const next = page.getByRole("button", { name: "Next", exact: true });
  for (let turn = 0; turn < 5; turn++) {
    await expect(page.getByText(`${Math.min(turn, 2)} right`, { exact: true })).toBeVisible();
    await answerRound(page, turn < 2);
    await expect(page.getByText(/ fit\.$/)).toHaveCount(turn < 2 ? 0 : 1);
    await next.click();
  }
  await expect(page.getByRole("heading", { name: "New high score" })).toBeVisible();
  await expect(page.getByText("To look at again · 3")).toBeVisible();
  await expect.poll(() => cloud.row("game:select-all")?.correct_count).toBe(2);
});

test("a right reading or its word opens the word card once checked", async ({ cloud, phone }) => {
  cloud.add(...learned(vocab.filter((v) => ["行", "还", "长"].includes(v.simplified))));
  const page = await phone("/review/games");
  await page.getByRole("button", { name: /^Select all/ }).click();
  const main = page.locator("main");
  const word = main.locator("h1").getByRole("button");
  const tile = main.locator("button[aria-pressed]").first();
  const right = main.locator('[data-result="right"]').first();
  const card = page.getByRole("dialog", { name: "Word definition", exact: true });
  await expect(word).toBeDisabled();
  const title = await main.locator("h1").boundingBox();
  const { height } = (await tile.boundingBox())!;
  expect((await word.boundingBox())!.height).toBeGreaterThanOrEqual(44);

  await answerRound(page);
  await expect.poll(() => tile.evaluate((el) => el.getAnimations().length)).toBe(0); // or it is still pressed in
  expect(await main.locator("h1").boundingBox()).toEqual(title);
  expect((await tile.boundingBox())!.height).toBe(height);
  const text = await word.innerText();
  await expect(main.locator('[data-result="rest"]').first()).toBeDisabled();
  for (const from of [word, right]) {
    await from.click();
    await expect(card.getByText(text, { exact: true }).first()).toBeVisible();
    await card.getByRole("button", { name: "Close word definition" }).click();
    await expect(card).toHaveCount(0);
  }
});
