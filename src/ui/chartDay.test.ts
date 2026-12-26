// Picking a day on a chart.
// Run with: node --test --experimental-strip-types src/ui/chartDay.test.ts

import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { centerOf, dayAt, dayLabel, spreadLabels } from "./chartDay.ts";

describe("dayAt", () => {
  it("picks the nearest point of a line", () => {
    assert.deepEqual([0, 0.49, 0.51, 1].map((p) => dayAt(p, 2, "line")), [0, 0, 1, 1]);
    assert.deepEqual([0, 0.5, 1].map((p) => dayAt(p, 366, "line")), [0, 183, 365]);
  });

  it("picks the bar whose slot it is in", () => {
    assert.deepEqual([0, 0.033, 0.034, 0.999, 1].map((p) => dayAt(p, 30, "bars")), [0, 0, 1, 29, 29]);
  });

  it("stays on the first or last day outside the chart", () => {
    for (const layout of ["line", "bars"] as const)
      assert.deepEqual([dayAt(-0.5, 30, layout), dayAt(1.5, 30, layout)], [0, 29]);
  });

  it("finds every day again from its center", () => {
    for (const layout of ["line", "bars"] as const)
      for (const count of [2, 30, 366])
        for (let i = 0; i < count; i++) assert.equal(dayAt(centerOf(i, count, layout), count, layout), i);
  });
});

describe("spreadLabels", () => {
  it("leaves labels at their dots if there is room", () => {
    assert.deepEqual(spreadLabels([60, 20], 18, 96), [60, 20]);
  });

  it("puts equal amounts one above the other, in order", () => {
    assert.deepEqual(spreadLabels([40, 40], 18, 96), [40, 58]);
  });

  it("keeps close amounts apart and inside, at the top and at the bottom", () => {
    assert.deepEqual(spreadLabels([4, 6], 18, 96), [9, 27]);
    assert.deepEqual(spreadLabels([94, 90], 18, 96), [87, 69]);
    assert.deepEqual(spreadLabels([70, 70], 18, 72), [45, 63]);
  });
});

describe("dayLabel", () => {
  it("has the weekday, and the year only if it is another one", () => {
    assert.equal(dayLabel("2026-12-20", "2026-12-25"), "Sun, Dec 20");
    assert.equal(dayLabel("2026-12-25", "2026-12-25"), "Fri, Dec 25");
    assert.equal(dayLabel("2025-12-31", "2026-01-02"), "Wed, Dec 31, 2025");
    assert.equal(dayLabel("2026-12-20", "2026-12-25", "long"), "Sunday, December 20");
  });
});
