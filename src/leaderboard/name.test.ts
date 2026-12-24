import { describe, expect, it } from "vitest";
import { cleanName, isAllowedName, nameKey } from "./name.ts";
import { NAME_CASES } from "./name.cases.ts";

describe("usernames", () => {
  it.each(NAME_CASES)("%j becomes %j", (typed, name) => {
    const cleaned = cleanName(typed);
    expect(isAllowedName(cleaned) ? cleaned : null).toBe(name);
  });

  it("count as the same whatever their capitals and gaps", () => {
    for (const same of ["timo", "TIMO", "T i m o", "timo_", "ti-mo"])
      expect(nameKey(same)).toBe(nameKey("Timo"));
    expect(nameKey("Tim0")).not.toBe(nameKey("Timo"));
  });
});
