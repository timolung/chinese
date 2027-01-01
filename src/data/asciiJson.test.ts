import { expect, it } from "vitest";
import { asciiJson } from "./asciiJson.ts";

it("has only ASCII and reads back the same", () => {
  const rows = { extras: { data: JSON.stringify({ meanings: ["爱好|hobby"], name: "é ǎ 🐼 \\ \"" }) } };
  const text = asciiJson(rows);
  expect(text).toMatch(/^[\x00-\x7f]*$/);
  expect(JSON.parse(text)).toEqual(rows);
});
