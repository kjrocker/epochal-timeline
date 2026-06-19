import { ScaleTime } from "d3-scale";
import { For } from "solid-js";
import { eventName, type DatedEvent } from "../data";
import { plainDateToDate } from "../lib/plain-date-to-date";
import styles from "./milestone-lines.module.css";

const LABEL_STAGGER_OFFSETS = [0, 18];

interface MilestoneLinesProps {
  x: ScaleTime<number, number, never>;
  milestones: DatedEvent[];
  y1: number;
  y2: number;
  stroke?: string;
  strokeWidth?: number;
  dashed?: boolean;
  textScaleX?: number;
}

const milestoneDate = (m: DatedEvent): Date =>
  plainDateToDate(m.date_range.lower);

export function MilestoneLines(props: MilestoneLinesProps) {
  const sorted = () =>
    [...props.milestones].sort(
      (a, b) => milestoneDate(a).getTime() - milestoneDate(b).getTime()
    );

  return (
    <For each={sorted()}>
      {(milestone, idx) => {
        const mx = () => props.x(milestoneDate(milestone));
        const staggerY = () => LABEL_STAGGER_OFFSETS[idx() % LABEL_STAGGER_OFFSETS.length];
        const labelY = () => props.y1 + 4 + staggerY();
        const stroke = () => props.stroke ?? "var(--color-ink-soft)";
        const strokeWidth = () => props.strokeWidth ?? 1;

        return (
          <g class={styles.line}>
            <title>{eventName(milestone)}</title>
            {/* Invisible wide hit target */}
            <line
              x1={mx()}
              x2={mx()}
              y1={props.y1}
              y2={props.y2}
              stroke="transparent"
              stroke-width={12}
            />
            <line
              class={styles.visible}
              x1={mx()}
              x2={mx()}
              y1={props.y1}
              y2={props.y2}
              stroke={stroke()}
              stroke-width={strokeWidth()}
              stroke-dasharray={props.dashed !== false ? "2 4" : undefined}
              style={{ "pointer-events": "none" }}
            />
            <text
              class={styles.label}
              x={mx() + 4}
              y={labelY()}
              font-family="var(--font-display)"
              font-style="italic"
              font-size="13"
              fill={stroke()}
              text-anchor="start"
              dominant-baseline="hanging"
              transform={`translate(${mx() + 4}, 0) scale(${props.textScaleX ?? 1}, 1) translate(${-(mx() + 4)}, 0)`}
            >
              {eventName(milestone)}
            </text>
          </g>
        );
      }}
    </For>
  );
}
