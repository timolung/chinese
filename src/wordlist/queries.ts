// Bucket selection for the Home tile → list drilldown.
//
// Buckets mirror what the Home stat tiles count. Ordering is stable:
// HSK level ascending, then section (undefined last), then id.

import type { Progress, Vocab } from "../data/types.ts";

export type Bucket = "learned" | "learning" | "unseen" | "starred";

export const BUCKET_LABELS: Record<Bucket, string> = {
  learned: "Learned",
  learning: "Learning",
  unseen: "Unseen",
  starred: "Starred",
};

export function isValidBucket(v: unknown): v is Bucket {
  return v === "learned" || v === "learning" || v === "unseen" || v === "starred";
}

function matches(bucket: Bucket, p: Progress[string] | undefined): boolean {
  if (bucket === "learned") return p?.status === "learned";
  if (bucket === "learning") return p?.status === "learning";
  if (bucket === "unseen") return !p || (p.status !== "learned" && p.status !== "learning");
  return !!p?.starred;
}

export function selectBucket(
  vocab: Vocab[],
  progress: Progress,
  bucket: Bucket,
): Vocab[] {
  const out = vocab.filter((v) => matches(bucket, progress[v.id]));
  out.sort((a, b) => {
    if (a.hsk_level !== b.hsk_level) return a.hsk_level - b.hsk_level;
    const sa = a.section ?? "￿";
    const sb = b.section ?? "￿";
    if (sa !== sb) return sa.localeCompare(sb);
    return a.id.localeCompare(b.id);
  });
  return out;
}
