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

// --- Schemas mirroring timelines.d.ts (the normalized export) ---------------

const DateRangeSchema = z.object({
  lower: PlainDateFromString.nullable(),
  upper: PlainDateFromString.nullable(),
  lower_inclusive: z.boolean(),
  upper_inclusive: z.boolean(),
});

const EventEdgeSchema = z.object({
  id: z.string(),
  date_expression: z.string().nullable(),
  date_range: DateRangeSchema.nullable(),
});

const EventBaseSchema = z.object({
  id: z.string(),
  name: z.string().nullable(),
  description: z.string().nullable(),
  type: z.string().nullable(),
  date_expression: z.string().nullable(),
  date_range: DateRangeSchema.nullable(),
  referenced_event_ids: z.array(z.string()),
  referenced_urls: z.array(z.string()),
  inserted_at: z.string(),
  updated_at: z.string(),
});

const ExportedEventSchema = z.discriminatedUnion("layer", [
  EventBaseSchema.extend({
    layer: z.literal(0),
    children: z.array(EventEdgeSchema),
  }),
  EventBaseSchema.extend({
    layer: z.literal(1),
    parents: z.array(EventEdgeSchema),
  }),
]);

const TimelineExportSchema = z.object({
  id: z.string(),
  name: z.string().nullable(),
  description: z.string().nullable(),
  referenced_event_ids: z.array(z.string()),
  referenced_urls: z.array(z.string()),
  inserted_at: z.string(),
  updated_at: z.string(),
  event_count: z.number().int().nonnegative(),
  earliest_start: PlainDateFromString.nullable(),
  latest_end: PlainDateFromString.nullable(),
  event_ids: z.array(z.string()),
});

export const TimelinesExportSchema = z.object({
  timelines: z.record(z.string(), TimelineExportSchema),
  events: z.record(z.string(), ExportedEventSchema),
});

export type DateRangeExport = z.infer<typeof DateRangeSchema>;
export type ExportedEvent = z.infer<typeof ExportedEventSchema>;
export type TimelinesExport = z.infer<typeof TimelinesExportSchema>;

// --- Resolved shape the visualization consumes -----------------------------
//
// We renormalize the export back into the array-of-timelines-with-embedded-
// `events` shape the UI already reads, coalescing the now-nullable fields so
// downstream code can keep treating them as plain strings / non-null dates.

export interface DateRange {
  lower: Temporal.PlainDate;
  upper: Temporal.PlainDate;
  lower_inclusive: boolean;
  upper_inclusive: boolean;
}

export interface TimelineEvent {
  id: string;
  name: string;
  type: string;
  description: string;
  date_expression: string;
  date_range: DateRange;
  referenced_event_ids: string[];
  referenced_urls: string[];
}

export interface Timeline {
  id: string;
  name: string;
  description: string;
  event_count: number;
  earliest_start: Temporal.PlainDate;
  latest_end: Temporal.PlainDate;
  referenced_event_ids: string[];
  referenced_urls: string[];
  inserted_at: string;
  updated_at: string;
  events: TimelineEvent[];
}

// A resolved event must have a fully-dated range to be placed on the timeline.
function resolveEvent(event: ExportedEvent): TimelineEvent | null {
  const dr = event.date_range;
  if (!dr || !dr.lower || !dr.upper) return null;
  return {
    id: event.id,
    name: event.name ?? "",
    type: event.type ?? "",
    description: event.description ?? "",
    date_expression: event.date_expression ?? "",
    date_range: {
      lower: dr.lower,
      upper: dr.upper,
      lower_inclusive: dr.lower_inclusive,
      upper_inclusive: dr.upper_inclusive,
    },
    referenced_event_ids: event.referenced_event_ids,
    referenced_urls: event.referenced_urls,
  };
}

export function loadTimelines(): Timeline[] {
  const { timelines, events } = TimelinesExportSchema.parse(data);

  const resolved: Timeline[] = [];
  for (const t of Object.values(timelines)) {
    // Resolve event_ids via the top-level events map, dropping ids that are
    // missing or lack a usable date_range. Unattached closure events (events
    // pulled in only as a parent/child of an attached one) and date-less
    // events are intentionally excluded this pass — hierarchy and person-
    // specific rendering are deferred.
    const resolvedEvents = t.event_ids
      .map((id) => events[id])
      .filter((e): e is ExportedEvent => e !== undefined)
      .map(resolveEvent)
      .filter((e): e is TimelineEvent => e !== null);

    // Drop timelines with no dated events to render.
    if (resolvedEvents.length === 0) continue;

    // Derive bounds from the resolved events rather than the (now-nullable)
    // export fields, so they're always present and consistent with what we draw.
    let earliest = resolvedEvents[0]!.date_range.lower;
    let latest = resolvedEvents[0]!.date_range.upper;
    for (const e of resolvedEvents) {
      if (Temporal.PlainDate.compare(e.date_range.lower, earliest) < 0) {
        earliest = e.date_range.lower;
      }
      if (Temporal.PlainDate.compare(e.date_range.upper, latest) > 0) {
        latest = e.date_range.upper;
      }
    }

    resolved.push({
      id: t.id,
      name: t.name ?? "",
      description: t.description ?? "",
      event_count: t.event_count,
      earliest_start: earliest,
      latest_end: latest,
      referenced_event_ids: t.referenced_event_ids,
      referenced_urls: t.referenced_urls,
      inserted_at: t.inserted_at,
      updated_at: t.updated_at,
      events: resolvedEvents,
    });
  }

  return resolved;
}
