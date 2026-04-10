import { For } from "solid-js";
import { BLOCK_HEIGHT } from "./constants";
import { AXIS_TOTAL_HEIGHT } from "./time-axis";
import { BarSection, getTotalHeight } from "./timeline-bar-section";

interface SectionLabelOverlayProps {
  sections: BarSection[];
}

export function SectionLabelOverlay(props: SectionLabelOverlayProps) {
  return (
    <div
      class="absolute inset-0 pointer-events-none overflow-hidden"
      style={{ "z-index": 1 }}
      aria-hidden="true"
    >
      <For each={props.sections}>
        {(section, idx) => {
          const yPos = () => {
            let y = AXIS_TOTAL_HEIGHT;
            for (let i = 0; i < idx(); i++) {
              y += getTotalHeight(props.sections[i]);
            }
            return y + BLOCK_HEIGHT / 2;
          };

          const isAlternate = () => idx() % 2 === 1;

          return (
            <div
              class="absolute flex items-baseline gap-4"
              style={{
                top: `${yPos()}px`,
                left: "12px",
                "line-height": "1",
                "font-family": "var(--font-display)",
                "font-style": "italic",
                "font-weight": "500",
                "font-size": "var(--text-section)",
                color: "var(--color-ink)",
                background: isAlternate()
                  ? "linear-gradient(to right, #ECE4D3 70%, rgba(236,228,211,0))"
                  : "linear-gradient(to right, #F5EFE4 70%, rgba(245,239,228,0))",
                "padding-right": "36px",
              }}
            >
              <span>{section.label}</span>
              <span
                aria-hidden="true"
                style={{
                  display: "inline-block",
                  width: "80px",
                  height: "1px",
                  background: "var(--color-rule)",
                  "margin-bottom": "2px",
                }}
              />
            </div>
          );
        }}
      </For>
    </div>
  );
}
