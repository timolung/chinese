import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("focus doesn't change the shape of a pill", () => {
  const css = readFileSync("src/index.css", "utf8");
  const rule = css.match(/^:focus-visible \{([^}]*)\}/m)?.[1];
  expect(rule).toContain("outline");
  expect(rule).not.toContain("border-radius");
});
