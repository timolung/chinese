// One setting: what it is, and its switch.

export function SettingRow({
  title,
  desc,
  on,
  onChange,
}: {
  title: string;
  desc?: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <div className={`flex justify-between gap-4 ${desc ? "items-start" : "items-center"}`}>
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="text-sm text-text">{title}</p>
        {desc ? <p className="text-xs text-text-muted">{desc}</p> : null}
      </div>
      <button
        type="button"
        role="switch"
        data-sound="pick"
        aria-checked={on}
        aria-label={title}
        onClick={() => onChange(!on)}
        className={
          "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-150 " +
          (on ? "border-accent-border bg-accent-bg" : "border-border bg-surface-raised")
        }
      >
        <span
          className={
            "inline-block h-4 w-4 transform rounded-full transition-transform duration-150 " +
            (on ? "translate-x-6 bg-accent" : "translate-x-1 bg-text-muted")
          }
        />
      </button>
    </div>
  );
}
