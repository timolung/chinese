import { useMemo, useState } from "react";
import { useVocab } from "../data/useVocab.ts";
import { autoSpeak } from "../speech/autoSpeak.ts";
import { segmentSentence } from "../sentences/segments.ts";
import sentencesJson from "../../data/sentences.json";
import { SentencePlayButton } from "../sentences/SentencePlayButton.tsx";
import { useSentenceCorpus } from "../sentences/useSentenceCorpus.ts";

type SentenceEntry = {
  sentence_id: string;
  zh: string;
  pinyin: string;
  en: string;
  audio: string | null;
  hsk_level: number;
};

const sentences = sentencesJson as Record<string, SentenceEntry>;

export function ExamplePanel({
  wordId,
  onTokenTap,
}: {
  wordId: string;
  // Tap a word in the sentence (same as the sentence list). Optional:
  // without it the sentence is plain text.
  onTokenTap?: (word: string) => void;
}) {
  const s = sentences[wordId];
  const vocab = useVocab();
  const headwords = useMemo(
    () => new Set(vocab.map((v) => v.simplified)),
    [vocab],
  );
  const target = vocab.find((v) => v.id === wordId)?.simplified ?? null;
  const [show, setShow] = useState<"zh" | "zh-pinyin" | "all">("zh");
  // Recording comes from the sentence corpus (same id); the button shows
  // once the corpus has loaded. Sentences without a recording fall back
  // to speech synthesis inside playSentence.
  const corpus = useSentenceCorpus();

  if (!s) {
    return (
      <div className="rounded-lg border border-border bg-surface p-4 text-sm text-text-dim">
        (example pending)
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="text-xs uppercase tracking-wide text-text-dim">
          Example sentence (HSK {s.hsk_level})
        </div>
        <div className="flex items-center gap-1 text-xs">
          {corpus ? (
            <SentencePlayButton
              sentence={
                corpus.byId.get(s.sentence_id) ?? {
                  id: s.sentence_id,
                  zh: s.zh,
                  py: s.pinyin,
                  en: s.en,
                  lvl: s.hsk_level,
                  tok: [],
                  g: [],
                }
              }
              srcRef={corpus.srcRef}
              className="mr-1 h-7 w-7 rounded-full text-sm"
            />
          ) : null}
          <ToggleBtn
            active={show === "zh"}
            onClick={() => setShow("zh")}
            label="zh"
          />
          <ToggleBtn
            active={show === "zh-pinyin"}
            onClick={() => setShow("zh-pinyin")}
            label="+pinyin"
          />
          <ToggleBtn
            active={show === "all"}
            onClick={() => setShow("all")}
            label="all"
          />
        </div>
      </div>
      <p className="zh text-xl leading-relaxed text-text">
        {(() => {
          const full = corpus?.byId.get(s.sentence_id);
          if (!full || !onTokenTap) return s.zh;
          return segmentSentence(full).map((seg, i) =>
            seg.kind === "token" && headwords.has(seg.text) ? (
              <button
                key={i}
                type="button"
                data-tap="tint"
                onClick={(e) => {
                  e.stopPropagation();
                  onTokenTap(seg.text);
                  autoSpeak("sentenceWords", seg.text);
                }}
                className={
                  "rounded-sm transition-colors hover:bg-surface-raised " +
                  (seg.text === target
                    ? "text-accent underline underline-offset-4"
                    : "underline decoration-text-dim/50 decoration-dotted underline-offset-[6px]")
                }
              >
                {seg.text}
              </button>
            ) : (
              <span key={i}>{seg.text}</span>
            ),
          );
        })()}
      </p>
      {show !== "zh" ? (
        <p className="mt-2 text-sm text-text-muted">{s.pinyin}</p>
      ) : null}
      {show === "all" ? (
        <p className="mt-2 text-sm text-text-dim">{s.en}</p>
      ) : null}
    </div>
  );
}

function ToggleBtn({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={
        "rounded-sm px-2 py-0.5 transition-colors " +
        (active ? "bg-accent-bg text-accent-fg" : "text-text-dim")
      }
    >
      {label}
    </button>
  );
}
