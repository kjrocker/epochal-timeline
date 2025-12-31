import { For } from "solid-js";
import { scaleUtc, scaleOrdinal, ScaleTime } from "d3-scale";
import { schemeCategory10 } from "d3-scale-chromatic";
import { TIMELINE_HEIGHT, TIMELINE_WIDTH, TIMELINE_PADDING } from "./constants";

interface BarSection {
  type: "bar";
  data: { start: Date; end: Date }[][];
}

interface PointSection {
  type: "point";
  data: { start: Date; end: Date }[];
}

interface TimelineProps {
  max: Date;
  min: Date;
  sections: (BarSection | PointSection)[];
}

const color = scaleOrdinal(schemeCategory10);

const ROW_HEIGHT = 20;

/**
 * TimelineContent - Renders the content inside the timeline SVG
 * Currently displays random lines as a placeholder
 */
export function TimelineContent(props: TimelineProps) {
  const x = scaleUtc(
    [props.min, props.max],
    [TIMELINE_PADDING, TIMELINE_WIDTH - TIMELINE_PADDING]
  );
  return (
    <g>
      {/* Background grid for reference */}
      <rect
        x={0}
        y={0}
        width={TIMELINE_WIDTH}
        height={TIMELINE_HEIGHT}
        fill="white"
        stroke="#e5e7eb"
        stroke-width="1"
      />

      <For each={props.sections}>
        {(section, idx) => {
          const height = props.sections.reduce((acc: number, section, i) => {
            if (i >= idx()) return acc;
            if (section.type === "point") return acc + 1;
            return acc + section.data.length;
          }, 0);
          if (section.type === "bar") {
            return (
              <BarSectionRenderer
                x={x}
                data={section.data}
                startHeight={height}
              />
            );
          }
          return (
            <PointSectionRenderer
              x={x}
              data={section.data}
              startHeight={height}
            />
          );
        }}
      </For>
    </g>
  );
}

const BarSectionRenderer = (props: {
  x: ScaleTime<number, number, never>;
  data: { start: Date; end: Date }[][];
  startHeight: number;
}) => {
  const initialHeight = props.startHeight * (ROW_HEIGHT + 2);
  return (
    <For each={props.data}>
      {(row, idx) => (
        <For each={row}>
          {(person) => {
            return (
              <rect
                x={props.x(person.start)}
                y={idx() * (ROW_HEIGHT + 2) + TIMELINE_PADDING + initialHeight}
                height={ROW_HEIGHT}
                width={props.x(person.end) - props.x(person.start)}
                fill={color(idx().toString())}
              />
            );
          }}
        </For>
      )}
    </For>
  );
};

const PointSectionRenderer = (props: {
  x: ScaleTime<number, number, never>;
  data: { start: Date; end: Date }[];
  startHeight: number;
}) => {
  const initialHeight = props.startHeight * (ROW_HEIGHT + 2);
  return (
    <For each={props.data}>
      {(event, idx) => {
        return (
          <circle
            cx={(props.x(event.start) + props.x(event.end)) / 2}
            cy={(ROW_HEIGHT + 4) / 2 + TIMELINE_PADDING + initialHeight}
            r={ROW_HEIGHT / 4}
            fill={color(idx().toString())}
          />
        );
      }}
    </For>
  );
};
