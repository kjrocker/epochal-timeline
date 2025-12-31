/**
 * Calculate major and minor timeline ticks for a time interval.
 * Works basically on orders of magnitude.
 * Show months up to about 2 years, then years in distinct groups.
 * 100 years gets major 10-year ticks and minor 2-year ticks, 200 gets 20-year and 5-year ticks. 300 starts getting century and decade ticks.
 * 1000 gets century major ticks and 20-year minor ticks, etc etc.
 */
export const calculateDateTicks = (
  min: Date,
  max: Date
): { major: Date[]; minor: Date[] } => {
  const duration = max.getTime() - min.getTime();
  return { major: [], minor: [] };
};
