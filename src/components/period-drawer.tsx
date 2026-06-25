import {
  Show,
  For,
  onMount,
  onCleanup,
  createEffect,
  createSignal,
} from "solid-js";
import { marked } from "marked";
import {
  eventName,
  isDated,
  type DatedEvent,
  type EventNode,
  type EventEdge,
} from "../data";
import { Temporal } from "@js-temporal/polyfill";
import { plainDateToDate } from "../lib/plain-date-to-date";
import { MIN_CHILDREN_TO_SUBDIVIDE, TYPE_COLORS } from "./constants";
import type { OverrideMode } from "./timeline-bar-section";

const getStart = (p: DatedEvent): Date => plainDateToDate(p.date_range.lower);
const getEnd = (p: DatedEvent): Date => plainDateToDate(p.date_range.upper);

/** A resolved edge: the related node plus the edge carrying its date override. */
interface ResolvedEdge {
  edge: EventEdge;
  node: EventNode;
}

/** Resolve edge ids against the canonical map, dropping any that are missing. */
function resolveEdges(
  edges: EventEdge[],
  eventsById: Map<string, EventNode>,
): ResolvedEdge[] {
  return edges
    .map((edge) => {
      const node = eventsById.get(edge.id);
      return node ? { edge, node } : null;
    })
    .filter((r): r is ResolvedEdge => r !== null);
}

/** The lower bound to sort a resolved edge by: edge override, else the node's own. */
function edgeLower(r: ResolvedEdge): Temporal.PlainDate | null {
  return r.edge.date_range?.lower ?? r.node.date_range?.lower ?? null;
}

/** Caption for an edge: its date_expression, else its formatted date range. */
function edgeCaption(edge: EventEdge): string {
  if (edge.date_expression) return edge.date_expression;
  const dr = edge.date_range;
  if (dr?.lower && dr?.upper) {
    return `${formatDate(plainDateToDate(dr.lower))} — ${formatDate(plainDateToDate(dr.upper))}`;
  }
  return "";
}

marked.use({ gfm: true, breaks: false, async: false });

function renderMarkdown(source: string): string {
  return marked.parse(source) as string;
}

function getTypeStyle(type: string): { background: string; color: string } {
  const key = type.toLowerCase();
  const match = TYPE_COLORS[key];
  if (!match) {
    return { background: "rgba(189,180,161,0.4)", color: "#4A4236" };
  }
  // 40% tint + dark ink text
  return {
    background: `${match.tint}66`,
    color: match.ink,
  };
}

const headingClass = "text-xs mb-1.5 uppercase";
const headingStyle = {
  "font-family": "var(--font-sans)",
  "font-weight": "600",
  "letter-spacing": "0.12em",
  color: "var(--color-ink-soft)",
};

function NavTag(props: {
  label: string;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      class="text-sm transition-colors cursor-pointer"
      style={{
        "font-family": "var(--font-display)",
        "font-style": "italic",
        color: "var(--color-ink)",
        background: "transparent",
        border: "none",
        padding: "0",
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLButtonElement).style.color =
          "var(--color-accent)";
        props.onMouseEnter();
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLButtonElement).style.color =
          "var(--color-ink)";
        props.onMouseLeave();
      }}
      onClick={props.onClick}
    >
      {props.label}
    </button>
  );
}

/**
 * A 3-state segmented control for a parent's expansion override:
 * Auto · Show · Hide → "auto" | "forced-open" | "forced-collapsed".
 */
function ExpansionToggle(props: {
  value: OverrideMode;
  onChange: (m: OverrideMode) => void;
}) {
  const options: { mode: OverrideMode; label: string }[] = [
    { mode: "auto", label: "Auto" },
    { mode: "forced-open", label: "Show" },
    { mode: "forced-collapsed", label: "Hide" },
  ];
  return (
    <div role="group" aria-label="Expansion" class="flex items-center gap-0.5">
      <For each={options}>
        {(opt) => {
          const active = () => props.value === opt.mode;
          return (
            <button
              type="button"
              aria-pressed={active()}
              class="text-xs transition-colors cursor-pointer focus:outline-none"
              style={{
                "font-family": "var(--font-sans)",
                "font-weight": active() ? "600" : "400",
                color: active() ? "var(--color-ink)" : "var(--color-ink-soft)",
                background: "transparent",
                border: "none",
                padding: "0.125rem 0.375rem",
                "border-radius": "2px",
              }}
              onMouseOver={(e) => {
                if (!active())
                  (e.currentTarget as HTMLButtonElement).style.background =
                    "var(--color-bone-deep)";
              }}
              onMouseOut={(e) =>
                ((e.currentTarget as HTMLButtonElement).style.background =
                  "transparent")
              }
              onFocus={(e) =>
                ((e.currentTarget as HTMLButtonElement).style.boxShadow =
                  "0 0 0 2px var(--color-focus)")
              }
              onBlur={(e) =>
                ((e.currentTarget as HTMLButtonElement).style.boxShadow =
                  "none")
              }
              onClick={() => props.onChange(opt.mode)}
            >
              {opt.label}
            </button>
          );
        }}
      </For>
    </div>
  );
}

