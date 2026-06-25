import { ScaleTime } from "d3-scale";
import { createEffect, createSignal, For, Show } from "solid-js";
import {
  ACCENT_COLOR,
  BAR_GAP,
  BLOCK_HEIGHT,
  LABEL_PADDING,
  MIN_CHILDREN_TO_SUBDIVIDE,
  MIN_LABEL_PX,
  SECTION_HEADER_PADDING,
  typeColor,
} from "./constants";
import { MilestoneLines } from "./milestone-lines";
import styles from "./timeline-bar-section.module.css";
import { eventName, type DatedEvent } from "../data";
import type { MaterializedChildren } from "../data/expandable";
import { plainDateToDate } from "../lib/plain-date-to-date";
import { applyOverride, median, selectLod, type Lod } from "../lib/lod";

export type { OverrideMode } from "../lib/lod";
import type { OverrideMode } from "../lib/lod";

export type BarItem = DatedEvent & {
  row: number;
  expansion?: MaterializedChildren;
};

export interface BarSection {
  type: "bar";
  label: string;
  data: BarItem[];
  milestones?: DatedEvent[];
}

export const getTotalHeight = (section: BarSection) =>
  (Math.max(...section.data.map((v) => v.row)) + 1) * (BLOCK_HEIGHT + BAR_GAP) +
  SECTION_HEADER_PADDING;

export const getItemStartY = (index: number, startHeight: number) => {
  return (
    SECTION_HEADER_PADDING + index * (BLOCK_HEIGHT + BAR_GAP) + startHeight
  );
};

function formatDateForA11y(date: Date): string {
  const year = date.getFullYear();
  if (year < 0) {
    return `${Math.abs(year)} BCE`;
  }
  return `${year} CE`;
}

export const BarSectionRenderer = (props: {
  x: ScaleTime<number, number, never>;
  index: number;
  label: string;
  data: BarItem[];
  startHeight: number;
  sectionHeight: number;
  onItemClick?: (period: BarItem) => void;
  onSelectId?: (id: string) => void;
  highlightedPeriodId?: string | null;
  milestones?: DatedEvent[];
  textScaleX?: number;
  overrides?: Map<string, OverrideMode>;
}) => {
  return (
    <g role="group" aria-label={`${props.label} region`}>
      {/* Alternating tint band — even-indexed sections get a deeper bone wash */}
      <Show when={props.index % 2 === 1}>
        <rect
          x={0}
          y={props.startHeight}
          width={100000}
          height={props.sectionHeight}
          fill="var(--color-bone-deep)"
          style={{ "mix-blend-mode": "multiply", opacity: 0.55 }}
          aria-hidden="true"
        />
      </Show>

      <Show when={props.index !== 0}>
        <line
          x1={1}
          x2={100000}
          y1={props.startHeight}
          y2={props.startHeight}
          stroke="var(--color-rule)"
          aria-hidden="true"
        />
      </Show>

      <Show when={props.milestones && props.milestones.length > 0}>
        <MilestoneLines
          x={props.x}
          milestones={props.milestones!}
          y1={props.startHeight}
          y2={
            props.startHeight +
            props.data.length * (BLOCK_HEIGHT + BAR_GAP) +
            SECTION_HEADER_PADDING
          }
          textScaleX={props.textScaleX}
        />
      </Show>

      <For each={props.data}>
        {(item) => {
          // A parent with enough children subdivides into the LOD ladder; a
          // 1-child parent (or none) falls back to a plain bar. The fallback's
          // expansion reserved no extra rows (childRowCount === 0), so layout
          // is unaffected either way.
          if (
            item.expansion &&
            item.expansion.segments.length >= MIN_CHILDREN_TO_SUBDIVIDE
          ) {
            return (
              <ExpandableBar
                x={props.x}
                item={item}
                startHeight={props.startHeight}
                textScaleX={props.textScaleX}
                highlightedPeriodId={props.highlightedPeriodId}
                onItemClick={props.onItemClick}
                onSelectId={props.onSelectId}
                override={props.overrides?.get(item.id) ?? "auto"}
              />
            );
          }

          return (
            <PlainBar
              x={props.x}
              item={item}
              startHeight={props.startHeight}
              textScaleX={props.textScaleX}
              highlightedPeriodId={props.highlightedPeriodId}
              onItemClick={props.onItemClick}
            />
          );
        }}
      </For>
    </g>
  );
};

