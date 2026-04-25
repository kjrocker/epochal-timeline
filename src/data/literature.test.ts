import { describe, it, expect } from "vitest";
import {
  LiteratureEventSchema,
  adaptLiteratureEvent,
  loadLiterature,
} from "./literature";

const sampleEvent = {
  event_name: "Plutarch",
  event_id: "019da58a-f319-788d-bb27-c6fa1648e923",
  timeline_id: "x",
  event_date_expression: "c. 46 to 120 CE",
  event_date_range: {
    upper: "0121-01-01",
    lower: "0046-01-01",
    lower_inclusive: true,
    upper_inclusive: false,
  },
  event_description: "Greek and later Roman philosopher.",
  event_inserted_at: "2026-04-19T11:40:40Z",
  event_type: "period",
  event_updated_at: "2026-04-19T11:40:40Z",
  event_referenced_urls: [],
  event_wikipedia_url: null,
};

const bceEvent = {
  ...sampleEvent,
  event_name: "Hebrew Bible",
  event_date_expression: "450 BC to 2nd century CE",
  event_date_range: {
    upper: "0200-01-01",
    lower: "-0449-01-01",
    lower_inclusive: true,
    upper_inclusive: false,
  },
};

describe("LiteratureEventSchema", () => {
  it("accepts a representative row", () => {
    expect(() => LiteratureEventSchema.parse(sampleEvent)).not.toThrow();
  });

  it("accepts null event_wikipedia_url", () => {
    const parsed = LiteratureEventSchema.parse(sampleEvent);
    expect(parsed.event_wikipedia_url).toBeNull();
  });
});

describe("adaptLiteratureEvent", () => {
  it("maps core fields to the Period shape", () => {
    const period = adaptLiteratureEvent(LiteratureEventSchema.parse(sampleEvent));
    expect(period.id).toBe("019da58a-f319-788d-bb27-c6fa1648e923");
    expect(period.name).toBe("Plutarch");
    expect(period.description).toBe("Greek and later Roman philosopher.");
    expect(period.startDate).toBe("0046-01-01");
    expect(period.endDate).toBe("0121-01-01");
  });

  it("leaves taxonomy fields empty", () => {
    const period = adaptLiteratureEvent(LiteratureEventSchema.parse(sampleEvent));
    expect(period.continents).toEqual([]);
    expect(period.regions).toEqual([]);
    expect(period.type).toEqual([]);
    expect(period.group).toBe("");
  });

  it("parses CE date ranges into UTC Dates", () => {
    const period = adaptLiteratureEvent(LiteratureEventSchema.parse(sampleEvent));
    expect(period.start.getUTCFullYear()).toBe(46);
    expect(period.end.getUTCFullYear()).toBe(121);
  });

  it("parses BCE (negative-year) date ranges", () => {
    const period = adaptLiteratureEvent(LiteratureEventSchema.parse(bceEvent));
    expect(period.start.getUTCFullYear()).toBe(-449);
    expect(period.end.getUTCFullYear()).toBe(200);
  });

  it("leaves wikipedia undefined when source url is null", () => {
    const period = adaptLiteratureEvent(LiteratureEventSchema.parse(sampleEvent));
    expect(period.wikipedia).toBeUndefined();
  });
});

describe("loadLiterature", () => {
  it("loads and adapts every row in the bundled JSONL", () => {
    const periods = loadLiterature();
    expect(periods.length).toBeGreaterThan(0);
    for (const p of periods) {
      expect(p.start).toBeInstanceOf(Date);
      expect(p.end).toBeInstanceOf(Date);
      expect(Number.isNaN(p.start.getTime())).toBe(false);
      expect(Number.isNaN(p.end.getTime())).toBe(false);
      expect(p.name.length).toBeGreaterThan(0);
    }
  });
});
