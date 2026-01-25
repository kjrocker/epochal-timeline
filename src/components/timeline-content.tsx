import { scaleUtc } from "d3-scale";
import { For } from "solid-js";
import { TIMELINE_HEIGHT, TIMELINE_PADDING, TIMELINE_WIDTH } from "./constants";
import {
  BarSection,
  BarSectionRenderer,
  getTotalHeight,
} from "./timeline-bar-section";

interface TimelineProps {
  max: Date;
  min: Date;
  sections: BarSection[];
}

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
            return acc + getTotalHeight(section);
          }, 0);
          return (
            <BarSectionRenderer
              x={x}
              label={section.label}
              data={section.data}
              startHeight={height}
            />
          );
        }}
      </For>
    </g>
  );
}
