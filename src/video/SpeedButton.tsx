import { useSpeedPref } from "./useSpeedPref.ts";

type Props = { className?: string };

export function SpeedButton({ className = "" }: Props) {
  const [speed, , cycle] = useSpeedPref();
  return (
    <button
      onClick={cycle}
      aria-label={`Playback speed ${speed}x — tap to change`}
      className={
        "flex h-11 min-w-[3.5rem] items-center justify-center rounded-full border border-neutral-700 bg-neutral-900/80 px-3 text-sm font-semibold tabular-nums text-neutral-100 backdrop-blur " +
        className
      }
    >
      {speed}×
    </button>
  );
}
