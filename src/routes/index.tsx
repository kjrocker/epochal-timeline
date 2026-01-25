import { createFileRoute } from "@tanstack/solid-router";
import { createResource, For, Show } from "solid-js";
import { TimelineSVG } from "../components/timeline-svg";
import { BarSection, TimelineContent } from "../components/timeline-content";
import { getGlobalData } from "../data";
import { Continent, Period } from "../data/periods";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  const [data] = createResource(() => getGlobalData());

  return (
    <div class="p-2 font-red">
      <h3>Global Historical Periods</h3>
      <TimelineSVG>
        <Show when={data()}>
          {(data) => {
            return (
              <TimelineContent
                max={data().max}
                min={data().min}
                sections={Object.entries(data().periods).map(
                  (entry): BarSection => ({
                    type: "bar",
                    label: entry[0],
                    data: entry[1],
                  })
                )}
              />
            );
          }}
        </Show>
      </TimelineSVG>
    </div>
  );
}
