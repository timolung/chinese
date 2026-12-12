import { useEffect, useState } from "react";

const KEY = "video.playbackRate";
export const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5] as const;
export type Speed = (typeof SPEED_OPTIONS)[number];
const DEFAULT: Speed = 0.75;

function read(): Speed {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT;
    const n = Number(raw);
    return (SPEED_OPTIONS as readonly number[]).includes(n)
      ? (n as Speed)
      : DEFAULT;
  } catch {
    return DEFAULT;
  }
}

const subs = new Set<() => void>();
let shared: Speed | null = null;

export function useSpeedPref(): [Speed, (s: Speed) => void, () => void] {
  const [, forceRender] = useState(0);

  useEffect(() => {
    if (shared === null) shared = read();
    const sub = () => forceRender((n) => n + 1);
    subs.add(sub);
    return () => {
      subs.delete(sub);
    };
  }, []);

  const value = shared ?? read();

  const setSpeed = (s: Speed) => {
    shared = s;
    try {
      localStorage.setItem(KEY, String(s));
    } catch {
      // ignore
    }
    for (const fn of subs) fn();
  };

  const cycle = () => {
    const i = SPEED_OPTIONS.indexOf(value);
    const next = SPEED_OPTIONS[(i + 1) % SPEED_OPTIONS.length];
    setSpeed(next);
  };

  return [value, setSpeed, cycle];
}
