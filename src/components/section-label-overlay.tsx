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

          return (
            <div
              class="absolute left-0 font-semibold text-lg"
              style={{
                top: `${yPos()}px`,
                left: "8px",
                "line-height": "1",
                background:
                  "linear-gradient(to right, white 70%, transparent)",
                "padding-right": "24px",
              }}
            >
              {section.label}
            </div>
          );
        }}
      </For>
    </div>
  );
}
