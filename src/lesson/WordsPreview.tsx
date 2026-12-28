// The words a lesson will have, on the tile that starts it.

import { lessonTheme } from "./themes.ts";
import { vocabById } from "../data/useVocab.ts";

export function WordsPreview({ ids }: { ids: string[] }) {
  return (
    <span className="zh flex flex-wrap gap-x-3 text-base">
      <span className="w-full text-sm">{lessonTheme(ids, vocabById()).label}</span>
      {ids.map((id) => (
        <span key={id}>{vocabById().get(id)?.simplified}</span>
      ))}
    </span>
  );
}
