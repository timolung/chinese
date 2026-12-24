// The leaderboard's own password, which its owner gives to those who may join.
// The script checks it, once. Kept only until the app closes.

import { checkPassword } from "./api.ts";

let accepted = "";
export const joinPassword = () => accepted;

export async function tryPassword(typed: string) {
  const answer = await checkPassword(typed);
  if (answer === "ok") accepted = typed;
  return answer;
}
