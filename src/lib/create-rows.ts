/**
 * Given data with a start/end date, create rows of non-overlapping items.
 */
export const createRows = <T extends { start: Date; end: Date }>(
  data: T[]
): (T & { row: number })[][] => {
  if (data.length === 0) {
    return [];
  }

  // Sort items by start date
  const sorted = [...data].sort(
    (a, b) => a.start.getTime() - b.start.getTime()
  );

  // Track the end time of the last item placed in each row
  const rowEndTimes: number[] = [];
  const rows: (T & { row: number })[][] = [];

  for (const item of sorted) {
    const startTime = item.start.getTime();

    // Find the first row where this item doesn't overlap
    let assignedRow = -1;
    for (let i = 0; i < rowEndTimes.length; i++) {
      // Items don't overlap if one ends at or before the other starts
      if (rowEndTimes[i] <= startTime) {
        assignedRow = i;
        break;
      }
    }

    // If no suitable row found, create a new one
    if (assignedRow === -1) {
      assignedRow = rowEndTimes.length;
      rowEndTimes.push(0);
      rows.push([]);
    }

    // Place item in the assigned row
    const itemWithRow = { ...item, row: assignedRow };
    rows[assignedRow].push(itemWithRow);
    rowEndTimes[assignedRow] = item.end.getTime();
  }

  return rows;
};
