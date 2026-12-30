import { readFileSync } from "node:fs";
import { expect, learned, test, vocab } from "./phone.ts";

const [video] = JSON.parse(readFileSync("data/videos.json", "utf8"));
const [reel] = JSON.parse(readFileSync("data/feed.json", "utf8"));
const story = "chengyugushi-hsk1-ch01";
const [word] = vocab;

// The page, and something only it shows once its data is there.
const PAGES: [path: string, shows: string][] = [
  ["/review", "Due today"],
  ["/review/sentences", "Sentence practice"],
  ["/review/lessons", "Next lesson"],
  ["/review/lessons/more", "New lesson"],
  ["/review/games", "Look-alikes"],
  ["/library", `${vocab.length.toLocaleString("en")} shown`],
  ["/library/grammar", "Pick a pattern"],
  [`/word/${word.id}`, word.pinyin],
  ["/words/learned", "300 total"],
  [`/video/${video.id}`, video.title_zh],
  ["/reels", reel.title_zh],
  ["/stories", "Section filter"],
  [`/stories/${story}`, "守株待兔"],
  [`/stories/${story}/summary`, "This story's words"],
  ["/profile", "Current streak"],
  ["/leaderboard", "Leaderboard"],
];

for (const look of ["dark", "light"])
  test(`every page opens, in ${look}`, async ({ cloud, phone }) => {
    cloud.add(...learned(vocab.slice(0, 300)));
    const page = await phone("/review", { "theme.v1": look });
    await expect(page.locator("html")).toHaveAttribute("data-theme", look);
    for (const [path, shows] of PAGES)
      await test.step(path, async () => {
        await page.goto(`./#${path}`);
        await expect(page.getByText(shows).filter({ visible: true }).first()).toBeVisible();
        expect(new URL(page.url()).hash).toBe(`#${path}`); // not sent elsewhere
      });
  });

