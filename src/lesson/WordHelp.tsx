// Words a sentence needs that the learner hasn't met yet, shown when
// translating or reading it.

export type HelpWord = { word: string; pinyin: string; gloss: string };

export function WordHelp({ words }: { words: HelpWord[] }) {
  if (words.length === 0) return null;
  return (
    <div className="rounded-lg border border-border bg-surface p-3">
      <p className="text-xs uppercase tracking-wide text-text-dim">
        Words you'll need
      </p>
      <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
        {words.map((w) => (
          <li key={w.word} className="flex items-baseline gap-2">
            <span className="zh text-xl text-text">{w.word}</span>
            <span className="text-sm text-text-muted">{w.pinyin}</span>
            <span className="text-sm text-text-dim">{w.gloss}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
