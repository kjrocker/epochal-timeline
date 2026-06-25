import { createFileRoute, useNavigate } from "@tanstack/solid-router";
import {
  createResource,
  createSignal,
  createMemo,
  createEffect,
  on,
  Show,
  onCleanup,
} from "solid-js";
import { zoomIdentity, type ZoomTransform } from "d3-zoom";
import { createZoom } from "../lib/create-zoom";
import { TimelineSVG } from "../components/timeline-svg";
import {
  TimelineContent,
  calculateTimelineHeight,
  MIN_TIMELINE_WIDTH,
} from "../components/timeline-content";
import { getGlobalData, eventName } from "../data";
import { uniqBy } from "ramda";
import { BarSection } from "../components/timeline-bar-section";
import type { OverrideMode } from "../components/timeline-bar-section";
import type { EventNode, DatedEvent } from "../data";
import { PeriodDrawer } from "../components/period-drawer";
import { ViewportSlider } from "../components/viewport-slider";
import { SectionLabelOverlay } from "../components/section-label-overlay";
import { plainDateToDate } from "../lib/plain-date-to-date";

export const Route = createFileRoute("/")({
  component: Home,
  validateSearch: (search: Record<string, unknown>) => ({
    period: (typeof search.period === "string" ? search.period : undefined) as
      | string
      | undefined,
  }),
});

// Notional width of the ViewportSlider's coordinate space. The SVG itself now
// renders at the container's on-screen width; the slider keeps this fixed space
// and index.tsx converts transform ↔ (viewX, viewWidth) at the boundary.
const TOTAL_WIDTH = MIN_TIMELINE_WIDTH;
// ~28× max zoom (2000 / 70) so the LOD-3 rung (every pope labelled) is actually
// reachable on screen. See docs/plans/parent-child-semantic-zoom.md §5.1.
const MAX_ZOOM = TOTAL_WIDTH / 70;

