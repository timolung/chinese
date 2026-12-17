// Top-of-screen dropdown shown when a SpeakButton infers the device
// is muted (three rapid taps with no feedback from the user). Slides
// in, lingers for a few seconds, slides out. User never has to
// dismiss it.

import { useEffect, useState } from "react";
import { subscribeSpeechToast } from "./toast.ts";

const VISIBLE_MS = 3500;

export function SpeechToast() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const unsub = subscribeSpeechToast((m) => {
      setMsg(m);
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => setMsg(null), VISIBLE_MS);
    });
    return () => {
      unsub();
      if (timer) clearTimeout(timer);
    };
  }, []);
  return (
    <div
      aria-live="polite"
      className={
        "pointer-events-none fixed inset-x-0 top-0 z-[70] flex justify-center px-3 pt-3 transition-all duration-300 " +
        (msg
          ? "translate-y-0 opacity-100"
          : "-translate-y-4 opacity-0")
      }
    >
      <div className="rounded-md border border-warn/50 bg-surface/95 px-4 py-2 text-sm text-warn shadow-md backdrop-blur">
        {msg}
      </div>
    </div>
  );
}
