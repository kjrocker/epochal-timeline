// Type definitions for the JSON produced by scripts/export_timelines.exs
// (the same payload as GET /timelines/export?format=json).
//
// This mirrors Kyounen.Timelines.export_timelines_grouped/1. Since we generate
// the data for the client, keep this file in sync when that function changes.

/** An ISO 8601 date string, e.g. "2024-01-31". */
export type IsoDate = string;

/** An ISO 8601 datetime string (NaiveDateTime), e.g. "2024-01-31T12:34:56". */
export type IsoDateTime = string;

/** UUID string. */
export type Uuid = string;

/** Event classification (Ecto.Enum). */
export type EventType = "period" | "milestone" | "person";

/** Serialized PgRanges.DateRange. */
export interface DateRange {
  lower: IsoDate | null;
  upper: IsoDate | null;
  lower_inclusive: boolean;
  upper_inclusive: boolean;
}

/**
 * A directed edge to another event, carrying its own date overrides.
 * On a layer-0 event `id` is the child event id; on a layer-1 event it is the
 * parent event id.
 */
export interface EventEdge {
  id: Uuid;
  date_expression: string | null;
  date_range: DateRange | null;
}

interface EventBase {
  id: Uuid;
  name: string | null;
  description: string | null;
  type: EventType | null;
  date_expression: string | null;
  date_range: DateRange | null;
  referenced_event_ids: Uuid[];
  referenced_urls: string[];
  layer: number;
  inserted_at: IsoDateTime;
  updated_at: IsoDateTime;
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
export type ExportedEvent = ParentEvent | ChildEvent;

export interface Timeline {
  id: Uuid;
  name: string | null;
  description: string | null;
  referenced_event_ids: Uuid[];
  referenced_urls: string[];
  inserted_at: IsoDateTime;
  updated_at: IsoDateTime;
  /** Number of directly-attached events. */
  event_count: number;
  /** Earliest lower bound across directly-attached events. */
  earliest_start: IsoDate | null;
  /** Latest upper bound across directly-attached events. */
  latest_end: IsoDate | null;
  /** Directly-attached event ids, ordered by date range. */
  event_ids: Uuid[];
}

/** The full export payload written to timelines.json. */
export interface TimelinesExport {
  /** Keyed by timeline id. */
  timelines: Record<Uuid, Timeline>;
  /**
   * Keyed by event id. The transitive closure of events reachable from any
   * exported timeline (directly-attached events plus their parents/children).
   */
  events: Record<Uuid, ExportedEvent>;
}
