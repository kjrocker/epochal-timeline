# src/data/CLAUDE.md

The data layer is the app's **"backend"**: it owns everything between the bundled
export on disk and the row-packed render model the SVG components consume. No
component reaches into the raw export — it reads `getGlobalData()` and friends.

## Overview

The pipeline, front to back:

```
timelines.json  →  validate (Zod)  →  parse dates (Temporal)  →  assign rows
                                                                      │
                  materialize expandable children  ←──────────────────┘
                                  │
                  re-number rows (expandBandRows)  →  TimelineRender[]
```

Aggregated entry points (in `src/data/index.ts`):

| Function | Returns |
| --- | --- |
| `getGlobalData()` | `{ events, timelines: TimelineRender[], min, max }` — the render model + canonical event map + date bounds |
| `loadExport()` | Re-exported from `timelines.ts`; the raw parsed export (`{ timelines, events }` as Maps) |

The static source is **`timelines.json`** (a normalized export mirroring
`timelines.d.ts`), parsed once at load by `loadExport()`. The `periods.csv` /
`milestones.csv` files are upstream authoring inputs and are **not** read by the
runtime pipeline — `loadExport` consumes the JSON.

## Data model — `src/data/timelines.ts`

Events are a **discriminated union on `layer`**:

| Type | `layer` | Edge field | Role |
| --- | --- | --- | --- |
| `ParentEvent` | `0` | `children: EventEdge[]` | Top-level band (e.g. "The Papacy") |
| `ChildEvent` | `1` | `parents: EventEdge[]` | Sub-event (e.g. a single pope) |

`EventNode = ParentEvent | ChildEvent`; narrow with `isDated()` to a `DatedEvent`
(both bounds present) before any layout math.

**`ParsedDateRange`** is half-open `[lower, upper)` — `upper` is exclusive. Two
ranges overlap iff one's `lower` is strictly before the other's `upper`; merely
touching (`a.upper === b.lower`) is **not** an overlap. This convention is shared
by `resolveOverlaps` and `assignRows` and must stay consistent across them.

**The two-date subtlety.** A child carries *two* date ranges:

- its own `node.date_range` — the person's **lifespan**, and
- the parent→child **`EventEdge.date_range`** — the **reign** (the relationship).

The timeline draws the **reign**, falling back to the lifespan only when the edge
lacks a range. So "Pope X" appears on the Papacy band for the years he was pope,
not the years he was alive.

Negative (BCE) years need the ISO 8601 extended-year form (six-digit signed
year); `normalizeDateString` rewrites `"-449-01-01"` → `"-000449-01-01"` before
`Temporal.PlainDate.from`. Zod schemas (`TimelinesExportSchema`) do all parsing
and validation; downstream types are `z.infer<>` derivations.

## Overlap resolution — `config.ts` + `resolve-overlaps.ts`

Year-granularity dates make nominally-sequential reigns appear to overlap (a pope
ending in "1774" and the next starting in "1774" both claim that year).
`resolveOverlaps(segments, { strategy, maxAutoResolveDays })` repairs this. It is
**pure** (returns new segments, input untouched) and half-open aware.

It runs a **forward sweep** comparing each segment against the *frontier* — the
already-emitted segment reaching furthest right — which also catches overlaps with
an earlier long segment in a 3-way tangle.

`OVERLAP_RESOLUTION` (in `config.ts`) is the build-time knob:

```ts
export const OVERLAP_RESOLUTION = { strategy: "midpoint", maxAutoResolveYears: 2 };
```

| Strategy (`OverlapStrategy`) | Boundary rule when two reigns overlap |
| --- | --- |
| `"midpoint"` (default) | Split the contested span down the middle |
| `"start-wins"` | Later reign's start is authoritative; trim the earlier |
| `"end-wins"` | Earlier reign's end is authoritative; push the later |

`maxAutoResolveYears` (default **2**) is converted to days inside
`materializeChildren` (`× 365.25`, rounded). Behavior by overlap width:

- **≤ threshold** → boundary moved per `strategy`; diagnostic `action: "resolved"`.
- **> threshold** → a genuine data conflict: ranges left **intact** and the later
  segment marked `anomaly: true` (so the packer stacks it onto a second row and the
  conflict stays visible); diagnostic `action: "flagged"`.
