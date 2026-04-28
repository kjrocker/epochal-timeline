import { z } from "zod";
import { Temporal } from "@js-temporal/polyfill";
import data from "./timelines.json";

// Temporal.PlainDate.from requires the ISO 8601 extended-year format for
// negative years (six-digit year with sign), so "-0449-01-01" must be
// rewritten as "-000449-01-01" before parsing.
function normalizeDateString(s: string): string {
  const m = s.match(/^-(\d+)-(\d{2})-(\d{2})$/);
  return m ? `-${m[1].padStart(6, "0")}-${m[2]}-${m[3]}` : s;
}

const PlainDateFromString = z.string().transform((s, ctx) => {
  try {
    return Temporal.PlainDate.from(normalizeDateString(s));
  } catch {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `bad date: ${s}`,
    });
    return z.NEVER;
  }
});

const DateRangeSchema = z.object({
  lower: PlainDateFromString,
  upper: PlainDateFromString,
  lower_inclusive: z.boolean(),
  upper_inclusive: z.boolean(),
});

const EventSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  type: z.string(),
  description: z.string(),
  date_expression: z.string(),
  date_range: DateRangeSchema,
  referenced_event_ids: z.array(z.string()),
  referenced_urls: z.array(z.string()),
  wikipedia_title: z.string().nullable(),
  wikipedia_url: z.string().nullable(),
  inserted_at: z.string(),
  updated_at: z.string(),
});

const TimelineSchema = z.object({
  id: z.string(),
  name: z.string(),
  events: z.array(EventSchema),
  description: z.string(),
  event_count: z.number().int().nonnegative(),
  earliest_start: PlainDateFromString,
  latest_end: PlainDateFromString,
  referenced_event_ids: z.array(z.string()),
  referenced_urls: z.array(z.string()),
  inserted_at: z.string(),
  updated_at: z.string(),
});

export const TimelinesSchema = z.array(TimelineSchema);

export type DateRange = z.infer<typeof DateRangeSchema>;
export type TimelineEvent = z.infer<typeof EventSchema>;
export type Timeline = z.infer<typeof TimelineSchema>;

export function loadTimelines(): Timeline[] {
  return TimelinesSchema.parse(data);
}
