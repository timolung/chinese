// Streak icons: spark (1–9 days), small flame (10–29), big flame (30+).

type Props = { className?: string };

export function SparkIcon({ className = "h-5 w-5" }: Props) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12 2.5l1.9 6.1 6.1 1.9-6.1 1.9L12 18.5l-1.9-6.1L4 10.5l6.1-1.9z"
        className="fill-amber-300"
      />
      <circle cx="19" cy="4.5" r="1.3" className="fill-amber-200" />
      <circle cx="5" cy="18.5" r="1" className="fill-amber-200" />
    </svg>
  );
}

export function FlameIcon({ className = "h-5 w-5", big = false }: Props & { big?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12 2c.6 3.2 2.7 4.9 4.3 6.8C17.9 10.7 19 12.6 19 15a7 7 0 0 1-14 0c0-2.4 1.2-4.3 2.4-5.6.3 1.6 1.1 2.7 2.2 3.2C9.3 8.6 10.4 4.9 12 2z"
        className={big ? "fill-orange-500" : "fill-orange-400"}
      />
      <path
        d="M12 11.5c.4 1.7 1.6 2.6 2.3 3.6.5.7.7 1.3.7 2a3 3 0 0 1-6 0c0-1.3.7-2.3 1.4-3 .2.8.6 1.3 1.1 1.5-.2-1.6.1-3 .5-4.1z"
        className={big ? "fill-yellow-300" : "fill-amber-200"}
      />
    </svg>
  );
}

// Icon for a streak length (0 is shown as day 1).
export function StreakIcon({ days, className }: { days: number; className?: string }) {
  if (days >= 30) return <FlameIcon big className={className ?? "h-7 w-7"} />;
  if (days >= 10) return <FlameIcon className={className ?? "h-5 w-5"} />;
  return <SparkIcon className={className ?? "h-5 w-5"} />;
}
