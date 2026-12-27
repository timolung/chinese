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
  await page.getByText("Your towns").click();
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
  await page.getByText("Your towns").click();
  await expect(page.getByText(/In progress/)).toBeInViewport();
});
