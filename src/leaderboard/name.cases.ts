// Typed name → the name it becomes, or null if refused. Run against both the
// form's rule and the leaderboard script's.

export const NAME_CASES: [typed: string, name: string | null][] = [
  ["Timo", "Timo"],
  ["  Timo  ", "Timo"],
  ["Ｔｉｍｏ", "Timo"],
  ["Big   Panda", "Big Panda"],
  ["Big　Panda", "Big Panda"], // the wide space of a Chinese keyboard
  ["小明", "小明"],
  ["小明 88", "小明 88"],
  ["12-23", "12-23"],
  ["a", "a"],
  ["a".repeat(20), "a".repeat(20)],
  ["学".repeat(20), "学".repeat(20)],
  ["a".repeat(21), null],
  ["", null],
  ["   ", null],
  ["_timo", null],
  ["-1", null],
  ["=1+1", null],
  ["Тimo", null], // Cyrillic Т
  ["Tímo", null],
  ["Ti​mo", null], // an invisible character
  ["Timo 🐼", null],
  ["<b>Timo</b>", null],
];
