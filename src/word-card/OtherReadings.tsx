// "also de: -ly; links a description to the verb after it". Goes under a
// word's meanings; shows nothing for a word with one reading.

import type { WordCardSize } from "../ui/WordHeader.tsx";
import { useWordReadings } from "./useWordReadings.ts";

export function OtherReadings({
  word,
  size = "lg",
}: {
  word: string;
  size?: WordCardSize;
}) {
  const readings = useWordReadings()?.[word];
  if (!readings) return null;
  return (
    <ul className={"space-y-1 text-text-muted " + (size === "lg" ? "" : "text-sm")}>
      {readings.map((r) => (
        <li key={r.pinyin}>
          also{" "}
          <span className="font-display font-medium text-text">{r.pinyin}</span>:{" "}
          {r.english.join("; ")}
        </li>
      ))}
    </ul>
  );
}
