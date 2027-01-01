// Above the question about a grammar point that is new: what it is, and an example.

import type { GrammarIntro } from "./intro.ts";

export function NewGrammar({ text, example }: GrammarIntro) {
  return (
    <section className="space-y-2 rounded-lg border border-highlight-border bg-highlight-bg p-4">
      <h2 className="text-sm font-semibold text-highlight">New grammar</h2>
      <p className="text-base leading-snug text-text">{text}</p>
      {example ? (
        <div className="leading-snug">
          <p className="zh text-xl text-text">{example.zh}</p>
          <p className="text-sm text-text-muted">{example.py}</p>
          <p className="text-sm text-text-muted">{example.en}</p>
        </div>
      ) : null}
    </section>
  );
}
