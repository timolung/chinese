// Games tile for the look-alike drill.

import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { Vocab } from "../data/types.ts";
import { ModeCard } from "../review/ModeCard.tsx";
import { askable, MIN_QUESTIONS } from "./round.ts";
import { useDeck } from "./useDeck.ts";

export function LookalikeTile({ words }: { words: Vocab[] }) {
  const navigate = useNavigate();
  const deck = useDeck(words, "chinese");
  const enough = useMemo(() => deck !== null && askable(deck).size >= MIN_QUESTIONS, [deck]);
  return (
    <ModeCard
      title="Look-alikes"
      hint={
        enough
          ? "Tell apart characters like 请 and 情"
          : "Needs more words with look-alikes"
      }
      disabled={!enough}
      onClick={() => navigate("/review/games/lookalikes")}
    />
  );
}
