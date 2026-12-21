import type { Vocab } from "../data/types.ts";

export function vocabMeta(v: Pick<Vocab, "hsk_level" | "section">): string {
  return `HSK ${v.hsk_level}${v.section ? ` · ${v.section}` : ""}`;
}