- **would invert a range** (`lower >= upper`) → clamped to zero-width + flagged;
  diagnostic `action: "clamped"`. Never emits an inverted range.

Each diagnostic is `{ aId, bId, overlapDays, action, strategy }`.

## Materializing children — `expandable.ts`

`materializeChildren(parent, events, config = OVERLAP_RESOLUTION)` →
`MaterializedChildren { parentId, segments, childRowCount, diagnostics }`.

Pipeline:

1. For each `parent.children` edge, resolve the node in `events`; **skip** missing
   nodes and any with no usable range.
2. Reign range = `edge.date_range ?? node.date_range` (reign, else lifespan).
3. Build a `ChildSegment` carrying `reignDays`, `hasDetail` (has a description or
   referenced URLs), and `importance = reignDays × (hasDetail ? 1.5 : 1)` — the
   precomputed LOD reveal-priority score.
4. `resolveOverlaps(...)` → 5. `assignRows(...)`.

`childRowCount` is a **0-based max row index**: rows actually used =
`childRowCount + 1`. `0` means everything fits a single row.

## Wiring into the render model — `index.ts`

`getGlobalData()` builds each `TimelineRender` then, for every **layer-0 parent
with ≥1 child**, calls `materializeChildren`; if it yields ≥1 segment the result
is attached as `BarItem.expansion`. Then **`expandBandRows(items)`** re-numbers
rows so each expandable band occupies `childRowCount + 1` contiguous rows,
shifting every later item down (`newRow = row + Σ childRowCount` over expandables
strictly above it). This is **policy A**: a stable height computed once at load, so
`getItemStartY`, `getTotalHeight`, and `section-label-overlay` stay correct by
construction with no edits. `expandBandRows` is pure and unit-tested.

**Gating split (important).** `expansion` is *always* attached in the data layer
whenever a parent has materializable children. Whether to actually *subdivide*
into the LOD ladder is a **renderer** decision: `timeline-bar-section.tsx` only
renders `<ExpandableBar>` when `expansion.segments.length >=
MIN_CHILDREN_TO_SUBDIVIDE` (= 3), else a `PlainBar`. A 1-child parent (Classical
Japan, Islamic Golden Age) therefore degrades gracefully to a plain bar; its
materialized `expansion` reserved no extra rows (`childRowCount === 0`), so layout
is unaffected either way.

## Config is build-time — deferred live URL param

`OVERLAP_RESOLUTION` is read **once, at load**, as `materializeChildren`'s default
config argument. It is **not reactive** — changing it requires a reload.

To promote `strategy` to a live URL param (plan §9.7) you would:

1. Validate `?strategy` in `routes/index.tsx`'s `validateSearch` — the same
   hand-rolled `typeof === "string"` pattern already used for `?period` (no Zod).
2. Thread the config through `getGlobalData` → `materializeChildren` →
   `resolveOverlaps`, re-materializing on change.

**Deferred for now.** Cost: every change recomputes all ~258 Papacy segments; the
current design freezes resolution at load, which is cheaper and simpler.

## Testing

Vitest under `TZ=UTC` (for timezone-stable dates). Co-located `*.test.ts`:

| Test | Covers |
| --- | --- |
| `resolve-overlaps.test.ts` | Half-open sweep, the 3 strategies, threshold, flagged/clamped anomalies |
| `expand-band-rows.test.ts` | Row reservation / re-numbering (policy A) |
| `assign-rows.test.ts` | Greedy non-overlap row packing |
| `timelines.test.ts` | Export parsing, date normalization, schema validation |

## Files

| File | Role |
| --- | --- |
| `timelines.ts` | Zod schemas, parsed types, `loadExport()`, `isDated()` |
| `config.ts` | `OVERLAP_RESOLUTION` build-time knob, `OverlapResolutionConfig` |
| `resolve-overlaps.ts` | `resolveOverlaps()` — pure overlap repair + diagnostics |
| `assign-rows.ts` | `assignRows()` — greedy non-overlapping row packing |
| `expandable.ts` | `materializeChildren()` — edges → resolved, packed segments |
| `index.ts` | `getGlobalData()`, `expandBandRows()`, `TimelineRender` |
| `util.ts` | `getMinDate` / `getMaxDate` bounds helpers |
| `timelines.json` / `timelines.d.ts` | Bundled normalized export + its shape |
</content>
</invoke>
