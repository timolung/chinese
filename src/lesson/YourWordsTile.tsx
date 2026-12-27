// A lesson on words the learner starred, five at a time. Not filled up from the path
// when there are fewer (see nextFive.ts).

import { ModeCard } from "../review/ModeCard.tsx";
import { NEW_BATCH } from "../review/sizeSetting.ts";
import { useNextFive } from "./useNextFive.ts";
import { useStartLesson } from "./useStartLesson.ts";
import { WordsPreview } from "./WordsPreview.tsx";

export function YourWordsTile() {
  const { yours } = useNextFive();
  const start = useStartLesson();
  const words = yours.slice(0, NEW_BATCH);
  const missing = NEW_BATCH - words.length;
  return (
    <ModeCard
      title="Your words"
      hint={
        missing === 0 ? (
          <WordsPreview ids={words} />
        ) : missing === NEW_BATCH ? (
          "Star five words you want to learn, anywhere in the app"
        ) : (
          `Star ${missing} more new ${missing === 1 ? "word" : "words"} to start`
        )
      }
      disabled={missing > 0}
      onClick={() => start(words)}
    />
  );
}
