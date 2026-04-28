import { Temporal } from "@js-temporal/polyfill";

/**
 * Convert a Temporal.PlainDate to a legacy Date at UTC midnight.
 * Uses setUTCFullYear so years outside 0–99 (including BCE) are preserved
 * — the Date constructor would otherwise remap two-digit years into the 1900s.
 */
export const plainDateToDate = (plainDate: Temporal.PlainDate): Date => {
  const date = new Date(0);
  date.setUTCFullYear(plainDate.year, plainDate.month - 1, plainDate.day);
  date.setUTCHours(0, 0, 0, 0);
  return date;
};
