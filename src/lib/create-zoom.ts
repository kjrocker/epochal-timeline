import { onCleanup, type Accessor, type Setter } from "solid-js";
import { select } from "d3-selection";
import {
  zoom as d3zoom,
  type ZoomTransform,
  type D3ZoomEvent,
} from "d3-zoom";

function filter(event: any): boolean {
  // Wheel zooms only with Ctrl/Cmd (plain wheel → page scroll). Trackpad pinch
  // arrives as ctrl+wheel, so it's covered. Allow primary-button drag + touch.
  if (event.type === "wheel") return event.ctrlKey || event.metaKey;
  return !event.button || event.button === 0;
}

interface Opts {
  setTransform: Setter<ZoomTransform>;
  scaleExtent: Accessor<[number, number]>;
  extent: Accessor<[[number, number], [number, number]]>; // = translateExtent
}

export function createZoom(el: SVGSVGElement, opts: Opts) {
  const behavior = d3zoom<SVGSVGElement, unknown>()
    .filter(filter)
    .on("zoom", (e: D3ZoomEvent<SVGSVGElement, unknown>) =>
      opts.setTransform(() => e.transform),
    );
  const sel = select(el);

  // Apply the behavior first: this initializes the node's `__zoom` property to
  // the identity transform, which reconfigure() then re-clamps.
  sel.call(behavior);

  const reconfigure = () => {
    behavior
      .scaleExtent(opts.scaleExtent())
      .extent(opts.extent())
      .translateExtent(opts.extent());
    // Re-clamp the current transform against the new extents.
    sel.call(behavior.transform, sel.property("__zoom"));
  };
  reconfigure();

  const zoomTo = (t: ZoomTransform) => sel.call(behavior.transform, t);
  onCleanup(() => sel.on(".zoom", null));
  return { zoomTo, reconfigure };
}
