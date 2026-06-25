import { type JSX } from "solid-js";

interface TimelineSVGProps {
  children: JSX.Element;
  height: number;
  containerWidth: number;
  ref?: (el: SVGSVGElement) => void;
  title?: string;
  description?: string;
}

/**
 * TimelineSVG - SVG container. Zoom/pan is driven by d3-zoom (semantic zoom via
 * rescaleX) attached to this <svg> by the parent; the viewBox stays 1:1 with the
 * container so text and strokes render at natural size.
 */
export function TimelineSVG(props: TimelineSVGProps) {
  const titleId = "timeline-title";
  const descId = "timeline-desc";

  return (
    <svg
      ref={props.ref}
      width="100%"
      height={props.height}
      viewBox={`0 0 ${props.containerWidth} ${props.height}`}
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
