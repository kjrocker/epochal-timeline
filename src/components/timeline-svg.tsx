import { type JSX } from "solid-js";

interface TimelineSVGProps {
  children: JSX.Element;
  width: number;
  height: number;
  title?: string;
  description?: string;
}

/**
 * TimelineSVG - A scrollable SVG container component
 * Provides a large horizontal canvas with keyboard navigation support
 */
export function TimelineSVG(props: TimelineSVGProps) {
  const titleId = "timeline-title";
  const descId = "timeline-desc";

  return (
    <div class="overflow-x-auto border border-gray-300 rounded">
      <svg
        width={props.width}
        height={props.height}
        viewBox={`0 0 ${props.width} ${props.height}`}
        xmlns="http://www.w3.org/2000/svg"
        class="bg-white"
        role="img"
        aria-labelledby={`${titleId} ${descId}`}
      >
        <title id={titleId}>{props.title ?? "Timeline"}</title>
        <desc id={descId}>
          {props.description ??
            "Interactive timeline visualization. Use Tab to navigate between periods, Enter or Space to select."}
        </desc>
        {props.children}
      </svg>
    </div>
  );
}
