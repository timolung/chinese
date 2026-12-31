import { expect, it } from "vitest";
import { grade, nextWord, startNextPart, startRun } from "./engine.ts";
import { askedBack, askedGrammar, extraDue, meaningHad, showBack } from "./extras.ts";
import { addCard, addReview, cardDue, reviewDue } from "./mixedReview.ts";

// A whole lesson: how many other questions it has, and where the extras come.
function play(withExtras: boolean) {
  let run = startRun([..."abcde"]);
  const at: string[] = [];
  let mixed = 0;
  while (nextWord(run) || (run.part ?? 0) < 2) {
    if (!nextWord(run)) run = startNextPart(run);
    const due = withExtras && extraDue(run);
    if (due) at.push(`${due} ${run.part ?? 0}`);
    if (due || cardDue(run) || reviewDue(run)) mixed++;
    run =
      due === "back"
        ? showBack(run, { id: "花", meaning: "to spend", shown: "s1" })
        : due === "askBack"
          ? askedBack(run, "s", true)
          : due === "grammar"
            ? askedGrammar(run, "s2", true)
            : cardDue(run)
              ? addCard(run, `c${mixed}`, "correct")
              : reviewDue(run)
                ? addReview(run, `r${mixed}`, "correct")
                : grade(run, { outcome: "correct" }, () => true);
  }
  return { at, mixed, run };
}

it("each comes once: the word in part 1, the questions after it", () => {
  const { at, run } = play(true);
  expect(at.map((x) => x.split(" ")[0])).toEqual(["back", "askBack", "grammar", "askBack"]);
  expect(at[0]).toBe("back 0");
  expect([at[1], at[3]]).toEqual(["askBack 1", "askBack 2"]);
  expect(meaningHad(run)?.meaning).toBe("to spend");
  expect(run.cards!.length + run.reviews!.length).toBeLessThanOrEqual(play(false).mixed + 1);
});
