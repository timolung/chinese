// A short sound for a right or wrong answer, made in the browser, and the
// panda's reaction to it. Call it only when the app itself judges the answer,
// not when the user does.

import { pandaReacts, pandaRests } from "../panda/mood.ts";
import { getSoundOn } from "../settings/useSoundPref.ts";
import { playClick, playNote, withAudio } from "./audio.ts";
import { rightNotes, WRONG_NOTES, type Note } from "./notes.ts";

let inARow = 0;

// With sound effects off, nothing.
export function playNotes(notes: Note[], click = false): void {
  if (!getSoundOn("effects")) return;
  withAudio((c) => {
    if (click) playClick(c);
    for (const note of notes) playNote(c, note);
  });
}

export function answerSound(right: boolean): void {
  playNotes(right ? rightNotes(inARow) : WRONG_NOTES, right);
  countAnswer(right);
}

// All but the sound, for when another one takes its place.
export function countAnswer(right: boolean): void {
  inARow = right ? inARow + 1 : 0;
  pandaReacts(right, inARow);
}

// Call when a game, lesson or practice round is opened or started again.
export function newStreak(): void {
  inARow = 0;
  pandaRests();
}
