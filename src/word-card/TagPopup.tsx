// A clay tag beside the pinyin of a word ("2 readings", "3 meanings"). Tapped, it opens a small
// list under it; the next tap anywhere closes it.

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

export function TagPopup({ word, label, children }: { word: string; label: string; children: ReactNode }) {
  const [openFor, setOpenFor] = useState<string | null>(null);
  const open = openFor === word;
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpenFor(open ? null : word);
        }}
        // The ::after makes it 44 px high to the finger.
        className="relative whitespace-nowrap rounded-sm border border-highlight-border bg-highlight-bg px-1.5 py-0.5 text-xs text-highlight after:absolute after:-inset-x-1 after:-inset-y-3"
      >
        {label}
      </button>
      {open ? <Popup onClose={() => setOpenFor(null)}>{children}</Popup> : null}
    </span>
  );
}

const EDGE = 28; // px kept free beside it, inside a sheet's own padding

function Popup({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  // Under the tag, moved left as far as it takes to fit on the screen.
  useLayoutEffect(() => {
    const over = box.current!.getBoundingClientRect().right - (document.documentElement.clientWidth - EDGE);
    if (over > 0) box.current!.style.left = `${-over}px`;
  }, []);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      // The tag closes it by itself.
      if (!box.current?.parentElement?.contains(e.target as Node)) close.current();
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, []);
  return (
    <div
      ref={box}
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      className="absolute left-0 top-full z-20 mt-2 w-max max-w-[min(17rem,calc(100vw-3.5rem))] rounded-md border border-border bg-surface-raised px-3 py-2 text-left text-sm text-text shadow-md"
    >
      {children}
    </div>
  );
}
