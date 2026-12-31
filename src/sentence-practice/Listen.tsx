// Hear a sentence, build it from tiles. Its Chinese and English show once it is checked.

import { SentencePlayButton } from "../sentences/SentencePlayButton.tsx";
import type { ExerciseProps } from "./exerciseProps.ts";
import { WordOrder } from "./WordOrder.tsx";

export function Listen(props: ExerciseProps) {
  const { sentence, srcRef = "", onCantListen } = props;
  return (
    <WordOrder
      {...props}
      prompt={(done) => done ? null : ( // the answer has its own sound
        <div className="flex items-center justify-center gap-4">
          <SentencePlayButton sentence={sentence} srcRef={srcRef} autoPlay className="h-20 w-20 rounded-full text-3xl" />
          <SentencePlayButton sentence={sentence} srcRef={srcRef} slow className="h-13 w-13 rounded-full text-sm" />
        </div>
      )}
      below={
        onCantListen ? (
          <button
            onClick={onCantListen}
            className="mx-auto mt-1 block min-h-11 px-3 text-sm text-text-muted underline decoration-border underline-offset-4 hover:text-accent"
          >
            Can’t listen now
          </button>
        ) : null
      }
    />
  );
}
