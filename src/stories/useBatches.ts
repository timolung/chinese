// Shows a long list a batch at a time: the next one is added shortly before you scroll to its end.
// Going back to the list shows as many as it had, so the browser finds your place again.

import { useEffect, useRef, useState } from "react";
import { useNavigationType } from "react-router-dom";

const BATCH = 60;
const AHEAD = "2000px";

let shown = BATCH;

export function useBatches(total: number) {
  const back = useNavigationType() === "POP";
  const [limit, setLimit] = useState(back ? shown : BATCH);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    shown = limit;
    const end = endRef.current;
    if (!end || limit >= total) return;
    const obs = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && setLimit(limit + BATCH),
      { rootMargin: `0px 0px ${AHEAD} 0px` },
    );
    obs.observe(end);
    return () => obs.disconnect();
  }, [limit, total]);

  return { limit, endRef };
}