/**
 * A single solid period bar with its label — the canonical timeline bar. Used
 * both for ordinary (non-expandable) periods and as the collapsed (LOD-0) state
 * of an `ExpandableBar`, so "collapsed" is byte-for-byte today's single bar.
 */
function PlainBar(props: {
  x: ScaleTime<number, number, never>;
  item: BarItem;
  startHeight: number;
  textScaleX?: number;
  highlightedPeriodId?: string | null;
  onItemClick?: (period: BarItem) => void;
}) {
  const startDate = () => plainDateToDate(props.item.date_range.lower);
  const endDate = () => plainDateToDate(props.item.date_range.upper);
  const barX = () => props.x(startDate());
  const barY = () => getItemStartY(props.item.row, props.startHeight);
  const barWidth = () => props.x(endDate()) - props.x(startDate());
  const clipId = () => `clip-${props.item.id}`;
  const colors = () => typeColor([props.item.type ?? ""]);
  const a11yLabel = () =>
    `${eventName(props.item)}, from ${formatDateForA11y(startDate())} to ${formatDateForA11y(endDate())}`;

  const isHighlighted = () => props.highlightedPeriodId === props.item.id;

  const handleClick = () => {
    props.onItemClick?.(props.item);
  };
  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      props.onItemClick?.(props.item);
    }
  };

  return (
    <g
      role="listitem"
      tabindex="0"
      aria-label={a11yLabel()}
      class={`focus:outline-none cursor-pointer ${styles.bar}`}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
    >
      <defs>
        <clipPath id={clipId()}>
          <rect x={barX()} y={barY()} width={barWidth()} height={BLOCK_HEIGHT} />
        </clipPath>
      </defs>
      {/* Main fill */}
      <rect
        x={barX()}
        y={barY()}
        height={BLOCK_HEIGHT}
        width={barWidth()}
        fill={colors().tint}
        stroke={isHighlighted() ? ACCENT_COLOR : colors().ink}
        stroke-width={isHighlighted() ? 2 : 1}
        stroke-opacity={isHighlighted() ? 1 : 0.35}
        rx={2}
        ry={2}
        class={styles.timelineBar}
      >
        <title>{eventName(props.item)}</title>
      </rect>
      {/* Inner shadow — one-sided, top edge, gives a pressed-into-paper feel */}
      <rect
        x={barX() + 1}
        y={barY() + 1}
        height={2}
        width={Math.max(0, barWidth() - 2)}
        fill={colors().ink}
        opacity={0.08}
        pointer-events="none"
        aria-hidden="true"
      />
      <Show when={isHighlighted()}>
        <rect
          x={barX()}
          y={barY()}
          height={BLOCK_HEIGHT}
          width={barWidth()}
          rx={2}
          ry={2}
          fill="none"
          stroke={ACCENT_COLOR}
          stroke-width={3}
          pointer-events="none"
          class={styles.beaconRing}
        />
      </Show>
      <g clip-path={`url(#${clipId()})`}>
        <text
          x={barX() + LABEL_PADDING}
          y={barY() + BLOCK_HEIGHT / 2}
          dominant-baseline="middle"
          font-family="var(--font-sans)"
          font-size="13"
          font-weight="500"
          fill={colors().ink}
          transform={`translate(${barX() + LABEL_PADDING}, 0) scale(${props.textScaleX ?? 1}, 1) translate(${-(barX() + LABEL_PADDING)}, 0)`}
          style={{
            "pointer-events": "none",
            "letter-spacing": "0.005em",
          }}
          aria-hidden="true"
        >
          {eventName(props.item)}
        </text>
      </g>
    </g>
  );
}

