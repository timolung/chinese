// Story reader. Fetches data/stories/<id>.json lazily, renders
// paragraphs with each word as a tap target. Tap opens the shared
// WordPopup; tap the same word again (or the backdrop) closes it.
// Known words are dimmed.

import { useCallback, useEffect, useState } from "react";
import { Navigate, useParams, Link } from "react-router-dom";
import { useProgress } from "../data/useProgress.ts";
import type { CaptionToken } from "../video/types.ts";
import { WordPopup } from "../video/WordPopup.tsx";
import type { Story } from "../stories/types.ts";
import { useStoriesRead } from "../stories/useStoriesRead.ts";
import { tokenClass, tokenStateFrom } from "../ui/tokenStyles.ts";
import type { ProgressRow } from "../data/types.ts";

const storyModules = import.meta.glob<{ default: Story }>(
  "../../data/stories/*.json",
);

function pathFor(id: string): string {
  return `../../data/stories/${id}.json`;
}

export function StoryReader() {
  const { id } = useParams<{ id: string }>();
  const { data: progress } = useProgress();
  const { has, markRead, markUnread } = useStoriesRead();
  const [story, setStory] = useState<Story | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [pressedToken, setPressedToken] = useState<CaptionToken | null>(null);

  // Open effect depends on [id], not on map state, so a `markUnread`
  // on the current story does not re-trigger `markRead` here.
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
      markRead(id);
    });
    return () => {
      cancelled = true;
    };
  }, [id, markRead]);

  const closePopup = useCallback(() => setPressedToken(null), []);
  const onTokenTap = useCallback((token: CaptionToken) => {
    setPressedToken((prev) => (prev === token ? null : token));
  }, []);

  if (notFound) return <Navigate to="/stories" replace />;
  if (!story) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-text-dim">
        Loading story…
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between gap-3">
        <Link
          to="/stories"
          className="text-sm text-text-muted transition-colors hover:text-accent"
        >
          ← Stories
        </Link>
        <div className="flex items-baseline gap-3 text-xs text-text-dim">
          {id && has(id) ? (
            <button
              onClick={() => markUnread(id)}
              className="text-text-muted underline decoration-dotted underline-offset-2 transition-colors hover:text-accent"
            >
              Mark unread
            </button>
          ) : null}
          <span>
            HSK {story.hsk_level} · {story.word_count} words
          </span>
        </div>
      </div>

      <header className="space-y-1">
        <h1 className="zh text-3xl font-medium">
          {story.title_tokens && story.title_tokens.length > 0
            ? story.title_tokens.map((t, j) => (
                <TokenSpan
                  key={j}
                  token={t}
                  progress={progress}
                  isActive={pressedToken === t}
                  onTap={() => onTokenTap(t)}
                />
              ))
            : story.title_zh}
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
      </header>

      <article className="space-y-4 rounded-lg border border-border bg-surface p-5 text-2xl leading-relaxed text-text">
        {story.paragraphs.map((para, i) => (
          <p key={i} className="zh">
            {para.tokens.map((t, j) => (
              <TokenSpan
                key={j}
                token={t}
                progress={progress}
                isActive={pressedToken === t}
                onTap={() => onTokenTap(t)}
              />
            ))}
          </p>
        ))}
      </article>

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

type TokenSpanProps = {
  token: CaptionToken;
  progress: Record<string, ProgressRow>;
  isActive: boolean;
  onTap: () => void;
};

function TokenSpan({ token, progress, isActive, onTap }: TokenSpanProps) {
  // Punctuation still renders; just not interactive.
  const isPunct =
    (token as CaptionToken & { kind?: "word" | "punct" }).kind === "punct";
  if (isPunct) return <span className="text-text-dim">{token.text}</span>;
  const state = tokenStateFrom(token, progress, isActive);
  // Every non-punct token is tappable, even if the resulting popup
  // can only say "No dictionary entry." Keeps the tap-target model
  // consistent across the paragraph.
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onTap();
      }}
      className={`touch-manipulation ${tokenClass(state)}`}
    >
      {token.text}
    </button>
  );
}
