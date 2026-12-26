// A short sound for a right or wrong answer, made in the browser. Call it only
// when the app itself judges the answer, not when the user does.

import { getSoundOn } from "../settings/useSoundPref.ts";
import { playClick, playNote, withAudio } from "./audio.ts";
import { rightNotes, WRONG_NOTES, type Note } from "./notes.ts";

let inARow = 0;

function play(notes: Note[], click = false): void {
  if (!getSoundOn("effects")) return;
  withAudio((c) => {
    if (click) playClick(c);
    for (const note of notes) playNote(c, note);
  });
}

export function answerSound(right: boolean): void {
  play(right ? rightNotes(inARow) : WRONG_NOTES, right);
  inARow = right ? inARow + 1 : 0;
}

// Call when a game, lesson or practice round is opened or started again.
export function newStreak(): void {
  inARow = 0;
}

// Call in a tap when the next sound may come without one: an iPhone only lets
// sound start in a tap.
export const readyAnswerSound = () => play([]);
