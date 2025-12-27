import { For } from "solid-js";
import { TIMELINE_HEIGHT, TIMELINE_WIDTH, TIMELINE_PADDING } from "./constants";

interface Line {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  strokeWidth: number;
}

/**
 * Generate random lines for the timeline
 * This is a placeholder - replace with actual timeline data
 */
function generateRandomLines(count: number): Line[] {
  const lines: Line[] = [];
  const colors = [
    "#ef4444",
    "#3b82f6",
    "#10b981",
    "#f59e0b",
    "#8b5cf6",
    "#ec4899",
  ];

  for (let i = 0; i < count; i++) {
    lines.push({
      x1:
        Math.random() * (TIMELINE_WIDTH - TIMELINE_PADDING * 2) +
        TIMELINE_PADDING,
      y1:
        Math.random() * (TIMELINE_HEIGHT - TIMELINE_PADDING * 2) +
        TIMELINE_PADDING,
      x2:
        Math.random() * (TIMELINE_WIDTH - TIMELINE_PADDING * 2) +
        TIMELINE_PADDING,
      y2:
        Math.random() * (TIMELINE_HEIGHT - TIMELINE_PADDING * 2) +
        TIMELINE_PADDING,
      color: colors[Math.floor(Math.random() * colors.length)],
      strokeWidth: Math.random() * 3 + 1,
    });
  }

  return lines;
}

/**
 * TimelineContent - Renders the content inside the timeline SVG
 * Currently displays random lines as a placeholder
 */
export function TimelineContent() {
  const lines = generateRandomLines(100);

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

      {/* Vertical grid lines every 500 units */}
      <For each={Array.from({ length: Math.floor(TIMELINE_WIDTH / 500) })}>
        {(_, i) => (
          <line
            x1={i() * 500}
            y1={0}
            x2={i() * 500}
            y2={TIMELINE_HEIGHT}
            stroke="#f3f4f6"
            stroke-width="1"
          />
        )}
      </For>

      {/* Random lines */}
      <For each={lines}>
        {(line) => (
          <line
            x1={line.x1}
            y1={line.y1}
            x2={line.x2}
            y2={line.y2}
            stroke={line.color}
            stroke-width={line.strokeWidth}
            opacity={0.6}
          />
        )}
      </For>
    </g>
  );
}
