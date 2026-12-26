import { beforeEach, expect, it } from "vitest";
import { getMood, pandaReacts, pandaRests, SHADES_AT } from "./mood.ts";
import { MOVE_MS, MOVES, still, type Move } from "./moves.ts";

const end = (move: Move) => MOVES[move](MOVE_MS);

beforeEach(() => {
  pandaReacts(false, 0); // shades off, whatever came before
});

it("reacts to every answer", () => {
  pandaReacts(true, 1);
  expect(getMood().move).toBe("yes");
  pandaReacts(false, 0);
  expect(getMood().move).toBe("gasp");
});

it("wears its shades from the fifth right answer to the next wrong one", () => {
  for (let n = 1; n < SHADES_AT; n++) {
    pandaReacts(true, n);
    expect(getMood().move).toBe("yes");
  }
  pandaReacts(true, SHADES_AT);
  expect(getMood().move).toBe("drop");
  pandaReacts(true, SHADES_AT + 1);
  expect(getMood().move).toBe("cool");
  pandaReacts(false, 0);
  expect(getMood().move).toBe("knocked");
  pandaReacts(false, 0);
  expect(getMood().move).toBe("gasp");
});

it("takes them off when something new begins, and else stays as it is", () => {
  pandaReacts(true, SHADES_AT);
  pandaRests();
  expect(getMood().move).toBe("lift");
  pandaReacts(true, 1);
  pandaRests();
  expect(getMood().move).toBe("yes");
});

it("ends every move at rest, with the shades up or on", () => {
  for (const move of ["yes", "gasp", "knocked", "lift"] as const) {
    const { nod, squash, ...face } = end(move);
    expect(face).toMatchObject({ drop: 0, eyes: "open", mouth: "smile" });
    expect(Math.abs(nod) + Math.abs(squash)).toBeLessThan(0.01);
  }
  for (const move of ["drop", "cool"] as const) {
    expect(end(move)).toMatchObject({ drop: 1, gleam: 1, mouth: "grin" });
    expect(Math.abs(end(move).nod)).toBeLessThan(0.01);
  }
});

it("keeps the face but not the motion with Reduce Motion on", () => {
  expect(still(MOVES.gasp(100))).toMatchObject({ nod: 0, squash: 0, eyes: "shock", mouth: "o" });
  expect(still(MOVES.drop(400)).drop).toBe(0);
  expect(still(MOVES.drop(600)).drop).toBe(1);
});
