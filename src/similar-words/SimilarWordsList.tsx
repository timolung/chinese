// Every set a word is in: each word with its note and a real sentence. The
// other words are tappable.

import { useVocab } from "../data/useVocab.ts";
import { useSimilarWords, type SimilarWord } from "./useSimilarWords.ts";

type Props = { word: string; onWordTap: (word: string) => void };

export function SimilarWordsList({ word, onWordTap }: Props) {
  return useSimilarWords(word).map((set, i) => (
    <ul
      key={i}
      className={
        "divide-y divide-border/50 text-sm" +
        (i > 0 ? " border-t-2 border-border" : "")
      }
    >
      {set.map((item) => (
        <Row
          key={item.w}
          item={item}
          current={item.w === word}
          onWordTap={onWordTap}
        />
      ))}
    </ul>
  ));
}

function Row({
  item: { w, use, zh, en },
  current,
  onWordTap,
}: {
  item: SimilarWord;
  current: boolean;
  onWordTap: (word: string) => void;
}) {
  const pinyin = useVocab().find((v) => v.simplified === w)?.pinyin;
  const name = (
    <>
      <span className="zh text-lg">{w}</span>{" "}
      <span className="text-xs text-text-dim">{pinyin}</span>
    </>
  );
  return (
    <li className="space-y-1 py-2.5">
      {current ? (
        <p className="text-accent">{name}</p>
      ) : (
        <button
          type="button"
          onClick={() => onWordTap(w)}
          data-tap="tint"
          className="text-text underline decoration-text-dim/50 decoration-dotted underline-offset-[6px] transition-colors hover:text-accent"
        >
          {name}
        </button>
      )}
      <p className="text-text-muted">{use}</p>
      {zh ? (
        <p>
          <span className="zh text-base text-text">
            {zh.split(w).map((part, i) => (
              <span key={i}>
                {i > 0 ? <span className="text-accent">{w}</span> : null}
                {part}
              </span>
            ))}
          </span>{" "}
          <span className="text-xs text-text-dim">{en}</span>
        </p>
      ) : null}
    </li>
  );
}
