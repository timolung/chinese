import { vocabById } from "../data/useVocab.ts";
import { lessonTheme } from "../lesson/themes.ts";
import { WordResults } from "../lesson/WordResults.tsx";
import { townAt } from "../town/route.ts";
import { BackLink } from "../ui/BackLink.tsx";
import type { TownLesson } from "./townLessons.ts";

const states = { knew: "Knew before", done: "Complete", going: "In progress", next: "Next lesson", todo: "To come" };

export function TownWords({ n, lessons }: { n: number; lessons: TownLesson[] }) {
  const { zh, py } = townAt(n);
  const sorted = lessons.map((b, i) => ({ b, i })).sort((a, b) =>
    Number(a.b.stage === 4) - Number(b.b.stage === 4),
  );
  return (
    <div className="space-y-5">
      <BackLink to="/review/lessons" label="Lessons" />
      <h1 className="font-display text-3xl"><span className="zh">{zh}</span> {py}</h1>
      {sorted.map(({ b, i }) => (
        <section key={i} className="space-y-2">
          <h2 className="text-sm font-medium">
            {i + 1} · {lessonTheme(b.words, vocabById()).label} · {states[b.state]}
          </h2>
          <WordResults words={b.words.map((id) => ({ id, misses: null, aside: false }))} vocabById={vocabById()} />
        </section>
      ))}
    </div>
  );
}
