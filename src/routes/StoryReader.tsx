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
import { StoryQuestionsLink } from "./StoryQuestionsLink.tsx";

import { useCallback, useMemo, useState } from "react";
import { Navigate, useNavigate, useParams, Link } from "react-router-dom";
import { useEnrichment } from "../data/useEnrichment.ts";
import { useProgress } from "../data/useProgress.ts";
import { useVocab } from "../data/useVocab.ts";
import type { CaptionToken } from "../video/types.ts";
import { WordPopup } from "../word-card/WordPopup.tsx";
import { useLessonStory } from "../lesson/useLessonStory.ts";
import { DoneButton } from "../stories/DoneButton.tsx";
import { rawParagraphs, rawTitle } from "../stories/rawText.ts";
import { useStarted } from "../stories/useStarted.ts";
import { LEAVE, useLeaveGuard } from "../ui/leaveGuard.ts";
import { useLookups } from "../stories/useLookups.ts";
import { useStoriesRead } from "../stories/useStoriesRead.ts";
import { ReadToggleButton } from "../stories/ReadToggleButton.tsx";
import { PartNav } from "../stories/PartNav.tsx";
import { toParts } from "../stories/storyParts.ts";
import { useStoryPart } from "../stories/useStoryPart.ts";
import { useStory } from "../stories/useStory.ts";
import { LoadFailed } from "../ui/LoadFailed.tsx";
import { useStoryCoverage } from "../coverage/useStoryCoverage.ts";
import { useCedict } from "../stories/useCedict.ts";
import { getMaxKeyLen } from "../stories/cedictStore.ts";
import { segment, type RawToken } from "../stories/segmenter.ts";
import { countStoryWords } from "../stories/countStoryWords.ts";
import {
  StoryLine,
  StoryParagraph,
  type DisplayToken,
} from "../stories/StoryText.tsx";
import { EnglishPopup } from "../story-english/EnglishPopup.tsx";
import { useStoryEnglish } from "../story-english/useStoryEnglish.ts";
import { PlayerBar } from "../story-audio/PlayerBar.tsx";
import { usePartsPlayer } from "../story-audio/usePartsPlayer.ts";
import { SpeakerIcon } from "../speech/SpeakButton.tsx";
import { SettingsButton } from "../settings/SettingsButton.tsx";
import { autoSpeak } from "../speech/autoSpeak.ts";
import type { Vocab } from "../data/types.ts";

export function StoryReader() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: progress } = useProgress();
  const vocab = useVocab();
  const { has, markRead, markUnread } = useStoriesRead();
  const { scoreOf } = useStoryCoverage();
  const { ready: cedictReady, lookup: cedictLookup } = useCedict();
  const { story, status } = useStory(id);
  useEnrichment(); // loads it now: a word card that gets it later grows, and its buttons move
  const [pressedToken, setPressedToken] = useState<CaptionToken | null>(null);
  const english = useStoryEnglish(id);
  const [inEnglish, setInEnglish] = useState<string | null>(null); // paragraph
  const isRead = id ? has(id) : false;
  const inLesson = useLessonStory()?.storyId === id;
  const started = useStarted(id);
  useLeaveGuard(
    started && !isRead ? "You haven't marked this story as read, and will lose your spot on the page." : null,
  );
  const { record: recordLookup, finish: finishLookups } = useLookups(id ?? "", isRead);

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
  const { part, save: savePart, goTo } = useStoryPart(id ?? "", parts.length);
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
    recordLookup(token.text);
  }, [pause, recordLookup]);
  const onPlayFrom = useCallback(
    (paragraph: number) => {
      follow();
      playFrom(paragraph);
    },
    [follow, playFrom],
  );

  const onEnglish = useCallback(
    (paragraph: number) => {
      pause();
      setInEnglish(paragraphs[paragraph]);
    },
    [pause, paragraphs],
  );

  if (status === "missing") return <Navigate to="/stories" replace />;
  if (status === "failed")
    return <LoadFailed message="Couldn't load this story." />;
  const score = id ? scoreOf(id) : null;
  if (!id || !story) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-text-dim">
        Loading story…
      </div>
    );
  }

  const lastPart = part === parts.length - 1;
  const finishStory = () => {
    // Check before markRead writes the row: an existing one means
    // this story's words were already counted, here or elsewhere.
    const readBefore = !!progress[`story:${id}`];
    finishLookups();
    markRead(id);
    if (!readBefore) void countStoryWords(story, vocabByHeadword);
    navigate(`/stories/${id}/summary`, { state: LEAVE });
  };
  // A lesson asks for one part only: the next one waits for another day.
  const finishPart = () => {
    savePart(part + 1);
    navigate(`/stories/${id}/summary?part=${part + 1}`, { state: LEAVE });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/stories"
          state={LEAVE}
          className="-my-3 inline-flex min-h-11 items-center text-sm text-text-muted transition-colors hover:text-accent"
        >
          ← Stories
        </Link>
        <div className="flex items-center gap-2 text-xs text-text-dim">
          <span>
            HSK {story.hsk_level === 7 ? "7+" : story.hsk_level} ·{" "}
            {cedictReady ? `${story.word_count} words` : "loading dictionary…"}
          </span>
          <SettingsButton place="story" />
        </div>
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
        {/* Its line is there before it is: text that moves makes a tap miss. */}
        <p className="min-h-4 text-xs text-text-dim">
          {score ? `${score.pct}% readable` : null}
          {score && score.unknown > 0
            ? ` · ${score.unknown} new character${score.unknown === 1 ? "" : "s"}`
            : null}
        </p>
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
            onEnglish={english[paragraphs[i]] ? onEnglish : undefined}
          />
        ))}
      </article>

      <PartNav part={part} count={parts.length} goTo={turnTo} />

      {inLesson ? (
        <DoneButton onClick={lastPart ? finishStory : finishPart} />
      ) : isRead || lastPart ? (
        <ReadToggleButton
          read={isRead}
          onMarkRead={finishStory}
          onMarkUnread={() => markUnread(id)}
        />
      ) : null}
      {isRead ? <StoryQuestionsLink id={id} /> : null}

      {pressedToken ? (
        <WordPopup token={pressedToken} onClose={closePopup} />
      ) : null}
      {inEnglish ? (
        <EnglishPopup
          chinese={inEnglish}
          english={english[inEnglish]}
          onClose={() => setInEnglish(null)}
        />
      ) : null}
    </div>
  );
}
