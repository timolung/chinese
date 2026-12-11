type Props = {
  label: string;
  active: boolean;
  onClick: () => void;
  size?: "sm" | "md";
};

export function Chip({ label, active, onClick, size = "md" }: Props) {
  const base =
    "rounded-full border transition active:scale-95 select-none inline-flex items-center justify-center";
  const sz =
    size === "sm" ? "px-2.5 py-0.5 text-xs" : "px-3 py-1 text-sm";
  const state = active
    ? "border-neutral-200 bg-neutral-100 text-neutral-900"
    : "border-neutral-800 bg-neutral-900 text-neutral-300 hover:border-neutral-700";
  return (
    <button onClick={onClick} className={`${base} ${sz} ${state}`}>
      {label}
    </button>
  );
}
