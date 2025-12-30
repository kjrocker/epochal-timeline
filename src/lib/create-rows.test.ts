import { describe, it, expect } from "vitest";
import { createRows } from "./create-rows";

describe("createRows", () => {
  it("returns empty array for empty input", () => {
    const result = createRows([]);
    expect(result).toEqual([]);
  });

  it("places single item in row 0", () => {
    const items = [{ start: new Date("2024-01-01"), end: new Date("2024-01-02") }];
    const result = createRows(items);

    expect(result).toHaveLength(1);
    expect(result[0]).toHaveLength(1);
    expect(result[0][0]).toEqual({ ...items[0], row: 0 });
  });

  it("places non-overlapping items in same row", () => {
    const items = [
      { start: new Date("2024-01-01"), end: new Date("2024-01-02") },
      { start: new Date("2024-01-03"), end: new Date("2024-01-04") },
    ];
    const result = createRows(items);

    expect(result).toHaveLength(1);
    expect(result[0]).toHaveLength(2);
    expect(result[0]![0]!.row).toBe(0);
    expect(result[0]![1]!.row).toBe(0);
  });

  it("places overlapping items in different rows", () => {
    const items = [
      { start: new Date("2024-01-01"), end: new Date("2024-01-03") },
      { start: new Date("2024-01-02"), end: new Date("2024-01-04") },
    ];
    const result = createRows(items);

    expect(result).toHaveLength(2);
    expect(result[0]).toHaveLength(1);
    expect(result[1]).toHaveLength(1);
    expect(result[0]![0]!.row).toBe(0);
    expect(result[1]![0]!.row).toBe(1);
  });

  it("treats items touching at boundary as non-overlapping", () => {
    const items = [
      { start: new Date("2024-01-01"), end: new Date("2024-01-02") },
      { start: new Date("2024-01-02"), end: new Date("2024-01-03") },
    ];
    const result = createRows(items);

    expect(result).toHaveLength(1);
    expect(result[0]).toHaveLength(2);
    expect(result[0]![0]!.row).toBe(0);
    expect(result[0]![1]!.row).toBe(0);
  });

  it("handles multiple items requiring multiple rows", () => {
    const items = [
      { start: new Date("2024-01-01"), end: new Date("2024-01-05") },
      { start: new Date("2024-01-02"), end: new Date("2024-01-04") },
      { start: new Date("2024-01-03"), end: new Date("2024-01-06") },
      { start: new Date("2024-01-07"), end: new Date("2024-01-08") },
    ];
    const result = createRows(items);

    // First three items overlap, so need 3 rows
    // Fourth item doesn't overlap with any, can go in row 0
    expect(result).toHaveLength(3);

    // Verify all items have row assignments
    const allItems = result.flat();
    expect(allItems).toHaveLength(4);
    allItems.forEach(item => {
      expect(item.row).toBeGreaterThanOrEqual(0);
      expect(item.row).toBeLessThan(3);
    });
  });

  it("preserves original item properties", () => {
    const items = [
      { start: new Date("2024-01-01"), end: new Date("2024-01-02"), id: 1, name: "Event A" },
    ];
    const result = createRows(items);

    expect(result[0][0]).toEqual({
      start: items[0].start,
      end: items[0].end,
      id: 1,
      name: "Event A",
      row: 0,
    });
  });
});
