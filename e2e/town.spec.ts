import { learnOrder } from "../src/review/queries.ts";
import { rateCard } from "./answers.ts";
import { expect, learned, test, vocab } from "./phone.ts";

test("the towns open at the next lesson, and lead to summaries and back", async ({ cloud, phone }) => {
  test.setTimeout(60_000);
  const order = learnOrder(vocab);
  cloud.add(...learned(order.slice(0, 612)));
  for (const [i, lead] of [3, 2, 1].entries()) {
    const ids = order.slice(560 + i * 5, 565 + i * 5).map((v) => v.id);
    cloud.add({ id: `lesson:${ids}`, status: "new", due: `2026-12-2${i}T10:00:00.000Z`, last_reviewed: `2026-12-2${i}T11:00:00.000Z`, review_count: 28, reps: lead === 1 ? 102010 : 100000, correct_count: lead * 100000, updated_at: "2026-12-25T10:00:00.000Z" });
  }
  const page = await phone("/review/lessons");
  await page.getByText("Next lesson").waitFor();
  await expect(page.getByText("Next lesson")).toBeInViewport();
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(page.getByRole("button", { name: "Now", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Now", exact: true }).click();
  await expect(page.getByRole("button", { name: "Now", exact: true })).toBeHidden();
  await page.locator(".sign-metal").first().click();
  await page.getByText("Lesson summary").waitFor();
  await page.goBack();
  await expect(page.locator(".sign-metal.gold")).toBeInViewport();
  await page.getByRole("button", { name: /Start lesson/ }).click();
  await page.getByText("Tap the card to reveal.").waitFor();
  await rateCard(page, "Good");
  await page.getByText(/Exit/).click();
  await expect(page.getByText(/In progress/)).toBeInViewport();
});

test("a building of known words shows what they mean", async ({ cloud, phone }) => {
  const [word] = learnOrder(vocab);
  cloud.add(...learned(learnOrder(vocab).slice(0, 10)));
  const page = await phone("/review/lessons");
  await page.getByRole("button", { name: `Gate: ${word.simplified}` }).click();
  await expect(page.getByText(word.english[0], { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: new RegExp(`^${word.simplified}`) }).click();
  await expect(page.locator(".rise")).toContainText(word.english[0]);
});

test("due flashcards come first, and lead back to the town", async ({ cloud, phone }) => {
  cloud.add(...learned(learnOrder(vocab).slice(0, 10)), ...learned(learnOrder(vocab).slice(10, 12), { due: "2026-01-02T00:00:00.000Z" }));
  const page = await phone("/review/lessons");
  await page.getByRole("button", { name: /^2 flashcards to review first/ }).click();
  await rateCard(page, "Good");
  await rateCard(page, "Good");
  await page.getByRole("button", { name: "Back to lessons" }).click();
  await expect(page.getByText("Next lesson")).toBeInViewport();
  await expect(page.getByText("to review first")).toBeHidden();
});

test("a lesson can be marked as complete, and a restart taken back", async ({ cloud, phone }) => {
  const words = learnOrder(vocab);
  const ids = words.slice(0, 5).map((v) => v.id);
  cloud.add(...learned(words.slice(0, 5)), {
    id: `lesson:${ids}`, status: "new", due: "2026-12-20T10:00:00.000Z", last_reviewed: "2026-12-20T11:00:00.000Z",
    review_count: 28, reps: 100000, correct_count: 300000, updated_at: "2026-12-20T11:00:00.000Z",
  });
  const page = await phone("/review/lessons");
  await page.locator(".sign-metal.gold").click();
  await page.getByRole("button", { name: "Redo lesson" }).click();
  await rateCard(page, "Good");
  await page.getByText(/Exit/).click();
  await expect(page.getByText("In progress")).toBeVisible();
  await page.getByRole("button", { name: /^Gate/ }).click();
  await page.getByRole("button", { name: "Undo restart" }).click();
  await expect(page.getByRole("button", { name: "Redo lesson" })).toBeVisible();
  await page.goBack();
  await expect(page.locator(".sign-metal.gold")).toBeVisible();

  await page.getByRole("button", { name: `Hut: ${words[5].simplified}` }).click();
  await page.getByRole("button", { name: "Mark as complete" }).click();
  await expect(page.getByText("Its words count as known")).toBeVisible();
  await expect.poll(() => cloud.row(words[5].id)?.status).toBe("learned");
  await page.goBack();
  await expect(page.getByRole("button", { name: /^Start lesson/ })).toContainText(words[10].simplified);
});
