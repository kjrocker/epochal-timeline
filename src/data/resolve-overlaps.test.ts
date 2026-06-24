import { describe, it, expect } from "vitest";
import { Temporal } from "@js-temporal/polyfill";
import { resolveOverlaps, type OverlapStrategy } from "./resolve-overlaps";
import { loadExport } from "./timelines";
import { materializeChildren } from "./expandable";
import { assignRows } from "./assign-rows";

const d = (s: string) => Temporal.PlainDate.from(s);
const seg = (id: string, lower: string, upper: string, extra: object = {}) => ({
  id,
  date_range: { lower: d(lower), upper: d(upper) },
  ...extra,
});
const run = (segs: ReturnType<typeof seg>[], strategy: OverlapStrategy, maxYears = 2) =>
  resolveOverlaps(segs, { strategy, maxAutoResolveDays: Math.round(maxYears * 365.25) });

describe("resolveOverlaps", () => {
  it("returns empty result for empty input", () => {
    expect(run([], "midpoint")).toEqual({ resolved: [], diagnostics: [] });
  });

  it("leaves a gap between ranges untouched", () => {
    const segs = [seg("a", "0067-01-01", "0080-01-01"), seg("b", "0090-01-01", "0100-01-01")];
    const { resolved, diagnostics } = run(segs, "midpoint");
    expect(diagnostics).toEqual([]);
    expect(resolved.every((r) => !r.anomaly)).toBe(true);
    expect(resolved[0]!.date_range.upper.toString()).toBe("0080-01-01");
    expect(resolved[1]!.date_range.lower.toString()).toBe("0090-01-01");
  });

  it("treats touching ranges (a.upper === b.lower) as non-overlapping", () => {
    const segs = [seg("a", "0067-01-01", "0080-01-01"), seg("b", "0080-01-01", "0090-01-01")];
    const { diagnostics } = run(segs, "midpoint");
    expect(diagnostics).toEqual([]);
  });

  it("midpoint splits a 1-year boundary artifact down the middle", () => {
    // Saint Peter [33,68) vs Pope Linus [67,80): both claim year 67.
    const segs = [seg("peter", "0033-01-01", "0068-01-01"), seg("linus", "0067-01-01", "0080-01-01")];
    const { resolved, diagnostics } = run(segs, "midpoint");
    const boundary = resolved[0]!.date_range.upper;

    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]).toMatchObject({ aId: "peter", bId: "linus", action: "resolved" });
    // Both neighbours meet exactly at the boundary, with no overlap or gap.
    expect(resolved[1]!.date_range.lower.toString()).toBe(boundary.toString());
    // Boundary lies strictly inside the contested year [0067-01-01, 0068-01-01).
    expect(Temporal.PlainDate.compare(boundary, d("0067-01-01"))).toBeGreaterThan(0);
    expect(Temporal.PlainDate.compare(boundary, d("0068-01-01"))).toBeLessThan(0);
  });

  it("start-wins trims the earlier range to the later range's start", () => {
    const segs = [seg("peter", "0033-01-01", "0068-01-01"), seg("linus", "0067-01-01", "0080-01-01")];
    const { resolved } = run(segs, "start-wins");
    expect(resolved[0]!.date_range.upper.toString()).toBe("0067-01-01"); // trimmed
    expect(resolved[1]!.date_range.lower.toString()).toBe("0067-01-01"); // untouched
  });

  it("end-wins pushes the later range's start to the earlier range's end", () => {
    const segs = [seg("peter", "0033-01-01", "0068-01-01"), seg("linus", "0067-01-01", "0080-01-01")];
    const { resolved } = run(segs, "end-wins");
    expect(resolved[0]!.date_range.upper.toString()).toBe("0068-01-01"); // untouched
    expect(resolved[1]!.date_range.lower.toString()).toBe("0068-01-01"); // pushed
  });

  it("flags a wide overlap as an anomaly without trimming it", () => {
    // Gregory IV [820,844) vs the 40-day Pope Valentine [827,828): ~17yr overlap.
    const segs = [seg("gregoryIV", "0820-01-01", "0844-01-26"), seg("valentine", "0827-09-04", "0828-01-01")];
    const { resolved, diagnostics } = run(segs, "midpoint");
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]!.action).toBe("flagged");
    const valentine = resolved.find((r) => r.id === "valentine")!;
    expect(valentine.anomaly).toBe(true);
    // Ranges left intact so a packer keeps the conflict visible.
    expect(valentine.date_range.lower.toString()).toBe("0827-09-04");
    expect(resolved.find((r) => r.id === "gregoryIV")!.date_range.upper.toString()).toBe("0844-01-26");
  });

  it("clamps to zero-width instead of inverting a short reign (end-wins)", () => {
    // A 6-month reign whose start is overlapped by ~1yr: end-wins would push its
    // start past its own end. Must clamp, not invert.
    const segs = [seg("a", "0000-01-01", "0068-01-01"), seg("b", "0067-01-01", "0067-07-01")];
    const { resolved, diagnostics } = run(segs, "end-wins");
    const b = resolved.find((r) => r.id === "b")!;
    expect(diagnostics[0]!.action).toBe("clamped");
    expect(b.anomaly).toBe(true);
    expect(Temporal.PlainDate.compare(b.date_range.lower, b.date_range.upper)).toBe(0); // zero width
  });

  it("detects an overlap against an earlier long segment in a 3-way tangle", () => {
    // b is fully inside a (wide overlap -> flagged); c gaps b but overlaps a's
    // tail by ~7 months. Comparing only to the immediate predecessor (b) would
    // miss it; frontier comparison catches it.
    const segs = [
      seg("a", "2000-01-01", "2010-01-01"),
      seg("b", "2001-01-01", "2001-02-01"),
      seg("c", "2009-06-01", "2015-01-01"),
    ];
    const { diagnostics } = run(segs, "midpoint");
    const ac = diagnostics.find((x) => x.aId === "a" && x.bId === "c");
    expect(ac).toBeDefined();
    expect(ac!.action).toBe("resolved");
  });

  it("preserves passthrough fields and does not mutate the input", () => {
    const input = [seg("a", "0033-01-01", "0068-01-01", { name: "Peter" })];
    const before = input[0]!.date_range.upper.toString();
    const { resolved } = run(input, "midpoint");
    expect((resolved[0] as unknown as { name: string }).name).toBe("Peter");
    expect(input[0]!.date_range.upper.toString()).toBe(before); // input untouched
  });

  it("returns segments in start-sorted order regardless of input order", () => {
    const segs = [seg("c", "0090-01-01", "0095-01-01"), seg("a", "0010-01-01", "0020-01-01"), seg("b", "0050-01-01", "0060-01-01")];
    const { resolved } = run(segs, "midpoint");
    expect(resolved.map((r) => r.id)).toEqual(["a", "b", "c"]);
  });
});

