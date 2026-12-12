import { useEffect, useState } from "react";

const KEY = "feed.mutedPref";
type Pref = "on" | "off" | null;

function read(): Pref {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "on" || v === "off") return v;
    return null;
  } catch {
    return null;
  }
}

// Returns [muted, setMuted, hasUserInteracted]
// hasUserInteracted means the user has explicitly chosen a preference
// (which on iOS also means autoplay-with-sound is now permitted).
export function useAudioPref(): [boolean, (muted: boolean) => void, boolean] {
  const [pref, setPrefState] = useState<Pref>(() => read());

  // Default muted unless user explicitly turned it off.
  const muted = pref !== "off";
  const interacted = pref !== null;

  const setMuted = (m: boolean) => {
    const next: Pref = m ? "on" : "off";
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // ignore
    }
    setPrefState(next);
  };

  // Keep in sync across tabs
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) setPrefState(read());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  return [muted, setMuted, interacted];
}
