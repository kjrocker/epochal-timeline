import { createSignal, onCleanup } from "solid-js";

interface ViewportSliderProps {
  viewX: number;
  viewWidth: number;
  totalWidth: number;
  onViewChange: (x: number, w: number) => void;
}

const MIN_THUMB_PX = 24;
const HANDLE_WIDTH = 8;

export function ViewportSlider(props: ViewportSliderProps) {
  let trackRef!: HTMLDivElement;
  let skipNextClick = false;

  const [dragging, setDragging] = createSignal<
    "pan" | "resize-left" | "resize-right" | null
  >(null);
  const [dragStart, setDragStart] = createSignal({
    pointerX: 0,
    viewX: 0,
    viewWidth: 0,
  });

  function clamp(x: number, w: number): [number, number] {
    const cw = Math.max(200, Math.min(w, props.totalWidth));
    const cx = Math.max(0, Math.min(x, props.totalWidth - cw));
    return [cx, cw];
  }

  function trackWidth() {
    return trackRef?.clientWidth ?? 1;
  }

  function pxToSvg(px: number) {
    return (px / trackWidth()) * props.totalWidth;
  }

  function onPointerDown(
    e: PointerEvent,
    mode: "pan" | "resize-left" | "resize-right",
  ) {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDragging(mode);
    setDragStart({
      pointerX: e.clientX,
      viewX: props.viewX,
      viewWidth: props.viewWidth,
    });
  }

  function onPointerMove(e: PointerEvent) {
    const mode = dragging();
    if (!mode) return;
    const dx = e.clientX - dragStart().pointerX;
    const dSvg = pxToSvg(dx);
    const { viewX: startX, viewWidth: startW } = dragStart();

    let newX: number, newW: number;
    if (mode === "pan") {
      [newX, newW] = clamp(startX + dSvg, startW);
    } else if (mode === "resize-left") {
      const proposedX = startX + dSvg;
      const proposedW = startW - dSvg;
      [newX, newW] = clamp(proposedX, proposedW);
    } else {
      // resize-right
      const proposedW = startW + dSvg;
      [newX, newW] = clamp(startX, proposedW);
    }
    props.onViewChange(newX, newW);
  }

  function onPointerUp() {
    if (dragging()) skipNextClick = true;
    setDragging(null);
  }

  function onTrackClick(e: MouseEvent) {
    if (skipNextClick) { skipNextClick = false; return; }
    if (dragging()) return;
    const rect = trackRef.getBoundingClientRect();
    const clickRatio = (e.clientX - rect.left) / rect.width;
    const clickSvg = clickRatio * props.totalWidth;
    const newX = clickSvg - props.viewWidth / 2;
    const [cx, cw] = clamp(newX, props.viewWidth);
    props.onViewChange(cx, cw);
  }

  // Cleanup listeners
  const handleGlobalUp = () => { if (dragging()) skipNextClick = true; setDragging(null); };
  document.addEventListener("pointerup", handleGlobalUp);
  onCleanup(() => document.removeEventListener("pointerup", handleGlobalUp));

  const thumbLeft = () =>
    `${(props.viewX / props.totalWidth) * 100}%`;
  const thumbWidth = () =>
    `${(props.viewWidth / props.totalWidth) * 100}%`;

  return (
    <div
      ref={trackRef}
      class="relative h-5 rounded bg-gray-200 select-none"
      style={{ cursor: dragging() ? "grabbing" : "default" }}
      onClick={onTrackClick}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
    >
      {/* Thumb */}
      <div
        class="absolute top-0 h-full rounded bg-gray-400 hover:bg-gray-500"
        style={{
          left: thumbLeft(),
          width: thumbWidth(),
          "min-width": `${MIN_THUMB_PX}px`,
          cursor: dragging() === "pan" ? "grabbing" : "grab",
        }}
        onPointerDown={(e) => onPointerDown(e, "pan")}
      >
        {/* Left resize handle */}
        <div
          class="absolute left-0 top-0 h-full"
          style={{
            width: `${HANDLE_WIDTH}px`,
            cursor: "ew-resize",
          }}
          onPointerDown={(e) => onPointerDown(e, "resize-left")}
        />
        {/* Right resize handle */}
        <div
          class="absolute right-0 top-0 h-full"
          style={{
            width: `${HANDLE_WIDTH}px`,
            cursor: "ew-resize",
          }}
          onPointerDown={(e) => onPointerDown(e, "resize-right")}
        />
      </div>
    </div>
  );
}
