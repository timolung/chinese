import { useState } from "react";
import sentencesJson from "../../data/sentences.json";

type SentenceEntry = {
  sentence_id: string;
  zh: string;
  pinyin: string;
  en: string;
  audio: string | null;
  hsk_level: number;
};

const sentences = sentencesJson as Record<string, SentenceEntry>;

export function ExamplePanel({ wordId }: { wordId: string }) {
  const s = sentences[wordId];
  const [show, setShow] = useState<"zh" | "zh-pinyin" | "all">("zh");

  if (!s) {
    return (
      <div className="rounded-lg border border-neutral-800 bg-neutral-900 p-4 text-sm text-neutral-500">
        (example pending)
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-neutral-800 bg-neutral-900 p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="text-xs uppercase tracking-wide text-neutral-500">
          Example sentence (HSK {s.hsk_level})
        </div>
        <div className="flex gap-1 text-xs">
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
      <p className="zh text-xl">{s.zh}</p>
      {show !== "zh" ? (
        <p className="mt-2 text-sm text-neutral-300">{s.pinyin}</p>
      ) : null}
      {show === "all" ? (
        <p className="mt-2 text-sm text-neutral-400">{s.en}</p>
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
        "rounded px-2 py-0.5 " +
        (active
          ? "bg-neutral-700 text-neutral-100"
          : "text-neutral-500 hover:text-neutral-300")
      }
    >
      {label}
    </button>
  );
}
