// What must still be there afterwards: a word card over the story, settings after
// a reload, progress made offline or on two devices.

import { rateCard } from "./answers.ts";
import { expect, learned, test, vocab } from "./phone.ts";

test("a word tapped in a story opens its card, and can be starred", async ({ cloud, phone }) => {
  const page = await phone("/stories/chengyugushi-hsk1-ch01");
  // Again if the first tap came while the story was still settling.
  await expect(async () => {
    await page.getByText("有", { exact: true }).first().click({ timeout: 1000 });
    await expect(page.getByText("yǒu", { exact: true })).toBeVisible({ timeout: 1000 });
  }).toPass();
  await page.getByRole("button", { name: /Star/ }).click();
  const { id } = vocab.find((v) => v.simplified === "有")!;
  await expect.poll(() => cloud.row(id)?.starred).toBe(true);
});

test("settings are kept after a reload", async ({ phone }) => {
  const page = await phone();
  const open = async () => {
    await page.getByLabel("Open menu").click();
    await page.getByText("Settings", { exact: true }).filter({ visible: true }).click();
  };
  await open();
  await page.getByRole("button", { name: "Light" }).click();
  await page.getByRole("switch", { name: "Tap sounds" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await open();
  await expect(page.getByRole("button", { name: "Light" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("switch", { name: "Tap sounds" })).not.toBeChecked();
  await expect(page.getByRole("switch", { name: "Sound effects" })).toBeChecked();
});

test("a review done offline is kept and saved once online", async ({ cloud, phone }) => {
  const [word] = vocab;
  cloud.add(...learned([word], { due: "2026-01-01T00:00:00.000Z" }));
  const page = await phone();
  await expect(page.getByText(/^1 cards? —/)).toBeVisible();
  cloud.isUp = false;
  await page.getByText("Due today").click();
  await rateCard(page, "Good");
  await page.waitForTimeout(2500); // a save is tried and fails
  await page.reload();
  expect(cloud.row(word.id)!.review_count).toBe(6);
  cloud.isUp = true;
  await page.reload();
  await expect.poll(() => cloud.row(word.id)!.review_count, { timeout: 15_000 }).toBe(7);
});

test("two devices both keep what the other did", async ({ cloud, phone }) => {
  const [one, two] = vocab;
  const first = await phone(`/word/${one.id}`);
  const second = await phone(`/word/${two.id}`);
  await first.getByRole("button", { name: /Star/ }).click();
  await second.getByRole("button", { name: /Star/ }).click();
  for (const { id } of [one, two]) await expect.poll(() => cloud.row(id)?.starred).toBe(true);
  await first.reload();
  await first.goto("./#/words/starred");
  await expect(first.getByText("2 total")).toBeVisible();
});