interface PeriodDrawerProps {
  period: EventNode | null;
  onClose: () => void;
  allPeriods: DatedEvent[];
  eventsById: Map<string, EventNode>;
  onHighlightPeriod?: (id: string | null) => void;
  onItemClick?: (period: EventNode) => void;
  expansionOverride?: OverrideMode;
  onSetExpansionOverride?: (m: OverrideMode) => void;
}

const MS_PER_YEAR = 1000 * 60 * 60 * 24 * 365.25;

const THRESHOLDS = {
  /** Minimum overlap as a fraction of either period's duration to count as "overlapping" */
  minOverlapFraction: 0.5,
  /** Fraction of the period's own duration used as flex for nearby sections */
  nearbyFlexFraction: 0.02,
  /** Fraction of period duration used for nearby threshold */
  nearbyThresholdFraction: 0.1,
  /** Minimum nearby threshold in years */
  nearbyMinYears: 5,
  /** Maximum nearby threshold in years */
  nearbyMaxYears: 50,
};

/** Format a date for display */
function formatDate(date: Date): string {
  const year = date.getFullYear();
  if (year < 0) {
    return `${Math.abs(year)} BCE`;
  }
  return `${year} CE`;
}

function getDurationYears(start: Date, end: Date): number {
  return (end.getTime() - start.getTime()) / MS_PER_YEAR;
}

function formatDuration(start: Date, end: Date): string {
  const years = getDurationYears(start, end);
  if (years >= 1) {
    const roundedYears = Math.round(years);
    if (roundedYears >= 100) {
      const centuries = roundedYears / 100;
      return `${roundedYears.toLocaleString()} years (~${centuries.toFixed(1)} centuries)`;
    }
    return `${roundedYears} years`;
  }
  const months = Math.round(years * 12);
  return `${months} months`;
}

function getThresholdMs(period: DatedEvent): number {
  const durationMs = getEnd(period).getTime() - getStart(period).getTime();
  return Math.min(
    Math.max(durationMs * THRESHOLDS.nearbyThresholdFraction, THRESHOLDS.nearbyMinYears * MS_PER_YEAR),
    THRESHOLDS.nearbyMaxYears * MS_PER_YEAR
  );
}

function getOverlappingPeriods(period: DatedEvent, all: DatedEvent[]): DatedEvent[] {
  const pStart = getStart(period).getTime();
  const pEnd = getEnd(period).getTime();
  return all.filter((other) => {
    if (other.id === period.id) return false;
    const oStart = getStart(other).getTime();
    const oEnd = getEnd(other).getTime();
    const overlapMs = Math.min(pEnd, oEnd) - Math.max(pStart, oStart);
    if (overlapMs <= 0) return false;
    const periodDuration = pEnd - pStart;
    const otherDuration = oEnd - oStart;
    return (
      overlapMs / periodDuration >= THRESHOLDS.minOverlapFraction ||
      overlapMs / otherDuration >= THRESHOLDS.minOverlapFraction
    );
  });
}

function getNearbyBefore(period: DatedEvent, all: DatedEvent[]): DatedEvent[] {
  const thresholdMs = getThresholdMs(period);
  const pStart = getStart(period).getTime();
  const pEnd = getEnd(period).getTime();
  const flexMs = (pEnd - pStart) * THRESHOLDS.nearbyFlexFraction;
  const overlapping = new Set(getOverlappingPeriods(period, all).map((p) => p.id));
  return all
    .filter((other) => {
      if (other.id === period.id || overlapping.has(other.id)) return false;
      const oEnd = getEnd(other).getTime();
      return oEnd <= pStart + flexMs && pStart - oEnd <= thresholdMs;
    })
    .sort((a, b) => getEnd(b).getTime() - getEnd(a).getTime())
    .slice(0, 5);
}

