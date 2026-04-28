import { Temporal } from "@js-temporal/polyfill";
import { loadTimelines, type Timeline } from "./timelines";
import { getMaxDate, getMinDate } from "./util";
import { uniqBy } from "ramda";
import { assignRows } from "./assign-rows";

export { loadTimelines } from "./timelines";
export type { DateRange, Timeline, TimelineEvent } from "./timelines";

export interface TimelineWithRows extends Timeline {
  row_count: number;
  periods: Array<Timeline["events"][number] & { row: number }>;
  milestones: Timeline["events"];
}

export function getGlobalData(): {
  timelines: TimelineWithRows[];
  events: Timeline["events"];
  min: Temporal.PlainDate;
  max: Temporal.PlainDate;
} {
  const timelines = loadTimelines();
  const timelines_with_rows = timelines.map((t) => {
    const periods = t.events.filter((event) => event.type !== "milestone");
    const milestones = t.events.filter((event) => event.type === "milestone");
    const [periods_with_rows, row_count] = assignRows(periods);
    return {
      ...t,
      row_count,
      periods: periods_with_rows,
      milestones,
    };
  });
  const bounds = timelines.map((t) => ({
    start: t.earliest_start,
    end: t.latest_end,
  }));
  return {
    timelines: timelines_with_rows,
    events: uniqBy(
      (v) => v.id,
      timelines_with_rows.reduce(
        (acc, t) => [...acc, ...t.events],
        [] as Timeline["events"],
      ),
    ),
    min: getMinDate(bounds),
    max: getMaxDate(bounds, Temporal.PlainDate.from("2000-12-31")),
  };
}
