import { expect, learned, test, vocab } from "./phone.ts";

for (const width of [320, 393]) {
  for (const theme of ["light", "dark"]) {
    test(`mobile controls at ${width}px, ${theme}`, async ({ phone, cloud }) => {
      cloud.add(...learned(vocab.slice(0, 300)));
      const page = await phone("/review/games", { "theme.v1": theme });
      await page.setViewportSize({ width, height: width === 320 ? 568 : 852 });
      const checkWidth = async () =>
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      const viewport = page.locator(".session-viewport");
      const html = page.locator("html");
      for (const game of [/^Timed /, /^Look-alikes /, /^Select all /]) {
        await page.getByRole("button", { name: game }).click();
        await expect(viewport).toBeVisible();
        await expect(html).toHaveCSS("overflow-y", "hidden");
        await checkWidth();
        const last = viewport.locator(".grid button").last();
        await expect(last).toBeInViewport({ ratio: 0.95 });
        expect((await last.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        await page.goto("./#/review/games");
        await expect(html).toHaveCSS("overflow-y", "visible");
      }

      await page.goto("./#/stories/chengyugushi-hsk1-ch01");
      const article = page.locator("article");
      await expect(article).toBeVisible();
      await expect(page.getByText(/loading dictionary/)).toHaveCount(0);
      await checkWidth();
      await article.getByRole("button", { name: "Show in English" }).first().click();
      const english = page.getByRole("dialog", { name: "English", exact: true });
      await expect(english).toBeVisible();
      await expect.poll(async () => {
        const sheet = (await english.boundingBox())!;
        return page.viewportSize()!.height - sheet.y - sheet.height;
      }).toBeGreaterThanOrEqual(50);
      await english.getByRole("button", { name: "Close English" }).click();
      await expect(english).toHaveCount(0);

      const word = article.getByText("有", { exact: true }).first();
      await word.scrollIntoViewIfNeeded();
      const before = (await word.boundingBox())!.y;
      await word.click();
      const definition = page.getByRole("dialog", { name: "Word definition", exact: true });
      await expect(definition).toBeVisible();
      expect((await word.boundingBox())!.y).toBeCloseTo(before, 0);
      await definition.getByRole("button", { name: "Close word definition" }).click();
      await expect(definition).toHaveCount(0);
      await expect(html).toHaveCSS("overflow-y", "visible");

      await page.goto("./#/review");
      await page.getByText("Learn 5 new", { exact: true }).click();
      await expect(viewport).toBeVisible();
      await expect(html).toHaveCSS("overflow-y", "hidden");
      await page.locator("main .zh").first().click();
      await expect(page.getByRole("button", { name: /^Again/ })).toBeInViewport({ ratio: 0.95 });
      await checkWidth();
      await page.goto("./#/profile");
      await page.locator("header").getByRole("button", { name: "Switch profile" }).click();
      const profile = page.getByRole("dialog", { name: "Switch profile" });
      await expect(profile.getByRole("button", { name: "Go to profile" })).toHaveCount(0);
      await profile.getByRole("button", { name: "Close profile popup" }).click();
      await expect(profile).toHaveCount(0);
      await checkWidth();

      await page.goto("./#/review/lessons");
      await expect(page.getByRole("button", { name: "More", exact: true })).toBeVisible();
      await checkWidth();
      const words = page.getByRole("link", { name: "Words", exact: true });
      await words.click();
      await expect(page).toHaveURL(/#\/review$/);
      await expect(words).toHaveAttribute("aria-current", "page");
      await expect.poll(async () => {
        const highlight = await words.locator("..").locator(":scope > span[aria-hidden] > span").boundingBox();
        const tab = await words.boundingBox();
        return (highlight?.width ?? 0) - (tab?.width ?? 0);
      }).toBeGreaterThanOrEqual(10);
      await checkWidth();
      await page.goBack();
      await expect(page).toHaveURL(/#\/review\/lessons$/);
      await page.getByRole("button", { name: "More", exact: true }).click();
      await expect(page).toHaveURL(/#\/review\/lessons\/more$/);
      await page.getByRole("button", { name: "Back to Lessons" }).click();
      await expect(page).toHaveURL(/#\/review\/lessons$/);
      await page.goForward();
      await expect(page).toHaveURL(/#\/review\/lessons\/more$/);
      await page.getByRole("button", { name: /photo/i }).click();
      const camera = (await page.getByRole("button", { name: "Take photo" }).boundingBox())!;
      const library = (await page.getByRole("button", { name: "Choose photo" }).boundingBox())!;
      expect(Math.min(camera.height, camera.width, library.height, library.width)).toBeGreaterThanOrEqual(44);
      expect(library.x - camera.x - camera.width).toBeGreaterThanOrEqual(8);
      await page.getByPlaceholder("Paste Chinese text").fill("衣服 裤子 衬衫 鞋 你 我 苹果 汉语");
      for (const word of ["衣服", "裤子", "衬衫", "鞋", "你", "我"])
        await page.getByRole("button", { name: new RegExp(`^${word} `) }).click();
      await expect(page.getByRole("button", { name: "Start lesson · 6 of 14 selected" })).toBeEnabled();
      await checkWidth();
    });
  }
}
