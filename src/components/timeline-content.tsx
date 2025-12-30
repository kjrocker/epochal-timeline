import { For } from "solid-js";
import { scaleUtc, scaleOrdinal } from "d3-scale";
import { schemeCategory10 } from "d3-scale-chromatic";
import { TIMELINE_HEIGHT, TIMELINE_WIDTH, TIMELINE_PADDING } from "./constants";
import { People } from "../data/people";

interface TimelineProps {
  max: Date;
  min: Date;
  people: People;
}

const color = scaleOrdinal(schemeCategory10);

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

      <For each={props.people}>
        {(person, idx) => {
          const width = x(person.end) - x(person.start);
          const height = 20;
          return (
            <rect
              x={x(person.start)}
              y={idx() * (height + 2) + TIMELINE_PADDING}
              height={height}
              width={width}
              fill={color(idx().toString())}
            />
          );
        }}
      </For>
    </g>
  );
}
