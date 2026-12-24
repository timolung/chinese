// How members compare. Linked from Profile and the menu.

import { Board } from "../leaderboard/Board.tsx";
import { BackLink } from "../ui/BackLink.tsx";

export function Leaderboard() {
  return (
    <div className="space-y-6">
      <BackLink to="/profile" label="Profile" />
      <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
        Leaderboard
      </h1>
      <Board measures={["words", "streak", "stories", "lessons", "timed", "lookalikes"]} saveAs="all" />
    </div>
  );
}
