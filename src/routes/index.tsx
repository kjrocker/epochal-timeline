import { createFileRoute } from "@tanstack/solid-router";
import { createResource, For, Show } from "solid-js";
import { TimelineSVG } from "../components/timeline-svg";
import { TimelineContent } from "../components/timeline-content";
import { getGlobalData } from "../data";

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
                sections={[
                  { type: "bar", data: data().periods },
                ]}
              />
            );
          }}
        </Show>
      </TimelineSVG>
    </div>
  );
}
