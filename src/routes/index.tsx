import { createFileRoute, useNavigate } from "@tanstack/solid-router";
import { createResource, createSignal, createMemo, Show } from "solid-js";
import { TimelineSVG } from "../components/timeline-svg";
import {
  TimelineContent,
  calculateTimelineHeight,
  MIN_TIMELINE_WIDTH,
} from "../components/timeline-content";
import { getGlobalData } from "../data";
import { BarSection } from "../components/timeline-bar-section";
import { Period } from "../data/periods";
import { PeriodDrawer } from "../components/period-drawer";

export const Route = createFileRoute("/")({
  component: Home,
  validateSearch: (search: Record<string, unknown>) => ({
    period: (typeof search.period === "string" ? search.period : undefined) as string | undefined,
  }),
});

function Home() {
  const [data] = createResource(() => getGlobalData());
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [highlightedPeriodId, setHighlightedPeriodId] = createSignal<string | null>(null);

  const allPeriods = createMemo(() => {
    const d = data();
    if (!d) return [];
    return Object.values(d.periods).flat(2);
  });

  const selectedPeriod = createMemo(() => {
    const id = search().period;
    if (!id) return null;
    return allPeriods().find((p) => p.id === id) ?? null;
  });

  const handleItemClick = (period: Period) => {
    navigate({ to: "/", search: { period: period.id } });
  };

  const handleDrawerClose = () => {
    navigate({ to: "/", search: { period: undefined } });
  };

  return (
    <div class="flex flex-row items-start w-full">
      <div class="flex-1 overflow-x-auto">
        <div class="flex flex-col items-center p-2">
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
                    onItemClick={handleItemClick}
                    highlightedPeriodId={highlightedPeriodId()}
                  />
                </TimelineSVG>
              );
            }}
        </Show>
        </div>
      </div>
      <PeriodDrawer period={selectedPeriod()} onClose={handleDrawerClose} allPeriods={allPeriods()} onHighlightPeriod={setHighlightedPeriodId} onItemClick={handleItemClick} />
    </div>
  );
}
