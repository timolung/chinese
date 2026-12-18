// Review → Sentences tab: practice setup.

import { ReviewTabs } from "../ui/ReviewTabs.tsx";
import { PracticeSetup } from "../sentence-practice/PracticeSetup.tsx";

export function SentencePractice() {
  return (
    <div className="space-y-6">
      <ReviewTabs />
      <div>
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
          Sentence practice
        </h1>
        <p className="mt-1 text-sm text-text-muted">
          Use your words in real sentences. Misses send words back to
          flashcard review; correct answers don't change the schedule.
        </p>
      </div>
      <PracticeSetup />
    </div>
  );
}
