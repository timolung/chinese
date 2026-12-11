import { Link } from "react-router-dom";
import { useVocab } from "../data/useVocab.ts";

export function Home() {
  const vocab = useVocab();
  const count = vocab.length;
  const byLevel = { 1: 0, 2: 0, 3: 0 } as Record<1 | 2 | 3, number>;
  for (const v of vocab) byLevel[v.hsk_level]++;

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-3xl font-semibold tracking-tight">HSK 1–3</h1>
        <p className="mt-2 text-neutral-400">
          Personal flashcard set. {count} words loaded
          {count > 0 ? (
            <>
              {" "}
              — {byLevel[1]} HSK 1, {byLevel[2]} HSK 2, {byLevel[3]} HSK 3.
            </>
          ) : (
            "."
          )}
        </p>
      </section>
      <section className="grid gap-3 sm:grid-cols-2">
        <Link
          to="/review"
          className="rounded-lg border border-neutral-800 bg-neutral-900 p-5 transition hover:border-neutral-700"
        >
          <div className="text-lg font-medium">Start review</div>
          <div className="mt-1 text-sm text-neutral-400">
            Due cards, spaced repetition.
          </div>
        </Link>
        <Link
          to="/library"
          className="rounded-lg border border-neutral-800 bg-neutral-900 p-5 transition hover:border-neutral-700"
        >
          <div className="text-lg font-medium">Browse library</div>
          <div className="mt-1 text-sm text-neutral-400">
            Filter by level, section, star, status.
          </div>
        </Link>
      </section>
    </div>
  );
}
