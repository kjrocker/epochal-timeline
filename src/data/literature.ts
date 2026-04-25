import { z } from "zod";
import { parseJsonl } from "./jsonl";
import type { Period } from "./periods";
import literatureJsonl from "./literature-export.jsonl?raw";

const DateRangeSchema = z.object({
  lower: z.string(),
  upper: z.string(),
  lower_inclusive: z.boolean(),
  upper_inclusive: z.boolean(),
});

export const LiteratureEventSchema = z.object({
  event_id: z.string(),
  event_name: z.string().min(1),
  event_description: z.string(),
  event_date_expression: z.string().min(1),
  event_date_range: DateRangeSchema,
  event_type: z.string(),
  event_wikipedia_url: z.string().nullable(),
  event_referenced_urls: z.array(z.string()),
});

export type LiteratureEvent = z.infer<typeof LiteratureEventSchema>;

/**
 * Parse an ISO-style date string that may carry a leading "-" for BCE.
 * JS Date can't reliably round-trip year < 100 via string parsing, so build
 * a Date in a safe year and shift via setUTCFullYear.
 */
function parseHistoricalDate(s: string): Date {
  const m = s.match(/^(-?)(\d{1,6})-(\d{2})-(\d{2})/);
  if (!m) throw new Error(`Invalid historical date: ${s}`);
  const [, sign, yearStr, monthStr, dayStr] = m;
  const year = (sign === "-" ? -1 : 1) * parseInt(yearStr, 10);
  const d = new Date(Date.UTC(2000, parseInt(monthStr, 10) - 1, parseInt(dayStr, 10)));
  d.setUTCFullYear(year);
  return d;
}

/**
 * Convert a JSONL literature event into a Period for the timeline UI.
 * Continents/regions/type/group are intentionally left empty — the JSONL
 * source does not carry this taxonomy and the user has opted to ignore it.
 */
export function adaptLiteratureEvent(event: LiteratureEvent): Period {
  return {
    id: event.event_id,
    name: event.event_name,
    startDate: event.event_date_range.lower,
    endDate: event.event_date_range.upper,
    description: event.event_description,
    wikipedia: event.event_wikipedia_url ?? undefined,
    continents: [],
    regions: [],
    type: [],
    group: "",
    start: parseHistoricalDate(event.event_date_range.lower),
    end: parseHistoricalDate(event.event_date_range.upper),
  };
}

export function loadLiterature(): Period[] {
  return parseJsonl(literatureJsonl, LiteratureEventSchema).map(adaptLiteratureEvent);
}
