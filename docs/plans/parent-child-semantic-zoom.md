# Plan: Semantic-Zoom Reveal of Child Events (and Overlap Resolution)

**Scope:** A multi-session feature. Each numbered Phase in §10 is sized to be a self-contained
session with its own acceptance criteria.
**Driving example:** "The Papacy" — one parent bar today, 258 child popes underneath it.

---

## 0. Current state (read this first)

| Phase | Status | Notes |
| --- | --- | --- |
| **1 — Overlap resolution (data only)** | ✅ **Done** | Committed; no rendering touched. |
| **2 — Render fully-expanded band (LOD 3, dev-flagged)** | ✅ **Done** | Committed; `EXPANDABLE_BARS` on. |
| **3 — LOD ladder + transitions (+ zoom bump)** | ✅ **Done** | Committed `316fa03`. Absorbed the old "Phase 4 — Deeper zoom": the bump (`MIN_VIEW_WIDTH 200→70`) landed here. |
| **4 — Manual override + a11y** | ✅ **Done** | Committed `51fe11d`. Was Phase 5. Override (auto/forced-open/forced-collapsed), roving tabindex, anomaly dashed edge. |
| **5 — Generalize & document** | ✅ **Done** | Was Phase 6. The "generalize" half was already enforced in code (`MIN_CHILDREN_TO_SUBDIVIDE = 3` → graceful degrade). This phase added `src/data/CLAUDE.md`, STYLE_GUIDE §6.5, and recorded the deferred live-`strategy` URL param. |

**What Phase 1 landed (already on disk — do not rebuild):**

- `src/data/config.ts` — `OVERLAP_RESOLUTION = { strategy: "midpoint", maxAutoResolveYears: 2 }`.
- `src/data/resolve-overlaps.ts` — `resolveOverlaps(segments, { strategy, maxAutoResolveDays })`
  → `{ resolved: (T & { anomaly })[], diagnostics }`. Pure, half-open aware, frontier-based sweep;
  wide overlaps flagged (not trimmed), would-be inversions clamped to zero-width.
- `src/data/expandable.ts` — `materializeChildren(parent, events, config?)` →
  `{ parentId, segments: (ChildSegment & { anomaly, row })[], childRowCount, diagnostics }`.
  Pipeline: edges → reign ranges (edge range, else node lifespan) → `resolveOverlaps` → `assignRows`.
  Each `ChildSegment` also carries `reignDays`, `hasDetail`, `importance` (precomputed for Phase 3).
- `src/data/resolve-overlaps.test.ts` — 11 unit + 2 real-Papacy integration tests, green.

**Facts the tests pinned (rely on these, don't re-derive):**

- Once anomalies are set aside, the clean popes are sequential → `assignRows` gives `maxRow === 0`
  (one row). This is the load-bearing assumption for the in-band subdivision (§3).
- **But `materializeChildren().childRowCount` is computed over *all* segments including the
  flagged anomalies, which are left overlapping on purpose — so for The Papacy `childRowCount` is
  ≈ `1` (maxRow), i.e. the expanded band is ~2 rows tall, NOT 1.** Size the band from
  `childRowCount`, never from an assumption of one row. (See §6.3.)
- `childRowCount` is a **maxRow index** (0-based): rows used = `childRowCount + 1`.

**What Phase 2 landed (already on disk — do not rebuild):**

- `src/data/config.ts` — `EXPANDABLE_BARS = true`: a plain dev-flag constant. **Phase 3 deletes it**
  along with the branch that gates on it (it gates both the data wiring and the `<ExpandableBar>`
  branch).
- `src/data/index.ts` — `getGlobalData()`, gated on `EXPANDABLE_BARS`: attaches
  `materializeChildren(parent, events)` as `period.expansion` to every layer-0 `ParentEvent` with
  `children.length > 0` (skips parents whose children yield zero segments), then runs the new pure
  exported helper **`expandBandRows(items) → [items, row_count]`**. This is policy (A) (§6.3): it
  re-numbers `row` so each expandable parent's band occupies `childRowCount + 1` contiguous rows,
  shifting every later item down. Flag off → output identical to before.
- `src/components/timeline-bar-section.tsx` — `BarItem` gained `expansion?: MaterializedChildren`;
  new **`<ExpandableBar>`** renders **LOD 3 only, always all segments** (a low-opacity backing rect
  across the parent's own range + a `<For>` of per-segment rects with clipped, counter-scaled labels,
  reusing the existing clip/counter-scale machinery). The `<For each={props.data}>` body branches to
  it when `EXPANDABLE_BARS && item.expansion`. The `typeColor([""])` quirk is fixed to
  `typeColor([item.type ?? ""])` for **both** plain bars and segments — popes (`type:"person"`) now
  render in the person palette.
- **Child-click by id is wired** (§6.2): `onSelectId?: (id) => void` threads
  `routes/index.tsx` → `timeline-content.tsx` → `BarSectionRenderer` → `<ExpandableBar>`; a segment's
  click / Enter / Space calls `navigate({ to:"/", search:{ period: seg.id } })` and the drawer opens
  the pope (its "Part of → The Papacy" section works for free).
- `src/data/expand-band-rows.test.ts` — `expandBandRows` unit tests + a "Long Running Empires"
  integration assertion. All tests green; `pnpm run build` (vite + `tsc --noEmit`) clean.

**Facts Phase 2 pinned (rely on these in Phase 3):**

- The Papacy materializes to **258 segments, `childRowCount === 1`** (band = 2 rows). In the real
  render its base row is 0 and the section's max row is 4, so the band bottom (row 1) does **not**
  exceed the section height — see the `getTotalHeight` caveat below.
- **Every layer-0 parent with ≥1 child currently expands**, not just The Papacy. Classical Japan
  (1 child, `childRowCount === 0`) and Islamic Golden Age (1 child) now draw their single child as a
  segment *instead of themselves*. Phase 3 should gate subdivision with `MIN_CHILDREN_TO_SUBDIVIDE`
  (≈3, §7) so tiny parents fall back to a plain bar.
- **`getTotalHeight` caveat (carry into Phase 3, which keeps policy (A)):** `getTotalHeight` derives
  section height from `max(item.row)`, so policy (A) is "correct by construction" **only while a
  parent's band bottom (`baseRow + childRowCount`) ≤ the section's max row.** True for The Papacy
  today. If a future expandable parent is the bottom-most band in its section, the reserved rows
  below it would be clipped — Phase 3 must preserve this invariant or teach `getTotalHeight` /
  `expandBandRows` to account for the band's extent (a one-line `+ childRowCount` change, kept inside
  the uniform-row contract).

