import { expect, test, vocab } from "./phone.ts";

for (const width of [320, 393])
  for (const theme of ["light", "dark"])
    test(`the readings tag lists every reading at ${width}px, ${theme}`, async ({ phone }) => {
      const word = vocab.find((v) => v.simplified === "的")!;
      const page = await phone(`/word/${word.id}`, { "theme.v1": theme });
      await page.setViewportSize({ width, height: 700 });
      const tag = page.getByRole("button", { name: "4 readings" });
      await tag.click();
      const list = page.getByRole("list").filter({ hasText: "target, goal" }).first();
      await expect(list.getByRole("listitem")).toHaveText([/^de/, /^dì/, /^dí/, /^dī/]);
      const box = (await list.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/readings-${width}-${theme}.png` });
      // The finger has 44 px, once the tag is back from shrinking under a tap.
      const settled = () => expect.poll(() => tag.evaluate((el) => el.getAnimations().length)).toBe(0);
      await settled();
      const at = (await tag.boundingBox())!;
      await page.mouse.click(at.x + at.width / 2, at.y - 9);
      await expect(tag).toHaveAttribute("aria-expanded", "false");
      await settled();
      await page.mouse.click(at.x + at.width / 2, at.y + at.height + 9);
      await expect(tag).toHaveAttribute("aria-expanded", "true");
      await page.mouse.click(width / 2, 690);
      await expect(tag).toHaveAttribute("aria-expanded", "false");
    });
