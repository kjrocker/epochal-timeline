import { describe, it, expect } from "vitest";
import { Temporal } from "@js-temporal/polyfill";
import { TimelinesSchema, loadTimelines } from "./timelines";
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
  wikipedia_title: null,
  wikipedia_url: null,
  inserted_at: "2026-04-19T11:40:40Z",
  updated_at: "2026-04-19T11:40:40Z",
};

const bceEvent = {
  ...ceEvent,
  id: "019da567-5590-7009-8bc2-e984bbc72880",
  name: "Hebrew Bible",
  date_expression: "450 BC to 2nd century CE",
  date_range: {
    upper: "0200-01-01",
    lower: "-0449-01-01",
    lower_inclusive: true,
    upper_inclusive: false,
  },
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
};

describe("TimelinesSchema", () => {
  it("accepts a CE event", () => {
    expect(() =>
      TimelinesSchema.parse([{ ...baseTimeline, events: [ceEvent] }]),
    ).not.toThrow();
  });

  it("accepts a BCE event and parses negative year", () => {
    const parsed = TimelinesSchema.parse([
      {
        ...baseTimeline,
        earliest_start: "-0449-01-01",
        latest_end: "0200-01-01",
        events: [bceEvent],
      },
    ]);
    expect(parsed[0].events[0].date_range.lower.year).toBe(-449);
    expect(parsed[0].earliest_start.year).toBe(-449);
  });

  it("rejects a malformed date string", () => {
    expect(() =>
      TimelinesSchema.parse([
        {
          ...baseTimeline,
          events: [
            {
              ...ceEvent,
              date_range: { ...ceEvent.date_range, lower: "not-a-date" },
            },
          ],
        },
      ]),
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
    const timelines = loadTimelines();
    const events = timelines.flatMap((t) => t.events);
    const hebrewBible = events.find((e) => e.name === "Hebrew Bible");
    expect(hebrewBible).toBeDefined();
    expect(hebrewBible!.date_range.lower.year).toBe(-449);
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
