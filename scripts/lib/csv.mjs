// Parse CSV with quoted fields into objects keyed by the header row.
export function parseCsv(text) {
  const rows = [[""]];
  let quoted = false;
  const src = text.replace(/^﻿/, "").replaceAll("\r\n", "\n");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    const row = rows.at(-1);
    if (quoted) {
      if (c !== '"') row[row.length - 1] += c;
      else if (src[i + 1] === '"') row[row.length - 1] += src[++i];
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") row.push("");
    else if (c === "\n") rows.push([""]);
    else row[row.length - 1] += c;
  }
  const [header, ...body] = rows.filter((r) => r.length > 1);
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""])));
}
