// Scroll to the top whenever the route path changes via a link, nav tab,
// or navigate(). Back/forward (POP) keeps the browser's own position so
// returning to a list doesn't lose your place. Query-string-only changes
// (e.g. Library filters) don't scroll.

import { useLayoutEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

export function ScrollToTop() {
  const { pathname } = useLocation();
  const navType = useNavigationType();
  useLayoutEffect(() => {
    if (navType !== "POP") window.scrollTo(0, 0);
  }, [pathname, navType]);
  return null;
}
