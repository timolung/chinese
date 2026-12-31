// Games tile for your mix-ups. Only there once there are a few.

import { useNavigate } from "react-router-dom";
import { wakeAudio } from "../feedback/audio.ts";
import { ModeCard } from "../review/ModeCard.tsx";
import { useMixUps } from "./store.ts";

const ENOUGH = 4;

export function MixUpTile() {
  const navigate = useNavigate();
  const { all, due } = useMixUps();
  if (all.length < ENOUGH) return null;
  return (
    <ModeCard
      title="Your mix-ups"
      hint={
        due.length
          ? `${due.length} ${due.length === 1 ? "pair" : "pairs"} you confused. Right on 3 different days and a pair is done`
          : `Done for today. ${all.length} pairs left for other days`
      }
      disabled={due.length === 0}
      onClick={() => {
        wakeAudio();
        navigate("/review/games/mix-ups");
      }}
    />
  );
}
