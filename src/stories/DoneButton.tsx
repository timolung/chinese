// Ends the story part of a lesson, on whichever part of the story is open.

export function DoneButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full touch-manipulation rounded-lg border border-accent-border bg-accent-bg px-4 py-3 text-sm font-medium text-accent-fg"
    >
      Done
    </button>
  );
}