test("the bare app URL opens Lessons at Now", async ({ phone }) => {
  const page = await phone("");
  await expect(page).toHaveURL(/\/chinese\/#\/review\/lessons$/);
  expect(await page.evaluate(() => history.state.usr)).toEqual({ lessonsNow: true });
  await expect(page.getByText("Next lesson", { exact: true })).toBeInViewport();
});

for (const desktop of [false, true])
  test(`Lessons link and dropdown in the ${desktop ? "desktop" : "mobile"} header`, async ({ phone }) => {
    const page = await phone("/review");
    if (desktop) await page.setViewportSize({ width: 900, height: 800 });
    const header = page.locator("header");
    const lessons = header.getByRole("link", { name: "Lessons", exact: true });
    const submenu = header.getByRole("button", { name: "Open Lessons submenu" });
    if (!desktop) await header.getByRole("button", { name: "Open menu" }).click();
    await lessons.click();
    await expect(page).toHaveURL(/#\/review\/lessons$/);
    if (!desktop) await header.getByRole("button", { name: "Open menu" }).click();
    await submenu.click();
    await expect(header.getByRole("menuitem")).toHaveText(["Words", "Sentences", "Dictionary"]);
    await header.getByRole("menuitem", { name: "Words" }).click();
    await expect(page).toHaveURL(/#\/review$/);
    await expect(page.getByText("Back to Lessons")).toHaveCount(0);
  });

test("More lessons returns to the town from a direct link or Words", async ({ phone }) => {
  const page = await phone("/review/lessons/more");
  const main = page.locator("main");
  const back = main.getByRole("link", { name: "Back to Lessons" });
  await expect(main.getByRole("link", { name: "Lessons", exact: true })).toHaveAttribute("aria-current", "page");
  await back.click();
  await expect(page).toHaveURL(/#\/review\/lessons$/);
  await main.getByRole("link", { name: "Words", exact: true }).click();
  await expect(page).toHaveURL(/#\/review$/);
  await expect(main.getByText("Back to Lessons")).toHaveCount(0);
  await main.getByRole("link", { name: "More lessons", exact: true }).click();
  await expect(page).toHaveURL(/#\/review\/lessons\/more$/);
  await back.click();
  await expect(page).toHaveURL(/#\/review\/lessons$/);
});

test("logs in, and says so when the password is wrong", async ({ phone, cloud }) => {
  cloud.add(...learned(vocab.slice(0, 41)));
  const page = await phone("/profile", { "auth.v1": "" });
  const setup = page.getByRole("heading", { name: "Set up your own backend" });
  await page.getByRole("button", { name: "Custom URL" }).click();
  await setup.scrollIntoViewIfNeeded();
  await expect(setup).toBeInViewport();
  await page.getByRole("button", { name: "Demo" }).click();
  await expect(setup).toHaveCount(0);
  await page.getByPlaceholder("Password").fill("wrong");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Password incorrect")).toBeVisible();
  await page.getByPlaceholder("Password").fill("test");
  await page.keyboard.press("Enter");
  await expect(page.getByPlaceholder("Password")).toHaveCount(0);
  await expect(page.locator("main")).toContainText("41"); // words learned, from the sheet
});

test("Reels keeps the video feed and redirects its old links", async ({ phone }) => {
  const page = await phone("/review");
  await page.getByLabel("Open menu").click();
  await page.getByRole("link", { name: "Reels", exact: true }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/#\/reels$/);
  await expect(page.getByText(reel.title_zh, { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /^(Unstar|Star)$/ })).toHaveCount(0);
  await page.getByRole("button", { name: /Tap to unmute/ }).click();
  await expect(page.getByRole("button", { name: "Mute", exact: true })).toBeVisible();
  for (const oldPath of ["/feed", "/video"]) {
    await page.goto(`./#${oldPath}`);
    await expect(page).toHaveURL(/#\/reels$/);
  }
});

test("the avatar opens the switcher on Profile and the streak tiles open Lessons", async ({ phone }) => {
  const page = await phone("/library");
  const header = page.locator("header");
  const main = page.locator("main");
  const popup = page.getByRole("dialog", { name: "Switch profile" });
  await header.getByRole("button", { name: "Switch profile" }).click();
  await expect(page).toHaveURL(/#\/profile$/);
  await expect(popup.getByRole("button", { name: "Continue as Demo" })).toBeVisible();
  await expect(popup.getByRole("button", { name: "Go to profile" })).toHaveCount(0);
  await popup.getByRole("button", { name: "Close profile popup" }).click();
  await expect(popup).toHaveCount(0);
  await header.getByRole("button", { name: "Switch profile" }).click();
  await popup.getByRole("button", { name: "Shay" }).click();
  await expect(popup.getByPlaceholder("Password")).toBeVisible();
  await popup.getByRole("button", { name: "Demo", exact: true }).click();
  await expect(popup.getByPlaceholder("Password")).toHaveCount(0);
  await popup.getByRole("button", { name: "Continue as Demo" }).click();
  await expect(popup).toHaveCount(0);
  await expect(page).toHaveURL(/#\/profile$/);
  await main.getByRole("button", { name: "Switch profile" }).click();
  await popup.getByRole("button", { name: "Shay" }).click();
  await popup.getByRole("button", { name: "Cancel" }).click();
  await page.reload();
  await expect(main).toContainText("Demo"); // still logged in
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const current = main.getByRole("link", { name: /^Current streak/ });
  const longest = main.getByRole("link", { name: /^Longest streak/ });
  const lessons = main.getByRole("link", { name: /^Lessons/ });
  const learned = main.getByRole("link", { name: /^Learned/ });
  const hint = main.getByText("Tap to navigate", { exact: true });
  await expect(hint).toBeVisible();
  expect((await hint.boundingBox())!.y).toBeLessThan((await current.boundingBox())!.y);
  expect((await current.boundingBox())!.y).toBeLessThan((await lessons.boundingBox())!.y);
  expect((await lessons.boundingBox())!.y).toBeLessThan((await learned.boundingBox())!.y);
  for (const link of [current, longest]) {
    await link.click();
    await expect(page).toHaveURL(/#\/review\/lessons$/);
    await page.goBack();
    await expect(page).toHaveURL(/#\/profile$/);
  }
});
