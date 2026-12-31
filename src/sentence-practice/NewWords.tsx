// Under the choices of a fill-in: the new words among them, each with all its
// meanings. A tap on a choice picks it, so this is where its card opens.

import type { Vocab } from "../data/types.ts";
import { autoSpeak } from "../speech/autoSpeak.ts";
import { useWordMeanings } from "../word-card/useWordMeanings.ts";
import { shortGloss } from "./HintButton.tsx";

export function NewWords({
  words,
  english, // or only how they are said
  onWordTap,
}: {
  words: Vocab[];
  english: boolean;
  onWordTap?: (word: string) => void;
}) {
  const meanings = useWordMeanings();
  if (words.length === 0) return null;
  const means = (v: Vocab) => {
    const all = meanings?.[v.simplified];
    if (!all) return shortGloss(v);
    return all.length === 1 ? all[0].en[0] : all.map((m, i) => `${i + 1}. ${m.en[0]}`).join("  ");
  };
  return (
    <ul aria-label="New words" className="divide-y divide-border rounded-lg border border-border">
      {words.map((v) => (
        <li key={v.id}>
          <button
            type="button"
            onClick={() => {
              onWordTap?.(v.simplified);
              autoSpeak("sentenceWords", v.simplified);
            }}
            className="flex min-h-11 w-full items-baseline gap-2 px-3 py-2 text-left text-sm"
          >
            <span className="zh shrink-0 text-lg text-text underline decoration-text-dim/50 decoration-dotted underline-offset-[6px]">
              {v.simplified}
            </span>
            <span className="shrink-0 font-pinyin text-text-muted">{v.pinyin}</span>
            {english ? <span className="min-w-0 text-text-muted">{means(v)}</span> : null}
          </button>
        </li>
      ))}
    </ul>
  );
}
