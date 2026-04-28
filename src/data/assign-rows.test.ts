import { describe, it, expect } from "vitest";
import { Temporal } from "@js-temporal/polyfill";
import { assignRows } from "./assign-rows";

const d = (s: string) => Temporal.PlainDate.from(s);

describe("assignRows", () => {
  it("returns empty array and -1 maxRow for empty input", () => {
    expect(assignRows([])).toEqual([[], -1]);
  });

  it("places single item in row 0", () => {
    const items = [
      { date_range: { lower: d("2024-01-01"), upper: d("2024-01-02") } },
    ];
    const [rows, maxRow] = assignRows(items);

    expect(rows).toHaveLength(1);
    expect(rows[0]).toEqual({ ...items[0], row: 0 });
    expect(maxRow).toBe(0);
  });

  it("places non-overlapping items in same row", () => {
    const items = [
      { date_range: { lower: d("2024-01-01"), upper: d("2024-01-02") } },
      { date_range: { lower: d("2024-01-03"), upper: d("2024-01-04") } },
    ];
    const [rows, maxRow] = assignRows(items);

    expect(rows).toHaveLength(2);
    expect(rows[0]!.row).toBe(0);
    expect(rows[1]!.row).toBe(0);
    expect(maxRow).toBe(0);
  });

  it("places overlapping items in different rows", () => {
    const items = [
      { date_range: { lower: d("2024-01-01"), upper: d("2024-01-03") } },
      { date_range: { lower: d("2024-01-02"), upper: d("2024-01-04") } },
    ];
    const [rows, maxRow] = assignRows(items);

    expect(rows).toHaveLength(2);
    expect(rows[0]!.row).toBe(0);
    expect(rows[1]!.row).toBe(1);
    expect(maxRow).toBe(1);
  });

  it("treats items touching at boundary as non-overlapping", () => {
    const items = [
      { date_range: { lower: d("2024-01-01"), upper: d("2024-01-02") } },
      { date_range: { lower: d("2024-01-02"), upper: d("2024-01-03") } },
    ];
    const [rows, maxRow] = assignRows(items);

    expect(rows).toHaveLength(2);
    expect(rows[0]!.row).toBe(0);
    expect(rows[1]!.row).toBe(0);
    expect(maxRow).toBe(0);
  });

  it("handles multiple items requiring multiple rows", () => {
    const items = [
      { date_range: { lower: d("2024-01-01"), upper: d("2024-01-05") } },
      { date_range: { lower: d("2024-01-02"), upper: d("2024-01-04") } },
      { date_range: { lower: d("2024-01-03"), upper: d("2024-01-06") } },
      { date_range: { lower: d("2024-01-07"), upper: d("2024-01-08") } },
    ];
    const [rows, maxRow] = assignRows(items);

    expect(rows).toHaveLength(4);
    expect(maxRow).toBe(2);
    rows.forEach((item) => {
      expect(item.row).toBeGreaterThanOrEqual(0);
      expect(item.row).toBeLessThanOrEqual(maxRow);
    });
  });

  it("preserves original item properties", () => {
    const items = [
      {
        date_range: { lower: d("2024-01-01"), upper: d("2024-01-02") },
        id: 1,
        name: "Event A",
      },
    ];
    const [rows] = assignRows(items);

    expect(rows[0]).toEqual({
      date_range: items[0]!.date_range,
      id: 1,
      name: "Event A",
      row: 0,
    });
  });

  it("returns items in start-sorted order regardless of input order", () => {
    const items = [
      { date_range: { lower: d("2024-03-01"), upper: d("2024-03-02") }, id: "c" },
      { date_range: { lower: d("2024-01-01"), upper: d("2024-01-02") }, id: "a" },
      { date_range: { lower: d("2024-02-01"), upper: d("2024-02-02") }, id: "b" },
    ];
    const [rows] = assignRows(items);

    expect(rows.map((r) => r.id)).toEqual(["a", "b", "c"]);
  });
});
