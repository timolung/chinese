// Are you sure? Staying is the main button.

import type { ReactNode } from "react";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "./BottomBar.tsx";
import { BottomSheet } from "./BottomSheet.tsx";

export function ConfirmSheet({ label, yes, no = "Cancel", busy = false, onYes, onNo, children }: {
  label: string;
  yes: string;
  no?: string;
  busy?: boolean;
  onYes: () => void;
  onNo: () => void;
  children: ReactNode;
}) {
  return (
    <BottomSheet label={label} raised onClose={busy ? undefined : onNo}>
      <div className="space-y-4">
        <h1 className="font-display text-xl font-medium">Are you sure?</h1>
        <div className="space-y-2 text-sm text-text-muted">{children}</div>
        <div className="flex gap-2">
          <button type="button" onClick={onYes} disabled={busy} className={`${SECONDARY_BUTTON} disabled:opacity-60`}>{yes}</button>
          <button type="button" onClick={onNo} disabled={busy} className={`${PRIMARY_BUTTON} disabled:opacity-60`}>{no}</button>
        </div>
      </div>
    </BottomSheet>
  );
}
