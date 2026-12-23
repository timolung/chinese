// Run with: node --test --experimental-strip-types src/data/auth.test.ts

import { describe, it, beforeEach } from "node:test";
import { strict as assert } from "node:assert";

const store = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
} as Storage;

const auth = await import("./auth.ts");

describe("auth store", () => {
  beforeEach(() => auth.logout());

  it("round-trips set → get and persists", () => {
    auth.setAuth({ profile: "shay", url: "https://x/exec", password: "pw" });
    assert.deepEqual(auth.getAuth(), { profile: "shay", url: "https://x/exec", password: "pw" });
    assert.equal(JSON.parse(store.get("auth.v1")!).url, "https://x/exec");
    assert.equal(auth.isLoggedIn(), true);
  });

  it("clearPassword keeps url and profile but logs out", () => {
    auth.setAuth({ profile: "timo", url: "https://t/exec", password: "pw" });
    auth.clearPassword();
    assert.deepEqual(auth.getAuth(), { profile: "timo", url: "https://t/exec", password: null });
    assert.equal(auth.isLoggedIn(), false);
  });

  it("logout clears everything", () => {
    auth.setAuth({ profile: "demo", url: "https://d/exec", password: "demo" });
    auth.logout();
    assert.equal(auth.getAuth(), null);
    assert.equal(store.has("auth.v1"), false);
  });
});
