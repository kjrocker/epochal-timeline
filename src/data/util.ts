import { Temporal } from "@js-temporal/polyfill";

export const getMinDate = <T extends { start: Temporal.PlainDate }>(
  items: T[],
): Temporal.PlainDate => {
  return items.toSorted((a, b) =>
    Temporal.PlainDate.compare(a.start, b.start),
  )[0].start;
};

export const getMaxDate = <T extends { end: Temporal.PlainDate }>(
  items: T[],
  dateMax: Temporal.PlainDate,
): Temporal.PlainDate => {
  const rangeMax = items
    .toSorted((a, b) => Temporal.PlainDate.compare(a.end, b.end))
    .toReversed()[0].end;
  return Temporal.PlainDate.compare(rangeMax, dateMax) > 0 ? rangeMax : dateMax;
};
