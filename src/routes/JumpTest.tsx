// The test before skipping ahead: to a lesson on the road, or without one, to the level it finds.
// Passing marks every lesson before as done and its words as learned, except the ones missed.

import { useState, type ReactNode } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import type { Vocab } from "../data/types.ts";
import { flushProgressNow, useProgress } from "../data/useProgress.ts";
import { useVocab, vocabById, wordId } from "../data/useVocab.ts";
import { jumpOver } from "../lesson/jump.ts";
import { wordIdsOf } from "../lesson/lessonRows.ts";
import { LivesLeft } from "../games/LivesLeft.tsx";
import { useLessons } from "../lesson/lessons.ts";
import { useLessonRuns } from "../lesson/runStore.ts";
import { useStartLesson } from "../lesson/useStartLesson.ts";
import { ExitPanda } from "../panda/ExitPanda.tsx";
import { shuffled } from "../placement/choices.ts";
import { jumpPassed, jumpQuestions, livesAfter } from "../placement/jumpTest.ts";
import { JumpResult } from "../placement/JumpResult.tsx";
import { levelStep, PER_LEVEL, TOP } from "../placement/levelTest.ts";
import { spread } from "../placement/spread.ts";
import { WordQuestion } from "../placement/WordQuestion.tsx";
import { learnOrder } from "../review/queries.ts";
import { BackLink } from "../ui/BackLink.tsx";
import { LESSONS_PATH } from "../ui/lessonNavigation.ts";
import { lessonRoad, lessonsBefore, lessonsBelow, type RoadLesson } from "./lessonRoad.ts";

type Answer = { word: Vocab; right: boolean };

export function JumpTest() {
  const { lessonId } = useParams();
  const [round, setRound] = useState(0);
  const again = () => setRound((n) => n + 1);
  return lessonId ? <ToLesson key={`${lessonId} ${round}`} id={lessonId} onAgain={again} /> : <ToLevel key={round} onAgain={again} />;
}

// The road as it was when the test began: passing changes it.
function useRoadBefore() {
  const vocab = useVocab();
  const { data: progress } = useProgress();
  const lessons = useLessons();
  const { runs } = useLessonRuns();
  const [before] = useState(() => ({ vocab, progress, ...lessonRoad(vocab, progress, lessons, runs) }));
  return before;
}

function useBack() {
  const navigate = useNavigate();
  return () => navigate(LESSONS_PATH, { replace: true });
}

const missedIn = (answers: Answer[]) => answers.filter((a) => !a.right).map((a) => a.word);

function jump(lessons: RoadLesson[], answers: Answer[]) {
  const words = (l: RoadLesson) => l.words.map(wordId);
  jumpOver(lessons.map((l) => ({ id: l.id, words: words(l) })), missedIn(answers).map((v) => v.id));
  useLessonRuns.getState().setAside();
  void flushProgressNow();
}

function Page({ aside, done, children }: { aside: ReactNode; done: number; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-md">
      <div className="flex items-center justify-between text-sm text-text-muted">
        <ExitPanda><BackLink to={LESSONS_PATH} label="Exit" historyLabel="Exit" /></ExitPanda>
        {aside}
      </div>
      <div className="mt-1 h-1 overflow-hidden rounded-full bg-border">
        <div className="h-full rounded-full bg-accent" style={{ width: `${done * 100}%` }} />
      </div>
      {children}
    </div>
  );
}

function ToLesson({ id, onAgain }: { id: string; onAgain: () => void }) {
  const { vocab, road } = useRoadBefore();
  const back = useBack();
  const start = useStartLesson();
  const [skipped] = useState(() => lessonsBefore(road, id, vocabById()));
  const [asked] = useState(() => {
    const words = skipped.flatMap((l) => l.words).flatMap((w) => vocabById().get(w) ?? []);
    return spread(words, jumpQuestions(words.length));
  });
  const [answers, setAnswers] = useState<Answer[]>([]);
  const resultOf = (all: Answer[]) => jumpPassed(all.map((a) => a.right), asked.length);
  if (!asked.length) return <Navigate to={LESSONS_PATH} replace />; // no longer ahead

  const passed = resultOf(answers);
  if (passed !== null) {
    const one = skipped.length === 1;
    const begin = () => start(wordIdsOf(id));
    return passed ? (
      <JumpResult title="You passed" missed={missedIn(answers)} note="You missed these, so they come up soon:"
        main={{ label: "Start lesson", act: begin }} side={{ label: "Back to lessons", act: back }}>
        {one ? "The lesson" : `The ${skipped.length} lessons`} before this one {one ? "is" : "are"} done, and the
        words count as learned.
      </JumpResult>
    ) : (
      <JumpResult title="Not yet" missed={missedIn(answers)} note="You missed:"
        main={{ label: "Try again", act: onAgain }} side={{ label: "Do just this lesson", act: begin }}>
        You ran out of lives, so you can't jump here yet. Try again with other words, or do just this lesson now.
      </JumpResult>
    );
  }
  const word = asked[answers.length];
  return (
    <Page aside={<LivesLeft left={livesAfter(answers.map((a) => a.right))} />} done={answers.length / asked.length}>
      <WordQuestion key={word.id} word={word} vocab={vocab} onAnswer={(right) => {
        const all = [...answers, { word, right }];
        setAnswers(all);
        if (resultOf(all)) jump(skipped, all);
      }} />
    </Page>
  );
}

function ToLevel({ onAgain }: { onAgain: () => void }) {
  const { vocab, progress, road } = useRoadBefore();
  const back = useBack();
  // Where the learner is: the level of the first lesson to come.
  const [lowest] = useState(() => {
    const first = road.find((l) => !l.lesson && !l.part)?.words[0];
    return vocabById().get(first ?? "")?.hsk_level ?? TOP;
  });
  const [words] = useState(() => {
    const order = learnOrder(vocab);
    return Array.from({ length: TOP }, (_, i) =>
      shuffled(spread(order.filter((v) => v.hsk_level === i + 1), PER_LEVEL)));
  });
  const [answers, setAnswers] = useState<Answer[]>([]);
  const step = levelStep(answers.map((a) => a.right), lowest);

  if ("start" in step) {
    const level = `HSK ${step.start === TOP ? "7+" : step.start}`;
    const skipped = lessonsBelow(step.start, vocab, progress, road, vocabById());
    if (!skipped.length)
      return (
        <JumpResult title="You're in the right place"
          main={{ label: "Back to lessons", act: back }} side={{ label: "Try again", act: onAgain }}>
          {level} fits what you know, so just go on with your next lesson.
        </JumpResult>
      );
    const below = answers.filter((a) => a.word.hsk_level < step.start);
    const count = skipped.flatMap((l) => l.words).length - missedIn(below).length;
    return (
      <JumpResult title={`You can start at ${level}`} missed={missedIn(below)} note="You missed these, so they come up first:"
        main={{ label: `Jump to ${level}`, act: () => { jump(skipped, below); back(); } }}
        side={{ label: "Stay where I am", act: back }}>
        The {count.toLocaleString()} words before it will count as learned, and their lessons as done. A word you
        miss later comes back.
      </JumpResult>
    );
  }
  const word = words[step.level - 1][step.nth];
  return (
    <Page aside="About 2 minutes" done={Math.min(0.95, answers.length / 25)}>
      <WordQuestion key={word.id} word={word} vocab={vocab} onAnswer={(right) => setAnswers([...answers, { word, right }])} />
    </Page>
  );
}
