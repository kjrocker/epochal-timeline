import { createFileRoute } from "@tanstack/solid-router";
import { createResource, For, Show } from "solid-js";
import { loadPeople } from "../data/people";
import { TimelineSVG } from "../components/timeline-svg";
import { TimelineContent } from "../components/timeline-content";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  const [people] = createResource(() => loadPeople());

  return (
    <div class="p-2 font-red">
      <h3>Welcome Home!</h3>
      <TimelineSVG>
        <Show when={people()}>
          {(people) => {
            const max = Math.max(
              ...people().map((person) => person.end.getTime())
            );
            const min = Math.min(
              ...people().map((person) => person.start.getTime())
            );
            return (
              <TimelineContent
                max={new Date(max)}
                min={new Date(min)}
                people={people()}
              />
            );
          }}
        </Show>
      </TimelineSVG>
    </div>
  );
}
