// What must still be there afterwards: a word card over the story, settings after
// a reload, progress made offline, on two devices or before switching profile.

import { rateCard } from "./answers.ts";
import { expect, learned, test, vocab } from "./phone.ts";
import { PROFILES } from "../src/login/profiles.ts";

test("a word tapped in a story opens its card, and can be starred", async ({ cloud, phone }) => {
  const page = await phone();
  let arrive = () => {};
  const late = new Promise<void>((done) => (arrive = done));
  await page.route(/story-chars/, async (route) => {
    await late;
    await route.fallback();
  });
  const breakdowns = page.waitForResponse(/assets\/enrichment/);
  await page.goto("./#/stories/chengyugushi-hsk1-ch01");
  const word = page.getByText("有", { exact: true }).first();
  await word.waitFor();
  await expect(page.getByText("loading dictionary")).toBeHidden({ timeout: 20_000 }); // 11 MB; it regroups the words
  await (await breakdowns).finished(); // before the first tap, or the card grows and Star moves
  // How readable the story is comes in while the finger is down. That must not
  // move the text, or the tap is lost.
  await word.hover();
  await page.mouse.down();
  arrive();
  await expect(page.getByText("% readable")).toBeVisible();
  await page.mouse.up();
  const card = page.getByRole("dialog", { name: "Word definition" });
  await expect(card.getByText("yǒu", { exact: true })).toBeVisible();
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
  await expect(page.getByText("1 card —")).toBeVisible();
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

test("switching profile in the middle of a session mixes nothing up", async ({ cloud, phone }) => {
  const words = vocab.slice(0, 2);
  cloud.add(...learned(words, { due: "2026-01-01T00:00:00.000Z" }));
  const page = await phone();
  const shay = PROFILES.find((p) => p.id === "shay")!;
  const sentToShay: { action: string; data?: unknown }[] = [];
  await page.context().route(`${shay.url}**`, (route) => {
    sentToShay.push(route.request().postDataJSON());
    return route.fulfill({
      json: { ok: true, data: {} },
      headers: { "access-control-allow-origin": "*" },
    });
  });
  const asked: string[] = [];
  page.on("dialog", (d) => (asked.push(d.type()), d.accept()));

  await page.getByText("Due today").click();
  await rateCard(page, "Good");
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("link", { name: "Profile", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Leave" }).click();
  await page.getByRole("button", { name: "Switch profile" }).click();
  await page.getByRole("button", { name: "Shay" }).click();
  await page.getByPlaceholder("Password").fill("test");
  await page.keyboard.press("Enter");

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator("main")).toContainText("Shay");
  await expect.poll(() => sentToShay.filter((r) => r.action === "read").length).toBeGreaterThan(0);
  await page.waitForTimeout(2500); // longer than a save waits
  expect(words.map(({ id }) => cloud.row(id)!.review_count).sort()).toEqual([6, 7]);
  expect(sentToShay.filter((r) => r.action === "progress")).toEqual([]);
  expect(asked).toEqual([]);
});
