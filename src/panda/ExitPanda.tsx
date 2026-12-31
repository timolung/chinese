// The way out of a session with the panda beside it, which reacts to the answers. On a computer it
// is in the header already.

import type { ReactNode } from "react";
import { HeaderPanda } from "./HeaderPanda.tsx";

export function ExitPanda({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-1.5">
      {children}
      <span className="size-7 shrink-0 md:hidden">
        <HeaderPanda />
      </span>
    </div>
  );
}
