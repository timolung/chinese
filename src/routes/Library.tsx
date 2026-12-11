import { Link } from "react-router-dom";
import { useVocab } from "../data/useVocab.ts";

export function Library() {
  const vocab = useVocab();

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Library</h1>
      <p className="text-sm text-neutral-400">
        {vocab.length} words. Filters and virtualization come next.
      </p>
      <ul className="divide-y divide-neutral-900 rounded-lg border border-neutral-800">
        {vocab.slice(0, 50).map((v) => (
          <li key={v.id}>
            <Link
              to={`/word/${v.id}`}
              className="flex items-baseline justify-between px-4 py-3 hover:bg-neutral-900"
            >
              <div className="flex items-baseline gap-3">
                <span className="zh text-xl">{v.simplified}</span>
                <span className="text-sm text-neutral-400">{v.pinyin}</span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <span className="text-neutral-300">
                  {v.english[0]}
                </span>
                <span className="rounded bg-neutral-800 px-2 py-0.5 text-xs text-neutral-400">
                  HSK {v.hsk_level}
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
      {vocab.length > 50 && (
        <p className="text-xs text-neutral-500">
          Showing first 50 of {vocab.length}.
        </p>
      )}
    </div>
  );
}
