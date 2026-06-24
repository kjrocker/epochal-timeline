import { describe, it, expect } from "vitest";
import { Temporal } from "@js-temporal/polyfill";
import { expandBandRows, getGlobalData } from "./index";
import type { BarItem } from "../components/timeline-bar-section";
import type { MaterializedChildren } from "./expandable";

const d = (s: string) => Temporal.PlainDate.from(s);

/** Minimal BarItem — expandBandRows only reads `row` and `expansion`. */
const makeItem = (
  id: string,
  row: number,
  childRowCount?: number,
): BarItem => {
  const expansion =
    childRowCount === undefined
      ? undefined
      : ({ parentId: id, segments: [], childRowCount, diagnostics: [] } as
          | MaterializedChildren
          | undefined);
  return {
    id,
    row,
    expansion,
    date_range: {
      lower: d("1000-01-01"),
      upper: d("1100-01-01"),
      lower_inclusive: true,
      upper_inclusive: false,
    },
  } as unknown as BarItem;
};

describe("expandBandRows", () => {
  it("reserves childRowCount+1 rows for an expandable parent and shifts items below", () => {
    // Parent on row 0 (childRowCount=1) and a plain period packed on row 1.
    const items = [makeItem("parent", 0, 1), makeItem("below", 1)];
    const [shifted, rowCount] = expandBandRows(items);

    const parent = shifted.find((i) => i.id === "parent")!;
    const below = shifted.find((i) => i.id === "below")!;

    // Parent keeps its (shifted) base row; its band occupies [0, 1].
    expect(parent.row).toBe(0);
    // The period that would have packed on row 1 is pushed below the band.
    expect(below.row).toBe(2);
    // Rows stay contiguous: 0 (parent top), 1 (parent band), 2 (below).
    expect(rowCount).toBe(3);
  });

  it("grows row_count by exactly childRowCount versus the un-expanded count", () => {
    const items = [makeItem("parent", 0, 1), makeItem("below", 1)];
    // Un-expanded these two rows yield row_count 2.
    const [, rowCount] = expandBandRows(items);
    expect(rowCount).toBe(2 + 1);
  });

  it("is a no-op when no item is expandable", () => {
    const items = [makeItem("a", 0), makeItem("b", 1), makeItem("c", 1)];
    const [shifted, rowCount] = expandBandRows(items);
    expect(shifted.map((i) => i.row)).toEqual([0, 1, 1]);
    expect(rowCount).toBe(2);
  });

  it("does not shift siblings sharing the parent's top row", () => {
    const items = [makeItem("parent", 0, 1), makeItem("sibling", 0)];
    const [shifted] = expandBandRows(items);
    expect(shifted.find((i) => i.id === "sibling")!.row).toBe(0);
  });
});

describe("getGlobalData — Long Running Empires expansion", () => {
  const data = getGlobalData();
  const empires = data.timelines.find(
    (t) => t.name === "Long Running Empires",
  )!;
  const papacy = empires.periods.find((p) => p.name === "The Papacy")!;

  it("materializes The Papacy with a multi-row band of pope segments", () => {
    expect(papacy.expansion).toBeDefined();
    expect(papacy.expansion!.segments.length).toBeGreaterThan(0);
    // Clean popes on child-row 0, anomalies stacked on child-row 1.
    expect(papacy.expansion!.childRowCount).toBeGreaterThanOrEqual(1);
  });

  it("reserves the band so nothing else lands in the parent's lower rows", () => {
    const base = papacy.row;
    const top = base + papacy.expansion!.childRowCount;
    for (const p of empires.periods) {
      if (p.id === papacy.id) continue;
      // No other period may occupy the reserved rows below the parent's top.
      expect(p.row > base && p.row <= top).toBe(false);
    }
  });
});
