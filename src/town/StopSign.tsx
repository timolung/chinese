// A stop sign on a pole with the paw that holds it, for the panda by the lesson to do now.
// 停 is stop. Fills its parent.

import { FUR, INK } from "../panda/shape.ts";

export function StopSign() {
  return (
    <svg viewBox="0 0 30 52" aria-hidden="true" className="block h-full w-full overflow-visible">
      <path d="M15 24V52" stroke={FUR} strokeWidth="5" strokeLinecap="round" />
      <path d="M15 24V52" stroke="var(--trim)" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M9 1.5H21L29 9.5V20.5L21 28.5H9L1 20.5V9.5Z" fill="var(--stop)" stroke="var(--on-stop)" strokeWidth="2" strokeLinejoin="round" />
      <text x="15" y="20.5" textAnchor="middle" fontSize="15" fontWeight="700" className="zh" fill="var(--on-stop)">停</text>
      <ellipse cx="14" cy="41" rx="6" ry="4.6" fill={INK} stroke={FUR} strokeWidth="1.6" />
    </svg>
  );
}
