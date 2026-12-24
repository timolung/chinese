// The Apps Script URL this browser syncs with. Hidden until asked for, as it
// is long and rarely needed.

import { useState } from "react";

export function BackendUrl({ url }: { url: string }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="text-xs">
      <button
        type="button"
        aria-expanded={shown}
        onClick={() => setShown(!shown)}
        className="text-text-muted underline hover:text-accent"
      >
        {shown ? "Hide" : "Show"} Apps Script URL
      </button>
      {/* Small enough for two lines on a phone. */}
      {shown ? (
        <p className="mt-1 break-all text-[10px] leading-4 tracking-tighter text-text-muted">{url}</p>
      ) : null}
    </div>
  );
}
