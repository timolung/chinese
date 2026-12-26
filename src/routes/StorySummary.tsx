// Post-read summary page. With ?part=2, about only the second part of a long
// story: a lesson can stop there. Thin orchestrator: loads the story JSON
// and current progress snapshot, delegates bucket derivation to
// summaryBuckets, and composes the coverage bar, growth sparkline,
// and word lists. Each child concern lives in its own module so
// breakpoints land in the right file.

import { useCallback, useMemo, useState } from "react";
import { Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useProgress } from "../data/useProgress.ts";
import { useVocab } from "../data/useVocab.ts";
import type { Vocab } from "../data/types.ts";
import type { CaptionToken } from "../video/types.ts";
import { WordPopup } from "../word-card/WordPopup.tsx";
import { useCedict } from "../stories/useCedict.ts";
import { onlyPart } from "../stories/rawText.ts";
import { useStory } from "../stories/useStory.ts";
import { LoadFailed } from "../ui/LoadFailed.tsx";
import { getMaxKeyLen } from "../stories/cedictStore.ts";
import { uniqueWordsInStory } from "../stories/useStorySeenCounter.ts";
import {
  countBuckets,
  deriveSummaryWords,
  type SummaryWord,
} from "../stories/summaryBuckets.ts";
import { StoryCoverageBar } from "../stories/StoryCoverageBar.tsx";
import { KnownGrowthSparkline } from "../stories/KnownGrowthSparkline.tsx";
import { LookedUpWords } from "../stories/LookedUpWords.tsx";
import { byTaps } from "../stories/lookups.ts";
import { readingId, readingOf } from "../stories/readingRow.ts";
import { SummaryWordList } from "../stories/SummaryWordList.tsx";

export function StorySummary() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const part = Number(useSearchParams()[0].get("part")); // from 1; 0 = all of it
  const { story, status } = useStory(id);
  const { data: progress } = useProgress();
  const vocab = useVocab();
  const { ready: cedictReady, lookup: cedictLookup } = useCedict();

  const vocabByHeadword = useMemo(() => {
    const m = new Map<string, Vocab>();
    for (const v of vocab) m.set(v.simplified, v);
    return m;
  }, [vocab]);

  const dict = useMemo(() => {
    let maxLen = 1;
    for (const v of vocab)
      if (v.simplified.length > maxLen) maxLen = v.simplified.length;
    const cedictMax = cedictReady ? getMaxKeyLen() : 0;
    if (cedictMax > maxLen) maxLen = cedictMax;
    return {
      has: (w: string) =>
        vocabByHeadword.has(w) || (cedictReady && cedictLookup(w) !== null),
      maxLen,
    };
  }, [vocab, vocabByHeadword, cedictReady, cedictLookup]);

  const toWords = useCallback(
    (surfaces: string[]): SummaryWord[] =>
      deriveSummaryWords({
        surfaces,
        vocabByHeadword,
        progress,
        cedictLookup: (w) => {
          const hit = cedictLookup(w);
          if (!hit) return null;
          return { pinyin: hit.pinyin, english: hit.english };
        },
      }),
    [vocabByHeadword, progress, cedictLookup],
  );

  // Every word tapped, including ones outside HSK.
  const readingRow = progress[readingId(id ?? "")];
  const lookups = useMemo(
    () => readingOf(readingRow).lookups?.words ?? {},
    [readingRow],
  );
  const lookedUp = useMemo(() => toWords(byTaps(lookups)), [toWords, lookups]);

  const words: SummaryWord[] = useMemo(() => {
    if (!story) return [];
    // CEDICT stays in the segmenter dict so multi-char non-HSK words
    // don't get split into HSK single chars, but only HSK (vocab-backed)
    // words are shown in the summary.
    const surfaces = uniqueWordsInStory(part ? onlyPart(story, part - 1) : story, dict).filter((w) =>
      vocabByHeadword.has(w),
    );
    return toWords(surfaces);
  }, [story, part, dict, vocabByHeadword, toWords]);

  const counts = useMemo(() => countBuckets(words), [words]);
  const learningCount = useMemo(
    () => words.filter((w) => w.status === "learning").length,
    [words],
  );

  // Looked-up words have their own section, so leave them out of these.
  const others = words.filter((w) => !lookups[w.surface]);
  // Words are counted as seen once the whole story is read, so after only a part
  // some are still "unknown".
  const newWords = others.filter((w) => w.bucket === "new" || w.bucket === "unknown");
  const familiarWords = others.filter(
    (w) => w.bucket === "familiar" || w.bucket === "known",
  );

  const [popupToken, setPopupToken] = useState<CaptionToken | null>(null);
  const closePopup = useCallback(() => setPopupToken(null), []);
  const onWordTap = useCallback((word: SummaryWord) => {
    const token: CaptionToken = {
      text: word.surface,
      vocab_id: word.vocabId,
      cedict:
        !word.vocabId && (word.pinyin || word.english.length > 0)
          ? { pinyin: word.pinyin, english: word.english }
          : undefined,
    };
    setPopupToken((prev) => (prev && prev.text === token.text ? null : token));
  }, []);

  if (status === "missing") return <Navigate to="/stories" replace />;
  if (status === "failed")
    return <LoadFailed message="Couldn't load this story." />;
  if (!story) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-text-dim">
        Loading summary…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={() => navigate("/stories")}
        className="text-sm text-text-muted transition-colors hover:text-accent"
      >
        ← Back to stories
      </button>

      <header className="space-y-1">
        <h1 className="zh text-2xl font-medium">{story.title_zh}</h1>
        {story.title_en ? (
          <p className="font-display text-sm italic text-text-muted">
            {story.title_en}
          </p>
        ) : null}
        <p className="text-xs text-text-dim">
          {part ? `Part ${part} · ` : ""}
          {words.length} unique words
          {!cedictReady ? " · loading dictionary…" : ""}
        </p>
      </header>

      <section className="space-y-3 rounded-lg border border-border bg-surface p-4">
        <h2 className="text-sm font-medium text-text-muted">
          Growth over time
        </h2>
        <KnownGrowthSparkline progress={progress} />
      </section>

      <section className="space-y-3 rounded-lg border border-border bg-surface p-4">
        <h2 className="text-sm font-medium text-text-muted">
          {part ? "This part's words" : "This story's words"}
        </h2>
        <StoryCoverageBar
          counts={counts}
          learning={learningCount}
          total={words.length}
        />
      </section>

      <LookedUpWords words={lookedUp} lookups={lookups} onTap={onWordTap} />

      <SummaryWordList
        title={`New words (${newWords.length})`}
        words={newWords}
        emptyLabel={lookedUp.length ? "No other new words." : `No new words in this ${part ? "part" : "story"}.`}
        onTap={onWordTap}
      />

      <SummaryWordList
        title={`Familiar words (${familiarWords.length})`}
        words={familiarWords}
        emptyLabel={
          lookedUp.length ? "No other familiar words." : "No familiar words in this story yet."
        }
        onTap={onWordTap}
      />

      <button
        type="button"
        onClick={() => navigate("/stories")}
        className="flex w-full items-center justify-center rounded-lg border border-border bg-surface px-4 py-3 text-sm text-text-muted transition-colors hover:border-accent-border hover:text-accent"
      >
        ← Back to stories
      </button>

      {popupToken ? (
        <>
          <div
            onClick={closePopup}
            className="dim fixed inset-0 z-40 bg-black/40"
          />
          <WordPopup token={popupToken} onClose={closePopup} />
        </>
      ) : null}
    </div>
  );
}