---

## 1. Problem statement

Today a parent event such as **The Papacy** renders as a single bar labelled "The Papacy". Its
258 children (the individual popes) exist in the data but are **never drawn on the timeline** — they
only appear as a scrollable list inside the period drawer. See `src/data/index.ts:43-47`:

```ts
// Children pulled in only as sub-events stay in `events` but never enter the bar/overlap math.
```

We want a **semantic-zoom** behaviour instead:

- **Zoomed out:** a single "The Papacy" bar (today's behaviour).
- **Zooming in:** progressively reveal the popes — first as internal structure, then the most
  notable popes get labels, until eventually every pope is an individually labelled segment.
- **Zoomed all the way in:** the parent reads as a *bracket/heading* over a continuous row of
  individual popes.

Two distinct work-streams fall out of this, and they are independent enough to build separately:

1. **A data task** — resolve the *boundary ambiguity* that makes popes appear to overlap (a reign
   ending in "177" and the next starting in "177"), via a configurable strategy
   (`midpoint` | `start-wins` | `end-wins`). Covered in §4.
2. **A rendering/interaction task** — the level-of-detail (LOD) reveal itself. Covered in §5–§8.

---

## 2. How the current system works (ground truth)

This section is the map a future session needs before touching anything. All line numbers are at
the time of writing.

### 2.1 Data model (`src/data/timelines.ts`)

Events are a discriminated union on `layer`:

```ts
interface EventBase {
  id: string;
  name: string | null;
  type: string | null;              // "period" | "milestone" | "person" | ...
  date_expression: string | null;   // human string, e.g. "33 AD to 67 AD"
  date_range: ParsedDateRange | null;
  referenced_event_ids: string[];
  referenced_urls: string[];
  // ...
}
interface ParentEvent extends EventBase { layer: 0; children: EventEdge[]; }  // top-level
interface ChildEvent  extends EventBase { layer: 1; parents:  EventEdge[]; }  // sub-event
type EventNode = ParentEvent | ChildEvent;

interface EventEdge { id: string; date_expression: string | null; date_range: ParsedDateRange | null; }

interface ParsedDateRange {
  lower: Temporal.PlainDate | null;
  upper: Temporal.PlainDate | null;
  lower_inclusive: boolean;   // true in practice
  upper_inclusive: boolean;   // false in practice  → ranges are half-open [lower, upper)
}
```

**Crucial subtlety — two date ranges per child.** A pope carries:

- its **own** `date_range` = *lifespan* (e.g. Saint Peter `0000-01-01 .. 0066-01-01`), and
- an **edge** `date_range` on the parent→child relationship = *reign* (Saint Peter
  `0033-01-01 .. 0068-01-01`).

For the timeline we want the **reign** (the edge range), exactly as the drawer already does for its
caption (`period-drawer.tsx:43-56`, `edgeLower`/`edgeCaption`). **Do not use the child's own
`date_range` for the bars** — that would draw lifespans, not reigns, and they overlap heavily.

Ranges are **half-open**: `[lower, upper)`, `upper` exclusive. "33 AD to 67 AD" parses to
`lower=0033-01-01, upper=0068-01-01`. Two ranges overlap iff `a.upper > b.lower && b.upper > a.lower`
(strict); merely touching (`a.upper == b.lower`) is **not** an overlap. `assignRows` already relies
on this (`assign-rows.ts:29`, uses `<=`).

### 2.2 What is and isn't drawn (`src/data/index.ts`)

`getGlobalData()` walks each timeline's `event_ids`, keeps the ones that resolve and are `isDated`,
splits them into `periods` (type != "milestone") and `milestones`, and runs `assignRows(periods)`.
**Children are deliberately excluded.** Confirmed by inspection of `timelines.json`:

- 304 events total: **3 layer-0 parents**, 301 layer-1.
- Parents: **The Papacy** (258 children), **Classical Japan** (1), **Islamic Golden Age** (1).
- The 256 dated popes are **not** in any timeline's `event_ids` — they are reachable *only* through
  `parent.children` edges. So the reveal feature must pull them in from the edges itself.

### 2.3 Rendering & layout

- **Coordinate space:** a fixed SVG content width `MIN_TIMELINE_WIDTH = 2000`
  (`timeline-content.tsx:39`). A single d3 `scaleUtc([min,max], [20, 1980])` maps dates → SVG x
  (`timeline-content.tsx:45-48`).
- **Zoom/pan is *not* d3-zoom.** It is the SVG `viewBox` (`timeline-svg.tsx:23`,
  `preserveAspectRatio="none"`) driven by two signals `viewX`, `viewWidth` in `routes/index.tsx:50-51`.
  Zoom = shrinking `viewWidth`; pan = moving `viewX`. Clamped to `[MIN_VIEW_WIDTH=200, TOTAL_WIDTH=2000]`
  (`routes/index.tsx:37-41`), i.e. **maximum 10× magnification today.**
- **Text counter-scaling:** because `preserveAspectRatio="none"` stretches x non-uniformly, every
  label is counter-scaled by `textScaleX = viewWidth / containerWidth` via a
  `translate→scale(textScaleX,1)→translate` transform (`timeline-bar-section.tsx:189`,
  `milestone-lines.tsx:71`, axis labels likewise). Any new child labels **must** reuse this exact
  pattern or they will distort.
- **Bars:** each `BarItem = DatedEvent & { row: number }`. Position:
  `x = scale(lower)`, `width = scale(upper) - scale(lower)`, `y = getItemStartY(row, startHeight)`,
  `height = BLOCK_HEIGHT = 36` (`timeline-bar-section.tsx:97-101`). Labels live in a per-bar
  `clipPath` so they never overflow the bar (`:128-137, :180-198`).
- **Row packing** (`assign-rows.ts`): greedy, sort by `lower`, place each item in the first row whose
  last `upper <= item.lower`, else a new row. Returns `[items+row, maxRow]`. **It has no concept of
  parent/child.**
- **Section height is computed eagerly**, not reactively: `getTotalHeight` =
  `(maxRow+1)*(BLOCK_HEIGHT+BAR_GAP) + SECTION_HEADER_PADDING` (`timeline-bar-section.tsx:25-27`), summed
  in `calculateTimelineHeight` and `height` is fixed at render time in `routes/index.tsx:164`. The
  HTML section-label overlay re-derives the same `y` by summing `getTotalHeight`
  (`section-label-overlay.tsx:19-25`). **Anything that changes a section's row count at runtime must
  flow through all three.** (See §6.3 — in the common case it doesn't change.)
- **Selection / drawer:** clicking a bar calls `onItemClick(node)` → `navigate({search:{period:id}})`
  → drawer reads `?period` and looks the node up in `eventsById` (`routes/index.tsx:103-115`). Children
  are already in `eventsById`, so **clicking a pope segment to open its drawer works for free** once
  segments are clickable.
- **Color quirk:** bars currently call `typeColor([""])` (`timeline-bar-section.tsx:103`) → always the
  neutral fallback. Type-based coloring is effectively unwired. Popes are `type:"person"`
  (palette `{tint:#B3A8B0, ink:#473F45}`). Wiring real colors is a small adjacent cleanup; call it out
  but keep it optional.

### 2.4 Pre-existing scaffolding we can reuse or retire

- `src/lib/filter-short-events.ts` — splits events into short/long by a fraction of the total span.
  **Currently imported nowhere.** It is the conceptual seed of LOD filtering; we can repurpose its
  idea (threshold = fraction of visible span) but it operates on `{start,end}` Dates, not segments.
- `src/lib/calculate-ticks.ts` — also unused by `time-axis.tsx` (which uses `x.ticks(n)` directly).
  Ignore for this feature.

---

## 3. Reframing insight: children share the parent's row band

A naive mental model is "expand the parent into a big stack of pope rows below it." Measurement shows
something much cleaner:

**Papal reigns are (almost) sequential.** Of 258 dated popes, adjacency analysis gives **220 gaps,
5 exact touches, and only 32 overlapping pairs** — and **29 of those 32 overlaps are ≤ 1 year**
(pure year-rounding artifacts). After overlap resolution (§4), the popes are non-overlapping, so
`assignRows` packs essentially all of them into **a single row**. Only genuine co-reigns / data
errors (the 3 large overlaps) would spill to a 2nd row.

**Therefore the parent bar and its children occupy the *same* horizontal band.** The reveal is not an
accordion that pushes the page down — it is a **subdivision of one bar into segments**. In the common
case the Papacy band stays exactly `BLOCK_HEIGHT` tall whether collapsed or fully expanded; only its
*internal* rendering changes. This is the core design idea and it keeps the vertical layout stable
(big win for the eager-height architecture in §2.3).

The multi-row accordion path is still needed as a **fallback** for parents whose resolved children
genuinely overlap (none today beyond anomalies, but the engine should handle it). See §6.3.

---

## 4. Data task: overlap resolution

### 4.1 The ambiguity, concretely

Year-granularity expansion is the culprit. "33 AD to 67 AD" → `[0033-01-01, 0068-01-01)` and the next
reign "67 AD to 79 AD" → `[0067-01-01, 0080-01-01)`. Both claim the year 67 → a 1-year overlap, even
though in reality the succession happened on a single (unknown) day in 67. This is exactly the user's
"one starts at 177, the other ends at 177" case.

**Measured distribution of the 32 overlapping adjacent pairs in The Papacy:**

| Overlap magnitude | Count | Interpretation |
| --- | --- | --- |
| ≤ 1 year | 29 | Boundary/rounding artifact — the target case |
| 2–5 years | 1 | Fuzzy "150 AD to 160 AD" decade-level expressions |
| > 5 years | 2 | Genuine data problems (e.g. Gregory IV vs Valentine ≈ 16.4 yr; the 40-day Pope Valentine is recorded swallowing/swallowed by a 17-yr reign) |

Also found: **3 "three-way tangles"** where a reign overlaps the one *two* before it. The resolver
**cannot assume clean pairwise adjacency** — it must sweep.

### 4.2 Strategies (the knob the user asked for)

Given an overlap between earlier `A=[aLo,aHi)` and later `B=[bLo,bHi)` with `aHi > bLo`, define the
new shared boundary `M`:

| Strategy | Boundary `M` | Effect |
| --- | --- | --- |
| `start-wins` | `M = bLo` | The later reign's **start** is authoritative; trim `A.upper` down to `bLo`. (Accession dates assumed reliable.) |
| `end-wins` | `M = aHi` | The earlier reign's **end** is authoritative; push `B.lower` up to `aHi`. (Death dates assumed reliable.) |
| `midpoint` | `M = aLo.until(... )` midpoint of `[bLo, aHi)` | Split the contested span down the middle: `A.upper = M`, `B.lower = M`. Symmetric, favors neither. |

All three are exposed via a single config value (§4.5). **For the 29 ≤1-year artifacts, all three are
visually defensible** and the historically "correct" day is genuinely unknown, so this is a legitimate
user-tunable preference, not a correctness question.

### 4.3 Is any strategy provably problematic? — Yes, at the edges

The user asked us to flag a "provable data problem" with any approach. There is one, and it only bites
the **large** overlaps, not the boundary artifacts:

- **`start-wins` and `end-wins` are lossy and can invert a range.** Trimming a short reign that sits
  *inside* a long erroneous one can produce `lower >= upper` (a zero/negative-width bar). The
  Valentine/Gregory IV case does exactly this: pushing the 40-day Valentine's start up to the end of a
  16-year overlap moves its `lower` *past* its `upper`.
- **`midpoint` distorts grossly for large overlaps.** Splitting a 16-year contested span at year 8
  invents two 8-year reign halves that match neither record.

None of the three is "right" here because the **input data is wrong**. So the algorithm must not
silently mangle large overlaps. The principled rule:

1. **Auto-resolve small overlaps silently.** Below a threshold `MAX_AUTO_RESOLVE` (proposed default
   **2 years**), apply the chosen strategy with no fuss — these are rounding artifacts.
2. **Flag large overlaps as anomalies.** At/above the threshold, still produce a renderable result but
   record a diagnostic and mark the segment `anomaly: true`. Preference: render anomalies by letting
   `assignRows` push them to a second row (so the *real* conflict stays visible) rather than trimming
   them into nonsense.
3. **Never emit an inverted range.** If any resolution would yield `lower >= upper`, clamp to a
   zero-width point, set `anomaly: true`, and keep going. Inverted ranges must be impossible by
   construction.

This gives a clean, defensible answer: small overlaps → user's choice of strategy; large overlaps →
flagged, never silently distorted.

### 4.4 Algorithm (sweep, half-open aware)

New pure module `src/data/resolve-overlaps.ts`, fully unit-tested under `TZ=UTC` like
`assign-rows.test.ts`.

```
resolveOverlaps(segments, { strategy, maxAutoResolveDays }) -> { resolved, diagnostics }
  segments: { id, lower: PlainDate, upper: PlainDate, ...passthrough }[]
  // 1. Sort by (lower, then upper).
  // 2. Forward sweep, tracking `frontier` = max upper emitted so far.
  // 3. For each seg, if seg.lower < frontier  -> overlap of (frontier - seg.lower):
  //      - compute overlapDays
  //      - if overlapDays <= maxAutoResolveDays: apply strategy to (prevEmitted, seg)
  //      - else: mark anomaly, do NOT trim (let assignRows stack it), push diagnostic
  // 4. Guard: if any emitted range has lower >= upper -> clamp to zero-width point + anomaly.
  // 5. Return resolved segments (same passthrough fields) + diagnostics[].
```

Notes for the implementer:

- All arithmetic in **`Temporal.PlainDate`**. Midpoint = `a.until(b, {largestUnit:'days'}).days / 2`
  added to `a` via `a.add({days})` (floor; document the tie-break). Never go through JS `Date`
  (the 2-digit-year trap: `Date.UTC(67,...)` silently means 1967 — it corrupted an early draft of the
  overlap analysis and must be avoided in data math).
- Respect half-open semantics throughout: overlap is **strict** `frontier > seg.lower`.
- Keep it generic over `<T extends {lower,upper}>` so it can resolve any parent's children, not just
  popes.
- `diagnostics` shape: `{ parentId, aId, bId, overlapDays, action: 'resolved'|'flagged'|'clamped' }`.
  Surface a `console.warn` summary in dev and/or a build-time report so bad source data gets noticed
  rather than buried.

### 4.5 Config surface (the playground)

A single source-of-truth constant the user can flip and eyeball, e.g. in a new `src/data/config.ts`:

```ts
export const OVERLAP_RESOLUTION = {
  strategy: "midpoint",         // "midpoint" | "start-wins" | "end-wins"
  maxAutoResolveYears: 2,       // above this: flag as anomaly, don't trim
} as const;
```

**Recommended default: `midpoint`** — it favors neither neighbor and keeps both reign lengths
closest to their recorded spans for the common ≤1-year case. (`start-wins` is the defensible runner-up
on the theory that accession years are better recorded than a predecessor's rounded death year.)
Optionally promote `strategy` to a URL search param later (the app already uses TanStack search params)
so it can be toggled live without a rebuild — nice-to-have, not required.

### 4.6 Where it runs in the pipeline

In the data layer, **before `assignRows`**, when materializing a parent's children into segments
(§6.1). Pure function, no rendering knowledge. Output feeds `assignRows` so residual/anomaly overlaps
still get a valid row.

---

## 5. Visualization & interaction design (the LOD ladder)

Design goal, in plain terms: the parent should always read as one coherent thing, and detail should
appear *because you asked for it by zooming*, never as a sudden pop. The patterns below are the
standard toolkit for this — **semantic zoom, importance-based label decluttering, focus+context, and
hysteresis** — adapted to the archival/engraved visual language (`docs/STYLE_GUIDE.md`).

### 5.1 The pixel budget (why the ladder has these rungs)

Detail must key off **on-screen pixels per child**, not the zoom factor (which is meaningless without
container width). At base resolution the global span is 5526 yr across 1960 px = **0.355 SVG px/yr**;
the Papacy is ~719 SVG px wide; the average reign (incl. gaps) is ~7.85 yr ≈ **2.79 SVG px**.

On-screen width of the average reign, container = 1280 px:

| Zoom | viewWidth | px/SVG-unit | avg pope | a 30-yr reign | "The Papacy" on screen |
| --- | --- | --- | --- | --- | --- |
| 1× | 2000 | 0.64 | 1.8 px | 7 px | 460 px |
| 2× | 1000 | 1.28 | 3.6 px | 14 px | 920 px |
| 5× | 400 | 3.20 | 8.9 px | 34 px | 2300 px |
| **10× (max today)** | 200 | 6.40 | **17.8 px** | **68 px** | 4599 px |
| 20× | 100 | 12.80 | 35.7 px | 136 px | 9198 px |
| 28× | 71 | 17.92 | **49.9 px** | 191 px | 12877 px |

Two consequences that drive the whole design:

1. **At today's max zoom (10×), the average pope is only ~18 px wide** — enough for a distinct
   segment, **not** enough for a label (~40 px+). But a **long (30-yr) reign is ~68 px** — labelable.
   This is *why* reveal must be **importance-ranked**: long/notable reigns earn labels first; the
   crowd stays unlabeled until you zoom further.
2. **Fully labelling all 258 popes needs ≈ 28× zoom** (avg ~50 px each). So the feature implies
   **raising the max zoom** — lower `MIN_VIEW_WIDTH` from 200 toward ~70 (or raise `TOTAL_WIDTH`).
   ✅ Done in Phase 3 (`MIN_VIEW_WIDTH 200→70`); note the trade-offs (axis tick density, counter-scale
   magnitude, pan sensitivity). Until then the ladder still works — it just tops out at "notable popes
   labelled."

   > **Phase 3 correction:** the table shows ≈50 px/pope at 28×, but §5.2 set LOD-3 entry at ≥60 px —
   > they can't both hold. Phase 3 lowered `LOD_BREAKPOINTS.individual` to **45** so LOD 3 is reachable
   > at the chosen max zoom (`MIN_VIEW_WIDTH=70`); finalize this value by eye in Phase 3 (§10). Also note
   > on-screen px depends on `containerWidth`, so the drawer being open shifts every rung.

### 5.2 The four rungs

Drive the rung off **`segPx` = median child segment width in screen px** (robust to count), with
per-segment label gating layered on top.

```
LOD 0  — COLLAPSED            segPx < ~3px
┌───────────────────────────────────────────────┐
│ The Papacy                                     │   one solid bar (today's behaviour)
└───────────────────────────────────────────────┘

LOD 1  — SUBDIVIDED / DENSITY  ~3px ≤ segPx < ~8px
┌─┬─┬──┬─┬───┬─┬──┬─┬─┬────┬─┬─┬──┬─┬─┬───┬─┬─┬──┐
│ The Papacy · 258 popes  ▏▏ ▏ ▏▏ ▏ ▏▏ ▏▏ ▏ ▏▏ ▏│   hairline dividers at each transition,
└─┴─┴──┴─┴───┴─┴──┴─┴─┴────┴─┴─┴──┴─┴─┴───┴─┴─┴──┘   subtle zebra tint, parent name + count
                                                     conveys cadence/turnover, no per-pope labels

LOD 2  — REPRESENTATIVE        ~8px ≤ segPx < ~60px
┌────┬──┬─────────┬──┬────┬──────────┬──┬────┬───┐
│Peter│··│Pius IX  │··│Leo │John PaulII│··│····│···│   notable reigns labelled (importance rank);
└────┴──┴─────────┴──┴────┴──────────┴──┴────┴───┘   narrow ones stay blank; parent name migrates
                                                     to a bracket/heading above the band

LOD 3  — INDIVIDUAL            segPx ≥ ~60px
        ⌐ The Papacy ───────────────────────────┐    parent is a bracket over the band;
┌──────┬──────┬──────┬──────┬──────┬──────┬──────┐    every segment is its own labelled bar,
│Linus │Anac… │Clem… │Evar… │Pius I│Anic… │Soter │    fully clickable / focusable
└──────┴──────┴──────┴──────┴──────┴──────┴──────┘
```

### 5.3 Pattern rationale (pulling from viz best practice)

- **Semantic (not just geometric) zoom.** The representation *changes kind* across rungs (solid → density
  → representative → individual), it doesn't merely scale. This is what keeps every zoom level legible
  instead of "a very wide bar" or "258 invisible slivers."
- **Importance-based decluttering.** Labels are a scarce resource; allocate them to the highest-value
  items first. Ranking signal (compute once, store on the segment): primarily **reign length** (longer
  = more prominent, and conveniently longer = more pixels = more room for the label), boosted if the
  pope has a `description` or `referenced_urls` (curated = notable). This means labels appear in a
  stable, meaningful order as you zoom, and a given pope's label doesn't flicker in/out vs its
  neighbors arbitrarily.
- **Per-segment label gate.** Independent of the rung, only draw a segment's label if its own pixel
  width exceeds a fit threshold (`MIN_LABEL_PX ≈ 44`, or a measured estimate). The existing per-bar
  `clipPath` already guarantees no overflow, so this is a cheap visibility test. Net effect: labels
  reveal *continuously* and naturally as segments widen, with the rung controlling the coarser
  "do we even subdivide / where does the parent name live" decisions.
- **Focus + context.** The parent bracket/heading persists at LOD 2–3 so the user never loses the
  answer to "what am I looking at?" while inspecting individuals.
- **Hysteresis (anti-flicker).** Each rung boundary has separate enter/exit thresholds (e.g. expand at
  segPx > 8, collapse only below 6). Without this, parking the zoom exactly on a boundary makes the
  whole band strobe between states every frame. Mandatory.
- **Smooth transition.** Cross-fade dividers/zebra/labels in over ~150–200 ms (respect the global
  `prefers-reduced-motion` rule — do **not** add per-component guards, per the style guide). The bar
  geometry is continuous across rungs, so only opacity animates; this reads as detail "developing"
  like an exposure rather than snapping.

### 5.4 Visual treatment (stay on-brand)

Per `docs/STYLE_GUIDE.md`: no drop shadows, no rotated text, no bright colors, hairlines at 1px, bars
`rx/ry=2`, Inter for bar labels (13px, type-ink fill), Fraunces italic for the parent name. Specifics:

- **Dividers (LOD 1+):** 1px `var(--color-rule)` vertical hairlines at each transition. At LOD 1 they
  are the *whole* story; at LOD 2–3 they become the segment borders.
- **Zebra (LOD 1–2):** alternate segment fill between the person tint `#B3A8B0` and a hair lighter,
  very low contrast — enough to count, not enough to shout. (Reuse the multiply/opacity trick from the
  section band, `timeline-bar-section.tsx:58-68`.)
- **Count badge:** "The Papacy · 258 popes" — Fraunces, in/after the parent label at LOD 1.
- **Parent bracket (LOD 2–3):** a thin top rule spanning the band with the Fraunces-italic parent name,
  echoing the `section-label-overlay` treatment but scoped to the band. Decide bracket vs. relocating
  into the section overlay in Phase 3.
- **Anomaly segments (§4.3):** render on the spilled 2nd row with a dashed `--color-rule` top edge so a
  data conflict looks *deliberately flagged*, not like a rendering bug.

### 5.5 Interactions

- **Hover a segment:** `<title>` tooltip with name + reign dates (reuse the a11y formatter
  `timeline-bar-section.tsx:35-41`); brighten via the existing `.bar:hover` filter.
- **Click a segment:** open that pope's drawer — `onItemClick(childNode)` → `?period=childId`. Works
  for free because children are in `eventsById`. The drawer already shows "Part of → The Papacy"
  (`period-drawer.tsx:494-520`).
- **Manual expand/collapse override.** Semantic zoom is automatic, but power users want control. Add a
  per-parent state `auto | forced-open | forced-collapsed`:
  - an affordance on the parent bar (small Fraunces chevron / "expand" hint), and/or
  - a "Show popes on timeline" toggle in the parent's drawer (next to the existing Sub-events list).
  `forced-open` renders LOD 3 regardless of zoom (this is the case that genuinely needs the multi-row /
  taller-band path, §6.3, since at low zoom 258 labelled segments can't fit one row legibly — fall back
  to "label only what fits" + horizontal scroll-to within the band, or accept clipping).
- **Keyboard / a11y.** Segments are `role="listitem" tabindex="0"` like today's bars, with
  `aria-label` "Pope X, reigned A–B". When collapsed, only the parent is focusable; when expanded,
  children are. Tab order follows chronology. 258 tab stops is a lot — consider making the parent a
  single tab stop that expands, with arrow-key navigation among children (roving tabindex) as a
  refinement in Phase 4 (manual override + a11y; formerly Phase 5).

---

## 6. Rendering architecture changes

### 6.1 Data layer — materialize children into segments

**This step is already built (Phase 1):** `materializeChildren(parent, events, config?)` in
`src/data/expandable.ts` runs the full pipeline (edges → reign ranges → `resolveOverlaps` →
`assignRows`) and returns `{ parentId, segments, childRowCount, diagnostics }`. Phase 2 does **not**
re-implement it — it only *calls* it and threads the result into the render model.

**Wiring point (Phase 2):** in `getGlobalData()` (`src/data/index.ts:38-60`), inside the
`for (const t of timelines.values())` loop where `periods` are assembled. For each `period` that is a
layer-0 `ParentEvent` with children, call `materializeChildren(period, events)` and attach the result
to that period's render model. Note **the Papacy reaches this loop as a direct `event_id` of the
"Long Running Empires" timeline** (verified: that timeline has 2 layer-0 + 7 layer-1 direct events);
children popes are pulled in *by* `materializeChildren` from the edges, not from `event_ids`.

Extend the render model (`TimelineRender` / `BarItem`) so a period can optionally carry its expansion
data, e.g. `expansion?: MaterializedChildren`. Keep it lazy/cheap — 258 segments is trivial; this all
happens once at load.

> Reminder (see §0): `childRowCount` for The Papacy is ≈ `1` (a maxRow index), because the flagged
> anomalies stay overlapping and `assignRows` stacks them. The *clean* popes are one row; the band is
> ~2 rows once anomalies are included. Size the band from `childRowCount + 1` rows.

### 6.2 Component layer — an "expandable bar" renderer

In `timeline-bar-section.tsx`, a parent `BarItem` that has `expansion` renders through a new branch
(e.g. `<ExpandableBar>`), not the plain `<rect>`. Responsibilities:

- Read the current LOD from a derived signal (`segPx` from `props.x` + container/view ratio + segment
  count). Thread the same `textScaleX` already passed down.
- Render the rung per §5.2: solid bar | dividers+zebra | representative labels | full segments — all
  within the band, reusing the clip/counter-scale label machinery already in this file.
- Per-segment: position `x=scale(seg.lower)`, `width=scale(seg.upper)-scale(seg.lower)`, label gated by
  `MIN_LABEL_PX`, click/hover wired to `onItemClick`/highlight.

**Child-click wiring (type note):** a segment is a `ChildSegment` (id + dates + importance), **not** a
full `EventNode`/`BarItem`. Don't try to pass it to `onItemClick` (typed `(period: EventNode)`).
Instead open the drawer **by id**: on click, `navigate({ to:"/", search:{ period: seg.id } })` — the
drawer already resolves the id against `eventsById` and renders the pope (its "Part of → The Papacy"
section works for free). The cleanest path is a small new callback (e.g. `onSelectId(id: string)`)
threaded from `routes/index.tsx`, rather than overloading `onItemClick`'s node type. Hover/highlight
reuses `highlightedPeriodId` (already an id), so segment highlight needs no new plumbing.

The LOD threshold constants (segPx breakpoints, hysteresis margins, `MIN_LABEL_PX`) live in
`constants.ts` next to the existing geometry constants. (Phase 2 renders LOD 3 only, so it needs only
the band-sizing math below; the breakpoints arrive in Phase 3.)

### 6.3 Reactive section height — only when it actually changes

The band height is **constant across zoom** regardless — what changes between rungs is only the
band's *internal* rendering, never its height (this is the §3 payoff). For The Papacy the band is
`childRowCount + 1` rows tall: in practice **~2 rows** (the clean popes pack into one row; the flagged
anomalies stack onto a second). It is *not* one row — don't size it as such. A band's height only
differs from a plain bar when its children need >1 row, which here they do only because of anomalies.

Decide the policy in Phase 3 (Phase 2 just uses (A)):

- **(A) Stable height (recommended, use in Phase 2):** reserve `(childRowCount + 1)` rows for an
  expandable band, computed once at load. Height is constant across zoom → `calculateTimelineHeight`,
  `getTotalHeight`, and `section-label-overlay` all keep working untouched. Anomalies cost a fixed
  extra row. Simple, no reactive-height refactor.
- **(B) Zoom-reactive height:** band grows/shrinks as rungs change. More "magical" but forces
  `getTotalHeight`/`calculateTimelineHeight`/`section-label-overlay`/the SVG `height` to all become
  reactive to the per-parent LOD/expansion signals, and to animate. Defer unless (A) proves
  insufficient.

Default to (A). It exploits §3 and avoids the riskiest refactor.

### 6.4 Zoom range change

> **Done in Phase 3 (merged from the old Phase 4).** The bump landed — `MIN_VIEW_WIDTH` is now **70**
> (≈28×) in `routes/index.tsx` — and verifying it / finalizing `LOD_BREAKPOINTS.individual` is part of
> Phase 3's acceptance (§10). The original rationale is kept below for context.

Originally Phase 4: lower `MIN_VIEW_WIDTH` (e.g. 200 → ~70) or raise `TOTAL_WIDTH`, to reach the ~28× needed for
full per-pope labelling. Verify: axis tick density still sane (`x.ticks(15/60)`), `textScaleX`
counter-scaling holds, viewport-slider thumb min-width (`MIN_THUMB_PX=24`) still usable, wheel/pan
sensitivity acceptable. This is isolated and can land independently.

---

## 7. Edge cases & risks

- **Children with no reign range** (undated edge and undated node): exclude from segments; they remain
  in the drawer list only.
- **Gaps between reigns (sede vacante).** Common (220 gaps). At LOD 1+ the gap is just background
  showing between segments — fine, and arguably informative. Do **not** fill gaps.
- **The contained `date_range` of the parent vs. children extent.** The Papacy's own range is
  `0001-01-01 .. 2027-01-01`; children span `0033 .. ~2025`. Draw the parent band across the parent's
  own range; segments sit inside it. Leading/trailing parent-only space (pre-Peter, post-latest) is
  expected.
- **Anomalies (§4.3):** Gregory IV/Valentine etc. Must render *visibly flagged*, never as inverted or
  zero-width mystery bars. Covered by the 2nd-row + dashed-edge treatment and diagnostics.
- **Other parents:** Classical Japan / Islamic Golden Age have 1 child each — the ladder must degrade
  gracefully (a 1-child "expansion" is basically just that child; probably skip subdivision below N
  children, e.g. `MIN_CHILDREN_TO_SUBDIVIDE = 3`).
- **Performance:** 258 reactive segments × fine-grained signals could be heavy in SolidJS if every
  segment subscribes to zoom. Prefer computing the rung + visible-label set once per zoom change at the
  band level and passing plain values to a `<For>` of segments, rather than 258 independent memos.
- **Tab-stop explosion:** see §5.5 — roving tabindex as a refinement.

---

## 8. Testing strategy

- **`resolve-overlaps.test.ts`** (Vitest, `TZ=UTC`): touching ranges not flagged; 1-yr artifact
  resolved correctly under each of the 3 strategies; midpoint day arithmetic + tie-break; 3-way tangle
  sweeps correctly; large overlap flagged not trimmed; inversion clamped to zero-width + anomaly;
  generic over passthrough fields. Seed with real Papacy fixtures (Peter/Linus 1-yr; Gregory IV/
  Valentine large).
- **LOD selection unit tests:** given (segment widths, container, viewWidth) → expected rung, including
  hysteresis (no fl: assert no state change inside the dead-band).
- **Label-gate tests:** `MIN_LABEL_PX` boundary; importance ordering stable.
- **`assignRows` integration:** resolved Papacy children → `maxRow === 0` (single row) except anomalies.
- **Visual/manual:** use the `/run` or `/verify` skill to drive the app and step zoom across all four
  rungs on The Papacy; confirm no flicker at boundaries, labels reveal by importance, clicking a pope
  opens its drawer, reduced-motion disables the cross-fade.

---

## 9. Open decisions (resolve as they come up; defaults in **bold**)

1. Overlap default strategy → **`midpoint`** (vs start-wins/end-wins). User-tunable regardless.
2. `MAX_AUTO_RESOLVE` threshold → **2 years**.
3. Section-height policy → **(A) stable / reserve rows** first; (B) reactive only if needed.
4. Max-zoom mechanism → ✅ **lowered `MIN_VIEW_WIDTH` (200→70)** in Phase 3 (was the Phase 4 spike).
5. Parent name at LOD 2–3 → **per-band bracket** vs reuse `section-label-overlay`.
6. Importance signal weighting → **reign length, boosted by has-description/urls**.
7. Expose `strategy` as a live URL search param? → **defer** (nice-to-have).
8. Generalize to a 3rd `layer` later? Today layer is binary (0/1); design the segment model so deeper
   nesting *could* be added, but don't build it.

---

## 10. Phased roadmap (one session each)

Each phase is independently shippable and testable.

- **Phase 1 — Overlap resolution (data only, no visual change).** ✅ **DONE** (see §0).
  Built `resolve-overlaps.ts` + `config.ts` + `expandable.ts` + tests.
  *Done when (met):* tests green; diagnostics flag the known anomalies; the **clean** popes
  (anomalies excluded) pack into a single row — `assignRows(clean) → maxRow === 0`.

- **Phase 2 — Render the fully-expanded band (no LOD yet).** ✅ **DONE** (see §0 "What Phase 2 landed").
  Call `materializeChildren` from `getGlobalData` (§6.1 wiring point), attach `expansion` to the parent
  render model, and always draw children as individual segments within the parent band (LOD 3 only),
  behind a dev flag. Open the pope drawer by id on click (§6.2 child-click note); reuse
  `highlightedPeriodId` for hover. Use section-height policy (A): band = `childRowCount + 1` rows.
  Wire real `type` colors while here (replace the `typeColor([""])` quirk, §2.3).
  - **Dev flag:** a single exported boolean constant `EXPANDABLE_BARS = true` in `src/data/config.ts`
    (the existing config module). Gate the `<ExpandableBar>` branch on it. A plain constant — not env
    or URL — keeps it trivially toggleable and removable; Phase 3 deletes the flag when LOD lands.
  *Done when:* with the flag on, zooming into The Papacy shows individual, clickable pope segments
  filling the band; clicking one opens that pope's drawer; the flag off restores today's single bar;
  vertical layout is stable (no reflow on zoom) and the rest of the timeline is unchanged.

- **Phase 3 — The LOD ladder + transitions.**
  Starting point: `<ExpandableBar>` already renders LOD 3 always (see "What Phase 2 landed", §0).
  Inside it, add `segPx` derivation (§5.1) and the 4 rungs (§5.2), the per-segment label gate
  (`MIN_LABEL_PX`), importance ranking (the `importance` field is already on each `ChildSegment`),
  hysteresis, and the cross-fade. Parent name migration / bracket. Gate subdivision on
  `MIN_CHILDREN_TO_SUBDIVIDE` so the 1-child parents (Classical Japan, Islamic Golden Age) fall back
  to a plain bar instead of drawing their lone child. New LOD/geometry constants go in
  `src/components/constants.ts`. **Remove the `EXPANDABLE_BARS` flag and its gate** once the ladder
  lands. Keep policy (A) (stable height) and honor the `getTotalHeight` caveat (§0).
  **Zoom bump (merged from the old "Phase 4 — Deeper zoom").** The bump lands here too:
  `MIN_VIEW_WIDTH 200 → 70` (~28×) in `routes/index.tsx`, so LOD 3 is reachable for real. The plan's
  nominal `individual: 60` breakpoint was unreachable — the verified median reign is ≈2.79 SVG px,
  which on a ~1280 px container tops out at only ≈50 on-screen px at `viewWidth=70` (the §5.1 table's
  own 28× row says 49.9 px — the "≥60 px needs 28×" claim was internally inconsistent), so
  `LOD_BREAKPOINTS.individual` is tuned to **45**; finalize it by eye. **Container-width caveat
  (accepted, not fixed):** on-screen px = SVG width ÷ `textScaleX` where `textScaleX = viewWidth /
  containerWidth`, so opening the drawer (−24rem) shrinks every segment ~30% and can drop a rung —
  "every pope labelled" is a wide-viewport, closed-drawer guarantee; adaptive-to-container zoom is
  deferred (revisit only if it bites).
  *Done when:* the four rungs render at the documented breakpoints with no flicker parking on a
  boundary; labels appear in importance order; LOD 3 is reliably reachable at max zoom with
  `individual` finalized; clicking a pope opens its drawer; reduced-motion disables the cross-fade; and
  the new max zoom shows no axis-tick / slider-thumb (`MIN_THUMB_PX=24`) / pan regressions.

- **Phase 4 — Manual override + a11y polish.** *(was Phase 5)*
  `auto | forced-open | forced-collapsed` per parent; drawer toggle and/or on-bar affordance; roving
  tabindex for child navigation; anomaly flagging visuals finalized.
  *Done when:* a parent can be pinned open/closed independent of zoom; keyboard nav scales to 258
  children; anomalies are visibly flagged.

- **Phase 5 — Generalize & document.** ✅ **Done.** *(was Phase 6)*
  The engine already degrades for <3 children (`MIN_CHILDREN_TO_SUBDIVIDE = 3`, enforced in
  `timeline-bar-section.tsx`), so Classical Japan / Islamic Golden Age fall back to plain bars with no
  extra work. This phase was documentation + verification: created `src/data/CLAUDE.md` (resolved the
  dangling root reference), added `docs/STYLE_GUIDE.md` §6.5 (expandable-band / LOD / zebra / bracket /
  anomaly / override patterns), and recorded the **deferred** live-`strategy` URL param (§9.7) as a
  build-time config with the future threading path documented. Verified via the Vitest suite + clean
  `pnpm run build`.

---

## 11. File-touch cheat sheet

| Area | File(s) | Change |
| --- | --- | --- |
| Overlap resolution | `src/data/resolve-overlaps.ts`, `resolve-overlaps.test.ts` | ✅ Phase 1 done — §4 algorithm + tests |
| Config knob | `src/data/config.ts` | ✅ `OVERLAP_RESOLUTION` (P1) + `EXPANDABLE_BARS` (P2) done; **Phase 3 deletes `EXPANDABLE_BARS`** |
| Materialize children | `src/data/expandable.ts` (`materializeChildren`) | ✅ Phase 1 done — §6.1 pipeline |
| Wire into render model | `src/data/index.ts` (`getGlobalData`) | ✅ Phase 2 done — calls `materializeChildren`, `BarItem.expansion`, new pure `expandBandRows()` row-reservation pass (policy A) |
| Expandable bar | `src/components/timeline-bar-section.tsx` | ✅ Phase 2 done — `<ExpandableBar>` (LOD 3 only) + color fix; **Phase 3 adds LOD logic inside it** |
| Child-click by id | `src/routes/index.tsx`, `timeline-content.tsx`, `timeline-bar-section.tsx` | ✅ Phase 2 done — `onSelectId` threaded end-to-end |
| LOD/geometry constants | `src/components/constants.ts` | Phase 3 — segPx breakpoints, hysteresis, `MIN_LABEL_PX`, `MIN_CHILDREN_TO_SUBDIVIDE` |
| Zoom range | `src/routes/index.tsx` (`MIN_VIEW_WIDTH`) and/or `timeline-content.tsx` (`MIN_TIMELINE_WIDTH`) | ✅ Phase 3 done — `MIN_VIEW_WIDTH 200→70` (merged from old Phase 4); §6.4 |
| Reactive height (only if policy B) | `timeline-bar-section.tsx`, `timeline-content.tsx`, `section-label-overlay.tsx`, `routes/index.tsx` | §6.3 |
| Manual override | `routes/index.tsx` (state map), `period-drawer.tsx` (toggle) | §5.5 |
| Reuse as-is | `assign-rows.ts`, `plain-date-to-date.ts`, `milestone-lines.tsx` text transform | counter-scale + packing |
