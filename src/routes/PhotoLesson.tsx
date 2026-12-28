import { useMemo, useState } from "react";
import { useKnownCharacters } from "../data/knownCharacters.ts";
import { useProgress } from "../data/useProgress.ts";
import { useVocab } from "../data/useVocab.ts";
import { useStartLesson } from "../lesson/useStartLesson.ts";
import { BackLink } from "../ui/BackLink.tsx";
import { photoCoverage, photoDictionary, PHOTO_LIMIT } from "./photoWords.ts";

export function PhotoLesson() {
  const vocab = useVocab();
  const { data } = useProgress();
  const known = useKnownCharacters();
  const start = useStartLesson();
  const [text, setText] = useState("");
  const [chosen, setChosen] = useState<string[]>([]);
  const split = useMemo(() => photoDictionary(vocab), [vocab]);
  const words = useMemo(() => split(text), [split, text]);
  const coverage = photoCoverage(text, known);
  const full = chosen.length === PHOTO_LIMIT;
  return (
    <div className="mx-auto max-w-md space-y-4">
      <BackLink to="/review/lessons/more" label="More lessons" />
      <h1 className="font-display text-3xl font-medium">Lesson from a photo</h1>
      <label className="block text-sm text-text-muted">
        Copy Chinese text with Live Text in Photos and paste it here. The text stays on this device.
        <textarea className="zh mt-2 block w-full rounded-lg border border-border bg-surface p-3 text-lg text-text"
          rows={4} value={text} placeholder="Paste Chinese text" onChange={(e) => {
            setText(e.target.value);
            setChosen([]);
          }} />
      </label>
      {coverage && <p className="text-sm text-accent-fg">You know {coverage.pct}% of the characters.</p>}
      {words.length ? (
        <>
          <p className="text-sm text-text-muted">Choose 1–{PHOTO_LIMIT} words from your vocabulary list.</p>
          <div className="grid gap-2">
            {words.map((v) => {
              const picked = chosen.includes(v.id);
              const status = data[v.id]?.status ?? "new";
              return (
                <button key={v.id} type="button" aria-pressed={picked} disabled={full && !picked}
                  className={`flex min-h-11 items-center gap-3 rounded-lg border px-3 py-2 text-left disabled:opacity-50 ${picked ? "border-accent-border bg-accent-bg" : "border-border bg-surface"}`}
                  onClick={() => setChosen(picked ? chosen.filter((id) => id !== v.id) : [...chosen, v.id])}>
                  <span className="zh text-xl">{v.simplified}</span>
                  <span className="min-w-0 flex-1 text-sm text-text-muted">{v.pinyin} · {v.english[0]}</span>
                  <span className="text-xs capitalize">{picked ? "Selected" : status}</span>
                </button>
              );
            })}
          </div>
          <div className="sticky bottom-0 bg-surface py-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
            <button className="min-h-11 w-full rounded-lg border border-accent-border bg-accent-bg px-3 text-accent-fg disabled:opacity-50"
              disabled={!chosen.length} onClick={() => start(words.map((v) => v.id).filter((id) => chosen.includes(id)))} data-tap="drop">
              Start lesson · {chosen.length} of {PHOTO_LIMIT} selected
            </button>
          </div>
        </>
      ) : text.trim() && <p className="text-sm text-text-muted">No matching vocabulary. Try another passage in simplified Chinese.</p>}
    </div>
  );
}
