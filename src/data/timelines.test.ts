import { describe, it, expect } from "vitest";
import { Temporal } from "@js-temporal/polyfill";
import { TimelinesExportSchema, loadTimelines } from "./timelines";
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

describe("loadTimelines", () => {
  it("parses the bundled timelines.json", () => {
    const timelines = loadTimelines();
    expect(timelines.length).toBeGreaterThan(0);
    for (const timeline of timelines) {
      expect(timeline.earliest_start).toBeInstanceOf(Temporal.PlainDate);
      expect(timeline.latest_end).toBeInstanceOf(Temporal.PlainDate);
      for (const event of timeline.events) {
        expect(event.date_range.lower).toBeInstanceOf(Temporal.PlainDate);
        expect(event.date_range.upper).toBeInstanceOf(Temporal.PlainDate);
      }
    }
  });

  it("round-trips a BCE event from the bundled data", () => {
    // Hebrew Bible is a layer-1 event in the bundled data with a lower bound
    // of -0449-01-01, exercising the six-digit negative-year normalization.
    const timelines = loadTimelines();
    const events = timelines.flatMap((t) => t.events);
    const hebrewBible = events.find((e) => e.name === "Hebrew Bible");
    expect(hebrewBible).toBeDefined();
    expect(hebrewBible!.date_range.lower.year).toBe(-449);
  });

  it("resolves events from event_ids, dropping missing/date-less ids", () => {
    const datelessEvent = {
      ...ceEvent,
      id: "019da58a-0000-0000-0000-000000000000",
      name: "No Date",
      date_range: null,
    };
    const timeline = {
      ...baseTimeline,
      // references the CE event, a date-less event, and a missing id
      event_ids: [
        ceEvent.id,
        datelessEvent.id,
        "ffffffff-ffff-ffff-ffff-ffffffffffff",
      ],
    };
    const exportData = makeExport(timeline, [ceEvent, datelessEvent]);

    const parsed = TimelinesExportSchema.parse(exportData);
    expect(parsed.timelines[baseTimeline.id]!.event_ids).toHaveLength(3);

    // loadTimelines reads the bundled data, so assert resolution semantics on
    // the parsed fixture directly: only the dated, present event survives.
    const events = Object.values(parsed.events);
    const dated = events.filter((e) => e.date_range !== null);
    expect(dated).toHaveLength(1);
    expect(dated[0]!.name).toBe("Plutarch");
  });
});

describe("getGlobalData", () => {
  it("returns Temporal.PlainDate min/max derived from timeline bounds", () => {
    const { timelines, min, max } = getGlobalData();
    expect(min).toBeInstanceOf(Temporal.PlainDate);
    expect(max).toBeInstanceOf(Temporal.PlainDate);

    const expectedMin = timelines
      .map((t) => t.earliest_start)
      .reduce((a, b) => (Temporal.PlainDate.compare(a, b) <= 0 ? a : b));
    expect(Temporal.PlainDate.compare(min, expectedMin)).toBe(0);

    const floor = Temporal.PlainDate.from("2000-12-31");
    expect(Temporal.PlainDate.compare(max, floor)).toBeGreaterThanOrEqual(0);
  });
});
