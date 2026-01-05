/**
 * Calculate major and minor timeline ticks for a time interval.
 * Works basically on orders of magnitude.
 * Show months up to about 2 years, then years in distinct groups.
 * 100 years gets major 10-year ticks and minor 2-year ticks, 200 gets 20-year and 5-year ticks. 300 starts getting century and decade ticks.
 * 1000 gets century major ticks and 20-year minor ticks, etc etc.
 */

type TimeUnit = "day" | "month" | "year";

interface TickInterval {
  unit: TimeUnit;
  count: number;
}

interface TickConfigEntry {
  maxDurationYears: number; // Max duration in years this config applies to
  majorInterval: TickInterval;
  minorInterval: TickInterval;
}

/**
 * Configuration for tick intervals at different time scales.
 * Entries are checked in order, using the first entry where duration <= maxDurationYears.
 */
export const TICK_CONFIG: TickConfigEntry[] = [
  // Up to 1 month: show days
  {
    maxDurationYears: 1 / 12,
    majorInterval: { unit: "day", count: 7 },
    minorInterval: { unit: "day", count: 1 },
  },
  // Up to 2 years: show months
  {
    maxDurationYears: 2,
    majorInterval: { unit: "month", count: 3 },
    minorInterval: { unit: "month", count: 1 },
  },
  // Up to 10 years: yearly ticks
  {
    maxDurationYears: 10,
    majorInterval: { unit: "year", count: 2 },
    minorInterval: { unit: "year", count: 1 },
  },
  // Up to 50 years: 5-year major, 1-year minor
  {
    maxDurationYears: 50,
    majorInterval: { unit: "year", count: 5 },
    minorInterval: { unit: "year", count: 1 },
  },
  // Up to 100 years: 10-year major, 2-year minor
  {
    maxDurationYears: 100,
    majorInterval: { unit: "year", count: 10 },
    minorInterval: { unit: "year", count: 2 },
  },
  // Up to 200 years: 20-year major, 5-year minor
  {
    maxDurationYears: 200,
    majorInterval: { unit: "year", count: 20 },
    minorInterval: { unit: "year", count: 5 },
  },
  // Up to 500 years: 50-year major, 10-year minor
  {
    maxDurationYears: 500,
    majorInterval: { unit: "year", count: 50 },
    minorInterval: { unit: "year", count: 10 },
  },
  // Up to 1000 years: 100-year major, 20-year minor
  {
    maxDurationYears: 1000,
    majorInterval: { unit: "year", count: 100 },
    minorInterval: { unit: "year", count: 20 },
  },
  // Up to 2000 years: 200-year major, 50-year minor
  {
    maxDurationYears: 2000,
    majorInterval: { unit: "year", count: 200 },
    minorInterval: { unit: "year", count: 50 },
  },
  // Beyond 2000 years: 500-year major, 100-year minor
  {
    maxDurationYears: Infinity,
    majorInterval: { unit: "year", count: 500 },
    minorInterval: { unit: "year", count: 100 },
  },
];

const MILLISECONDS_PER_YEAR = 365.25 * 24 * 60 * 60 * 1000;

/**
 * Add a time interval to a date
 */
function addInterval(date: Date, interval: TickInterval): Date {
  const result = new Date(date);

  switch (interval.unit) {
    case "day":
      result.setDate(result.getDate() + interval.count);
      break;
    case "month":
      result.setMonth(result.getMonth() + interval.count);
      break;
    case "year":
      result.setFullYear(result.getFullYear() + interval.count);
      break;
  }

  return result;
}

/**
 * Round a date down to the nearest interval boundary
 */
function floorToInterval(date: Date, interval: TickInterval): Date {
  const result = new Date(date);

  switch (interval.unit) {
    case "day":
      result.setHours(0, 0, 0, 0);
      const daysSinceEpoch = Math.floor(result.getTime() / (24 * 60 * 60 * 1000));
      const alignedDays = Math.floor(daysSinceEpoch / interval.count) * interval.count;
      return new Date(alignedDays * 24 * 60 * 60 * 1000);

    case "month":
      result.setDate(1);
      result.setHours(0, 0, 0, 0);
      const monthsSinceEpoch = result.getFullYear() * 12 + result.getMonth();
      const alignedMonths = Math.floor(monthsSinceEpoch / interval.count) * interval.count;
      const year = Math.floor(alignedMonths / 12);
      const month = alignedMonths % 12;
      return new Date(year, month, 1);

    case "year":
      result.setMonth(0, 1);
      result.setHours(0, 0, 0, 0);
      const alignedYear = Math.floor(result.getFullYear() / interval.count) * interval.count;
      return new Date(alignedYear, 0, 1);
  }
}

/**
 * Generate ticks at regular intervals from start to end
 */
function generateTicks(min: Date, max: Date, interval: TickInterval): Date[] {
  const ticks: Date[] = [];
  let current = floorToInterval(min, interval);

  // If the floored date is before min, start at the next tick
  if (current < min) {
    current = addInterval(current, interval);
  }

  while (current <= max) {
    ticks.push(new Date(current));
    current = addInterval(current, interval);
  }

  return ticks;
}

export const calculateDateTicks = (
  min: Date,
  max: Date
): { major: Date[]; minor: Date[] } => {
  const duration = max.getTime() - min.getTime();
  const durationYears = duration / MILLISECONDS_PER_YEAR;

  // Find the appropriate config entry
  const config = TICK_CONFIG.find(
    (entry) => durationYears <= entry.maxDurationYears
  );

  if (!config) {
    // Fallback (should never happen with Infinity in last entry)
    return { major: [], minor: [] };
  }

  const major = generateTicks(min, max, config.majorInterval);
  const minor = generateTicks(min, max, config.minorInterval);

  return { major, minor };
};
