// The end of the road of lessons, and the congratulations for getting there: once by itself, and
// again when the palace is tapped.

import { useEffect, useState } from "react";
import { changeData } from "../data/rowData.ts";
import { useProgress } from "../data/useProgress.ts";
import { useVocab } from "../data/useVocab.ts";
import { PandaCheer } from "../panda/PandaCheer.tsx";
import { RoadEnd } from "../town/RoadEnd.tsx";
import { PRIMARY_BUTTON } from "../ui/BottomBar.tsx";
import { BottomSheet } from "../ui/BottomSheet.tsx";
import { lessons } from "./RoadLevels.tsx";

const SEEN = "road:end"; // a progress row, so that it shows once on all devices

export function JourneyEnd({ left, ready, goThere }: {
  left: number; // lessons not done yet
  ready: boolean; // progress has loaded
  goThere: () => void;
}) {
  const count = useVocab().length;
  const { data } = useProgress();
  const [open, setOpen] = useState(false);
  const done = left === 0;
  const isNew = done && ready && !data[SEEN];
  useEffect(() => {
    if (!isNew) return;
    goThere();
    const wait = setTimeout(() => {
      setOpen(true);
      changeData(SEEN, () => ({ seen: true }));
    }, 1600); // the palace goes up first
    return () => clearTimeout(wait);
  }, [isNew, goThere]);

  return (
    <>
      <RoadEnd done={done} isNew={isNew || open} onOpen={done ? () => setOpen(true) : undefined}>
        <span className={`block font-display text-lg leading-snug ${done ? "text-accent" : "text-text-muted"}`}>
          {done ? "You learned all of HSK" : "The end of the road"}
        </span>
        <span className="block text-xs text-text-muted">{done ? "Every lesson is done ›" : `${lessons(left)} to go`}</span>
      </RoadEnd>
      {open ? (
        <BottomSheet label="Congratulations" raised onClose={() => setOpen(false)}>
          <div className="space-y-4">
            <PandaCheer />
            <h1 className="font-display text-2xl font-medium">Congratulations!</h1>
            <p className="text-text">You learned all of HSK: {count.toLocaleString()} words.</p>
            <p className="text-sm text-text-muted">
              The learning never ends, but this may be it for your journey with this app. The stories, games and flashcards
              are here whenever you want to come back.
            </p>
            <button type="button" onClick={() => setOpen(false)} className={`${PRIMARY_BUTTON} w-full`}>Enjoy the view</button>
          </div>
        </BottomSheet>
      ) : null}
    </>
  );
}
