// The Dictionary's filters live in the URL. This keeps a copy on this device,
// used when the page opens without any. Not the search text or the page.

import { useLayoutEffect, useRef } from "react";
import type { SetURLSearchParams } from "react-router-dom";

const KEY = "library.filters.v1";
const SAVED = ["hsk", "status", "starred", "section", "other"];

export function useSavedFilters(sp: URLSearchParams, setSp: SetURLSearchParams): void {
  const opened = useRef(false);
  const filters = new URLSearchParams([...sp].filter(([name]) => SAVED.includes(name))).toString();
  const isBare = sp.toString() === "";

  // Before painting, so the unfiltered list doesn't flash.
  useLayoutEffect(() => {
    const isFirst = !opened.current;
    opened.current = true;
    try {
      const saved = localStorage.getItem(KEY);
      if (isFirst && isBare && saved) setSp(new URLSearchParams(saved), { replace: true });
      else localStorage.setItem(KEY, filters);
    } catch {
      /* not saved */
    }
    // Only when the filters change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);
}
