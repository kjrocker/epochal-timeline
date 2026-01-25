import { loadPeriods } from "./periods";
import { createRows } from "../lib/create-rows";
import { filterShortEvents } from "../lib/filter-short-events";
import { map } from "ramda";
import {
  groupEventsByContinent,
  groupEventsByFirstContinent,
} from "../lib/group-events";

const getMinDate = <T extends { start: Date }>(items: T[]): Date => {
  return new Date(Math.min(...items.map((item) => item.start.getTime())));
};

const getMaxDate = <T extends { end: Date }>(items: T[]): Date => {
  return new Date(Math.max(...items.map((item) => item.end.getTime())));
};

/**
 * Load global historical periods data
 */
export const getGlobalData = async () => {
  const periods = loadPeriods();
  const min = getMinDate(periods);
  const max = getMaxDate(periods);
  return {
    min,
    max,
    periods: map(createRows, groupEventsByFirstContinent(periods)),
  };
};
