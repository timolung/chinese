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

const storyModules = import.meta.glob<{ default: Story }>(
  "../../data/stories/*.json",
);

function pathFor(id: string): string {
  return `../../data/stories/${id}.json`;
}

export function StoryReader() {
  const { id } = useParams<{ id: string }>();
  const { data: progress } = useProgress();
  const { markRead } = useStoriesRead();
  const [story, setStory] = useState<Story | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [pressedToken, setPressedToken] = useState<CaptionToken | null>(null);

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
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-neutral-500">
        Loading story…
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between gap-3">
        <Link to="/stories" className="text-sm text-neutral-400 hover:text-neutral-200">
          ← Stories
        </Link>
        <span className="text-xs text-neutral-500">
          HSK {story.hsk_level} · {story.word_count} words
        </span>
      </div>

      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">{story.title_zh}</h1>
        {story.title_en ? (
          <p className="text-sm text-neutral-400">{story.title_en}</p>
        ) : null}
        <p className="text-xs text-neutral-500">
          From {story.book_title_zh}
          {story.book_title_en ? ` · ${story.book_title_en}` : ""}
        </p>
      </header>

      <article className="space-y-4 rounded-lg border border-neutral-800 bg-neutral-950 p-4 text-lg leading-relaxed">
        {story.paragraphs.map((para, i) => (
          <p key={i} className="zh">
            {para.tokens.map((t, j) => (
              <TokenSpan
                key={j}
                token={t}
                known={
                  !!t.vocab_id && progress[t.vocab_id]?.status === "learned"
                }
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
  known: boolean;
  isActive: boolean;
  onTap: () => void;
};

function TokenSpan({ token, known, isActive, onTap }: TokenSpanProps) {
  // Punctuation still renders; just not interactive.
  const isPunct =
    (token as CaptionToken & { kind?: "word" | "punct" }).kind === "punct";
  if (isPunct) return <span className="text-neutral-500">{token.text}</span>;
  const dict = token.vocab_id || token.cedict;
  if (!dict) {
    // Out-of-vocabulary name or obscure word — render as plain
    // text so the reader can still flow.
    return <span>{token.text}</span>;
  }
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onTap();
      }}
      className={
        "touch-manipulation rounded px-0.5 transition " +
        (isActive
          ? "bg-sky-900/70 text-sky-100"
          : known
            ? "opacity-40 hover:opacity-100 hover:bg-neutral-800"
            : "hover:bg-neutral-800")
      }
    >
      {token.text}
    </button>
  );
}
