// A route around pages that lets each new one fade in. Opacity only: a transform
// here would make the bars fixed to the bottom of a page jump.

import { useLayoutEffect, useRef } from "react";
import { Outlet, useLocation } from "react-router-dom";

export function PageFade() {
  const { pathname } = useLocation();
  const page = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    page.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: "ease-out" });
  }, [pathname]);
  return (
    <div ref={page}>
      <Outlet />
    </div>
  );
}
