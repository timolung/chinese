import { answerSentence, rateCard } from "./answers.ts";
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
  const page = await phone("/review/lessons");
  await page.getByText("New lesson").first().click();
  const main = page.locator("main");
  const card = page.getByText("Tap the card to reveal.");
  const exercise = main.getByRole("heading", { name: /blank|in order|^Translate/ });
  const onward = page.getByRole("button", { name: /^(Start part \d|Skip story|Finish lesson)$/ });
  const done = page.getByText(/^\d+ exercises\./); // the recap
  for (let step = 0; step < 90; step++) {
    await expect(card.or(exercise).or(onward).or(done).first()).toBeVisible();
    if (await done.isVisible()) break;
    if (await card.isVisible()) await rateCard(page, "Good");
    else if (await exercise.isVisible()) await answerSentence(page);
    else await onward.click();
  }
  await expect(done).toBeVisible();
  await expect.poll(() => cloud.find("lesson:")?.last_reviewed).toBeTruthy();
});
