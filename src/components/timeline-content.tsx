import { scaleUtc } from "d3-scale";
import { For, Show, createMemo } from "solid-js";
import type { ZoomTransform } from "d3-zoom";
import { TIMELINE_PADDING } from "./constants";
import { TimeAxis, AXIS_TOTAL_HEIGHT } from "./time-axis";
import {
  BarSection,
  BarSectionRenderer,
  getTotalHeight,
} from "./timeline-bar-section";
import type { DatedEvent, EventNode } from "../data";
import type { OverrideMode } from "./timeline-bar-section";
import { MilestoneLines } from "./milestone-lines";

interface TimelineProps {
  max: Date;
  min: Date;
  sections: BarSection[];
  containerWidth: number;
  height: number;
  transform: ZoomTransform;
  onItemClick?: (period: EventNode) => void;
  onSelectId?: (id: string) => void;
  highlightedPeriodId?: string | null;
  globalMilestones?: DatedEvent[];
  overrides?: Map<string, OverrideMode>;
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
  // Base (unzoomed) scale maps the full domain to the on-screen container width;
  // d3-zoom's transform rescales it horizontally. Reactive to container resize.
  const baseX = createMemo(() =>
    scaleUtc(
      [props.min, props.max],
      [TIMELINE_PADDING, props.containerWidth - TIMELINE_PADDING],
    ),
  );
  const zx = createMemo(() => props.transform.rescaleX(baseX()));
  return (
    <g>
      {/* Paper-grain texture filter */}
      <defs>
        <filter id="paper-grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.9"
            numOctaves="2"
            stitchTiles="stitch"
          />
          <feColorMatrix
            values="0 0 0 0 0.16
                    0 0 0 0 0.14
                    0 0 0 0 0.12
                    0 0 0 0.05 0"
          />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
      </defs>

      {/* Bone canvas */}
      <rect
        x={0}
        y={0}
        width={props.containerWidth}
        height={props.height}
        fill="var(--color-bone)"
      />

      {/* Paper grain overlay */}
      <rect
        x={0}
        y={0}
        width={props.containerWidth}
        height={props.height}
        fill="var(--color-ink)"
        filter="url(#paper-grain)"
        style={{ "pointer-events": "none" }}
      />

      {/* Time axis at top */}
      <TimeAxis x={zx()} y={0} width={props.containerWidth} position="top" />

      {/* Global milestone lines spanning all sections (rendered first so bars paint on top) */}
      <Show when={props.globalMilestones && props.globalMilestones.length > 0}>
        <MilestoneLines
          x={zx()}
          milestones={props.globalMilestones!}
          y1={AXIS_TOTAL_HEIGHT}
          y2={props.height - AXIS_TOTAL_HEIGHT}
          stroke="var(--color-ink)"
          strokeWidth={1.25}
          dashed={false}
        />
      </Show>

      {/* Sections offset by axis height */}
      <For each={props.sections}>
        {(section, idx) => {
          const height = props.sections.reduce((acc: number, section, i) => {
            if (i >= idx()) return acc;
            return acc + getTotalHeight(section);
          }, AXIS_TOTAL_HEIGHT);
          return (
            <BarSectionRenderer
              x={zx()}
              index={idx()}
              label={section.label}
              data={section.data}
              startHeight={height}
              sectionHeight={getTotalHeight(section)}
              onItemClick={props.onItemClick}
              onSelectId={props.onSelectId}
              highlightedPeriodId={props.highlightedPeriodId}
              milestones={section.milestones}
              overrides={props.overrides}
            />
          );
        }}
      </For>

      {/* Time axis at bottom */}
      <TimeAxis
        x={zx()}
        y={props.height - AXIS_TOTAL_HEIGHT}
        width={props.containerWidth}
        position="bottom"
      />
    </g>
  );
}
