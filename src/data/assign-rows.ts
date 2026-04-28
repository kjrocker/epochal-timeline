import { Temporal } from "@js-temporal/polyfill";

/**
 * Given data with PlainDate start/end, assign each item a row index such that
 * items in the same row do not overlap. Returns the tagged items as a flat
 * array (in start-sorted order) along with the highest row index used
 * (-1 if input is empty).
 */
export const assignRows = <
  T extends {
    date_range: { lower: Temporal.PlainDate; upper: Temporal.PlainDate };
  },
>(
  data: T[],
): [(T & { row: number })[], number] => {
  if (data.length === 0) return [[], -1];

  const sorted = [...data].sort((a, b) =>
    Temporal.PlainDate.compare(a.date_range.lower, b.date_range.lower),
  );

  const rowEnds: Temporal.PlainDate[] = [];
  const result: (T & { row: number })[] = [];
  let maxRow = -1;

  for (const item of sorted) {
    let assignedRow = -1;
    for (let i = 0; i < rowEnds.length; i++) {
      if (Temporal.PlainDate.compare(rowEnds[i]!, item.date_range.lower) <= 0) {
        assignedRow = i;
        break;
      }
    }

    if (assignedRow === -1) {
      assignedRow = rowEnds.length;
      rowEnds.push(item.date_range.upper);
    } else {
      rowEnds[assignedRow] = item.date_range.upper;
    }

    result.push({ ...item, row: assignedRow });
    if (assignedRow > maxRow) maxRow = assignedRow;
  }

  return [result, maxRow];
};