describe("materializeChildren — The Papacy (real data)", () => {
  const { events } = loadExport();
  const papacy = [...events.values()].find(
    (e) => e.layer === 0 && (e.name ?? "").includes("Papacy"),
  );

  it("finds The Papacy with children", () => {
    expect(papacy).toBeDefined();
    expect(papacy!.layer).toBe(0);
  });

  it("resolves the popes into a single clean row plus flagged anomalies", () => {
    const { segments, diagnostics } = materializeChildren(papacy as never, events);

    // No segment may carry an inverted range.
    for (const s of segments) {
      expect(Temporal.PlainDate.compare(s.date_range.lower, s.date_range.upper)).toBeLessThanOrEqual(0);
    }

    // The core "single-row" insight: once anomalies are set aside, the clean
    // popes are sequential and pack into exactly one row.
    const clean = segments.filter((s) => !s.anomaly);
    const [, cleanMaxRow] = assignRows(clean);
    expect(cleanMaxRow).toBe(0);

    // The known wide overlaps (>2yr) are flagged, not silently distorted.
    const flaggedOrClamped = diagnostics.filter((x) => x.action !== "resolved");
    expect(flaggedOrClamped.length).toBeGreaterThanOrEqual(3);
    expect(segments.some((s) => s.anomaly)).toBe(true);
  });
});
