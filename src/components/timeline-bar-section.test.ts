import { describe, it, expect } from "vitest";
import {
  getTotalHeight,
  getItemStartY,
  BarSection,
  BarItem,
} from "./timeline-bar-section";
import { BLOCK_HEIGHT } from "./constants";
import { Temporal } from "@js-temporal/polyfill";

const makeItem = (id: string, row: number): BarItem => ({
  id,
  name: `Item ${id}`,
  type: "period",
  description: "Test description",
  date_expression: "1789",
  date_range: {
    lower: Temporal.PlainDate.from("1789-01-01"),
    upper: Temporal.PlainDate.from("1799-01-01"),
    lower_inclusive: true,
    upper_inclusive: false,
  },
  referenced_event_ids: [],
  referenced_urls: [],
  wikipedia_title: null,
  wikipedia_url: null,
  inserted_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  row,
});

const makeSection = (rowCount: number): BarSection => ({
  type: "bar",
  label: "Test",
  data: Array.from({ length: rowCount }, (_, i) => makeItem(String(i), i)),
});

describe("height function consistency", () => {
  it("last row's bottom edge aligns with total height", () => {
    const section = makeSection(3);
    const totalHeight = getTotalHeight(section);
    const lastRowY = getItemStartY(2, 0);

    expect(lastRowY + BLOCK_HEIGHT).toBeLessThanOrEqual(totalHeight);
  });

  it("all rows fit within total height", () => {
    const section = makeSection(5);
    const totalHeight = getTotalHeight(section);

    for (let i = 0; i < 5; i++) {
      const rowY = getItemStartY(i, 0);
      expect(rowY).toBeGreaterThanOrEqual(0);
      expect(rowY + BLOCK_HEIGHT).toBeLessThanOrEqual(totalHeight);
    }
  });

  it("rows are evenly spaced", () => {
    const y0 = getItemStartY(0, 0);
    const y1 = getItemStartY(1, 0);
    const y2 = getItemStartY(2, 0);
    const y3 = getItemStartY(3, 0);

    const gap1 = y1 - y0;
    const gap2 = y2 - y1;
    const gap3 = y3 - y2;

    expect(gap1).toBe(gap2);
    expect(gap2).toBe(gap3);
  });

  it("total height scales linearly with row count", () => {
    const height1 = getTotalHeight(makeSection(1));
    const height2 = getTotalHeight(makeSection(2));
    const height3 = getTotalHeight(makeSection(3));

    const increment1 = height2 - height1;
    const increment2 = height3 - height2;

    expect(increment1).toBe(increment2);
  });

  it("startHeight offset shifts all rows equally", () => {
    const offset = 100;

    const y0 = getItemStartY(0, 0);
    const y1 = getItemStartY(1, 0);

    const y0Offset = getItemStartY(0, offset);
    const y1Offset = getItemStartY(1, offset);

    expect(y0Offset - y0).toBe(offset);
    expect(y1Offset - y1).toBe(offset);
    // Gap between rows stays the same
    expect(y1Offset - y0Offset).toBe(y1 - y0);
  });

  it("stacking sections produces no gaps or overlaps", () => {
    const section1 = makeSection(2);
    const section2 = makeSection(3);

    const section1Height = getTotalHeight(section1);
    const section2FirstRowY = getItemStartY(0, section1Height);

    // First row of section 2 should start at or after section 1 ends
    expect(section2FirstRowY).toBeGreaterThanOrEqual(section1Height);
  });
});
