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
import { ViewportSlider } from "../components/viewport-slider";
import { SectionLabelOverlay } from "../components/section-label-overlay";

export const Route = createFileRoute("/")({
  component: Home,
  validateSearch: (search: Record<string, unknown>) => ({
    period: (typeof search.period === "string" ? search.period : undefined) as string | undefined,
  }),
});

const TOTAL_WIDTH = MIN_TIMELINE_WIDTH;
const MIN_VIEW_WIDTH = 200;
const ZOOM_FACTOR = 1.1;

function clampView(x: number, w: number): [number, number] {
  const cw = Math.max(MIN_VIEW_WIDTH, Math.min(w, TOTAL_WIDTH));
  const cx = Math.max(0, Math.min(x, TOTAL_WIDTH - cw));
  return [cx, cw];
}

function Home() {
  const [data] = createResource(() => getGlobalData());
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [highlightedPeriodId, setHighlightedPeriodId] = createSignal<string | null>(null);
  const [viewX, setViewX] = createSignal(0);
  const [viewWidth, setViewWidth] = createSignal(TOTAL_WIDTH);

  let svgContainerRef!: HTMLDivElement;

  const handleViewChange = (x: number, w: number) => {
    const [cx, cw] = clampView(x, w);
    setViewX(cx);
    setViewWidth(cw);
  };

  const handleWheel = (e: WheelEvent) => {
    e.preventDefault();
    const rect = svgContainerRef.getBoundingClientRect();
    const cursorRatio = (e.clientX - rect.left) / rect.width;
    const cursorSvgX = viewX() + cursorRatio * viewWidth();

    const factor = e.deltaY > 0 ? ZOOM_FACTOR : 1 / ZOOM_FACTOR;
    const newW = viewWidth() * factor;
    const newX = cursorSvgX - cursorRatio * newW;
    const [cx, cw] = clampView(newX, newW);
    setViewX(cx);
    setViewWidth(cw);
  };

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
        <div class="flex flex-col p-2">
        <h3 class="text-xl font-semibold mb-2 text-center">Global Historical Periods</h3>
        <Show when={data()}>
            {(data) => {
              const sections = Object.entries(data().periods).map(
                ([continent, rows]): BarSection => ({
                  type: "bar",
                  label: continent,
                  data: rows,
                  milestones: data().milestones.byContinent[continent] ?? [],
                })
              );
              const height = calculateTimelineHeight(sections);

              return (
                <div class="mx-auto" style={{ width: `${TOTAL_WIDTH}px` }}>
                  <div class="relative">
                    <SectionLabelOverlay sections={sections} />
                    <div ref={svgContainerRef} onWheel={handleWheel}>
                      <TimelineSVG
                        width={TOTAL_WIDTH}
                        height={height}
                        viewX={viewX()}
                        viewWidth={viewWidth()}
                        title="Global Historical Periods Timeline"
                        description="Interactive timeline showing historical periods across Europe, Asia, Africa, North America, and South America. Use Tab to navigate between periods."
                      >
                        <TimelineContent
                          max={data().max}
                          min={data().min}
                          sections={sections}
                          width={TOTAL_WIDTH}
                          height={height}
                          textScaleX={viewWidth() / TOTAL_WIDTH}
                          onItemClick={handleItemClick}
                          highlightedPeriodId={highlightedPeriodId()}
                          globalMilestones={data().milestones.global}
                        />
                      </TimelineSVG>
                    </div>
                  </div>
                  <ViewportSlider
                    viewX={viewX()}
                    viewWidth={viewWidth()}
                    totalWidth={TOTAL_WIDTH}
                    onViewChange={handleViewChange}
                  />
                </div>
              );
            }}
        </Show>
        </div>
      </div>
      <PeriodDrawer period={selectedPeriod()} onClose={handleDrawerClose} allPeriods={allPeriods()} onHighlightPeriod={setHighlightedPeriodId} onItemClick={handleItemClick} />
    </div>
  );
}
