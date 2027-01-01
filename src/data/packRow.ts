// Progress as it is kept on the device: less than half the size of plain JSON, as a browser on an
// iPhone has only about 5 MB for it. A row is a list of its values in the order of FIELDS, with
// times as numbers. Whatever doesn't fit that exactly is kept as plain JSON, so every row reads
// back as it was. The sheet knows nothing of this.

import { asciiJson } from "./asciiJson.ts";
import type { ProgressRow } from "./types.ts";

type Kind = "flag" | "status" | "number" | "time" | "text";

// Saved by place: a new field goes at the end, and none is ever moved or taken out.
const FIELDS: Record<Exclude<keyof ProgressRow, "id">, Kind> = {
  starred: "flag",
  status: "status",
  ease: "number",
  interval_days: "number",
  reps: "number",
  due: "time",
  last_reviewed: "time",
  review_count: "number",
  correct_count: "number",
  updated_at: "time",
  data: "text",
  story_seen_count: "number",
  story_last_seen: "time",
  cards_done: "number",
  sentences_done: "number",
};
const ORDER = Object.entries(FIELDS);
const STATUSES = ["new", "learning", "learned"];

type Packed = (string | number | null)[];
type Rows = Record<string, ProgressRow>;

// undefined: doesn't fit.
function packValue(value: unknown, kind: Kind): string | number | undefined {
  if (kind === "flag") return typeof value === "boolean" ? Number(value) : undefined;
  if (kind === "number") return Number.isFinite(value) ? (value as number) : undefined;
  if (typeof value !== "string") return undefined;
  if (kind === "status") return STATUSES.includes(value) ? STATUSES.indexOf(value) : value;
  if (kind === "time") {
    const ms = Date.parse(value);
    return !Number.isNaN(ms) && new Date(ms).toISOString() === value ? ms : value;
  }
  return value;
}

export function packRow(id: string, row: ProgressRow): Packed | ProgressRow {
  if (row.id !== id || Object.keys(row).some((field) => field !== "id" && !(field in FIELDS))) return row;
  const packed: Packed = [];
  for (const [field, kind] of ORDER) {
    const value = row[field as keyof ProgressRow];
    const small = value === undefined ? null : packValue(value, kind);
    if (small === undefined) return row;
    packed.push(small);
  }
  while (packed.at(-1) === null) packed.pop();
  return packed;
}

export function unpackRow(id: string, packed: Packed | ProgressRow): ProgressRow {
  if (!Array.isArray(packed)) return packed;
  const row: Record<string, unknown> = { id };
  packed.forEach((value, i) => {
    if (value === null || !ORDER[i]) return;
    const [field, kind] = ORDER[i];
    const isNumber = typeof value === "number";
    row[field] =
      kind === "flag" ? value === 1
      : kind === "status" && isNumber ? STATUSES[value]
      : kind === "time" && isNumber ? new Date(value).toISOString()
      : value;
  });
  return row as ProgressRow;
}

// Rows are replaced, never changed, so each is only packed once. Saving is then mostly joining.
const texts = new WeakMap<ProgressRow, string>();

export function packRows(rows: Rows): string {
  const all = Object.entries(rows).map(([id, row]) => {
    let text = texts.get(row);
    if (!text) texts.set(row, (text = `${asciiJson(id)}:${asciiJson(packRow(id, row))}`));
    return text;
  });
  return `{${all.join(",")}}`;
}

export const unpackRows = (text: string): Rows =>
  Object.fromEntries(
    Object.entries(JSON.parse(text) as Record<string, Packed | ProgressRow>).map(([id, row]) => [id, unpackRow(id, row)]),
  );
