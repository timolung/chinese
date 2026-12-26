// Games page: choose which words every game uses.

import { Chip } from "../ui/Chip.tsx";
import { NO_FILTER, type GameFilter } from "./filter.ts";

const STATUSES = [
  ["learned", "Known"],
  ["learning", "Learning"],
] as const;
const LEVELS = [1, 2, 3, 4, 5, 6, 7];

const toggle = <T,>(items: T[], item: T): T[] =>
  items.includes(item) ? items.filter((i) => i !== item) : [...items, item];

export function FilterBar({
  filter,
  count,
  onChange,
}: {
  filter: GameFilter;
  count: number;
  onChange: (filter: GameFilter) => void;
}) {
  const { statuses, starred, levels } = filter;
  const any = statuses.length > 0 || starred || levels.length > 0;
  return (
    <section aria-label="Words to use" className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {STATUSES.map(([key, label]) => (
          <Chip
            key={key}
            label={label}
            active={statuses.includes(key)}
            onClick={() => onChange({ ...filter, statuses: toggle(statuses, key) })}
          />
        ))}
        <Chip
          label="Starred"
          active={starred}
          onClick={() => onChange({ ...filter, starred: !starred })}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-text-dim">HSK</span>
        {LEVELS.map((n) => (
          <Chip
            key={n}
            label={n === 7 ? "7+" : String(n)}
            active={levels.includes(n)}
            onClick={() => onChange({ ...filter, levels: toggle(levels, n) })}
          />
        ))}
      </div>
      <p aria-live="polite" className="text-sm text-text-muted">
        <span className="font-medium text-text">{count.toLocaleString()}</span>{" "}
        {count === 1 ? "word" : "words"} in the pool
        {any ? (
          <>
            {" · "}
            <button
              type="button"
              onClick={() => onChange(NO_FILTER)}
              className="text-accent underline"
            >
              clear filters
            </button>
          </>
        ) : (
          " (everything you've studied)"
        )}
      </p>
    </section>
  );
}
