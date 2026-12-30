// How many right in a row make a flame, a burning bar or outline, a beam, and a
// white gold beam. The same in lessons and games.
const STAGES_AT = [5, 10, 15, 20];

export const stageOf = (row: number): number => STAGES_AT.filter((at) => row >= at).length;
