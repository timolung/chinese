import { expect, test, vocab } from "./phone.ts";

test("words outside the HSK list can be searched and opened", async ({ phone }) => {
  const page = await phone("/library");
  const main = page.locator("main");
  const all = main.getByText(`${vocab.length.toLocaleString("en")} of ${vocab.length.toLocaleString("en")} shown`);
  const chip = main.getByRole("button", { name: "Not in HSK" });
  await expect(all).toBeVisible();
  await main.getByRole("button", { name: "learned", exact: true }).click();
  await chip.click();
  await expect(main.getByText(/^1\d\d,\d+ of 1\d\d,\d+ shown/)).toBeVisible();
  await expect(main.getByText("Status", { exact: true })).toHaveCount(0);
  await main.getByPlaceholder("hanzi, pinyin, or English").fill("taotie");
  await main.getByRole("button", { name: /^饕餮\s*tāotiè/ }).click();
  const card = page.getByRole("dialog", { name: "Word definition" });
  await expect(card).toContainText("ferocious mythological animal");
  await card.getByRole("button", { name: "Close word definition" }).click();
  await main.getByRole("button", { name: "clear filters" }).click();
  await expect(all).toBeVisible();
  await expect(chip).toHaveAttribute("aria-pressed", "false");
});
