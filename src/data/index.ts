import { Temporal } from "@js-temporal/polyfill";
import { loadExport, isDated } from "./timelines";
import type { EventNode, DatedEvent } from "./timelines";
import { getMaxDate, getMinDate } from "./util";
import { uniqBy } from "ramda";
import { assignRows } from "./assign-rows";
import type { BarItem } from "../components/timeline-bar-section";

export { loadExport, eventName, isDated } from "./timelines";
export type {
  ParsedDateRange,
  EventEdge,
  EventNode,
  ParentEvent,
  ChildEvent,
  DatedEvent,
  TimelineMeta,
  ParsedExport,
} from "./timelines";

/** A timeline rendered as bars/milestones — derived from a TimelineMeta. */
export interface TimelineRender {
  id: string;
  name: string | null;
  periods: BarItem[];
  milestones: DatedEvent[];
  row_count: number;
}

export function getGlobalData(): {
  events: Map<string, EventNode>;
  timelines: TimelineRender[];
  min: Temporal.PlainDate;
  max: Temporal.PlainDate;
} {
  const { timelines, events } = loadExport();

  const renders: TimelineRender[] = [];
  for (const t of timelines.values()) {
    // Resolve directly-attached ids against the canonical map, dropping ids
    // that are missing or lack a usable date_range. Children pulled in only as
    // sub-events stay in `events` but never enter the bar/overlap math.
    const dated = t.event_ids
      .map((id) => events.get(id))
      .filter((e): e is EventNode => e !== undefined)
      .filter(isDated);
    if (dated.length === 0) continue;

    // Treat null/non-"milestone" types as periods, matching prior behavior.
    const periods = dated.filter((e) => e.type !== "milestone");
    const milestones = dated.filter((e) => e.type === "milestone");
    const [periods_with_rows, row_count] = assignRows(periods);
    renders.push({
      id: t.id,
      name: t.name,
      periods: periods_with_rows,
      milestones,
      row_count,
    });
  }

  // Bounds come from the dated resolved events, so they're always present and
  // consistent with what we draw.
  const datedAll = uniqBy(
    (e: DatedEvent) => e.id,
    renders.flatMap((r) => [...r.periods, ...r.milestones] as DatedEvent[]),
  );
  const bounds = datedAll.map((e) => ({
    start: e.date_range.lower,
    end: e.date_range.upper,
  }));

  return {
    events,
    timelines: renders,
    min: getMinDate(bounds),
    max: getMaxDate(bounds, Temporal.PlainDate.from("2000-12-31")),
  };
}
