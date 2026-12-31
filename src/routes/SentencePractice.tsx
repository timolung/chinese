// Review → Sentences tab: practice setup.

import { ReplyTile } from "../replies/ReplyTile.tsx";
import { PracticeSetup } from "../sentence-practice/PracticeSetup.tsx";

export function SentencePractice() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
          Sentence practice
        </h1>
        <p className="mt-1 text-sm text-text-muted">
          Use your words in real sentences. Results don't change your
          flashcard schedule.
        </p>
      </div>
      <ReplyTile />
      <PracticeSetup />
    </div>
  );
}
