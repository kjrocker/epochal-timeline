import { describe, it, expect } from "vitest";
import { median, selectLod, applyOverride, type Lod } from "./lod";
import {
  LOD_BREAKPOINTS,
  LOD_HYSTERESIS,
  MIN_LABEL_PX,
} from "../components/constants";

describe("median", () => {
  it("returns 0 for an empty list", () => {
    expect(median([])).toBe(0);
  });

  it("returns the middle value for odd-length lists", () => {
    expect(median([1, 2, 3])).toBe(2);
  });

  it("averages the two middle values for even-length lists", () => {
    expect(median([1, 2, 3, 4])).toBe(2.5);
  });

  it("is order-independent (sorts internally)", () => {
    expect(median([5, 1, 3])).toBe(3);
  });

  it("does not mutate its input", () => {
    const input = [3, 1, 2];
    median(input);
    expect(input).toEqual([3, 1, 2]);
  });
});

describe("selectLod — stepping up", () => {
  it("stays at 0 below the subdivide threshold", () => {
    expect(selectLod(LOD_BREAKPOINTS.subdivide - 0.1, 0)).toBe(0);
  });

  it("enters rung 1 at the subdivide threshold", () => {
    expect(selectLod(LOD_BREAKPOINTS.subdivide, 0)).toBe(1);
  });

  it("enters rung 2 at the represent threshold", () => {
    expect(selectLod(LOD_BREAKPOINTS.represent, 1)).toBe(2);
  });

  it("enters rung 3 at the individual threshold", () => {
    expect(selectLod(LOD_BREAKPOINTS.individual, 2)).toBe(3);
  });

  it("jumps multiple rungs in a single call on a large zoom-in", () => {
    expect(selectLod(LOD_BREAKPOINTS.individual + 50, 0)).toBe(3);
  });
});

describe("selectLod — hysteresis dead-band (no change when parked)", () => {
  // Exit threshold for a rung is ENTER × (1 − margin); between exit and enter
  // the rung must not change in either direction.
  it("holds rung 1 between its exit and enter thresholds", () => {
    const mid =
      (LOD_BREAKPOINTS.subdivide * (1 - LOD_HYSTERESIS) +
        LOD_BREAKPOINTS.subdivide) /
      2;
    expect(selectLod(mid, 1)).toBe(1);
  });

  it("holds rung 2 between its exit and enter thresholds", () => {
    const mid =
      (LOD_BREAKPOINTS.represent * (1 - LOD_HYSTERESIS) +
        LOD_BREAKPOINTS.represent) /
      2;
    expect(selectLod(mid, 2)).toBe(2);
  });

  it("holds rung 3 between its exit and enter thresholds", () => {
    const mid =
      (LOD_BREAKPOINTS.individual * (1 - LOD_HYSTERESIS) +
        LOD_BREAKPOINTS.individual) /
      2;
    expect(selectLod(mid, 3)).toBe(3);
  });
});

describe("selectLod — stepping down", () => {
  it("drops out of rung 1 below its exit threshold", () => {
    const exit = LOD_BREAKPOINTS.subdivide * (1 - LOD_HYSTERESIS);
    expect(selectLod(exit - 0.01, 1)).toBe(0);
  });

  it("drops out of rung 3 below its exit threshold (to rung 2)", () => {
    const exit = LOD_BREAKPOINTS.individual * (1 - LOD_HYSTERESIS);
    expect(selectLod(exit - 0.01, 3)).toBe(2);
  });

  it("collapses to 0 in a single call on a large zoom-out", () => {
    expect(selectLod(0.1, 3)).toBe(0);
  });
});

describe("MIN_LABEL_PX gate", () => {
  // A segment shows its own label only when its on-screen width ≥ MIN_LABEL_PX.
  const showsLabel = (segWidthSvg: number, textScaleX: number) =>
    segWidthSvg / textScaleX >= MIN_LABEL_PX;

  it("hides the label just below the boundary", () => {
    const textScaleX = 2;
    const svgWidth = (MIN_LABEL_PX - 0.01) * textScaleX;
    expect(showsLabel(svgWidth, textScaleX)).toBe(false);
  });

  it("shows the label exactly at the boundary", () => {
    const textScaleX = 2;
    const svgWidth = MIN_LABEL_PX * textScaleX;
    expect(showsLabel(svgWidth, textScaleX)).toBe(true);
  });
});

describe("applyOverride", () => {
  const rungs: Lod[] = [0, 1, 2, 3];

  it("forced-collapsed pins to rung 0 regardless of auto rung", () => {
    for (const r of rungs) {
      expect(applyOverride(r, "forced-collapsed")).toBe(0);
    }
  });

  it("forced-open never collapses below rung 1 but follows higher rungs", () => {
    expect(applyOverride(0, "forced-open")).toBe(1);
    expect(applyOverride(1, "forced-open")).toBe(1);
    expect(applyOverride(2, "forced-open")).toBe(2);
    expect(applyOverride(3, "forced-open")).toBe(3);
  });

  it("auto passes the auto rung through unchanged", () => {
    for (const r of rungs) {
      expect(applyOverride(r, "auto")).toBe(r);
    }
  });
});

describe("importance ordering", () => {
  // Wider ≈ longer reign ≈ higher importance: sorting by importance descending
  // is stable and reveals labels in a deterministic priority order.
  it("sorts segments by descending importance", () => {
    const segs = [
      { id: "a", importance: 100 },
      { id: "b", importance: 300 },
      { id: "c", importance: 200 },
    ];
    const ordered = [...segs].sort((x, y) => y.importance - x.importance);
    expect(ordered.map((s) => s.id)).toEqual(["b", "c", "a"]);
  });
});
