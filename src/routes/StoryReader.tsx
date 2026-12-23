// Story reader. Fetches data/stories/<id>.json lazily, derives raw
// text from the story (either `paragraphs_raw` if the story was
// authored dynamically, or by joining pre-tokenized tokens for
// legacy stories), segments client-side against vocab + CEDICT, and
// resolves gloss/vocab metadata at render time.
//
// "At render time" is the point of this architecture: when a new
// HSK word is added to vocab.json later, every existing story that
// contains that word picks up the richer card automatically — no
// need to re-run an import pipeline over every story file.

import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate, useParams, Link } from "react-router-dom";
import { batchProgress, updateProgress, useProgress } from "../data/useProgress.ts";
import { useVocab } from "../data/useVocab.ts";
import type { CaptionToken } from "../video/types.ts";
import { WordPopup } from "../word-card/WordPopup.tsx";
import type { Story } from "../stories/types.ts";
import { useStoriesRead } from "../stories/useStoriesRead.ts";
import { ReadToggleButton } from "../stories/ReadToggleButton.tsx";
import { PartNav } from "../stories/PartNav.tsx";
import { toParts } from "../stories/storyParts.ts";
import { useStoryPart } from "../stories/useStoryPart.ts";
import { useStoryCoverage } from "../coverage/useStoryCoverage.ts";
import { useCedict } from "../stories/useCedict.ts";
import { getMaxKeyLen } from "../stories/cedictStore.ts";
import { segment, type RawToken } from "../stories/segmenter.ts";
import {
  incrementCountersForStory,
  uniqueWordsInStory,
} from "../stories/useStorySeenCounter.ts";
import {
  StoryLine,
  StoryParagraph,
  type DisplayToken,
} from "../stories/StoryText.tsx";
import { PlayerBar } from "../story-audio/PlayerBar.tsx";
import { usePartsPlayer } from "../story-audio/usePartsPlayer.ts";
import { SpeakerIcon } from "../speech/SpeakButton.tsx";
import { autoSpeak } from "../speech/autoSpeak.ts";
import type { Vocab } from "../data/types.ts";

const storyModules = import.meta.glob<{ default: Story }>(
  "../../data/stories/*.json",
);

function pathFor(id: string): string {
  return `../../data/stories/${id}.json`;
}

// Legacy stories bake tokens; new stories ship raw strings. Either
// way we need a flat string per paragraph for the segmenter.
function rawTitle(story: Story): string {
  if (story.title_raw) return story.title_raw;
  if (story.title_tokens)
    return story.title_tokens.map((t) => t.text).join("");
  return story.title_zh;
}

function rawParagraphs(story: Story): string[] {
  if (story.paragraphs_raw) return story.paragraphs_raw;
  if (story.paragraphs)
    return story.paragraphs.map((p) => p.tokens.map((t) => t.text).join(""));
  return [];
}

