// Something didn't load or broke. Reloading also picks up a new deploy.

export function LoadFailed({ message }: { message: string }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 p-4 text-sm text-text-muted">
      <p>{message}</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="rounded-md border border-accent-border bg-accent-bg px-4 py-2 font-medium text-accent-fg"
      >
        Reload
      </button>
    </div>
  );
}
