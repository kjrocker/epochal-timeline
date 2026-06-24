import { ScaleTime } from "d3-scale";
import { For, Show } from "solid-js";
import {
  ACCENT_COLOR,
  BAR_GAP,
  BLOCK_HEIGHT,
  LABEL_PADDING,
  SECTION_HEADER_PADDING,
  typeColor,
} from "./constants";
import { MilestoneLines } from "./milestone-lines";
import styles from "./timeline-bar-section.module.css";
import { eventName, type DatedEvent } from "../data";
import { EXPANDABLE_BARS } from "../data/config";
import type { MaterializedChildren } from "../data/expandable";
import { plainDateToDate } from "../lib/plain-date-to-date";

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
          if (EXPANDABLE_BARS && item.expansion) {
            return (
              <ExpandableBar
                x={props.x}
                item={item}
                startHeight={props.startHeight}
                textScaleX={props.textScaleX}
                highlightedPeriodId={props.highlightedPeriodId}
                onSelectId={props.onSelectId}
              />
            );
          }

          const startDate = () => plainDateToDate(item.date_range.lower);
          const endDate = () => plainDateToDate(item.date_range.upper);
          const barX = () => props.x(startDate());
          const barY = () => getItemStartY(item.row, props.startHeight);
          const barWidth = () => props.x(endDate()) - props.x(startDate());
          const clipId = () => `clip-${item.id}`;
          const colors = () => typeColor([item.type ?? ""]);
          const a11yLabel = () =>
            `${eventName(item)}, from ${formatDateForA11y(startDate())} to ${formatDateForA11y(endDate())}`;

          const isHighlighted = () => props.highlightedPeriodId === item.id;

          const handleClick = () => {
            props.onItemClick?.(item);
          };
          const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              props.onItemClick?.(item);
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
                  <rect
                    x={barX()}
                    y={barY()}
                    width={barWidth()}
                    height={BLOCK_HEIGHT}
                  />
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
                <title>{eventName(item)}</title>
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
                  {eventName(item)}
                </text>
              </g>
            </g>
          );
        }}
      </For>
    </g>
  );
};

/**
 * Renders an expandable parent's children as individual clickable segments
 * filling the parent's reserved band (LOD 3 — always all segments, no
 * zoom-dependent rungs). Gated by `EXPANDABLE_BARS`; Phase 3 layers the LOD
 * ladder on top. Geometry reuses the uniform-row `getItemStartY`: a segment on
 * child-row `seg.row` sits at `item.row + seg.row`.
 */
function ExpandableBar(props: {
  x: ScaleTime<number, number, never>;
  item: BarItem;
  startHeight: number;
  textScaleX?: number;
  highlightedPeriodId?: string | null;
  onSelectId?: (id: string) => void;
}) {
  const expansion = () => props.item.expansion!;
  const childRowCount = () => expansion().childRowCount;

  const parentStartX = () =>
    props.x(plainDateToDate(props.item.date_range.lower));
  const parentEndX = () => props.x(plainDateToDate(props.item.date_range.upper));
  const bandY = () => getItemStartY(props.item.row, props.startHeight);
  // Full reserved band: childRowCount+1 rows tall, including inter-row gaps.
  const bandHeight = () =>
    (childRowCount() + 1) * BLOCK_HEIGHT + childRowCount() * BAR_GAP;

  return (
    <g role="group" aria-label={`${eventName(props.item)} region`}>
      {/* Subtle backing rect across the parent's own span — keeps the parent
          legible and shows pre-first / post-last parent-only space. Spans only
          the parent range, so sede-vacante gaps between reigns show background. */}
      <rect
        x={parentStartX()}
        y={bandY()}
        width={Math.max(0, parentEndX() - parentStartX())}
        height={bandHeight()}
        fill={typeColor([props.item.type ?? ""]).tint}
        opacity={0.18}
        rx={2}
        ry={2}
        pointer-events="none"
        aria-hidden="true"
      />
      <For each={expansion().segments}>
        {(seg) => {
          const segX = props.x(plainDateToDate(seg.date_range.lower));
          const segWidth =
            props.x(plainDateToDate(seg.date_range.upper)) - segX;
          const segY = getItemStartY(props.item.row + seg.row, props.startHeight);
          const colors = typeColor([seg.type ?? ""]);
          const clipId = `clip-seg-${seg.id}`;
          const isHighlighted = props.highlightedPeriodId === seg.id;
          const label = seg.name ?? "";
          const a11yLabel = `${label}, from ${formatDateForA11y(
            plainDateToDate(seg.date_range.lower),
          )} to ${formatDateForA11y(plainDateToDate(seg.date_range.upper))}`;

          const select = () => props.onSelectId?.(seg.id);
          const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              select();
            }
          };

          return (
            <g
              role="listitem"
              tabindex="0"
              aria-label={a11yLabel}
              class={`focus:outline-none cursor-pointer ${styles.bar}`}
              onClick={select}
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
                fill={colors.tint}
                stroke={isHighlighted ? ACCENT_COLOR : colors.ink}
                stroke-width={isHighlighted ? 2 : 1}
                stroke-opacity={isHighlighted ? 1 : 0.35}
                rx={2}
                ry={2}
                class={styles.timelineBar}
              >
                <title>{a11yLabel}</title>
              </rect>
              <g clip-path={`url(#${clipId})`}>
                <text
                  x={segX + LABEL_PADDING}
                  y={segY + BLOCK_HEIGHT / 2}
                  dominant-baseline="middle"
                  font-family="var(--font-sans)"
                  font-size="13"
                  font-weight="500"
                  fill={colors.ink}
                  transform={`translate(${segX + LABEL_PADDING}, 0) scale(${props.textScaleX ?? 1}, 1) translate(${-(segX + LABEL_PADDING)}, 0)`}
                  style={{
                    "pointer-events": "none",
                    "letter-spacing": "0.005em",
                  }}
                  aria-hidden="true"
                >
                  {label}
                </text>
              </g>
            </g>
          );
        }}
      </For>
    </g>
  );
}
