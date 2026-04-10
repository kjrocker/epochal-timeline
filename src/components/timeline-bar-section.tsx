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
  sectionHeight: number;
  onItemClick?: (period: Period) => void;
  highlightedPeriodId?: string | null;
  milestones?: Milestone[];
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
        {(row, idx) => (
          <For each={row}>
            {(item) => {
              const barX = () => props.x(item.start);
              const barY = () => getItemStartY(idx(), props.startHeight);
              const barWidth = () => props.x(item.end) - props.x(item.start);
              const clipId = () => `clip-${item.id}`;
              const colors = () => typeColor(item.type);
              const a11yLabel = () =>
                `${item.name}, from ${formatDateForA11y(item.start)} to ${formatDateForA11y(item.end)}`;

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
                    <title>{item.name}</title>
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
                      {item.name}
                    </text>
                  </g>
                </g>
              );
            }}
          </For>
        )}
      </For>
    </g>
  );
};