export function StoryReader() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: progress } = useProgress();
  const vocab = useVocab();
  const { has, markRead, markUnread } = useStoriesRead();
  const { scoreOf } = useStoryCoverage();
  const { ready: cedictReady, lookup: cedictLookup } = useCedict();
  const [story, setStory] = useState<Story | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [pressedToken, setPressedToken] = useState<CaptionToken | null>(null);
  const isRead = id ? has(id) : false;

  useEffect(() => {
    if (!id) return;
    const loader = storyModules[pathFor(id)];
    if (!loader) {
      setNotFound(true);
      return;
    }
    let cancelled = false;
    loader().then((mod) => {
      if (cancelled) return;
      setStory(mod.default);
    });
    return () => {
      cancelled = true;
    };
  }, [id]);

  // Vocab headword → entry lookup. Built once per vocab update so
  // paragraph-token rendering is O(1) per token.
  const vocabByHeadword = useMemo(() => {
    const m = new Map<string, Vocab>();
    for (const v of vocab) m.set(v.simplified, v);
    return m;
  }, [vocab]);

  // Segmenter dictionary: union of vocab headwords and (once loaded)
  // CEDICT keys. Changing this re-segments paragraphs on next memo.
  const dict = useMemo(() => {
    let maxLen = 1;
    for (const v of vocab) if (v.simplified.length > maxLen) maxLen = v.simplified.length;
    const cedictMax = cedictReady ? getMaxKeyLen() : 0;
    if (cedictMax > maxLen) maxLen = cedictMax;
    return {
      has: (w: string) =>
        vocabByHeadword.has(w) || (cedictReady && cedictLookup(w) !== null),
      maxLen,
    };
  }, [vocab, vocabByHeadword, cedictReady, cedictLookup]);

  // Raw text, segmented. Memoized so resolved tokens below have
  // stable identities across renders, which the pressedToken ===
  // check relies on.
  function resolve(raw: RawToken): DisplayToken {
    if (raw.kind === "punct") {
      return { text: raw.text, vocab_id: null, kind: "punct" };
    }
    const v = vocabByHeadword.get(raw.text);
    const cedict = v ? undefined : (cedictLookup(raw.text) ?? undefined);
    return {
      text: raw.text,
      vocab_id: v ? v.id : null,
      cedict,
      kind: "word",
    };
  }

  const titleTokens: DisplayToken[] = useMemo(
    () => (story ? segment(rawTitle(story), dict).map(resolve) : []),
    // `dict` folds in vocab + cedict identity; re-memo covers token
    // resolution too since resolve closes over the same inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [story, dict],
  );
  const parts = useMemo(() => toParts(story ? rawParagraphs(story) : []), [story]);
  const { part, goTo } = useStoryPart(id ?? "", parts.length);
  const paragraphs = parts[part];
  const paragraphTokens: DisplayToken[][] = useMemo(
    () => paragraphs.map((p) => segment(p, dict).map(resolve)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [paragraphs, dict],
  );

  const { player, follow, turnTo } = usePartsPlayer(paragraphs, { part, count: parts.length, goTo });
  const { reading, pause, playFrom } = player;

  const closePopup = useCallback(() => setPressedToken(null), []);
  const onTokenTap = useCallback((token: CaptionToken) => {
    pause();
    setPressedToken((prev) => (prev === token ? null : token));
    autoSpeak("stories", token.text);
  }, [pause]);
  const onPlayFrom = useCallback(
    (paragraph: number) => {
      follow();
      playFrom(paragraph);
    },
    [follow, playFrom],
  );

  if (notFound) return <Navigate to="/stories" replace />;
  const score = id ? scoreOf(id) : null;
  if (!story) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-text-dim">
        Loading story…
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/stories"
          className="text-sm text-text-muted transition-colors hover:text-accent"
        >
          ← Stories
        </Link>
        <span className="text-xs text-text-dim">
          HSK {story.hsk_level === 7 ? "7+" : story.hsk_level} · {story.word_count} words
          {!cedictReady ? " · loading dictionary…" : ""}
        </span>
      </div>

      <header className="space-y-1">
        <h1 className="zh text-3xl font-medium">
          <StoryLine
            tokens={titleTokens}
            progress={progress}
            pressed={pressedToken}
            onTap={onTokenTap}
          />
        </h1>
        {story.title_en ? (
          <p className="font-display text-sm italic text-text-muted">
            {story.title_en}
          </p>
        ) : null}
        <p className="text-xs text-text-dim">
          From {story.book_title_zh}
          {story.book_title_en ? ` · ${story.book_title_en}` : ""}
        </p>
        {score ? (
          <p className="text-xs text-text-dim">
            {score.pct}% readable
            {score.unknown > 0
              ? ` · ${score.unknown} new character${score.unknown === 1 ? "" : "s"}`
              : ""}
          </p>
        ) : null}
        {player.available && !player.state.open ? (
          <button
            type="button"
            onClick={() => onPlayFrom(0)}
            className="mt-2 inline-flex touch-manipulation items-center gap-2 rounded-md border border-border bg-surface px-4 py-2 text-sm text-text transition-colors hover:border-accent-border hover:text-accent"
          >
            <SpeakerIcon /> Listen
          </button>
        ) : null}
      </header>

      <PartNav part={part} count={parts.length} goTo={turnTo} />

      <PlayerBar player={player} onMove={follow} />

      <article className="space-y-4 rounded-lg border border-border bg-surface p-5 text-2xl leading-relaxed text-text">
        {paragraphTokens.map((tokens, i) => (
          <StoryParagraph
            key={`${part}-${i}`}
            index={i}
            tokens={tokens}
            progress={progress}
            // Only the tapped paragraph re-renders.
            pressed={pressedToken && tokens.includes(pressedToken as DisplayToken) ? pressedToken : null}
            onTap={onTokenTap}
            reading={reading?.paragraph === i ? reading : null}
            onPlayFrom={player.available ? onPlayFrom : undefined}
          />
        ))}
      </article>

      <PartNav part={part} count={parts.length} goTo={turnTo} />

      {isRead || part === parts.length - 1 ? (
        <ReadToggleButton
          read={isRead}
          onMarkRead={() => {
            if (!id || !story) return;
            // Check before markRead writes the row: an existing synced row
            // means another device already counted this story's words.
            const readBeforeElsewhere = !!progress[`story:${id}`];
            markRead(id);
            const words = uniqueWordsInStory(story, dict);
            batchProgress(() =>
              incrementCountersForStory({
                storyId: id,
                words,
                vocabByHeadword,
                update: updateProgress,
                readBeforeElsewhere,
              }),
            );
            navigate(`/stories/${id}/summary`);
          }}
          onMarkUnread={() => {
            if (!id) return;
            markUnread(id);
          }}
        />
      ) : null}

      {pressedToken ? (
        <>
          <div
            onClick={closePopup}
            className="fixed inset-0 z-40 bg-black/40"
          />
          <WordPopup token={pressedToken} onClose={closePopup} />
        </>
      ) : null}
    </div>
  );
}
