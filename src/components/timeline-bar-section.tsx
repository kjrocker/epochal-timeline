import { ScaleTime } from "d3-scale";
import { For, Show } from "solid-js";
import {
  BAR_GAP,
  BLOCK_HEIGHT,
  colorScale,
  LABEL_PADDING,
  SECTION_HEADER_PADDING,
} from "./constants";
import { Period } from "../data/periods";
import { Milestone } from "../data/milestones";
import { MilestoneLines } from "./milestone-lines";
import styles from "./timeline-bar-section.module.css";

export interface BarSection {
  type: "bar";
  label: string;
  data: Period[][];
  milestones?: Milestone[];
}

export const getTotalHeight = (section: BarSection) =>
  section.data.length * (BLOCK_HEIGHT + BAR_GAP) + SECTION_HEADER_PADDING;

export const getItemStartY = (index: number, startHeight: number) => {
  return (
    SECTION_HEADER_PADDING + index * (BLOCK_HEIGHT + BAR_GAP) + startHeight
  );
};

/** Format a date for screen reader announcement */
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
  data: Period[][];
  startHeight: number;
  onItemClick?: (period: Period) => void;
  highlightedPeriodId?: string | null;
  milestones?: Milestone[];
  textScaleX?: number;
}) => {
  return (
    <g role="group" aria-label={`${props.label} region`}>
      <Show when={props.index !== 0}>
        <line
          x1={1}
          x2={100000}
          y1={props.startHeight}
          y2={props.startHeight}
          stroke="#e5e7eb"
          aria-hidden="true"
        />
      </Show>

      <Show when={props.milestones && props.milestones.length > 0}>
        <MilestoneLines
          x={props.x}
          milestones={props.milestones!}
          y1={props.startHeight}
          y2={props.startHeight + props.data.length * (BLOCK_HEIGHT + BAR_GAP) + SECTION_HEADER_PADDING}
          textScaleX={props.textScaleX}
        />
      </Show>

      <For each={props.data}>
        {(row, idx) => (
          <For each={row}>
            {(item) => {
              const barX = () => props.x(item.start);
              const barY = () => getItemStartY(idx(), props.startHeight);
              const barWidth = () => props.x(item.end) - props.x(item.start);
              const clipId = () => `clip-${item.id}`;
              const a11yLabel = () =>
                `${item.name}, from ${formatDateForA11y(item.start)} to ${formatDateForA11y(item.end)}`;

              const isHighlighted = () => props.highlightedPeriodId === item.id;
              const isDimmed = () =>
                props.highlightedPeriodId != null &&
                props.highlightedPeriodId !== item.id;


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
                  <rect
                    x={barX()}
                    y={barY()}
                    height={BLOCK_HEIGHT}
                    width={barWidth()}
                    fill={colorScale(item.id)}
                    rx={3}
                    ry={3}
                    stroke={isHighlighted() ? "white" : "none"}
                    stroke-width={isHighlighted() ? 3 : 0}
                    class="timeline-bar"
                  >
                    <title>{item.name}</title>
                  </rect>
                  <Show when={isHighlighted()}>
                    <rect
                      x={barX()}
                      y={barY()}
                      height={BLOCK_HEIGHT}
                      width={barWidth()}
                      rx={3}
                      ry={3}
                      fill="none"
                      stroke={colorScale(item.id)}
                      stroke-width={4}
                      pointer-events="none"
                      class="beacon-ring"
                    />
                  </Show>
                  <text
                    x={barX() + LABEL_PADDING}
                    y={barY() + BLOCK_HEIGHT / 2}
                    dominant-baseline="middle"
                    font-size="11"
                    fill="white"
                    clip-path={`url(#${clipId()})`}
                    transform={`translate(${barX() + LABEL_PADDING}, 0) scale(${props.textScaleX ?? 1}, 1) translate(${-(barX() + LABEL_PADDING)}, 0)`}
                    style={{
                      "text-shadow": "0 1px 2px rgba(0,0,0,0.5)",
                      "pointer-events": "none",
                    }}
                    aria-hidden="true"
                  >
                    {item.name}
                  </text>
                </g>
              );
            }}
          </For>
        )}
      </For>
      <text
        x={10}
        y={props.startHeight + BLOCK_HEIGHT}
        font-weight="600"
        font-size="18"
        aria-hidden="true"
        transform={`translate(10, 0) scale(${props.textScaleX ?? 1}, 1) translate(-10, 0)`}
      >
        {props.label}
      </text>
    </g>
  );
};