/**
 * Renders an expandable parent's children as a semantic-zoom band. The on-screen
 * width of the *median* segment drives a four-rung LOD ladder (anti-flicker via
 * hysteresis in `selectLod`):
 *
 *  - LOD 0 — a single collapsed `PlainBar` (the parent).
 *  - LOD 1 — backing rect + hairline boundary dividers + zebra fill + a parent
 *            name / count badge. No per-segment labels.
 *  - LOD 2 — individual clickable segments; a segment shows its own label only
 *            when its own on-screen width ≥ MIN_LABEL_PX (wider ≈ longer reign ≈
 *            higher importance, so labels reveal in importance order). Parent
 *            name migrates to the bracket.
 *  - LOD 3 — every segment labelled.
 *
 * Geometry is continuous across rungs (only opacity cross-fades, via the
 * `lod-fade-in` keyframe), and reuses the uniform-row `getItemStartY`: a segment
 * on child-row `seg.row` sits at `item.row + seg.row`.
 */
function ExpandableBar(props: {
  x: ScaleTime<number, number, never>;
  item: BarItem;
  startHeight: number;
  textScaleX?: number;
  highlightedPeriodId?: string | null;
  onItemClick?: (period: BarItem) => void;
  onSelectId?: (id: string) => void;
  override?: OverrideMode;
}) {
  const expansion = () => props.item.expansion!;
  const childRowCount = () => expansion().childRowCount;
  const scaleX = () => props.textScaleX ?? 1;

  const parentStartX = () =>
    props.x(plainDateToDate(props.item.date_range.lower));
  const parentEndX = () => props.x(plainDateToDate(props.item.date_range.upper));
  const bandY = () => getItemStartY(props.item.row, props.startHeight);
  // Full reserved band: childRowCount+1 rows tall, including inter-row gaps.
  const bandHeight = () =>
    (childRowCount() + 1) * BLOCK_HEIGHT + childRowCount() * BAR_GAP;

  // Per-segment SVG widths are static (domain + range fixed), so the band's
  // median segment width is computed once; only the ÷ textScaleX is reactive.
  const medianSegWidthSVG = median(
    expansion().segments.map(
      (seg) =>
        props.x(plainDateToDate(seg.date_range.upper)) -
        props.x(plainDateToDate(seg.date_range.lower)),
    ),
  );
  const medianSegPx = () => medianSegWidthSVG / scaleX();

  // One signal per band (not 258 memos) — the anti-flicker rung, recomputed
  // from the current rung so the hysteresis dead-band holds.
  const [rung, setRung] = createSignal<Lod>(0);
  createEffect(() => {
    const px = medianSegPx();
    setRung((r) => selectLod(px, r));
  });

  // The rung actually rendered: the auto rung, adjusted by any manual override.
  // forced-open pins the band expanded (≥ LOD 1) while still following zoom up,
  // so labels appear only where they fit ("highest rung that fits").
  const effectiveRung = (): Lod => applyOverride(rung(), props.override ?? "auto");

  const colors = typeColor([props.item.type ?? ""]);
  const segCount = expansion().segments.length;

  // Each segment's static geometry/labels, derived once.
  const segments = expansion().segments.map((seg) => {
    const segX = props.x(plainDateToDate(seg.date_range.lower));
    const segWidth = props.x(plainDateToDate(seg.date_range.upper)) - segX;
    const segY = getItemStartY(props.item.row + seg.row, props.startHeight);
    const label = seg.name ?? "";
    const a11yLabel = `${label}, from ${formatDateForA11y(
      plainDateToDate(seg.date_range.lower),
    )} to ${formatDateForA11y(plainDateToDate(seg.date_range.upper))}`;
    return { seg, segX, segWidth, segY, label, a11yLabel };
  });

  // Roving tabindex (LOD 2+): the band is a single tab stop, and arrow keys walk
  // the segments in chronological order. `activeIdx` is the one segment carrying
  // tabindex=0; all others are -1. See docs/plans §5.5.
  const [activeIdx, setActiveIdx] = createSignal(0);
  const segRefs: SVGGElement[] = [];

  return (
    <g role="group" aria-label={`${eventName(props.item)} region`}>
      {/* LOD 0 — collapsed: today's single parent bar. */}
      <Show when={effectiveRung() === 0}>
        <PlainBar
          x={props.x}
          item={props.item}
          startHeight={props.startHeight}
          textScaleX={props.textScaleX}
          highlightedPeriodId={props.highlightedPeriodId}
          onItemClick={props.onItemClick}
        />
      </Show>

      {/* LOD 1+ — subtle backing rect across the parent's own span. Spans only
          the parent range, so sede-vacante gaps between reigns show background. */}
      <Show when={effectiveRung() >= 1}>
        <rect
          class="lod-fade-in"
          x={parentStartX()}
          y={bandY()}
          width={Math.max(0, parentEndX() - parentStartX())}
          height={bandHeight()}
          fill={colors.tint}
          opacity={0.18}
          rx={2}
          ry={2}
          pointer-events="none"
          aria-hidden="true"
        />
      </Show>

      {/* LOD 1 — density comb: boundary dividers + zebra fill + count badge.
          The whole band is one click target that opens the parent. */}
      <Show when={effectiveRung() === 1}>
        <g class="lod-fade-in">
          <rect
            role="listitem"
            tabindex="0"
            aria-label={`${eventName(props.item)}, ${segCount} entries`}
            class={`focus:outline-none cursor-pointer ${styles.bar}`}
            x={parentStartX()}
            y={bandY()}
            width={Math.max(0, parentEndX() - parentStartX())}
            height={bandHeight()}
            fill="transparent"
            onClick={() => props.onItemClick?.(props.item)}
            onKeyDown={(e: KeyboardEvent) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                props.onItemClick?.(props.item);
              }
            }}
          />
          {/* Zebra — alternating per-segment cells, multiply blend over the band. */}
          <For each={segments}>
            {({ segX, segWidth, segY }, i) => (
              <rect
                x={segX}
                y={segY}
                width={segWidth}
                height={BLOCK_HEIGHT}
                fill={colors.tint}
                style={{
                  "mix-blend-mode": "multiply",
                  opacity: i() % 2 === 0 ? 0.16 : 0.34,
                }}
                pointer-events="none"
                aria-hidden="true"
              />
            )}
          </For>
          {/* Hairline boundary dividers at each reign's start (counter-scaled to
              stay ~1px wide on screen regardless of zoom). */}
          <For each={segments}>
            {({ segX }) => (
              <line
                x1={segX}
                x2={segX}
                y1={bandY()}
                y2={bandY() + bandHeight()}
                stroke="var(--color-rule)"
                stroke-width={scaleX()}
                pointer-events="none"
                aria-hidden="true"
              />
            )}
          </For>
          {/* Count badge — parent name + segment count. */}
          <text
            x={parentStartX() + LABEL_PADDING}
            y={bandY() - 8}
            font-family="var(--font-display)"
            font-size="13"
            font-weight="600"
            fill="var(--color-ink)"
            transform={`translate(${parentStartX() + LABEL_PADDING}, 0) scale(${scaleX()}, 1) translate(${-(parentStartX() + LABEL_PADDING)}, 0)`}
            style={{ "pointer-events": "none" }}
            aria-hidden="true"
          >
            {`${eventName(props.item)} · ${segCount}`}
          </text>
        </g>
      </Show>

      {/* LOD 2+ — individual clickable segments. Labels gate on own width at
          LOD 2; every segment is labelled at LOD 3. */}
      <Show when={effectiveRung() >= 2}>
        <g class="lod-fade-in">
          <For each={segments}>
            {({ seg, segX, segWidth, segY, label, a11yLabel }, i) => {
              const segColors = typeColor([seg.type ?? ""]);
              const clipId = `clip-seg-${seg.id}`;
              const isHighlighted = () => props.highlightedPeriodId === seg.id;
              const showLabel = () =>
                effectiveRung() === 3 || segWidth / scaleX() >= MIN_LABEL_PX;
              // Flagged overlap anomalies read as deliberately marked, not a
              // render bug: a dashed top edge + an a11y suffix conveying it.
              const segA11y = seg.anomaly
                ? `${a11yLabel} (overlap anomaly)`
                : a11yLabel;

              const select = () => props.onSelectId?.(seg.id);
              const handleKeyDown = (e: KeyboardEvent) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  select();
                  return;
                }
                const last = segments.length - 1;
                let next: number | null = null;
                switch (e.key) {
                  case "ArrowRight":
                  case "ArrowDown":
                    next = Math.min(i() + 1, last);
                    break;
                  case "ArrowLeft":
                  case "ArrowUp":
                    next = Math.max(i() - 1, 0);
                    break;
                  case "Home":
                    next = 0;
                    break;
                  case "End":
                    next = last;
                    break;
                }
                if (next !== null) {
                  e.preventDefault();
                  setActiveIdx(next);
                  segRefs[next]?.focus();
                }
              };

              return (
                <g
                  ref={(el) => (segRefs[i()] = el)}
                  role="listitem"
                  tabindex={activeIdx() === i() ? 0 : -1}
                  aria-label={segA11y}
                  class={`focus:outline-none cursor-pointer ${styles.bar}`}
                  onClick={select}
                  onFocus={() => setActiveIdx(i())}
                  onKeyDown={handleKeyDown}
                >
                  <defs>
                    <clipPath id={clipId}>
                      <rect
                        x={segX}
                        y={segY}
                        width={segWidth}
                        height={BLOCK_HEIGHT}
                      />
                    </clipPath>
                  </defs>
                  <rect
                    x={segX}
                    y={segY}
                    height={BLOCK_HEIGHT}
                    width={segWidth}
                    fill={segColors.tint}
                    stroke={isHighlighted() ? ACCENT_COLOR : segColors.ink}
                    stroke-width={isHighlighted() ? 2 : 1}
                    stroke-opacity={isHighlighted() ? 1 : 0.35}
                    rx={2}
                    ry={2}
                    class={styles.timelineBar}
                  >
                    <title>{segA11y}</title>
                  </rect>
                  <Show when={seg.anomaly}>
                    <line
                      x1={segX}
                      x2={segX + segWidth}
                      y1={segY}
                      y2={segY}
                      stroke="var(--color-rule)"
                      stroke-dasharray="4 2"
                      vector-effect="non-scaling-stroke"
                      pointer-events="none"
                      aria-hidden="true"
                    />
                  </Show>
                  <Show when={showLabel()}>
                    <g clip-path={`url(#${clipId})`} class="lod-fade-in">
                      <text
                        x={segX + LABEL_PADDING}
                        y={segY + BLOCK_HEIGHT / 2}
                        dominant-baseline="middle"
                        font-family="var(--font-sans)"
                        font-size="13"
                        font-weight="500"
                        fill={segColors.ink}
                        transform={`translate(${segX + LABEL_PADDING}, 0) scale(${scaleX()}, 1) translate(${-(segX + LABEL_PADDING)}, 0)`}
                        style={{
                          "pointer-events": "none",
                          "letter-spacing": "0.005em",
                        }}
                        aria-hidden="true"
                      >
                        {label}
                      </text>
                    </g>
                  </Show>
                </g>
              );
            }}
          </For>
        </g>
      </Show>

      {/* Parent bracket (LOD 2–3) — thin top rule spanning the parent's span,
          with the Fraunces-italic parent name riding just above-left. The Papacy
          is at base row 0 → SECTION_HEADER_PADDING of clearance above the band. */}
      <Show when={effectiveRung() >= 2}>
        <g class="lod-fade-in" aria-hidden="true">
          <line
            x1={parentStartX()}
            x2={parentEndX()}
            y1={bandY() - 6}
            y2={bandY() - 6}
            stroke="var(--color-rule)"
            stroke-width={1}
            pointer-events="none"
          />
          <text
            x={parentStartX() + LABEL_PADDING}
            y={bandY() - 10}
            font-family="var(--font-display)"
            font-style="italic"
            font-size="13"
            fill="var(--color-ink-soft)"
            transform={`translate(${parentStartX() + LABEL_PADDING}, 0) scale(${scaleX()}, 1) translate(${-(parentStartX() + LABEL_PADDING)}, 0)`}
            style={{ "pointer-events": "none" }}
          >
            {eventName(props.item)}
          </text>
        </g>
      </Show>
    </g>
  );
}
