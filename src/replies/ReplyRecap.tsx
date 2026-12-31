// The end of a round: every question with its reply.

import type { Turn } from "./replies.ts";

export function ReplyRecap({
  turns,
  missed,
  onAgain,
  onDone,
}: {
  turns: Turn[]; // first tries only
  missed: Set<string>; // reply ids
  onAgain: () => void;
  onDone: () => void;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">Round done</h1>
        <p className="mt-2 text-sm text-text-muted">
          {turns.length - missed.size} of {turns.length} on the first try
        </p>
      </div>
      <div className="flex gap-2">
        <button
          onClick={onAgain}
          className="min-h-11 rounded-md border border-accent-border bg-accent-bg px-4 text-sm font-medium text-accent-fg"
        >
          New round
        </button>
        <button
          onClick={onDone}
          className="min-h-11 rounded-md border border-border bg-surface px-4 text-sm text-text hover:text-accent"
        >
          Done
        </button>
      </div>
      <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
        {turns.map(({ reply: { q, a } }) => (
          <li key={a.id} className="space-y-1 px-4 py-3">
            <p className="zh text-base text-text-muted">{q.zh}</p>
            <p className="zh text-xl text-text">{a.zh}</p>
            <p className="text-sm text-text-dim">{a.en}</p>
            {missed.has(a.id) ? <p className="text-xs font-medium text-[var(--warn)]">Missed</p> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
