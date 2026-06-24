import { Temporal } from "@js-temporal/polyfill";
import type { EventNode, ParentEvent } from "./timelines";
import { assignRows } from "./assign-rows";
import {
  resolveOverlaps,
  type OverlapDiagnostic,
} from "./resolve-overlaps";
import { OVERLAP_RESOLUTION, type OverlapResolutionConfig } from "./config";

/**
 * Turn a parent event's child edges into renderable, overlap-resolved segments.
 *
 * This is the data half of the semantic-zoom reveal (Phase 1). It runs the
 * pipeline but produces no UI: edges -> reign ranges -> overlap resolution ->
 * row packing. See docs/plans/parent-child-semantic-zoom.md §6.1.
 *
 * A child carries two date ranges; we draw the REIGN (the parent->child edge
 * range), falling back to the child's own range only if the edge lacks one.
 */

const DAYS_PER_YEAR = 365.25;

export interface ChildSegment {
  id: string;
  name: string | null;
  type: string | null;
  date_range: { lower: Temporal.PlainDate; upper: Temporal.PlainDate };
  /** Length of the reign in days — the primary importance signal. */
  reignDays: number;
  /** Curated (has a description or links) → notable, boosts importance. */
  hasDetail: boolean;
  /** Precomputed reveal-priority score (Phase 3 consumes this). */
  importance: number;
}

export interface MaterializedChildren {
  parentId: string;
  /** Overlap-resolved, row-packed segments (start-sorted). */
  segments: (ChildSegment & { anomaly: boolean; row: number })[];
  /** Highest row index used; 0 means everything fits a single row. */
  childRowCount: number;
  diagnostics: OverlapDiagnostic[];
}

/**
 * Resolve `parent.children` against the canonical events map and materialize
 * them into overlap-resolved, row-packed segments.
 */
export function materializeChildren(
  parent: ParentEvent,
  events: Map<string, EventNode>,
  config: OverlapResolutionConfig = OVERLAP_RESOLUTION,
): MaterializedChildren {
  const maxAutoResolveDays = Math.round(config.maxAutoResolveYears * DAYS_PER_YEAR);

  const raw: ChildSegment[] = [];
  for (const edge of parent.children) {
    const node = events.get(edge.id);
    if (!node) continue;
    // Prefer the edge (reign) range; fall back to the node's own (lifespan).
    const dr = edge.date_range ?? node.date_range;
    if (!dr?.lower || !dr?.upper) continue;

    const reignDays = dr.lower.until(dr.upper, { largestUnit: "day" }).days;
    const hasDetail = !!node.description || node.referenced_urls.length > 0;
    raw.push({
      id: node.id,
      name: node.name,
      type: node.type,
      date_range: { lower: dr.lower, upper: dr.upper },
      reignDays,
      hasDetail,
      importance: reignDays * (hasDetail ? 1.5 : 1),
    });
  }

  const { resolved, diagnostics } = resolveOverlaps(raw, {
    strategy: config.strategy,
    maxAutoResolveDays,
  });
  const [segments, childRowCount] = assignRows(resolved);

  return { parentId: parent.id, segments, childRowCount, diagnostics };
}
