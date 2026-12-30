import { beforeEach, expect, it, vi } from "vitest";
import type { ProgressRow } from "../data/types.ts";
import { normalizeProgressRow } from "../data/normalizeProgressRow.ts";
import { useVocab } from "../data/useVocab.ts";

const [starred, plain] = useVocab().map((v) => v.id);
let online = true;
let sheet: Record<string, ProgressRow>;

beforeEach(() => {
  online = true;
  const rows = [
    { id: starred, status: "learned", starred: true, review_count: 9, data: '{"jump":1}' },
    { id: plain, status: "learned" },
    { id: "story:one", starred: true },
    { id: "day:2026-12-30", cards_done: 5 },
    { id: "lesson:x", last_reviewed: "2026-12-30T00:00:00.000Z" },
    { id: "streak:lesson", correct_count: 40 },
    { id: "profile:name", data: '{"name":"someone"}' },
  ] as Partial<ProgressRow>[];
  sheet = Object.fromEntries(rows.map((r) => [r.id, normalizeProgressRow({ ...r, updated_at: "2026-01-01T00:00:00.000Z" })]));
  const disk = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => disk.get(k) ?? null,
    setItem: (k: string, v: string) => void disk.set(k, v),
    removeItem: (k: string) => void disk.delete(k),
  });
  vi.stubGlobal("window", { addEventListener() {}, setTimeout, clearTimeout });
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    if (!online) throw new Error("offline");
    const { action, data } = JSON.parse(init.body as string);
    if (action === "progress") for (const row of data) sheet[row.id] = { ...sheet[row.id], ...row }; // as the script does
    return { json: async () => ({ ok: true, data: action === "read" ? sheet : {} }) };
  });
});

async function boot() {
  vi.resetModules();
  (await import("../data/auth.ts")).setAuth({ profile: "timo", url: "https://sheet.test", password: "p" });
  return { ...(await import("../data/useProgress.ts")), ...(await import("./startOver.ts")) };
}

it("only stars on words and the name are left, here and in the sheet", async () => {
  const app = await boot(); // a device that has loaded nothing yet
  expect(await app.resetProgress()).toBe(true);
  await app.flushProgressNow();
  const again = await boot();
  await again.pullProgress();
  for (const { getAllProgress } of [app, again]) {
    expect(Object.keys(getAllProgress()).sort()).toEqual([starred, "profile:name"].sort());
    expect(getAllProgress()[starred]).toMatchObject({ starred: true, status: "new", review_count: 0 });
  }
  expect(sheet[starred].data).toBe("");
});

it("changes nothing when the sheet can't be reached", async () => {
  const app = await boot();
  await app.pullProgress();
  const before = app.getAllProgress();
  online = false;
  expect(await app.resetProgress()).toBe(false);
  expect(app.getAllProgress()).toEqual(before);
});
