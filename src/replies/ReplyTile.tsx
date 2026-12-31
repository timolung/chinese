// Opens a round of replies, on the Sentences page.

import { Link } from "react-router-dom";
import { readable } from "./replies.ts";
import { useKnown } from "./useKnown.ts";
import { useReplies } from "./useReplies.ts";

export function ReplyTile() {
  const known = useKnown();
  const replies = useReplies();
  const n = replies ? readable(replies, known).length : 0;
  const text = (
    <>
      <span className="block text-sm font-medium text-text">Replies</span>
      <span className="block text-xs text-text-dim">
        {!replies ? "Loading…" : n ? `Read a question, build the answer. ${n} with your words.` : "Learn a few more words to open these."}
      </span>
    </>
  );
  const cls = "block w-full rounded-lg border border-border bg-surface px-4 py-3 text-left";
  if (!n) return <div className={cls}>{text}</div>;
  return (
    <Link
      to="/review/sentences/replies/session"
      data-tap="drop"
      className={cls + " transition-colors hover:border-accent-border"}
    >
      {text}
    </Link>
  );
}