function getNearbyAfter(period: DatedEvent, all: DatedEvent[]): DatedEvent[] {
  const thresholdMs = getThresholdMs(period);
  const pStart = getStart(period).getTime();
  const pEnd = getEnd(period).getTime();
  const flexMs = (pEnd - pStart) * THRESHOLDS.nearbyFlexFraction;
  const overlapping = new Set(getOverlappingPeriods(period, all).map((p) => p.id));
  return all
    .filter((other) => {
      if (other.id === period.id || overlapping.has(other.id)) return false;
      const oStart = getStart(other).getTime();
      return oStart >= pEnd - flexMs && oStart - pEnd <= thresholdMs;
    })
    .sort((a, b) => getStart(a).getTime() - getStart(b).getTime())
    .slice(0, 5);
}

export function PeriodDrawer(props: PeriodDrawerProps) {
  let closeButtonRef: HTMLButtonElement | undefined;
  let previouslyFocusedElement: Element | null = null;

  const [lastPeriod, setLastPeriod] = createSignal<EventNode | null>(props.period);

  const isOpen = () => props.period !== null;

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && isOpen()) {
      props.onClose();
    }
  };

  createEffect(() => {
    const p = props.period;
    if (p) {
      setLastPeriod(p);
      previouslyFocusedElement = document.activeElement;
      setTimeout(() => closeButtonRef?.focus(), 0);
    } else if (previouslyFocusedElement instanceof HTMLElement) {
      previouslyFocusedElement.focus();
      previouslyFocusedElement = null;
    }
  });

  onMount(() => {
    document.addEventListener("keydown", handleKeyDown);
  });

  onCleanup(() => {
    document.removeEventListener("keydown", handleKeyDown);
  });

  return (
    <aside
      class="period-drawer w-96 flex flex-col overflow-hidden"
      classList={{ "period-drawer--open": isOpen() }}
      aria-hidden={!isOpen()}
      style={{
        background: "var(--color-ivory)",
        "border-left": "1px solid var(--color-rule)",
        color: "var(--color-ink)",
      }}
    >
      <Show when={lastPeriod()}>
        {(period) => {
          // Date-bearing view, when the shown node has a usable range. The
          // Period/Duration/overlap sections derive from this so an undated
          // node can't break getStart/getEnd.
          const datedPeriod = (): DatedEvent | null => {
            const p = period();
            return isDated(p) ? p : null;
          };
          // Resolved children/parents edges against the canonical map.
          const childRows = (): ResolvedEdge[] => {
            const p = period();
            if (p.layer !== 0) return [];
            return resolveEdges(p.children, props.eventsById).sort((a, b) => {
              const al = edgeLower(a);
              const bl = edgeLower(b);
              if (!al) return 1;
              if (!bl) return -1;
              return Temporal.PlainDate.compare(al, bl);
            });
          };
          const parentRows = (): ResolvedEdge[] => {
            const p = period();
            if (p.layer !== 1) return [];
            return resolveEdges(p.parents, props.eventsById);
          };
          return (
          <>
            {/* Sticky header */}
            <header
              class="sticky top-0 px-5 py-4 flex items-center justify-between"
              style={{
                background: "var(--color-ivory)",
                "border-bottom": "1px solid var(--color-rule)",
              }}
            >
              <h2
                id="drawer-title"
                class="truncate pr-2"
                style={{
                  "font-family": "var(--font-display)",
                  "font-size": "1.5rem",
                  "font-weight": "600",
                  "letter-spacing": "-0.01em",
                  color: "var(--color-ink)",
                }}
              >
                {eventName(period())}
              </h2>
              <button
                ref={closeButtonRef}
                onClick={props.onClose}
                class="p-2 transition-colors focus:outline-none"
                style={{
                  color: "var(--color-ink-soft)",
                  "border-radius": "2px",
                }}
                onMouseOver={(e) =>
                  ((e.currentTarget as HTMLButtonElement).style.background =
                    "var(--color-bone-deep)")
                }
                onMouseOut={(e) =>
                  ((e.currentTarget as HTMLButtonElement).style.background =
                    "transparent")
                }
                onFocus={(e) =>
                  ((e.currentTarget as HTMLButtonElement).style.boxShadow =
                    "0 0 0 2px var(--color-focus)")
                }
                onBlur={(e) =>
                  ((e.currentTarget as HTMLButtonElement).style.boxShadow =
                    "none")
                }
                aria-label="Close drawer"
              >
                <svg
                  class="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </header>

            {/* Content */}
            <div class="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              <Show when={datedPeriod()}>
                {(dated) => (
                  <>
                    {/* Dates */}
                    <section>
                      <h3 class={headingClass} style={headingStyle}>Period</h3>
                      <p class="text-sm" style={{ color: "var(--color-ink)" }}>
                        {formatDate(getStart(dated()))} — {formatDate(getEnd(dated()))}
                      </p>
                      <Show when={dated().date_expression}>
                        <p class="text-xs mt-0.5" style={{ color: "var(--color-ink-soft)" }}>
                          ({dated().date_expression})
                        </p>
                      </Show>
                    </section>

                    {/* Duration */}
                    <section>
                      <h3 class={headingClass} style={headingStyle}>Duration</h3>
                      <p class="text-sm" style={{ color: "var(--color-ink)" }}>
                        {formatDuration(getStart(dated()), getEnd(dated()))}
                      </p>
                      <p class="text-xs mt-0.5" style={{ color: "var(--color-ink-soft)" }}>
                        ~{(getDurationYears(getStart(dated()), getEnd(dated())) / 60).toFixed(1)} lifetimes (60 years each)
                      </p>
                      <p class="text-xs mt-0.5" style={{ color: "var(--color-ink-soft)" }}>
                        ~{Math.round(getDurationYears(getStart(dated()), getEnd(dated())) / 25)}–{Math.round(getDurationYears(getStart(dated()), getEnd(dated())) / 16)} generations (16–25 years each)
                      </p>
                    </section>
                  </>
                )}
              </Show>

              {/* Type tag — colored to match the bar palette */}
              <Show when={(period().type ?? "").length > 0}>
                <section>
                  <h3 class={headingClass} style={headingStyle}>Type</h3>
                  <div class="flex flex-wrap gap-1.5">
                    {(() => {
                      const type = period().type ?? "";
                      const s = getTypeStyle(type);
                      return (
                        <span
                          class="text-xs px-2 py-0.5"
                          style={{
                            background: s.background,
                            color: s.color,
                            "border-radius": "2px",
                            "letter-spacing": "0.02em",
                          }}
                        >
                          {type}
                        </span>
                      );
                    })()}
                  </div>
                </section>
              </Show>

              {/* Description */}
              <Show when={period().description}>
                {(description) => (
                  <section>
                    <h3 class={headingClass} style={headingStyle}>Description</h3>
                    <div
                      class="drawer-prose"
                      innerHTML={renderMarkdown(description())}
                    />
                  </section>
                )}
              </Show>

              {/* Sub-events — a parent's children, captioned by the edge date.
                  A full vertical scrollable list (one row per child). */}
              <Show when={childRows().length > 0}>
                <section>
                  <div class="flex items-center justify-between mb-1.5">
                    <h3 class={headingClass} style={{ ...headingStyle, "margin-bottom": "0" }}>
                      Sub-events ({childRows().length})
                    </h3>
                    <Show
                      when={
                        period().layer === 0 &&
                        childRows().length >= MIN_CHILDREN_TO_SUBDIVIDE
                      }
                    >
                      <ExpansionToggle
                        value={props.expansionOverride ?? "auto"}
                        onChange={(m) => props.onSetExpansionOverride?.(m)}
                      />
                    </Show>
                  </div>
                  <div
                    class="flex flex-col overflow-y-auto"
                    style={{ "max-height": "16rem" }}
                  >
                    <For each={childRows()}>
                      {(row) => (
                        <button
                          type="button"
                          class="text-left cursor-pointer flex items-baseline justify-between gap-3"
                          style={{
                            background: "transparent",
                            border: "none",
                            "border-bottom": "1px solid var(--color-rule)",
                            padding: "0.375rem 0",
                          }}
                          onMouseEnter={() => props.onHighlightPeriod?.(row.node.id)}
                          onMouseLeave={() => props.onHighlightPeriod?.(null)}
                          onClick={() => {
                            props.onHighlightPeriod?.(row.node.id);
                            props.onItemClick?.(row.node);
                          }}
                        >
                          <span
                            class="text-sm truncate"
                            style={{
                              "font-family": "var(--font-display)",
                              "font-style": "italic",
                              color: "var(--color-ink)",
                            }}
                          >
                            {eventName(row.node)}
                          </span>
                          <Show when={edgeCaption(row.edge)}>
                            <span
                              class="text-xs whitespace-nowrap shrink-0"
                              style={{ color: "var(--color-ink-soft)" }}
                            >
                              {edgeCaption(row.edge)}
                            </span>
                          </Show>
                        </button>
                      )}
                    </For>
                  </div>
                </section>
              </Show>

              {/* Part of — a child's parents, referencing the edge date. */}
              <Show when={parentRows().length > 0}>
                <section>
                  <h3 class={headingClass} style={headingStyle}>Part of</h3>
                  <div class="flex flex-wrap gap-x-3 gap-y-1.5">
                    <For each={parentRows()}>
                      {(row) => (
                        <div class="flex flex-col">
                          <NavTag
                            label={eventName(row.node)}
                            onMouseEnter={() => props.onHighlightPeriod?.(row.node.id)}
                            onMouseLeave={() => props.onHighlightPeriod?.(null)}
                            onClick={() => {
                              props.onHighlightPeriod?.(row.node.id);
                              props.onItemClick?.(row.node);
                            }}
                          />
                          <Show when={edgeCaption(row.edge)}>
                            <span class="text-xs" style={{ color: "var(--color-ink-soft)" }}>
                              {edgeCaption(row.edge)}
                            </span>
                          </Show>
                        </div>
                      )}
                    </For>
                  </div>
                </section>
              </Show>

              <Show when={datedPeriod()}>
                {(dated) => (
                  <>
                    {/* Overlapping Periods */}
                    <Show when={getOverlappingPeriods(dated(), props.allPeriods).length > 0}>
                      <section>
                        <h3 class={headingClass} style={headingStyle}>Overlapping Periods</h3>
                        <div class="flex flex-wrap gap-x-3 gap-y-1">
                          {getOverlappingPeriods(dated(), props.allPeriods).map((p) => (
                            <NavTag
                              label={eventName(p)}
                              onMouseEnter={() => props.onHighlightPeriod?.(p.id)}
                              onMouseLeave={() => props.onHighlightPeriod?.(null)}
                              onClick={() => { props.onHighlightPeriod?.(p.id); props.onItemClick?.(p); }}
                            />
                          ))}
                        </div>
                      </section>
                    </Show>

                    {/* Began too late to see */}
                    <Show when={getNearbyBefore(dated(), props.allPeriods).length > 0}>
                      <section>
                        <h3 class={headingClass} style={headingStyle}>Began too late to see</h3>
                        <div class="flex flex-wrap gap-x-3 gap-y-1">
                          {getNearbyBefore(dated(), props.allPeriods).map((p) => (
                            <NavTag
                              label={eventName(p)}
                              onMouseEnter={() => props.onHighlightPeriod?.(p.id)}
                              onMouseLeave={() => props.onHighlightPeriod?.(null)}
                              onClick={() => { props.onHighlightPeriod?.(p.id); props.onItemClick?.(p); }}
                            />
                          ))}
                        </div>
                      </section>
                    </Show>

                    {/* Ended too early to see */}
                    <Show when={getNearbyAfter(dated(), props.allPeriods).length > 0}>
                      <section>
                        <h3 class={headingClass} style={headingStyle}>Ended too early to see</h3>
                        <div class="flex flex-wrap gap-x-3 gap-y-1">
                          {getNearbyAfter(dated(), props.allPeriods).map((p) => (
                            <NavTag
                              label={eventName(p)}
                              onMouseEnter={() => props.onHighlightPeriod?.(p.id)}
                              onMouseLeave={() => props.onHighlightPeriod?.(null)}
                              onClick={() => { props.onHighlightPeriod?.(p.id); props.onItemClick?.(p); }}
                            />
                          ))}
                        </div>
                      </section>
                    </Show>
                  </>
                )}
              </Show>

              {/* External links */}
              <Show when={period().referenced_urls.length > 0}>
              <section
                class="pt-2"
                style={{ "border-top": "1px solid var(--color-rule)" }}
              >
                <h3 class={headingClass} style={headingStyle}>Links</h3>
                <div class="flex flex-col gap-1">
                  {period().referenced_urls.map((url) => (
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      class="inline-flex items-center gap-1.5 text-sm transition-colors"
                      style={{
                        "font-family": "var(--font-display)",
                        "font-style": "italic",
                        color: "var(--color-accent)",
                        "text-decoration": "underline",
                        "text-decoration-color": "var(--color-rule)",
                        "text-underline-offset": "3px",
                      }}
                    >
                      {(() => {
                        try {
                          return new URL(url).hostname;
                        } catch {
                          return url;
                        }
                      })()}
                    </a>
                  ))}
                </div>
              </section>
              </Show>
            </div>
          </>
          );
        }}
      </Show>
    </aside>
  );
}
