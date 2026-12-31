import { afterEach, describe, expect, it, vi } from "vitest";
import { load } from "./useReviewPrefs.ts";

const saved = (raw: string | null) =>
  vi.stubGlobal("localStorage", { getItem: () => raw, setItem: () => {} });
afterEach(() => vi.unstubAllGlobals());

describe("hints on new words", () => {
  it("are on with nothing saved, or saved before there was a switch", () => {
    saved(null);
    expect(load().wordHints).toBe(true);
    saved('{"showFrontHints":false}');
    expect(load()).toEqual({ showFrontHints: false, wordHints: true });
  });
  it("stay off once turned off", () => {
    saved('{"showFrontHints":true,"wordHints":false}');
    expect(load().wordHints).toBe(false);
  });
});
