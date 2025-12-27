import { type JSX } from "solid-js";
import { TIMELINE_HEIGHT, TIMELINE_WIDTH } from "./constants";

interface TimelineSVGProps {
  children: JSX.Element;
}

/**
 * TimelineSVG - A scrollable SVG container component
 * Provides a large horizontal canvas with vertical scrolling disabled
 */
export function TimelineSVG(props: TimelineSVGProps) {
  return (
    <div
      class="overflow-x-auto overflow-y-hidden border border-gray-300 rounded"
      style={{
        height: `${TIMELINE_HEIGHT}px`,
      }}
    >
      <svg
        width={TIMELINE_WIDTH}
        height={TIMELINE_HEIGHT}
        viewBox={`0 0 ${TIMELINE_WIDTH} ${TIMELINE_HEIGHT}`}
        xmlns="http://www.w3.org/2000/svg"
        class="bg-white"
      >
        {props.children}
      </svg>
    </div>
  );
}
