// Split a sentence into display segments: word tokens (tappable) and
// plain runs (punctuation/spaces). Tokens cover the Han chars of zh in
// order, so we walk zh and consume tokens greedily.

import type { Sentence } from "./types.ts";

export type Segment = { kind: "token" | "plain"; text: string };

export function segmentSentence(s: Sentence): Segment[] {
  const out: Segment[] = [];
  let i = 0;
  for (const t of s.tok) {
    const at = s.zh.indexOf(t, i);
    if (at < 0) break; // malformed; fall through to plain tail
    if (at > i) out.push({ kind: "plain", text: s.zh.slice(i, at) });
    out.push({ kind: "token", text: t });
    i = at + t.length;
  }
  if (i < s.zh.length) out.push({ kind: "plain", text: s.zh.slice(i) });
  return out;
}
