import { PROFILES } from "../src/login/profiles.ts";
import { expect, test } from "./phone.ts";

const url = PROFILES.find((p) => p.id === "demo")!.url;
const custom = { "auth.v1": JSON.stringify({ profile: "custom", url, password: "test" }) };
const OLD = "2026-01-01T00:00:00.000Z";

test("your own profile asks for one username, once, and joins the leaderboard only when told to", async ({ cloud, phone }) => {
  const page = await phone("/profile", { "auth.v1": "" });
  const main = page.locator("main");
  const dialog = page.getByRole("dialog");
  const save = dialog.getByRole("button", { name: "Save" });
  await page.getByRole("button", { name: "Custom URL" }).click();
  await page.getByPlaceholder(/script.google.com/).fill(url);
  await page.getByPlaceholder("Password").fill("test");
  await page.keyboard.press("Enter");
  await expect(dialog).toContainText("Choose a username");
  await dialog.getByRole("textbox").fill("?!");
  await save.click();
  await expect(dialog.getByRole("alert")).toContainText("Up to 20");
  await dialog.getByRole("textbox").fill("小美");
  await save.click();
  await expect(dialog).toHaveCount(0);
  await expect(main.getByText("小美")).toBeVisible();
  await expect.poll(() => String(cloud.row("profile:username")?.data)).toContain("小美");

  // Another device knows it.
  const other = await phone("/profile", custom);
  await expect(other.locator("main").getByText("小美")).toBeVisible();
  await expect(other.getByRole("dialog")).toHaveCount(0);

  await main.getByRole("button", { name: "Change username" }).click();
  await dialog.getByRole("textbox").fill("Mei");
  await save.click();
  await expect(main.getByText("Mei")).toBeVisible();
  await page.waitForTimeout(6000); // longer than those with a login name take to join
  expect(cloud.row("profile:name")).toBeUndefined();
  expect(cloud.board.get("list").data).toEqual([]);

  await main.getByRole("button", { name: "Join the leaderboard" }).click();
  await page.getByLabel("Leaderboard password").fill("test");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(main.getByText("You're on the leaderboard as Mei.")).toBeVisible();

  // Still one name: changing it there changes the profile's.
  await main.getByRole("button", { name: "Change username" }).click();
  await main.getByLabel("Your username on the leaderboard").fill("Panda fan");
  await main.getByRole("button", { name: "Save username" }).click();
  await expect(main.getByText("You're on the leaderboard as Panda fan.")).toBeVisible();
  await expect(main.getByText("Panda fan", { exact: true })).toHaveCount(2);
  await expect(main.getByText("Mei")).toHaveCount(0);
});

test("your own profile isn't asked for a username that its Sheet has from the leaderboard", async ({ cloud, phone }) => {
  cloud.add({ id: "profile:name", data: JSON.stringify({ name: "Panda fan" }), updated_at: OLD });
  const page = await phone("/profile", custom);
  await expect(page.locator("main").getByText("Panda fan", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("Demo can't change its username", async ({ cloud, phone }) => {
  cloud.add({ id: "profile:name", data: JSON.stringify({ name: "Demo" }), updated_at: OLD });
  const page = await phone("/profile");
  await expect(page.locator("main").getByText("You're on the leaderboard as Demo.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Change username" })).toHaveCount(0);
});
