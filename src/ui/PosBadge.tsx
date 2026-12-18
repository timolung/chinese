import { useEffect, useState } from "react";

const POS_LABELS: Record<string, string> = {
  n: "noun",
  v: "verb",
  adj: "adjective",
  adv: "adverb",
  pron: "pronoun",
  num: "numeral",
  m: "measure word",
  prep: "preposition",
  conj: "conjunction",
  part: "particle",
  det: "determiner",
  idiom: "idiom",
  abbr: "abbreviation",
  excl: "exclamation",
  onom: "onomatopoeia",
  pref: "prefix",
  suff: "suffix",
};

const AUTO_CLOSE_MS = 1800;

export function PosBadge({ pos }: { pos: string }) {
  const [open, setOpen] = useState(false);
  const label = POS_LABELS[pos] ?? pos;

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => setOpen(false), AUTO_CLOSE_MS);
    // Defer attaching the outside-click listener so the badge's own
    // triggering click doesn't immediately dismiss the tooltip.
    const raf = requestAnimationFrame(() => {
      document.addEventListener("click", handleOutside, true);
    });
    function handleOutside() {
      setOpen(false);
    }
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      document.removeEventListener("click", handleOutside, true);
    };
  }, [open]);

  return (
    <span className="relative inline-block">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        className="rounded-sm bg-surface-raised px-1.5 py-0.5 text-xs text-text-muted transition-colors hover:text-text"
      >
        {pos}
      </button>
      {open ? (
        <span className="pointer-events-none absolute left-full top-1/2 z-10 ml-1.5 -translate-y-1/2 whitespace-nowrap rounded-sm border border-border bg-surface-raised px-2 py-1 text-xs text-text shadow-md">
          {label}
        </span>
      ) : null}
    </span>
  );
}
