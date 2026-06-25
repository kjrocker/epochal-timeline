import { LOD_BREAKPOINTS, LOD_HYSTERESIS } from "../components/constants";

/** Discrete level-of-detail rungs for an expandable band (0 = collapsed). */
export type Lod = 0 | 1 | 2 | 3;

/**
 * Per-parent manual override of the zoom-driven rung. `auto` defers to the
 * hysteresis ladder; `forced-collapsed` pins the band to LOD 0; `forced-open`
 * keeps it expanded (never collapses) but lets the auto rung keep climbing so
 * labels still reveal only where they fit — "highest rung that fits".
 */
export type OverrideMode = "auto" | "forced-open" | "forced-collapsed";

/** Apply a manual override on top of the auto (zoom-driven) rung. Pure. */
export function applyOverride(autoRung: Lod, override: OverrideMode): Lod {
  if (override === "forced-collapsed") return 0;
  if (override === "forced-open") return Math.max(1, autoRung) as Lod;
  return autoRung;
}

/** Median of a list of numbers (0 for an empty list). Mutates nothing. */
export function median(nums: number[]): number {
  if (nums.length === 0) return 0;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1]! + sorted[mid]!) / 2
    : sorted[mid]!;
}

// Enter threshold (px) to *step up into* each rung. Rung 0 is the floor.
const ENTER: Record<Lod, number> = {
  0: 0,
  1: LOD_BREAKPOINTS.subdivide,
  2: LOD_BREAKPOINTS.represent,
  3: LOD_BREAKPOINTS.individual,
};

/**
 * Hysteresis-aware rung selection. Pure — the caller owns `current`, so this is
 * the anti-flicker core: stepping up and stepping down use different thresholds,
 * leaving a dead-band where the rung does not change.
 *
 *  - Step **up** to the next rung when `medianSegPx ≥ ENTER[next]`.
 *  - Step **down** out of the current rung only when
 *    `medianSegPx < ENTER[current] × (1 − LOD_HYSTERESIS)`.
 *
 * Both directions iterate so a large jump (e.g. a snap-zoom) settles in one call.
 */
export function selectLod(medianSegPx: number, current: Lod): Lod {
  let rung = current;

  // Step up while the next rung's enter threshold is met.
  while (rung < 3 && medianSegPx >= ENTER[(rung + 1) as Lod]) {
    rung = (rung + 1) as Lod;
  }

  // Step down while we're below the current rung's exit threshold.
  while (rung > 0 && medianSegPx < ENTER[rung] * (1 - LOD_HYSTERESIS)) {
    rung = (rung - 1) as Lod;
  }

  return rung;
}
