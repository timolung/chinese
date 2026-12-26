// Prev, page number and next for a long list, shown above and below it. The
// number can be typed over. Nothing when everything fits on one page.

const BUTTON =
  "rounded-sm border border-border bg-surface px-3 py-1.5 text-text disabled:opacity-40";

export function Pager({
  page,
  totalPages,
  onGo,
}: {
  page: number;
  totalPages: number;
  onGo: (page: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-2 text-sm">
      <button type="button" onClick={() => onGo(page - 1)} disabled={page <= 1} className={BUTTON}>
        ← prev
      </button>
      <span className="text-text-muted">
        page{" "}
        <input
          type="number"
          aria-label="Page"
          min={1}
          max={totalPages}
          value={page}
          onChange={(e) => {
            const n = Number(e.target.value);
            if (!Number.isNaN(n)) onGo(Math.min(totalPages, Math.max(1, n)));
          }}
          className="w-14 rounded-sm border border-border bg-surface px-2 py-0.5 text-center text-text"
        />{" "}
        / {totalPages}
      </span>
      <button
        type="button"
        onClick={() => onGo(page + 1)}
        disabled={page >= totalPages}
        className={BUTTON}
      >
        next →
      </button>
    </nav>
  );
}
