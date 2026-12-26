import { rightChoice } from "./answers.ts";
import { expect, learned, test, vocab } from "./phone.ts";

const GAMES = [
  { name: "timed", tile: /^Timed/, row: "game:timed" },
  { name: "lookalikes", tile: /^Look-alikes/, row: "game:lookalikes-1m" },
] as const;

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
      await choices.nth(all.findIndex((c) => (c === right) === turn < 2)).click();
      await expect(choices.first()).not.toBeEnabled();
    }
    await expect(page.getByRole("heading", { name: "New high score" })).toBeVisible();
    await expect.poll(() => cloud.row(row)?.correct_count).toBe(2);
  });
