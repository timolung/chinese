// EXPERIMENT: try to make TTS audible with the iOS silent switch on.
//
// 1. navigator.audioSession.type = "playback" (WebKit, iOS 16.4+) asks
//    iOS to treat the page as a media player, which ignores the
//    ringer switch.
// 2. Play a tiny silent WAV through an <audio> element on the first
//    tap, which also moves the page's audio session to playback.
//
// Undo: delete this file and the `unlockSilentSwitch()` call (plus
// its import) in speak.ts.

let done = false;

export function unlockSilentSwitch(): void {
  if (done) return;
  done = true;

  const nav = navigator as Navigator & {
    audioSession?: { type: string };
  };
  try {
    if (nav.audioSession) nav.audioSession.type = "playback";
  } catch {
    // unsupported — ignore
  }

  try {
    const audio = new Audio(silentWavDataUri());
    audio.setAttribute("playsinline", "");
    void audio.play().catch(() => {});
  } catch {
    // ignore
  }
}

// 0.1s of 8kHz mono 8-bit silence, built in code so no asset is needed.
function silentWavDataUri(): string {
  const samples = 800;
  const buf = new Uint8Array(44 + samples);
  const view = new DataView(buf.buffer);
  const str = (off: number, s: string) =>
    [...s].forEach((c, i) => view.setUint8(off + i, c.charCodeAt(0)));
  str(0, "RIFF");
  view.setUint32(4, 36 + samples, true);
  str(8, "WAVE");
  str(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, 8000, true);
  view.setUint32(28, 8000, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  str(36, "data");
  view.setUint32(40, samples, true);
  buf.fill(128, 44); // 8-bit PCM silence is the midpoint
  let bin = "";
  for (const b of buf) bin += String.fromCharCode(b);
  return "data:audio/wav;base64," + btoa(bin);
}
