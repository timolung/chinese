// Uncontrolled search input with a debounced emit. The browser owns
// the value, so keystrokes never cross the React render cycle — no
// state update, no re-render, no reconciliation. React only touches
// the DOM when the external `value` changes to something we didn't
// emit (e.g. clear filters). Debounce is driven by the native input
// event, not React state.

import { useEffect, useRef } from "react";

type Props = {
  value: string;
  onChange: (q: string) => void;
  delayMs?: number;
  placeholder?: string;
  className?: string;
};

export function SearchInput({
  value,
  onChange,
  delayMs = 150,
  placeholder,
  className,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<number | null>(null);
  // The last value we emitted upward. A parent prop update equal to
  // this means "we round-tripped" and should NOT overwrite the DOM —
  // otherwise typing while the debounce flushes would clobber keys
  // added after the flush was scheduled.
  const lastEmittedRef = useRef(value);
  // Latest onChange, captured so the timer callback always calls the
  // current closure without re-scheduling when the parent re-renders.
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!inputRef.current) return;
    if (value === lastEmittedRef.current) return;
    // External reset (clear filters, back nav, etc.). Pull into DOM
    // and drop any pending debounce so a stale value doesn't fire.
    inputRef.current.value = value;
    lastEmittedRef.current = value;
    if (timerRef.current != null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, [value]);

  useEffect(() => {
    return () => {
      if (timerRef.current != null) window.clearTimeout(timerRef.current);
    };
  }, []);

  function handleInput() {
    if (timerRef.current != null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      const v = inputRef.current?.value ?? "";
      if (v === lastEmittedRef.current) return;
      lastEmittedRef.current = v;
      onChangeRef.current(v);
    }, delayMs);
  }

  return (
    <input
      ref={inputRef}
      type="search"
      defaultValue={value}
      onInput={handleInput}
      placeholder={placeholder}
      // iOS Safari zooms in on focus for inputs under 16px.
      style={{ fontSize: 16 }}
      className={className}
    />
  );
}
