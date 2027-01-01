import { themedLessons } from "../src/lesson/themes.ts";
import { learnOrder } from "../src/review/queries.ts";
import { rateCard } from "./answers.ts";
import { expect, learned, test, vocab } from "./phone.ts";

test("a lesson can be left and carried on with", async ({ phone }) => {
  const page = await phone("/review/lessons");
  await page.getByRole("button", { name: "Start lesson" }).click();
  await rateCard(page, "Good");
  await page.getByText(/Exit/).click();
  await page.getByRole("button", { name: /^Continue part 1/ }).click();
  await expect(page.getByText("Tap the card to reveal.")).toBeVisible();
});

test("from the town, a word opens its card, and a lesson marked as complete is saved", async ({ cloud, phone }) => {
  const words = learnOrder(vocab);
  cloud.add(...learned(words.slice(0, 5)));
  const [first, second] = themedLessons(words.slice(5), 2).map((ids) => ids.map((id) => words.find((v) => v.id === id)!));
  const page = await phone("/review/lessons");
  const board = (lesson: typeof first) => page.getByRole("button", { name: new RegExp(lesson.map((v) => v.simplified).join(" ")) });
  await board(first).click();
  await page.getByRole("button", { name: new RegExp(`^${first[0].simplified} `) }).click();
  await expect(page.getByRole("dialog", { name: "Word definition" })).toContainText(first[0].simplified);
  await page.getByRole("button", { name: "Close word definition" }).click();
  await page.getByRole("button", { name: "Mark as complete" }).click();
  await expect.poll(() => cloud.row(first[0].id)?.status).toBe("learned");
  await page.getByRole("button", { name: "Close lesson" }).click();
  await expect(board(second)).toContainText("Part 1 of 5");
});
