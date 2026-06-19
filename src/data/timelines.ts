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

// --- Parsed export the visualization consumes ------------------------------
//
// We mirror the backend's grouped export faithfully rather than renormalizing
// it: events are keyed by id, dates are parsed to Temporal.PlainDate, nullable
// fields are preserved, and the children/parents edges stay intact. Rendering
// concerns (row layout, bounds, non-null display) are thin derivations on top
// (see ./index.ts). Nullables are coalesced at the edges via the helpers below.

export interface ParsedDateRange {
  lower: Temporal.PlainDate | null;
  upper: Temporal.PlainDate | null;
  lower_inclusive: boolean;
  upper_inclusive: boolean;
}

/**
 * A directed edge to another event, carrying its own per-relationship date
 * override (e.g. a reign vs. a lifespan). `id` is the related event's id.
 */
export interface EventEdge {
  id: string;
  date_expression: string | null;
  date_range: ParsedDateRange | null;
}

interface EventBase {
  id: string;
  name: string | null;
  description: string | null;
  type: string | null;
  date_expression: string | null;
  date_range: ParsedDateRange | null;
  referenced_event_ids: string[];
  referenced_urls: string[];
  inserted_at: string;
  updated_at: string;
}

/** A top-level (layer 0) event, exposing its children edges. */
export interface ParentEvent extends EventBase {
  layer: 0;
  children: EventEdge[];
}

/** A sub-event (layer 1) event, exposing its parent edges. */
export interface ChildEvent extends EventBase {
  layer: 1;
  parents: EventEdge[];
}

/** Events are discriminated by `layer`. */
export type EventNode = ParentEvent | ChildEvent;

export interface TimelineMeta {
  id: string;
  name: string | null;
  description: string | null;
  referenced_event_ids: string[];
  referenced_urls: string[];
  inserted_at: string;
  updated_at: string;
  event_count: number;
  earliest_start: Temporal.PlainDate | null;
  latest_end: Temporal.PlainDate | null;
  event_ids: string[];
}

export interface ParsedExport {
  timelines: Map<string, TimelineMeta>;
  events: Map<string, EventNode>;
}

/**
 * An EventNode whose date_range carries both bounds — the shape the timeline
 * layout (bars, rows, bounds) requires. Use `isDated` to narrow to it.
 */
export type DatedEvent = EventNode & {
  date_range: ParsedDateRange & {
    lower: Temporal.PlainDate;
    upper: Temporal.PlainDate;
  };
};

/** Coalesce a possibly-null event/timeline name for display. */
export const eventName = (e: { name: string | null }): string => e.name ?? "";

/** Narrow an event to one with a fully-dated range. */
export function isDated(e: EventNode): e is DatedEvent {
  return !!e.date_range?.lower && !!e.date_range?.upper;
}

/**
 * Parse the bundled export into the canonical events-by-id map plus timeline
 * metadata. Records become Maps; dates and edges are already parsed by the
 * zod schemas above.
 */
export function loadExport(): ParsedExport {
  const { timelines, events } = TimelinesExportSchema.parse(data);
  return {
    timelines: new Map<string, TimelineMeta>(Object.entries(timelines)),
    events: new Map<string, EventNode>(Object.entries(events)),
  };
}
