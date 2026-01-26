import { createFileRoute } from "@tanstack/solid-router";
import { createResource, Show } from "solid-js";
import { TimelineSVG } from "../components/timeline-svg";
import {
  TimelineContent,
  calculateTimelineHeight,
  MIN_TIMELINE_WIDTH,
} from "../components/timeline-content";
import { getGlobalData } from "../data";
import { BarSection } from "../components/timeline-bar-section";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  const [data] = createResource(() => getGlobalData());

  return (
    <div class="p-2">
      <h3 class="text-xl font-semibold mb-2">Global Historical Periods</h3>
      <Show when={data()}>
        {(data) => {
          const sections = Object.entries(data().periods).map(
            (entry): BarSection => ({
              type: "bar",
              label: entry[0],
              data: entry[1],
            })
          );
          const height = calculateTimelineHeight(sections);
          const width = MIN_TIMELINE_WIDTH;

          return (
            <TimelineSVG
              width={width}
              height={height}
              title="Global Historical Periods Timeline"
              description="Interactive timeline showing historical periods across Europe, Asia, Africa, North America, and South America. Use Tab to navigate between periods."
            >
              <TimelineContent
                max={data().max}
                min={data().min}
                sections={sections}
                width={width}
                height={height}
              />
            </TimelineSVG>
          );
        }}
      </Show>
    </div>
  );
}
