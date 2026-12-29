// "2 readings": a clay tag beside the pinyin of a word said more than one
// way (地 dì / de), so the other reading under the meanings isn't missed.
// Nothing for a word with one reading.

import { useWordReadings } from "./useWordReadings.ts";

export function ReadingsTag({ word }: { word: string }) {
  const others = useWordReadings()?.[word];
  if (!others?.length) return null;
  return (
    <span className="rounded-sm border border-highlight-border bg-highlight-bg px-1.5 py-0.5 text-xs text-highlight">
      {others.length + 1} readings
    </span>
  );
}
