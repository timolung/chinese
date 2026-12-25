// Parts and memory hooks of characters that aren't HSK words on their own
// (data/char-breakdowns.json, written by scripts/import-char-hooks.mjs).
// Fetched lazily once.

import charBreakdownsUrl from "../../data/char-breakdowns.json?url";
import type { Breakdown } from "../data/types.ts";
import { lazyJson } from "./lazyJson.ts";

export const useCharParts = lazyJson<Record<string, Breakdown>>(charBreakdownsUrl);
