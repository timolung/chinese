// Settings section: dark, light, or as this device is set.

import { setTheme, useTheme, type Theme } from "../theme/theme.ts";
import { Chip } from "../ui/Chip.tsx";

const LOOKS: Array<[Theme, string]> = [
  ["dark", "Dark"],
  ["light", "Light"],
  ["auto", "Auto"],
];

export function ThemeSetting() {
  const theme = useTheme();
  return (
    <section className="flex items-center justify-between gap-4 rounded-lg border border-border bg-surface px-4 py-3">
      <h2 className="text-sm text-text">Look</h2>
      <div className="flex shrink-0 gap-2">
        {LOOKS.map(([key, label]) => (
          <Chip key={key} label={label} active={theme === key} onClick={() => setTheme(key)} />
        ))}
      </div>
    </section>
  );
}
