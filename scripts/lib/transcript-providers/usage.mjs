// Month-aware quota ledger for paid-tier transcript providers.
// Persisted at data/feed-provider-usage.json; committed back from CI.
//
// Shape:
//   { "<provider>": { "month": "YYYY-MM", "count": N }, ... }
//
// The month field auto-resets at the UTC month rollover — any existing
// entry whose month doesn't match the current one is treated as empty.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const USAGE_JSON = join(HERE, "..", "..", "..", "data", "feed-provider-usage.json");

export function currentMonth() {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function loadUsage() {
  if (!existsSync(USAGE_JSON)) return {};
  try {
    return JSON.parse(readFileSync(USAGE_JSON, "utf8"));
  } catch {
    return {};
  }
}

export function saveUsage(usage) {
  writeFileSync(USAGE_JSON, JSON.stringify(usage, null, 2) + "\n");
}

export function canCall(usage, provider, cap) {
  const u = usage[provider];
  if (!u || u.month !== currentMonth()) return true;
  return u.count < cap;
}

export function incrementCall(usage, provider, n = 1) {
  const m = currentMonth();
  const cur = usage[provider];
  if (!cur || cur.month !== m) {
    usage[provider] = { month: m, count: n };
  } else {
    cur.count += n;
  }
}

export function markExhausted(usage, provider, cap) {
  usage[provider] = { month: currentMonth(), count: cap };
}
