// How a test before a jump went, and what to do now.

import type { ReactNode } from "react";
import type { Vocab } from "../data/types.ts";
import { BottomBar, PRIMARY_BUTTON, SECONDARY_BUTTON } from "../ui/BottomBar.tsx";
import { meaningOf } from "./choices.ts";

export type Choice = { label: string; act: () => void };

export function JumpResult({ title, children, missed = [], note, main, side }: {
  title: string;
  children: ReactNode;
  missed?: Vocab[];
  note?: string; // above the missed words
  main: Choice;
  side: Choice;
}) {
  return (
    <div className="space-y-6 pt-4">
      <div>
        <h1 className="font-display text-3xl font-medium tracking-tight">{title}</h1>
        <p className="mt-2 text-text-muted">{children}</p>
      </div>
      {missed.length ? (
        <div className="space-y-2">
          <p className="text-sm text-text-muted">{note}</p>
          <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
            {missed.map((v) => (
              <li key={v.id} className="flex items-baseline gap-3 px-4 py-2.5">
                <span className="zh text-xl text-text">{v.simplified}</span>
                <span className="text-sm text-text-muted">{v.pinyin}</span>
                <span className="ml-auto text-right text-sm text-text-muted">{meaningOf(v)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <BottomBar>
        <button type="button" onClick={side.act} className={SECONDARY_BUTTON}>{side.label}</button>
        <button type="button" onClick={main.act} className={PRIMARY_BUTTON}>{main.label}</button>
      </BottomBar>
    </div>
  );
}
