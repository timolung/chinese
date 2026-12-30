// Start over from nothing, at the end of the Profile page.

import { useState } from "react";
import { ConfirmSheet } from "../ui/ConfirmSheet.tsx";
import { resetProgress } from "./startOver.ts";

type State = "" | "asking" | "busy" | "failed" | "done";

export function ResetProgress() {
  const [state, setState] = useState<State>("");
  const reset = async () => {
    setState("busy");
    setState((await resetProgress()) ? "done" : "failed");
  };
  const busy = state === "busy";
  return (
    <section className="space-y-2">
      <button type="button" onClick={() => setState("asking")} aria-haspopup="dialog"
        className="min-h-11 rounded-md border border-border px-4 py-2 text-sm text-text hover:border-accent-border hover:text-accent">
        Reset progress
      </button>
      {state === "done" ? <p role="status" className="text-sm text-text-muted">Your progress has been reset.</p> : null}
      {state && state !== "done" ? (
        <ConfirmSheet label="Reset progress" yes={busy ? "Resetting…" : "Reset everything"} no="Keep my progress" busy={busy}
          onYes={() => void reset()} onNo={() => setState("")}>
          <p>
            This will reset all your progress: learned and starred words, lessons, stories, streaks and game records.
            You can't undo it here.
          </p>
          <p>Your username and settings stay.</p>
          {state === "failed" ? (
            <p role="alert" className="text-highlight">Couldn't reach your sheet, so nothing was reset. Try again when you're online.</p>
          ) : null}
        </ConfirmSheet>
      ) : null}
    </section>
  );
}
