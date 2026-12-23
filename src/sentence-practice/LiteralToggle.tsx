// "Show literal" link that swaps to the word-by-word glosses on tap.

import { useState } from "react";

export function LiteralToggle({ glosses }: { glosses: string[] | null }) {
  const [show, setShow] = useState(false);
  if (!glosses) return null;
  return show ? (
    <button
      type="button"
      onClick={() => setShow(false)}
      className="text-left text-sm text-text-muted"
    >
      <span className="mr-1.5 text-xs uppercase tracking-wide text-text-dim">
        Literal
      </span>
      {glosses.filter(Boolean).join(" · ")}
    </button>
  ) : (
    <button
      type="button"
      onClick={() => setShow(true)}
      className="text-xs text-text-dim underline decoration-dotted underline-offset-4"
    >
      Show literal
    </button>
  );
}
