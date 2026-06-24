/**
 * Tunable data-layer knobs the visualization reads at build/load time.
 *
 * These are intentionally plain constants (not env/flags) so they can be edited
 * and eyeballed directly. See docs/plans/parent-child-semantic-zoom.md §4.5.
 */

import type { OverlapStrategy } from "./resolve-overlaps";

export interface OverlapResolutionConfig {
  /**
   * How to resolve the boundary when two adjacent child reigns overlap (e.g. a
   * pope ending in "177" and the next starting in "177"):
   *  - "midpoint":   split the contested span down the middle (favors neither)
   *  - "start-wins": the later reign's start is authoritative; trim the earlier
   *  - "end-wins":   the earlier reign's end is authoritative; push the later
   */
  strategy: OverlapStrategy;
  /**
   * Overlaps at or below this many years are treated as boundary/rounding
   * artifacts and auto-resolved silently. Larger overlaps are genuine data
   * problems: they are flagged as anomalies and NOT trimmed (so the conflict
   * stays visible) rather than being silently distorted. See §4.3.
   */
  maxAutoResolveYears: number;
}

export const OVERLAP_RESOLUTION: OverlapResolutionConfig = {
  strategy: "midpoint",
  maxAutoResolveYears: 2,
};

/**
 * Dev flag for Phase 2 of the parent-child semantic-zoom reveal: when true,
 * expandable parents (e.g. The Papacy) render their children as individual
 * clickable segments filling the parent's band instead of a single bar.
 *
 * Temporary scaffold — Phase 3 (the LOD ladder) deletes this constant and the
 * always-on behavior it gates. See docs/plans/parent-child-semantic-zoom.md.
 */
export const EXPANDABLE_BARS = true;
