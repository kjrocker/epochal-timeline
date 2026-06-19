import { describe, it, expect } from "vitest";
import { Temporal } from "@js-temporal/polyfill";
import { TimelinesExportSchema, loadExport, isDated } from "./timelines";
import { getGlobalData } from "./index";

const ceEvent = {
  id: "019da58a-f319-788d-bb27-c6fa1648e923",
  name: "Plutarch",
  type: "period",
  description: "Greek and later Roman philosopher.",
  date_expression: "c. 46 to 120 CE",
  date_range: {
    upper: "0121-01-01",
    lower: "0046-01-01",
    lower_inclusive: true,
    upper_inclusive: false,
  },
  referenced_event_ids: [],
  referenced_urls: [],
  layer: 1 as const,
  parents: [],
  inserted_at: "2026-04-19T11:40:40Z",
  updated_at: "2026-04-19T11:40:40Z",
};

const baseTimeline = {
  id: "019d7f25-19d5-7d21-8ac4-7b2ad5cd0f77",
  name: "Works of Literature",
  description: "Notable authors and works.",
  event_count: 1,
  earliest_start: "0046-01-01",
  latest_end: "0121-01-01",
  referenced_event_ids: [],
  referenced_urls: [],
  inserted_at: "2026-04-12T00:43:51Z",
  updated_at: "2026-04-19T13:44:17Z",
  event_ids: [ceEvent.id],
};

const makeExport = (timeline: object, events: object[]) => ({
  timelines: { [baseTimeline.id]: timeline },
  events: Object.fromEntries(
    events.map((e) => [(e as { id: string }).id, e]),
  ),
});

// Stable ids from the bundled data for the hierarchy assertions below.
const PAPACY_NAME = "The Papacy";
const SAINT_PETER_NAME = "Saint Peter";

describe("TimelinesExportSchema", () => {
  it("accepts a CE event in the normalized export shape", () => {
    expect(() =>
      TimelinesExportSchema.parse(makeExport(baseTimeline, [ceEvent])),
    ).not.toThrow();
  });

  it("rejects a malformed date string", () => {
    expect(() =>
      TimelinesExportSchema.parse(
        makeExport(baseTimeline, [
          {
            ...ceEvent,
            date_range: { ...ceEvent.date_range, lower: "not-a-date" },
          },
        ]),
      ),
    ).toThrow();
  });
});

describe("loadExport", () => {
  it("exposes events keyed by id as a Map with Temporal dates", () => {
    const { events, timelines } = loadExport();
    expect(events).toBeInstanceOf(Map);
    expect(timelines).toBeInstanceOf(Map);
    for (const event of events.values()) {
      if (event.date_range?.lower) {
        expect(event.date_range.lower).toBeInstanceOf(Temporal.PlainDate);
      }
    }
  });

  it("keeps The Papacy as a layer-0 parent with all 258 children edges", () => {
    const { events } = loadExport();
    const papacy = [...events.values()].find((e) => e.name === PAPACY_NAME);
    expect(papacy).toBeDefined();
    expect(papacy!.layer).toBe(0);
    if (papacy!.layer !== 0) throw new Error("expected parent");
    expect(papacy!.children).toHaveLength(258);
  });

  it("exposes a child with its own dates and an edge back to its parent", () => {
    const { events } = loadExport();
    const papacy = [...events.values()].find((e) => e.name === PAPACY_NAME);
    const peter = [...events.values()].find(
      (e) => e.name === SAINT_PETER_NAME,
    );
    expect(peter).toBeDefined();
    if (peter!.layer !== 1) throw new Error("expected child");

    // The child carries its OWN lifespan dates (1 BC to 65 AD).
    expect(peter!.date_range?.lower).toBeInstanceOf(Temporal.PlainDate);
    expect(peter!.date_range!.lower!.year).toBe(0);

    // Its parents edge points at The Papacy...
    const parentEdge = peter!.parents.find((p) => p.id === papacy!.id);
    expect(parentEdge).toBeDefined();

    // ...and the edge carries the reign dates (33 AD to 67 AD), distinct from
    // the child's own lifespan above.
    expect(parentEdge!.date_range?.lower!.year).toBe(33);
    expect(parentEdge!.date_expression).toBe("33 AD to 67 AD");
    expect(parentEdge!.date_expression).not.toBe(peter!.date_expression);

    // The same edge appears on the parent's children list.
    if (papacy!.layer !== 0) throw new Error("expected parent");
    const childEdge = papacy!.children.find((c) => c.id === peter!.id);
    expect(childEdge).toBeDefined();
    expect(childEdge!.date_expression).toBe("33 AD to 67 AD");
  });

  it("round-trips a BCE event from the bundled data", () => {
    // Hebrew Bible is a layer-1 event in the bundled data with a lower bound
    // of -0449-01-01, exercising the six-digit negative-year normalization.
    const { events } = loadExport();
    const hebrewBible = [...events.values()].find(
      (e) => e.name === "Hebrew Bible",
    );
    expect(hebrewBible).toBeDefined();
    expect(hebrewBible!.date_range?.lower?.year).toBe(-449);
  });
});

describe("getGlobalData", () => {
  it("derives dated, row-assigned periods while keeping undated children in the map", () => {
    const { events, timelines, min, max } = getGlobalData();
    expect(min).toBeInstanceOf(Temporal.PlainDate);
    expect(max).toBeInstanceOf(Temporal.PlainDate);

    // Every rendered period is dated and carries a row index.
    for (const t of timelines) {
      for (const period of t.periods) {
        expect(isDated(period)).toBe(true);
        expect(typeof period.row).toBe("number");
      }
    }

    // The canonical map includes child ids that never enter any .periods —
    // e.g. Saint Peter (a pope) is a sub-event, not a top-level period.
    const peter = [...events.values()].find((e) => e.name === "Saint Peter");
    expect(peter).toBeDefined();
    const renderedIds = new Set(
      timelines.flatMap((t) => t.periods.map((p) => p.id)),
    );
    expect(renderedIds.has(peter!.id)).toBe(false);
    expect(events.has(peter!.id)).toBe(true);
  });

  it("returns Temporal.PlainDate min/max at or beyond the 2000 floor", () => {
    const { min, max } = getGlobalData();
    expect(min).toBeInstanceOf(Temporal.PlainDate);
    const floor = Temporal.PlainDate.from("2000-12-31");
    expect(Temporal.PlainDate.compare(max, floor)).toBeGreaterThanOrEqual(0);
  });
});
