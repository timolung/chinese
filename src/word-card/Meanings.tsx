// What a word means, on its card: a line for each meaning, numbered if there are more.

import { WordGlosses } from "../ui/WordGlosses.tsx";
import { useWordMeanings } from "./useWordMeanings.ts";

export function Meanings({ word, english, size = "lg" }: { word: string; english: string[]; size?: "lg" | "md" }) {
  const meanings = useWordMeanings()?.[word];
  if (!meanings) return <WordGlosses english={english} size={size} />;
  return (
    <ol className={`${meanings.length > 1 ? "list-decimal pl-5" : ""} text-text ${size === "lg" ? "space-y-1" : "space-y-0.5 text-sm"}`}>
      {meanings.map((m, i) => (
        <li key={i}>{m.en.join("; ")}</li>
      ))}
    </ol>
  );
}
