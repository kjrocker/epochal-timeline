import { ScaleTime } from "d3-scale";
import { For } from "solid-js";
import { TIMELINE_PADDING } from "./constants";

interface TimeAxisProps {
  x: ScaleTime<number, number, never>;
  y: number;
  width: number;
  position?: "top" | "bottom";
  textScaleX?: number;
}

const AXIS_HEIGHT = 28;
const MAJOR_TICK_HEIGHT = 12;
const MINOR_TICK_HEIGHT = 6;

/**
 * TimeAxis - Renders a time axis with major and minor tick marks
 * Major ticks show century labels, minor ticks show intermediate decades
 */
export function TimeAxis(props: TimeAxisProps) {
  const position = () => props.position ?? "top";
  const isTop = () => position() === "top";

  // Generate major ticks (roughly 10-15 ticks across the range)
  const majorTicks = () => props.x.ticks(15);

  // Generate minor ticks (more granular)
  const minorTicks = () => props.x.ticks(60);

  // Filter minor ticks to exclude major tick positions
  const minorTicksFiltered = () => {
    const majorSet = new Set(majorTicks().map((d) => d.getTime()));
    return minorTicks().filter((d) => !majorSet.has(d.getTime()));
  };

  const formatYear = (date: Date) => {
    const year = date.getFullYear();
    if (year < 0) {
      return `${Math.abs(year)} BCE`;
    }
    return `${year}`;
  };

  // Calculate positions based on top/bottom
  const axisLineY = () => (isTop() ? props.y + AXIS_HEIGHT : props.y);
  const minorTickY1 = () =>
    isTop() ? axisLineY() - MINOR_TICK_HEIGHT : axisLineY();
  const minorTickY2 = () =>
    isTop() ? axisLineY() : axisLineY() + MINOR_TICK_HEIGHT;
  const majorTickY1 = () =>
    isTop() ? axisLineY() - MAJOR_TICK_HEIGHT : axisLineY();
  const majorTickY2 = () =>
    isTop() ? axisLineY() : axisLineY() + MAJOR_TICK_HEIGHT;
  const labelY = () =>
    isTop()
      ? axisLineY() - MAJOR_TICK_HEIGHT - 4
      : axisLineY() + MAJOR_TICK_HEIGHT + 12;

  // Hairline parallel to the main axis, offset toward the labels, for an engraved feel
  const hairlineY = () => (isTop() ? labelY() - 6 : labelY() + 2);

  return (
    <g class="time-axis" aria-hidden="true">
      {/* Axis line */}
      <line
        x1={TIMELINE_PADDING}
        x2={props.width - TIMELINE_PADDING}
        y1={axisLineY()}
        y2={axisLineY()}
        stroke="var(--color-rule)"
        stroke-width="1"
      />

      {/* Framing hairline near labels */}
      <line
        x1={TIMELINE_PADDING}
        x2={props.width - TIMELINE_PADDING}
        y1={hairlineY()}
        y2={hairlineY()}
        stroke="var(--color-rule-soft)"
        stroke-width="1"
      />

      {/* Minor ticks */}
      <For each={minorTicksFiltered()}>
        {(tick) => (
          <line
            x1={props.x(tick)}
            x2={props.x(tick)}
            y1={minorTickY1()}
            y2={minorTickY2()}
            stroke="var(--color-rule-soft)"
            stroke-width="1"
          />
        )}
      </For>

      {/* Major ticks with labels */}
      <For each={majorTicks()}>
        {(tick) => (
          <g>
            <line
              x1={props.x(tick)}
              x2={props.x(tick)}
              y1={majorTickY1()}
              y2={majorTickY2()}
              stroke="var(--color-ink-soft)"
              stroke-width="1"
            />
            <text
              x={props.x(tick)}
              y={labelY()}
              text-anchor="middle"
              font-family="var(--font-display)"
              font-size="11"
              font-weight="500"
              fill="var(--color-ink-soft)"
              style={{
                "font-variant-caps": "small-caps",
                "letter-spacing": "0.08em",
              }}
              transform={`translate(${props.x(tick)}, 0) scale(${props.textScaleX ?? 1}, 1) translate(${-(props.x(tick))}, 0)`}
            >
              {formatYear(tick)}
            </text>
          </g>
        )}
      </For>
    </g>
  );
}

export const AXIS_TOTAL_HEIGHT = AXIS_HEIGHT + 8;
