import { loadPeople } from "./people";
import { loadEvents } from "./events";
import { loadPeriods } from "./periods";
import { createRows } from "../lib/create-rows";
import { filterShortEvents } from "../lib/filter-short-events";

const getMinDate = <T extends { start: Date }>(items: T[]): Date => {
  return new Date(Math.min(...items.map((item) => item.start.getTime())));
};

const getMaxDate = <T extends { end: Date }>(items: T[]): Date => {
  return new Date(Math.max(...items.map((item) => item.end.getTime())));
};

export const getPeople = async () => {
  const people = loadPeople();
  return {
    min: getMinDate(people),
    max: getMaxDate(people),
    data: createRows(people),
  };
};

export const getEvents = async () => {
  const events = loadEvents();
  return {
    min: getMinDate(events),
    max: getMaxDate(events),
    data: createRows(events),
  };
};

/**
 * Load French Revolution data (original dataset)
 */
export const getFrenchRevolution = async () => {
  const events = loadEvents();
  const min = getMinDate(events);
  const max = getMaxDate(events);
  const [shortEvents, longEvents] = filterShortEvents(events, { min, max });
  return {
    min,
    max,
    points: shortEvents,
    events: createRows(longEvents),
    people: createRows(loadPeople()),
  };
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
    periods: createRows(periods),
  };
};

/**
 * @deprecated Use getFrenchRevolution() instead
 */
export const getData = getFrenchRevolution;
