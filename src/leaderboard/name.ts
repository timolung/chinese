// The username rule. scripts/leaderboard-script/Code.gs has the same one and
// decides; this is for the form.

export const NAME_RULE =
  "Up to 20 English letters, numbers or Chinese characters. Spaces, - and _ are fine after the first.";

const NAME = /^[A-Za-z0-9\p{Script=Han}][A-Za-z0-9\p{Script=Han} _-]{0,19}$/u;

// NFKC turns the full-width letters of a Chinese keyboard into normal ones.
export const cleanName = (typed: string) =>
  typed.normalize("NFKC").trim().replace(/\s+/g, " ");

// Of a cleaned name.
export const isAllowedName = (name: string) => NAME.test(name);

// Names that differ only in capitals, spaces, _ or - count as the same.
export const nameKey = (name: string) =>
  cleanName(name).toLowerCase().replace(/[ _-]/g, "");
