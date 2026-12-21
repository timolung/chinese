// Tiny event bus so any SpeakButton can trigger the global
// top-of-screen toast without prop drilling.

type Listener = (msg: string) => void;
const listeners = new Set<Listener>();

export function emitSpeechToast(msg: string): void {
  for (const fn of listeners) fn(msg);
}

export function subscribeSpeechToast(fn: Listener): () => void {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}
