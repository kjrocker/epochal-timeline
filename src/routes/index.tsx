import { createFileRoute } from "@tanstack/solid-router";
import { createResource, For, Show } from "solid-js";
import { TimelineSVG } from "../components/timeline-svg";
import { TimelineContent } from "../components/timeline-content";
import { getData } from "../data";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  const [data] = createResource(() => getData());

  return (
    <div class="p-2 font-red">
      <h3>Welcome Home!</h3>
      <TimelineSVG>
        <Show when={data()}>
          {(data) => {
            return (
              <TimelineContent
                max={data().max}
                min={data().min}
                sections={[
                  { type: "point", data: data().points },
                  { type: "bar", data: data().events },
                  { type: "bar", data: data().people },
                ]}
              />
            );
          }}
        </Show>
      </TimelineSVG>
    </div>
  );
}
