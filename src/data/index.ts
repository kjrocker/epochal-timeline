import { Temporal } from "@js-temporal/polyfill";
import { loadExport, isDated } from "./timelines";
import type { EventNode, DatedEvent } from "./timelines";
import { getMaxDate, getMinDate } from "./util";
import { uniqBy } from "ramda";
import { assignRows } from "./assign-rows";
import { materializeChildren } from "./expandable";
import { EXPANDABLE_BARS } from "./config";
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

/**
 * Re-number rows so each expandable parent's band occupies `childRowCount + 1`
 * contiguous rows, shifting every later item down. This keeps every y-coordinate
 * a function of a uniform, contiguous `row`, so `getItemStartY`, `getTotalHeight`,
 * `calculateTimelineHeight`, and `section-label-overlay` all stay correct by
 * construction without edits (policy A: stable height computed once at load).
 *
 * For each item, `newRow = row + Σ childRowCount` over every expandable parent
 * whose original row is strictly above it. The corrected `row_count` is the max
 * occupied row (a parent occupies `[baseRow, baseRow + childRowCount]`) plus one.
 *
 * Pure helper — exported for unit testing.
 */
export function expandBandRows(items: BarItem[]): [BarItem[], number] {
  const expandables = items
    .filter((it) => it.expansion)
    .map((it) => ({ row: it.row, childRowCount: it.expansion!.childRowCount }));

  const shiftFor = (row: number) =>
    expandables.reduce(
      (sum, e) => (e.row < row ? sum + e.childRowCount : sum),
      0,
    );

  const shifted = items.map((it) => ({ ...it, row: it.row + shiftFor(it.row) }));

  let maxOccupied = -1;
  for (const it of shifted) {
    const bottom = it.row + (it.expansion ? it.expansion.childRowCount : 0);
    if (bottom > maxOccupied) maxOccupied = bottom;
  }
  return [shifted, maxOccupied + 1];
}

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
    const [periods_with_rows, base_row_count] = assignRows(periods);

    let periods_final: BarItem[] = periods_with_rows;
    let row_count = base_row_count;

    if (EXPANDABLE_BARS) {
      // Attach materialized children to layer-0 parents that have any, then
      // re-number rows so each parent's band gets `childRowCount + 1` rows.
      const with_expansion: BarItem[] = periods_with_rows.map((p) => {
        if (p.layer === 0 && p.children.length > 0) {
          const expansion = materializeChildren(p, events);
          if (expansion.segments.length > 0) return { ...p, expansion };
        }
        return p;
      });
      [periods_final, row_count] = expandBandRows(with_expansion);
    }

    renders.push({
      id: t.id,
      name: t.name,
      periods: periods_final,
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
