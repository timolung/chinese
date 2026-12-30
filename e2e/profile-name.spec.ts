import { PROFILES } from "../src/login/profiles.ts";
import { expect, test } from "./phone.ts";

const url = PROFILES.find((p) => p.id === "demo")!.url;

test("your own profile gets a name at the first login, and a username only on joining the leaderboard", async ({ cloud, phone }) => {
  const page = await phone("/profile", { "auth.v1": "" });
  const main = page.locator("main");
  const dialog = page.getByRole("dialog");
  await page.getByRole("button", { name: "Custom URL" }).click();
  await page.getByPlaceholder(/script.google.com/).fill(url);
  await page.getByPlaceholder("Password").fill("test");
  await page.keyboard.press("Enter");
  await expect(dialog).toContainText("Name your profile");
  await dialog.getByRole("textbox").fill("小美");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(main.getByText("小美")).toBeVisible();
  await expect.poll(() => String(cloud.row("profile:label")?.data)).toContain("小美");

  // Another device knows it.
  const other = await phone("/profile", { "auth.v1": JSON.stringify({ profile: "custom", url, password: "test" }) });
  await expect(other.locator("main").getByText("小美")).toBeVisible();
  await expect(other.getByRole("dialog")).toHaveCount(0);

  await main.getByRole("button", { name: "Rename" }).click();
  await dialog.getByRole("textbox").fill("Mei");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(main.getByText("Mei")).toBeVisible();
  await page.waitForTimeout(6000); // longer than those with a login name take to join
  expect(cloud.row("profile:name")).toBeUndefined();
  expect(cloud.board.get("list").data).toEqual([]);

  await main.getByRole("button", { name: "Join the leaderboard" }).click();
  await page.getByLabel("Leaderboard password").fill("test");
  await page.getByRole("button", { name: "Next" }).click();
  const username = main.getByLabel("Your username on the leaderboard");
  await expect(username).toHaveValue("Mei");
  await username.fill("Panda fan");
  await main.getByRole("button", { name: "Join the leaderboard" }).click();
  await expect(main.getByText("You're on the leaderboard as Panda fan.")).toBeVisible();
  await expect(main.getByText("Mei")).toBeVisible(); // still the profile's name
  expect(JSON.stringify(cloud.board.get("list").data)).not.toContain("Mei");
  await expect(main.getByRole("button", { name: "Change username" })).toBeVisible();
});

test("your own profile isn't asked for a name when its Sheet has a username", async ({ cloud, phone }) => {
  cloud.add({ id: "profile:name", data: JSON.stringify({ name: "Panda fan" }), updated_at: "2026-01-01T00:00:00.000Z" });
  const page = await phone("/profile", { "auth.v1": JSON.stringify({ profile: "custom", url, password: "test" }) });
  await expect(page.locator("main").getByRole("button", { name: "Rename" })).toBeVisible();
  await expect(page.locator("main").getByText("Panda fan").first()).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
