import { type JSX } from "solid-js";

interface TimelineSVGProps {
  children: JSX.Element;
  height: number;
  viewX: number;
  viewWidth: number;
  title?: string;
  description?: string;
}

/**
 * TimelineSVG - SVG container with viewBox-based zoom/pan
 */
export function TimelineSVG(props: TimelineSVGProps) {
  const titleId = "timeline-title";
  const descId = "timeline-desc";

  return (
      <svg
        width="100%"
        height={props.height}
        viewBox={`${props.viewX} 0 ${props.viewWidth} ${props.height}`}
        preserveAspectRatio="none"
        xmlns="http://www.w3.org/2000/svg"
        class="bg-white block"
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
  );
}
