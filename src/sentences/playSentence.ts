// Sentence audio: upstream recording via jsDelivr (pinned to the corpus
// build ref), falling back to browser speech synthesis.
//
// Overlap policy ("newest sound wins"):
// - A word starting to speak (app:speak-start) stops the recording.
// - A sentence starting while a word speaks cuts the word and plays
//   immediately. Known limitation: iOS keeps other audio ducked for a
//   moment after speech, so a sentence right after a word can be quiet.
//   Waiting out the duck was tried and dropped: iOS often refuses a
//   play() that isn't directly inside the tap, so the button failed.
//   Boosting during the duck was rejected too (duck length is OS-controlled).

import { speak, type SpeakOpts } from "../speech/speak.ts";
import { hasRecording } from "./recording.ts";
import type { Sentence } from "./types.ts";

const DEDUPE_MS = 600;

let player: HTMLAudioElement | null = null;
let token = 0; // bumps on every start/stop; stale callbacks check it
let lastStart = { id: "", rate: 1, at: 0 };
let endCurrent: (() => void) | null = null;

function getPlayer(): HTMLAudioElement {
  if (!player) {
    player = new Audio();
    player.setAttribute("playsinline", "");
    player.preload = "auto";
  }
  return player;
}

function finish() {
  const end = endCurrent;
  endCurrent = null;
  end?.();
}

if (typeof window !== "undefined") {
  window.addEventListener("app:speak-start", () => {
    token++;
    player?.pause();
    finish();
  });
}

// Stop whatever sentence audio is playing (recording or speech fallback).
export function stopSentence(): void {
  token++;
  player?.pause();
  finish();
  if (typeof window !== "undefined" && "speechSynthesis" in window)
    window.speechSynthesis.cancel();
}

export function audioUrl(srcRef: string, id: string): string {
  return `https://cdn.jsdelivr.net/gh/no7z/hsk-sentences-audio@${srcRef}/dist/audio/${id}.mp3`;
}

// opts.onStart/onEnd fire for either the recording or the speech
// fallback; onEnd also fires when another sound interrupts this one.
export function playSentence(
  s: Sentence,
  srcRef: string,
  opts?: SpeakOpts,
): void {
  const now = Date.now();
  const rate = opts?.rate ?? 1;
  // Ignore a duplicate start of the same sentence (double-fired effects,
  // double taps) so it never reads twice.
  if (lastStart.id === s.id && lastStart.rate === rate && now - lastStart.at < DEDUPE_MS) return;
  lastStart = { id: s.id, rate, at: now };

  finish(); // previous sentence's button stops animating
  const my = ++token;
  endCurrent = () => opts?.onEnd?.();

  const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
  if (synth && (synth.speaking || synth.pending)) synth.cancel();

  const a = getPlayer();
  let fellBack = false;
  const fallback = () => {
    if (fellBack || my !== token) return;
    fellBack = true;
    // Speech fallback: hand onEnd to speak(); don't let our own
    // app:speak-start listener treat it as an interruption.
    endCurrent = null;
    speak(s.zh, opts);
  };

  // Speak inside the tap: trying a missing recording first would lose it on iOS.
  if (!hasRecording(s.id)) {
    a.pause();
    fallback();
    return;
  }

  a.onplaying = () => {
    if (my === token) opts?.onStart?.();
  };
  a.onended = () => {
    if (my === token) finish();
  };
  a.onerror = () => {
    if (my !== token) return;
    fallback();
  };
  a.src = audioUrl(srcRef, s.id);
  a.playbackRate = rate; // a new src sets it back to 1

  // Play right away, inside the user's tap, so iOS allows it.
  a.play().catch((e: unknown) => {
    // AbortError = superseded by a newer start/stop; not a failure.
    if ((e as { name?: string })?.name === "AbortError") return;
    fallback();
  });
}
