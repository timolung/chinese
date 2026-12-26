// Rings that spread once from something rare, like a new high score.

import type { ReactNode } from "react";

export function Rings({ children }: { children: ReactNode }) {
  return (
    <span className="relative grid place-items-center">
      {[1, 2, 3].map((n) => (
        <span key={n} aria-hidden="true" className={`ring-out ring-out-${n}`} />
      ))}
      {children}
    </span>
  );
}
