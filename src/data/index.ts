import { Continent, loadPeriods } from "./periods";
import { loadMilestones, Milestone } from "./milestones";
import { createRows } from "../lib/create-rows";
import { filterShortEvents } from "../lib/filter-short-events";
import { map } from "ramda";
import {
  groupEventsByContinent,
  groupEventsByFirstContinent,
} from "../lib/group-events";
import { loadLiterature } from "./literature";

const getMinDate = <T extends { start: Date }>(items: T[]): Date => {
  return new Date(Math.min(...items.map((item) => item.start.getTime())));
};

const getMaxDate = <T extends { end: Date }>(items: T[]): Date => {
  return new Date(Math.max(...items.map((item) => item.end.getTime())));
};

/**
 * Partition milestones into global (chart-wide) and by-continent (section-scoped)
 */
function partitionMilestones(milestones: Milestone[]) {
  const global: Milestone[] = [];
  const byContinent: Record<string, Milestone[]> = {};

  for (const m of milestones) {
    if (m.continents[0] === Continent.GLOBAL) {
      global.push(m);
    } else {
      const continent = m.continents[0];
      if (!byContinent[continent]) {
        byContinent[continent] = [];
      }
      byContinent[continent].push(m);
    }
  }

  return { global, byContinent };
}

/**
 * Load global historical periods data
 */
export const getGlobalData = async () => {
  const periods = loadPeriods();
  const milestones = loadMilestones();
  const literaturePeriods = loadLiterature();
  const min = getMinDate([...periods, ...literaturePeriods]);
  const MIN_MAX_DATE = new Date(2000, 0, 1);
  const dataMax = getMaxDate([...periods, ...literaturePeriods]);
  const max = dataMax > MIN_MAX_DATE ? dataMax : MIN_MAX_DATE;
  return {
    min,
    max,
    periods: map(createRows, {
      Literature: literaturePeriods,
      ...groupEventsByFirstContinent(periods),
    }),
    milestones: partitionMilestones(milestones),
  };
};
