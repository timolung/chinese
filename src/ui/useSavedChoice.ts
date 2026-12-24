// useState that remembers its value on this device. `isValid` drops a saved
// value that is no longer one of the choices.

import { useState } from "react";

function load<T>(key: string, initial: T, isValid: (value: T) => boolean): T {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null") as T | null;
    return saved !== null && isValid(saved) ? saved : initial;
  } catch {
    return initial;
  }
}

export function useSavedChoice<T>(
  key: string,
  initial: T,
  isValid: (value: T) => boolean,
): [T, (next: T) => void] {
  const [value, setValue] = useState(() => load(key, initial, isValid));
  const choose = (next: T) => {
    setValue(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* not saved */
    }
  };
  return [value, choose];
}
