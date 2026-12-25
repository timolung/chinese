// Comprehensibility ranking: sentences whose other words the learner
// already knows (learned/learning) come first, then ones with a recording.

import type { ProgressRow, Vocab } from "../data/types.ts";
import { hasRecording } from "./recording.ts";
import type { Sentence } from "./types.ts";

export type RankedSentence = { sentence: Sentence; unknown: number };

const HAN = /\p{Script=Han}/u;

export function unknownCount(
  s: Sentence,
  target: string | null,
  progress: Record<string, ProgressRow>,
  vocabByHeadword: Map<string, Vocab>,
): number {
  const seen = new Set<string>();
  let n = 0;
  for (const w of s.tok) {
    if (w === target || seen.has(w) || !HAN.test(w)) continue;
    seen.add(w);
    const v = vocabByHeadword.get(w);
    const status = v ? progress[v.id]?.status : undefined;
    if (status !== "learned" && status !== "learning") n++;
  }
  return n;
}

export function rankSentences(
  sentences: Sentence[],
  target: string | null,
  progress: Record<string, ProgressRow>,
  vocabByHeadword: Map<string, Vocab>,
): RankedSentence[] {
  return sentences
    .map((sentence) => ({
      sentence,
      unknown: unknownCount(sentence, target, progress, vocabByHeadword),
    }))
    .sort(
      (a, b) =>
        a.unknown - b.unknown ||
        Number(hasRecording(b.sentence.id)) - Number(hasRecording(a.sentence.id)) ||
        a.sentence.lvl - b.sentence.lvl ||
        a.sentence.zh.length - b.sentence.zh.length,
    );
}
