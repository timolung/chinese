import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getTheme, KEY, lookOf } from "./theme.ts";

let saved: string | null;
beforeEach(() => {
  saved = null;
  vi.stubGlobal("localStorage", { getItem: (k: string) => (k === KEY ? saved : null) });
});

describe("look", () => {
  it("is dark until chosen, and with a value it doesn't know", () => {
    expect(getTheme()).toBe("dark");
    saved = "sepia";
    expect(getTheme()).toBe("dark");
  });
  it("follows the device only on Auto", () => {
    expect([lookOf("auto", true), lookOf("auto", false)]).toEqual(["light", "dark"]);
    expect([lookOf("light", false), lookOf("dark", true)]).toEqual(["light", "dark"]);
  });
  it("is the same in the script of index.html", () => {
    const script = readFileSync("index.html", "utf8").match(/<script>([\s\S]*?)<\/script>/)![1];
    for (const value of [null, "dark", "light", "auto", "sepia"])
      for (const matches of [true, false]) {
        saved = value;
        const dataset: { theme?: string } = {};
        new Function("document", "matchMedia", script)({ documentElement: { dataset } }, () => ({ matches }));
        expect(dataset.theme).toBe(lookOf(getTheme(), matches));
      }
  });
});
