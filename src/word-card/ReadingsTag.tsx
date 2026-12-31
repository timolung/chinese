// "2 readings": a tag beside the pinyin of a word said more than one way (地 dì / de), so the
// other reading under the meanings isn't missed. It lists each reading with one short meaning.
// Nothing for a word with one reading.

import { useVocab } from "../data/useVocab.ts";
import { TagPopup } from "./TagPopup.tsx";
import { useWordReadings } from "./useWordReadings.ts";

export function ReadingsTag({ word }: { word: string }) {
  const others = useWordReadings()?.[word];
  const usual = useVocab().find((v) => v.simplified === word);
  if (!others?.length) return null;
  return (
    <TagPopup word={word} label={`${others.length + 1} readings`}>
      <ul className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-1">
        {(usual ? [usual, ...others] : others).map((r) => (
          <li key={r.pinyin} className="contents">
            <span className="font-pinyin font-medium">{r.pinyin}</span>
            <span className="line-clamp-2 text-text-muted">{r.english[0]}</span>
          </li>
        ))}
      </ul>
    </TagPopup>
  );
}
