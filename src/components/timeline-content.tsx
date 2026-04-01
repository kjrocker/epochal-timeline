import { scaleUtc } from "d3-scale";
import { For } from "solid-js";
import { TIMELINE_PADDING } from "./constants";
import { TimeAxis, AXIS_TOTAL_HEIGHT } from "./time-axis";
import {
  BarSection,
  BarSectionRenderer,
  getTotalHeight,
} from "./timeline-bar-section";
import { Period } from "../data/periods";

interface TimelineProps {
  max: Date;
  min: Date;
  sections: BarSection[];
  width: number;
  height: number;
  onItemClick?: (period: Period) => void;
  highlightedPeriodId?: string | null;
}

/** Padding between last section and bottom axis */
const BOTTOM_PADDING = 40;

/** Calculate total height needed for all sections */
export function calculateTimelineHeight(sections: BarSection[]): number {
  const sectionsHeight = sections.reduce(
    (acc, section) => acc + getTotalHeight(section),
    0,
  );
  // Top axis + sections + bottom padding + bottom axis
  return sectionsHeight + AXIS_TOTAL_HEIGHT * 2 + BOTTOM_PADDING;
}

/** Minimum width for readable timeline */
export const MIN_TIMELINE_WIDTH = 2000;

/**
 * TimelineContent - Renders the content inside the timeline SVG
 */
export function TimelineContent(props: TimelineProps) {
  const x = scaleUtc(
    [props.min, props.max],
    [TIMELINE_PADDING, props.width - TIMELINE_PADDING],
  );
  return (
    <g>
      {/* Background */}
      <rect
        x={0}
        y={0}
        width={props.width}
        height={props.height}
        fill="white"
        stroke="#e5e7eb"
        stroke-width="1"
      />

      {/* Time axis at top */}
      <TimeAxis x={x} y={0} width={props.width} position="top" />

      {/* Sections offset by axis height */}
      <For each={props.sections}>
        {(section, idx) => {
          const height = props.sections.reduce((acc: number, section, i) => {
            if (i >= idx()) return acc;
            return acc + getTotalHeight(section);
          }, AXIS_TOTAL_HEIGHT);
          return (
            <BarSectionRenderer
              x={x}
              index={idx()}
              label={section.label}
              data={section.data}
              startHeight={height}
              onItemClick={props.onItemClick}
              highlightedPeriodId={props.highlightedPeriodId}
            />
          );
        }}
      </For>

      {/* Time axis at bottom */}
      <TimeAxis
        x={x}
        y={props.height - AXIS_TOTAL_HEIGHT}
        width={props.width}
        position="bottom"
      />
    </g>
  );
}
