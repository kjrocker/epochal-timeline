import { createFileRoute } from "@tanstack/solid-router";
import { createResource, For } from "solid-js";
import { loadPeople } from "../data/people";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  const [people] = createResource(() => loadPeople());
  return (
    <div class="p-2 font-red">
      <h3>Welcome Home!</h3>
      <For each={people()}>
        {(item) => <span class="block">{item.name}</span>}
      </For>
    </div>
  );
}
