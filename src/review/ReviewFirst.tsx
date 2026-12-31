// The flashcards due today, over the foot of the Lessons tab and always in sight: they come
// before the lesson, so while it shows, this is the one bright button on the screen.

export function ReviewFirst({ due, onStart }: { due: number; onStart: () => void }) {
  return (
    <>
      <div aria-hidden="true" className="h-24" />
      <div data-review-first className="pointer-events-none fixed inset-x-0 bottom-[var(--bar-h)] z-20 pb-3">
        <div className="mx-auto max-w-md px-3">
          <button type="button" onClick={onStart} data-tap="drop" data-sound="open"
            className="pointer-events-auto flex min-h-19 w-full items-center gap-4 rounded-2xl bg-[var(--stop)] px-4 py-3 text-left text-[var(--on-stop)] shadow-lg">
            <span aria-hidden="true" className="relative mx-1 h-12 w-9 shrink-0">
              <span className="absolute inset-0 rotate-12 rounded-md border-2 border-current opacity-60" />
              <span className="zh absolute inset-0 flex -rotate-6 items-center justify-center rounded-md bg-[var(--on-stop)] text-2xl text-[var(--stop)]">字</span>
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block text-xl font-semibold">Review {due.toLocaleString()} {due === 1 ? "card" : "cards"}</span>
              <span className="mt-0.5 block text-sm">Do this first</span>
            </span>
            <span aria-hidden="true" className="text-3xl leading-none">›</span>
          </button>
        </div>
      </div>
    </>
  );
}