function Home() {
  const [data] = createResource(() => getGlobalData());
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [highlightedPeriodId, setHighlightedPeriodId] = createSignal<
    string | null
  >(null);
  const [transform, setTransform] = createSignal<ZoomTransform>(zoomIdentity);
  const [containerWidth, setContainerWidth] = createSignal(TOTAL_WIDTH);
  // Per-parent manual expansion override. Sparse: only non-"auto" entries are
  // stored. Local state — resets on reload, like zoom/pan; not in the URL.
  const [overrides, setOverrides] = createSignal<Map<string, OverrideMode>>(
    new Map(),
  );
  const setOverride = (id: string, mode: OverrideMode) =>
    setOverrides((m) => {
      const next = new Map(m);
      mode === "auto" ? next.delete(id) : next.set(id, mode); // keep map sparse
      return next;
    });

  const attachResizeObserver = (el: HTMLDivElement) => {
    setContainerWidth(el.clientWidth || TOTAL_WIDTH);
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w) setContainerWidth(w);
    });
    ro.observe(el);
    onCleanup(() => ro.disconnect());
  };

  // d3-zoom binding. Attached when the <svg> mounts (after data loads). The Solid
  // `transform` signal is the single source of truth; programmatic moves go
  // through `zoom.zoomTo`, which re-fires "zoom" and updates the signal.
  let zoom: ReturnType<typeof createZoom> | undefined;

  const attachZoom = (height: number) => (el: SVGSVGElement) => {
    zoom = createZoom(el, {
      setTransform,
      scaleExtent: () => [1, MAX_ZOOM],
      extent: () => [
        [0, 0],
        [containerWidth(), height],
      ],
    });
    // .extent()/.translateExtent() capture values eagerly, so re-clamp on resize.
    createEffect(on(containerWidth, () => zoom!.reconfigure(), { defer: true }));
  };

  // Slider adapters: convert d3 transform ↔ the slider's notional 2000px space.
  const sliderView = createMemo(() => {
    const t = transform();
    const cw = containerWidth();
    return {
      viewX: (-t.x / (t.k * cw)) * TOTAL_WIDTH,
      viewWidth: TOTAL_WIDTH / t.k,
    };
  });
  const handleViewChange = (viewX: number, viewWidth: number) => {
    const cw = containerWidth();
    const k = TOTAL_WIDTH / viewWidth;
    zoom?.zoomTo(
      zoomIdentity.translate(-(viewX / TOTAL_WIDTH) * k * cw, 0).scale(k),
    );
  };

  const eventsById = createMemo<Map<string, EventNode>>(
    () => data()?.events ?? new Map(),
  );

  // The drawer's overlap/nearby pool: dated top-level periods only (children
  // must not enter the overlap/bar math), deduped by id across timelines.
  const allPeriods = createMemo<DatedEvent[]>(() => {
    const d = data();
    if (!d) return [];
    return uniqBy(
      (p) => p.id,
      d.timelines.flatMap((t) => t.periods),
    );
  });

  const selectedPeriod = createMemo<EventNode | null>(() => {
    const id = search().period;
    if (!id) return null;
    return eventsById().get(id) ?? null;
  });

  const handleItemClick = (period: EventNode) => {
    navigate({ to: "/", search: { period: period.id } });
  };

  const handleDrawerClose = () => {
    navigate({ to: "/", search: { period: undefined } });
  };

  const drawerOpen = () => selectedPeriod() !== null;

  return (
    <div
      class="w-full"
      style={{
        "padding-right": drawerOpen() ? "24rem" : "0",
        transition: "padding-right 260ms cubic-bezier(0.2, 0.8, 0.2, 1)",
      }}
    >
      <div class="flex flex-col p-2">
        <header
          class="mb-4 pb-3"
          style={{ "border-bottom": "1px solid var(--color-rule)" }}
        >
          <h1
            style={{
              "font-family": "var(--font-display)",
              "font-size": "var(--text-title)",
              "font-weight": "600",
              "letter-spacing": "-0.01em",
              "line-height": "1.05",
              color: "var(--color-ink)",
            }}
          >
            Global Historical Periods
          </h1>
          <p
            class="mt-1 text-sm italic"
            style={{
              "font-family": "var(--font-display)",
              color: "var(--color-ink-soft)",
            }}
          >
            An archival view of human history, arranged by continent and type
          </p>
        </header>
        <Show when={data()}>
          {(data) => {
            const sections = data().timelines.map(
              (t): BarSection => ({
                type: "bar",
                label: eventName(t),
                data: t.periods,
                milestones: t.milestones,
              }),
            );
            const height = calculateTimelineHeight(sections);

            return (
              <div class="w-full">
                <div class="relative">
                  <SectionLabelOverlay sections={sections} />
                  <div ref={attachResizeObserver}>
                    <TimelineSVG
                      ref={attachZoom(height)}
                      height={height}
                      containerWidth={containerWidth()}
                      title="Global Historical Periods Timeline"
                      description="Interactive timeline showing historical periods across Europe, Asia, Africa, North America, and South America. Use Tab to navigate between periods."
                    >
                      <TimelineContent
                        max={plainDateToDate(data().max)}
                        min={plainDateToDate(data().min)}
                        sections={sections}
                        containerWidth={containerWidth()}
                        height={height}
                        transform={transform()}
                        onItemClick={handleItemClick}
                        onSelectId={(id) =>
                          navigate({ to: "/", search: { period: id } })
                        }
                        highlightedPeriodId={highlightedPeriodId()}
                        globalMilestones={[]}
                        overrides={overrides()}
                      />
                    </TimelineSVG>
                  </div>
                </div>
                <ViewportSlider
                  viewX={sliderView().viewX}
                  viewWidth={sliderView().viewWidth}
                  totalWidth={TOTAL_WIDTH}
                  onViewChange={handleViewChange}
                />
              </div>
            );
          }}
        </Show>
      </div>
      <PeriodDrawer
        period={selectedPeriod()}
        onClose={handleDrawerClose}
        allPeriods={allPeriods()}
        eventsById={eventsById()}
        onHighlightPeriod={setHighlightedPeriodId}
        onItemClick={handleItemClick}
        expansionOverride={overrides().get(selectedPeriod()?.id ?? "") ?? "auto"}
        onSetExpansionOverride={(m) => {
          const id = selectedPeriod()?.id;
          if (id) setOverride(id, m);
        }}
      />
    </div>
  );
}
