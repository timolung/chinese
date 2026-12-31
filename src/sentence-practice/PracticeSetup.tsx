// Pick a word deck and exercise type, then start a sentence session.

import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import sectionsJson from "../../data/sections.json";
import { SENTENCE_SIZES, useSentenceSize } from "../review/sizeSetting.ts";
import { SizeChips } from "../review/SizeChips.tsx";
import { LevelPicker } from "../ui/LevelPicker.tsx";
import { useSavedChoice } from "../ui/useSavedChoice.ts";
import { buildDeck, deckWordIds } from "./deck.ts";
import { usePracticeSession } from "./store.ts";
import { useBuildCtx } from "./useBuildCtx.ts";
import type { DeckMode, TypeChoice } from "./types.ts";

const sections = (sectionsJson as { sections: string[] }).sections;

type DeckKey = "due" | "learning" | "learned" | "starred" | "all";

const DECKS: Array<[DeckKey, string]> = [
  ["learning", "Learning"],
  ["due", "Due"],
  ["learned", "Learned"],
  ["starred", "Starred"],
  ["all", "All"],
];

const modeFor = (key: DeckKey): DeckMode => ({ kind: key === "starred" ? "starred-all" : key });

const TYPES: Array<{ key: TypeChoice; label: string; hint: string }> = [
  { key: "mix", label: "Mix", hint: "by how well you know each word" },
  { key: "fill", label: "Fill-in", hint: "pick the missing word" },
  { key: "order", label: "Word order", hint: "build the sentence, skip decoys" },
  { key: "listen", label: "Listen", hint: "build the sentence you hear" },
  { key: "translate", label: "Translate", hint: "type the Chinese" },
];

const pill = (on: boolean) =>
  "rounded-full border px-3 py-1 text-sm transition-colors " +
  (on
    ? "border-accent-border bg-accent-bg text-accent-fg"
    : "border-border text-text-muted hover:text-accent");

export function PracticeSetup() {
  const navigate = useNavigate();
  const ctx = useBuildCtx();
  const { size, setSize } = useSentenceSize();
  const start = usePracticeSession((s) => s.start);
  const [deckKey, setDeckKey] = useSavedChoice<DeckKey>(
    "sentences.deck.v1",
    "learning",
    (k) => DECKS.some(([key]) => key === k),
  );
  // "" is every section.
  const [section, setSection] = useSavedChoice("sentences.section.v1", "", (s) => sections.includes(s));
  const [type, setType] = useSavedChoice<TypeChoice>("sentences.type.v1", "mix", (t) =>
    TYPES.some(({ key }) => key === t),
  );

  const [levels, setLevels] = useSavedChoice<number[]>(
    "sentences.hsk.v1",
    [],
    (l) => Array.isArray(l) && l.every((n) => Number.isInteger(n) && n >= 1 && n <= 7),
  );

  const available = useMemo(
    () => (ctx ? deckWordIds(ctx, modeFor(deckKey), type, { section, levels }).length : 0),
    [ctx, deckKey, type, section, levels],
  );

  function go() {
    if (!ctx) return;
    const deck = { mode: modeFor(deckKey), type, filter: { section, levels } };
    const items = buildDeck(ctx, deck, size);
    if (items.length === 0) return;
    start(deck, items);
    navigate("/review/sentences/session");
  }

  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <h2 className="text-sm font-medium uppercase tracking-wide text-text-dim">
          Words
        </h2>
        <div className="flex flex-wrap gap-2">
          {DECKS.map(([k, label]) => (
            <button
              key={k}
              aria-current={deckKey === k}
              className={pill(deckKey === k)}
              onClick={() => setDeckKey(k)}
            >
              {label}
            </button>
          ))}
          <select
            aria-label="Section"
            value={section}
            onChange={(e) => setSection(e.target.value)}
            className={pill(section !== "")}
          >
            <option value="">All sections</option>
            {sections.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-3 py-1">
          <span className="text-xs uppercase tracking-wide text-text-dim">HSK</span>
          <div className="max-w-xs flex-1">
            <LevelPicker levels={levels} onChange={setLevels} />
          </div>
        </div>
        <p className="text-xs text-text-dim">
          {ctx ? `${available} words with sentences` : "Loading sentences…"}
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-medium uppercase tracking-wide text-text-dim">
          Exercise
        </h2>
        <div className="grid grid-cols-2 gap-2">
          {TYPES.map((t) => (
            <button
              key={t.key}
              onClick={() => setType(t.key)}
              aria-current={type === t.key}
              className={
                "rounded-lg border px-3 py-2 text-left transition-colors " +
                (t.key === "mix" ? "col-span-2 " : "") +
                (type === t.key
                  ? "border-accent-border bg-accent-bg"
                  : "border-border bg-surface hover:border-accent-border")
              }
            >
              <div className="text-sm font-medium text-text">{t.label}</div>
              <div className={`text-xs ${type === t.key ? "text-accent-soft" : "text-text-dim"}`}>
                {t.hint}
              </div>
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-medium uppercase tracking-wide text-text-dim">
          Session size
        </h2>
        <SizeChips options={SENTENCE_SIZES} value={size} onChange={setSize} label="" />
      </section>

      <button
        onClick={go}
        disabled={!ctx || available === 0}
        className="w-full rounded-md border border-accent-border bg-accent-bg px-4 py-3 text-sm font-medium text-accent-fg transition disabled:opacity-40"
      >
        {ctx && available === 0 ? "No words with sentences in this deck" : "Start"}
      </button>
    </div>
  );
}
