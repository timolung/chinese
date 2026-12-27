// When everything happens, in frames. 30 a second, and 120 beats a minute, so
// a beat is 15 frames; every cut is on one. The page and the music both follow
// this.

export const FPS = 30;
export const BEAT = 15;
export const LENGTH = 1560;

export const AT = {
  grid: 0,
  miss: 90, // the paw taps the wrong one
  zoom: 126, // into the right one
  pair: 150, // the two characters, compared
  read: 330, // "Congrats! You just read Chinese."
  wall: 420,
  game: 480,
  timed: 570,
  lookalikes: 750,
  board: 840,
  flashcard: 900,
  lesson: 960,
  breakdown: 1020,
  story: 1080,
  listen: 1140,
  feed: 1200,
  streak: 1260,
  growth: 1305,
  yourTurn: 1410,
  again: 1530, // the first picture slides back in
};

// Within `pair`: what is pointed out, and when.
export const COMPARE = { long: 15, mo: 30, short: 60, lines: 66, gap: 80, wei: 90 };

// Within `read`: how long after "Congrats!" the rest comes.
export const CONGRATS = 30;

// Within `wall`: the number climbs, a rising tone and small embers with it. Both
// top out together, with a crash, and from then on there is only fire.
export const COUNT = { done: 30, climb: (p) => 1 - (1 - p) ** 1.5 };

// Flames sweep up over the cut to `game`, in frames before and after it.
export const SWEEP = { before: 12, after: 13 };

// Within `growth`: "learned" passes "new words", which happens `crossing` of the
// way along the chart, and the lines are done.
export const MONTH = { passes: 60, done: 75, crossing: 0.745 };

// Within `game`: in the dark, "So we", "made it" and three dots. The last dot
// opens into the light, which is everywhere when the beat drops on "a game!".
// The ears land on the eyes on the beat after.
export const JOKE = { lead: [15, 30], dots: [38, 45, 52], opens: 54, line: 60, shades: 75 };

// Within `yourTurn`: with everything there to read, it winks, and its ears land on
// its eyes on the beat after.
export const BYE = { wink: 60, shades: 75 };
