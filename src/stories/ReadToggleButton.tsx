// Full-width toggle button rendered at the top of a story. Gray
// outlined circle = unread; filled sage circle = read. Parent decides
// the side effects (mark + navigate, or mark + stay).

type Props = {
  read: boolean;
  onMarkRead: () => void;
  onMarkUnread: () => void;
};

export function ReadToggleButton({ read, onMarkRead, onMarkUnread }: Props) {
  return (
    <button
      type="button"
      onClick={read ? onMarkUnread : onMarkRead}
      aria-pressed={read}
      className={
        "flex w-full items-center gap-3 rounded-lg border px-4 py-3 text-sm transition-colors " +
        (read
          ? "border-accent bg-accent-bg text-accent-fg"
          : "border-border bg-surface text-text-muted hover:border-accent-border hover:text-accent")
      }
    >
      <span
        aria-hidden
        className={
          "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors " +
          (read
            ? "border-accent bg-accent text-accent-fg"
            : "border-border text-text-dim")
        }
      >
        <svg
          viewBox="0 0 16 16"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3.5 8.5l3 3 6-6.5" />
        </svg>
      </span>
      <span className="font-medium">
        {read ? "Mark as unread" : "Mark as read"}
      </span>
    </button>
  );
}
