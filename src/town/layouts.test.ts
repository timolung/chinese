import { describe, expect, it } from "vitest";
import { widthOf } from "./kit.ts";
import { alongRoad, HEIGHT, LAYOUTS, WIDTH } from "./layouts.ts";
import { pandaAt, sideFor } from "./NowStop.tsx";
import { TIERS } from "./route.ts";

type Box = { name: string; x1: number; x2: number; y1: number; y2: number };
const TALL: Record<string, number> = { tower: 112, palace: 84, temple: 80, mansion: 82, tea: 74 };
const ROAD = 10; // half its width

describe.each(LAYOUTS.map((layout, n) => ({ layout, n })))("layout $n", ({ layout, n }) => {
  // The walls of each building that can stand there, and the sign under it.
  const at = layout.buildings.map(([x, y], i) => ({
    walls: TIERS[i].map((k): Box => ({ name: k, x1: x - widthOf(k) / 2, x2: x + widthOf(k) / 2, y1: y - (TALL[k] ?? 54), y2: y })),
    sign: { name: `sign ${i + 1}`, x1: x - 21, x2: x + 21, y1: y + 7, y2: y + 27 },
  }));
  const hit = (a: Box, b: Box) => a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;

  it("has room for what the panda says at every building, on the smallest phone", () => {
    const said = 142; // the widest bubble there
    for (const [i, [x]] of layout.buildings.entries())
      for (const building of TIERS[i])
        for (const middle of [x, WIDTH - x]) // also mirrored
          for (const road of [-1, 1]) {
            const side = sideFor(middle, road, true);
            const inner = middle + side * (pandaAt(building) - 19);
            expect(Math.min(inner, inner + side * said), `${building} at ${middle}`).toBeGreaterThanOrEqual(0);
            expect(Math.max(inner, inner + side * said), `${building} at ${middle}`).toBeLessThanOrEqual(WIDTH);
          }
  });

  it("keeps buildings and signs off each other and on the page", () => {
    const boxes = at.map(({ walls, sign }) => [...walls, sign]);
    const bad = boxes.flatMap((a, i) => boxes.slice(i + 1).flatMap((b) =>
      a.flatMap((p) => b.filter((q) => hit(p, q)).map((q) => `${p.name} (${i + 1}) on ${q.name}`))));
    expect(bad).toEqual([]);
    // The next town laps over the lower edge.
    for (const b of boxes.flat()) expect([b.name, b.x1 >= 4, b.x2 <= WIDTH - 4, b.y2 <= HEIGHT - 12]).toEqual([b.name, true, true, true]);
  });
  it("keeps them off the road", () => {
    const road = alongRoad(n);
    const bad = at.flatMap(({ walls, sign }) => [...walls, sign]).filter((b) =>
      road.some(([x, y]) => x + ROAD > b.x1 && x - ROAD < b.x2 && y + ROAD > b.y1 && y - ROAD < b.y2));
    expect(bad.map((b) => b.name)).toEqual([]);
  });
});
