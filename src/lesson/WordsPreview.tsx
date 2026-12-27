// The words a lesson will have, on the tile that starts it.

import { vocabById } from "../data/useVocab.ts";

export function WordsPreview({ ids }: { ids: string[] }) {
  return (
    <span className="zh flex flex-wrap gap-x-3 text-base">
      {ids.map((id) => (
        <span key={id}>{vocabById().get(id)?.simplified}</span>
      ))}
    </span>
  );
}
