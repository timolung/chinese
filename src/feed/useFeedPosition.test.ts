import { expect, it, vi } from "vitest";

// Run the hook without a page: one render, no effects.
vi.mock("react", () => ({
  useState: (init: () => unknown) => [init()],
  useCallback: (fn: unknown) => fn,
}));

it("comes back to the same video after the feed changes", async () => {
  const disk = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => disk.get(k) ?? null,
    setItem: (k: string, v: string) => void disk.set(k, v),
  });
  const { useFeedPosition } = await import("./useFeedPosition.ts");
  const first = useFeedPosition(["a", "b", "c"]);
  expect(first.initialIdx).toBe(0);
  first.savePosition(1);
  expect(useFeedPosition(["new", "a", "b", "c"]).initialIdx).toBe(2);
  expect(useFeedPosition(["a", "c"]).initialIdx).toBe(0);
});
