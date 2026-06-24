import { Temporal } from "@js-temporal/polyfill";

/**
 * Resolve the boundary ambiguity that makes nominally-sequential events (e.g.
 * papal reigns) appear to overlap. Year-granularity expansion turns "33 AD to
 * 67 AD" into the half-open range [0033-01-01, 0068-01-01) and "67 AD to 79 AD"
 * into [0067-01-01, 0080-01-01) — both claim the year 67, a 1-year overlap for
 * a succession that really happened on a single (unknown) day.
 *
 * Ranges are half-open: [lower, upper), `upper` exclusive. Two ranges overlap
 * iff one's lower is strictly before the other's upper; merely touching
 * (a.upper === b.lower) is NOT an overlap — matching `assignRows`.
 *
 * See docs/plans/parent-child-semantic-zoom.md §4.
 */

export type OverlapStrategy = "midpoint" | "start-wins" | "end-wins";

export interface ResolveOptions {
  strategy: OverlapStrategy;
  /** Overlaps wider than this (in days) are flagged as anomalies, not trimmed. */
  maxAutoResolveDays: number;
}

export interface OverlapDiagnostic {
  /** The earlier segment (the one reaching furthest right). */
  aId: string;
  /** The later segment that overlapped it. */
  bId: string;
  overlapDays: number;
  /**
   *  - "resolved": small overlap, boundary moved per `strategy`
   *  - "flagged":  overlap too wide to auto-resolve; ranges left intact, marked anomaly
   *  - "clamped":  resolution would have inverted a range; collapsed to zero-width
   */
  action: "resolved" | "flagged" | "clamped";
  strategy: OverlapStrategy;
}

type Seg = {
  id: string;
  date_range: { lower: Temporal.PlainDate; upper: Temporal.PlainDate };
};

const cmp = Temporal.PlainDate.compare;
const daysBetween = (a: Temporal.PlainDate, b: Temporal.PlainDate): number =>
  a.until(b, { largestUnit: "day" }).days;
/** Midpoint of [a, b), floored to a whole day (documented tie-break). */
const midpoint = (
  a: Temporal.PlainDate,
  b: Temporal.PlainDate,
): Temporal.PlainDate => a.add({ days: Math.floor(daysBetween(a, b) / 2) });

/**
 * Resolve overlaps in a set of dated segments. Pure: returns new segments (the
 * input is not mutated), each tagged with `anomaly`, plus a diagnostics list.
 *
 * The resolved segments are non-overlapping EXCEPT where an overlap was flagged
 * (too wide to auto-resolve) — those are left intact so a downstream packer
 * (`assignRows`) stacks them onto another row, keeping the data conflict visible
 * rather than hiding it.
 */
export function resolveOverlaps<T extends Seg>(
  segments: T[],
  { strategy, maxAutoResolveDays }: ResolveOptions,
): { resolved: (T & { anomaly: boolean })[]; diagnostics: OverlapDiagnostic[] } {
  const sorted = [...segments].sort(
    (a, b) =>
      cmp(a.date_range.lower, b.date_range.lower) ||
      cmp(a.date_range.upper, b.date_range.upper),
  );

  const resolved: (T & { anomaly: boolean })[] = [];
  const diagnostics: OverlapDiagnostic[] = [];

  for (const seg of sorted) {
    // Work on a fresh copy so callers' inputs stay untouched.
    const cur = {
      ...seg,
      anomaly: false,
      date_range: { lower: seg.date_range.lower, upper: seg.date_range.upper },
    } as T & { anomaly: boolean };

    // Frontier owner = the already-emitted segment reaching furthest right.
    // Comparing against the frontier (rather than just the previous segment)
    // also catches overlaps with an earlier long segment in a 3-way tangle.
    // O(n) per step; n is small (a few hundred children at most).
    let owner: (T & { anomaly: boolean }) | null = null;
    for (const r of resolved) {
      if (owner === null || cmp(r.date_range.upper, owner.date_range.upper) > 0) {
        owner = r;
      }
    }

    if (owner && cmp(cur.date_range.lower, owner.date_range.upper) < 0) {
      const overlapDays = daysBetween(cur.date_range.lower, owner.date_range.upper);
      let action: OverlapDiagnostic["action"];

      if (overlapDays <= maxAutoResolveDays) {
        if (strategy === "start-wins") {
          owner.date_range.upper = cur.date_range.lower;
        } else if (strategy === "end-wins") {
          cur.date_range.lower = owner.date_range.upper;
        } else {
          const boundary = midpoint(cur.date_range.lower, owner.date_range.upper);
          owner.date_range.upper = boundary;
          cur.date_range.lower = boundary;
        }
        action = "resolved";
      } else {
        cur.anomaly = true;
        action = "flagged";
      }

      // Never emit an inverted (lower >= upper) range. This is the provable
      // failure mode of trim-based strategies on short reigns / wide overlaps:
      // clamp to a zero-width point and flag rather than render nonsense.
      if (cmp(owner.date_range.lower, owner.date_range.upper) >= 0) {
        owner.date_range.upper = owner.date_range.lower;
        owner.anomaly = true;
        action = "clamped";
      }
      if (cmp(cur.date_range.lower, cur.date_range.upper) >= 0) {
        cur.date_range.lower = cur.date_range.upper;
        cur.anomaly = true;
        action = "clamped";
      }

      diagnostics.push({ aId: owner.id, bId: cur.id, overlapDays, action, strategy });
    }

    resolved.push(cur);
  }

  return { resolved, diagnostics };
}
