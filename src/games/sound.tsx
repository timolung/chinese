// The sounds of the games. Each answer gets a sound effect, music plays
// (useGameMusic.ts), and the word can be said: as it appears (look-alikes only, where its sound is part of the
// question), and after right or wrong answers. Saying it is off to begin with.

import { answerSound, countAnswer, playNotes } from "../feedback/answerSound.ts";
import { wakeAudio } from "../feedback/audio.ts";
import { getSoundOn, setSoundOn, useSoundPrefs } from "../settings/useSoundPref.ts";
import { speak } from "../speech/speak.ts";
import { Chip } from "../ui/Chip.tsx";
import { useAnswerIn } from "./answerIn.tsx";
import { earnedNotes, type Earned } from "./earned.ts";
import { lowerMusic } from "./music.ts";

// `questionNext`: a question that is said aloud follows, at once if this was
// right, which would cut the answer off. `ends`: the game is over with this
// answer, and GameEnd plays the sound for that instead. `earned` has its own, too.
export function speakAnswer(
  word: string,
  right: boolean,
  questionNext = false,
  ends = false,
  earned: Earned | null = null,
): void {
  wakeAudio(); // for the music, also with sound effects off
  if (ends || earned) countAnswer(right);
  else answerSound(right);
  if (earned) playNotes(earnedNotes(earned));
  if (earned || (!ends && !right)) lowerMusic();
  if (right && questionNext && getSoundOn("gamesQuestion")) allowSpeakQuestion();
  else if (getSoundOn(right ? "gamesRight" : "gamesWrong")) speak(word);
}

export function speakQuestion(word: string): void {
  if (getSoundOn("gamesQuestion")) speak(word);
}

// Call in the tap before a question appears. An iPhone only lets a page speak
// by itself once it has spoken in a tap, if only nothing.
export const allowSpeakQuestion = () => speakQuestion("");

export function SoundBar() {
  const { effects, gameMusic, gamesQuestion, gamesRight, gamesWrong } = useSoundPrefs();
  const answerIn = useAnswerIn("chinese"); // in English, the sound is a secret
  return (
    <section aria-label="Sound" className="space-y-2">
      <p className="text-xs text-text-dim">Sounds</p>
      <div className="flex flex-wrap gap-2">
        <Chip
          label="Sound effects"
          active={effects}
          onClick={() => setSoundOn("effects", !effects)}
        />
        <Chip
          label="Music"
          active={gameMusic}
          onClick={() => setSoundOn("gameMusic", !gameMusic)}
        />
      </div>
      <p className="pt-2 text-xs text-text-dim">Say the word after</p>
      <div className="flex flex-wrap gap-2">
        <Chip
          label="Right answers"
          active={gamesRight}
          onClick={() => setSoundOn("gamesRight", !gamesRight)}
        />
        <Chip
          label="Wrong answers"
          active={gamesWrong}
          onClick={() => setSoundOn("gamesWrong", !gamesWrong)}
        />
      </div>
      {answerIn === "chinese" ? (
        <>
          <p className="pt-2 text-xs text-text-dim">In Look-alikes</p>
          <Chip
            label="Say each word as it appears"
            active={gamesQuestion}
            onClick={() => setSoundOn("gamesQuestion", !gamesQuestion)}
          />
        </>
      ) : null}
    </section>
  );
}
