import { describe, it, expect } from "vitest";
import { calculateDateTicks, TICK_CONFIG } from "./calculate-ticks";

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;
const MILLISECONDS_PER_YEAR = 365.25 * MILLISECONDS_PER_DAY;

/**
 * Helper to create a date range that falls within a specific config entry's duration
 */
function createDateRangeForConfig(
  configIndex: number,
  fraction = 0.5
): { min: Date; max: Date } {
  const config = TICK_CONFIG[configIndex]!;
  const prevMaxDuration =
    configIndex > 0 ? TICK_CONFIG[configIndex - 1]!.maxDurationYears : 0;

  // Use a duration between the previous max and this config's max
  const durationYears =
    prevMaxDuration +
    (config.maxDurationYears - prevMaxDuration) * fraction;
  const durationMs = durationYears * MILLISECONDS_PER_YEAR;

  // Start at a nice round date
  const min = new Date(2000, 0, 1);
  const max = new Date(min.getTime() + durationMs);

  return { min, max };
}

/**
 * Helper to get the interval in milliseconds between ticks
 */
function getIntervalMs(
  interval: { unit: "day" | "month" | "year"; count: number },
  referenceDate: Date
): number {
  const start = new Date(referenceDate);
  const end = new Date(referenceDate);

  switch (interval.unit) {
    case "day":
      end.setDate(end.getDate() + interval.count);
      break;
    case "month":
      end.setMonth(end.getMonth() + interval.count);
      break;
    case "year":
      end.setFullYear(end.getFullYear() + interval.count);
      break;
  }

  return end.getTime() - start.getTime();
}

describe("calculateDateTicks", () => {
  describe("configuration-driven tick generation", () => {
    // Test each config entry (except the Infinity one separately)
    TICK_CONFIG.slice(0, -1).forEach((config, index) => {
      it(`should use correct intervals for durations up to ${config.maxDurationYears} years (config ${index})`, () => {
        const { min, max } = createDateRangeForConfig(index);
        const result = calculateDateTicks(min, max);

        // Verify we got some ticks
        expect(result.major.length).toBeGreaterThan(0);
        expect(result.minor.length).toBeGreaterThan(0);

        // Verify major tick spacing (check first few ticks)
        if (result.major.length >= 2) {
          const expectedInterval = getIntervalMs(config.majorInterval, result.major[0]!);
          const actualInterval = result.major[1]!.getTime() - result.major[0]!.getTime();

          // Allow some tolerance for month/year variations
          expect(Math.abs(actualInterval - expectedInterval)).toBeLessThan(MILLISECONDS_PER_DAY * 2);
        }

        // Verify minor tick spacing (check first few ticks)
        if (result.minor.length >= 2) {
          const expectedInterval = getIntervalMs(config.minorInterval, result.minor[0]!);
          const actualInterval = result.minor[1]!.getTime() - result.minor[0]!.getTime();

          expect(Math.abs(actualInterval - expectedInterval)).toBeLessThan(MILLISECONDS_PER_DAY * 2);
        }

        // Verify all ticks are within range
        result.major.forEach((tick) => {
          expect(tick.getTime()).toBeGreaterThanOrEqual(min.getTime());
          expect(tick.getTime()).toBeLessThanOrEqual(max.getTime());
        });

        result.minor.forEach((tick) => {
          expect(tick.getTime()).toBeGreaterThanOrEqual(min.getTime());
          expect(tick.getTime()).toBeLessThanOrEqual(max.getTime());
        });
      });
    });

    it("should handle very long durations (Infinity config)", () => {
      const min = new Date(0, 0, 1);
      const max = new Date(5000, 0, 1);
      const result = calculateDateTicks(min, max);

      expect(result.major.length).toBeGreaterThan(0);
      expect(result.minor.length).toBeGreaterThan(0);

      // Should use the last config entry
      const lastConfig = TICK_CONFIG[TICK_CONFIG.length - 1]!;

      if (result.major.length >= 2) {
        const expectedInterval = getIntervalMs(lastConfig.majorInterval, result.major[0]!);
        const actualInterval = result.major[1]!.getTime() - result.major[0]!.getTime();
        expect(Math.abs(actualInterval - expectedInterval)).toBeLessThan(MILLISECONDS_PER_DAY * 2);
      }
    });
  });

  describe("tick alignment", () => {
    it("should align year ticks to year boundaries", () => {
      // Test a range that uses year-based ticks
      const min = new Date(2000, 5, 15); // Mid-year start
      const max = new Date(2050, 7, 20);
      const result = calculateDateTicks(min, max);

      result.major.forEach((tick) => {
        // Major ticks should be at year start for year-based intervals
        if (tick.getTime() !== min.getTime()) {
          expect(tick.getMonth()).toBe(0); // January
          expect(tick.getDate()).toBe(1); // 1st
        }
      });
    });

    it("should align month ticks to month boundaries", () => {
      // Test a range that uses month-based ticks (< 2 years)
      const min = new Date(2020, 2, 15); // Mid-month start
      const max = new Date(2021, 8, 20);
      const result = calculateDateTicks(min, max);

      result.major.forEach((tick) => {
        // Major ticks should be at month start for month-based intervals
        if (tick.getTime() !== min.getTime()) {
          expect(tick.getDate()).toBe(1);
        }
      });
    });
  });

  describe("boundary cases", () => {
    it("should handle single-day range", () => {
      const min = new Date(2020, 0, 1);
      const max = new Date(2020, 0, 1);
      const result = calculateDateTicks(min, max);

      // For a zero-duration range, we may not get major ticks (depends on alignment)
      // but should get at least one minor tick
      expect(result.minor.length).toBeGreaterThanOrEqual(1);

      // All ticks should be within range
      result.major.forEach(tick => {
        expect(tick.getTime()).toBeGreaterThanOrEqual(min.getTime());
        expect(tick.getTime()).toBeLessThanOrEqual(max.getTime());
      });
      result.minor.forEach(tick => {
        expect(tick.getTime()).toBeGreaterThanOrEqual(min.getTime());
        expect(tick.getTime()).toBeLessThanOrEqual(max.getTime());
      });
    });

    it("should handle very short ranges", () => {
      const min = new Date(2020, 0, 1);
      const max = new Date(2020, 0, 7); // 1 week
      const result = calculateDateTicks(min, max);

      expect(result.major.length).toBeGreaterThan(0);
      expect(result.minor.length).toBeGreaterThan(0);
    });

    it("should handle ranges crossing config boundaries", () => {
      // Test at the boundary between two config entries
      const config1 = TICK_CONFIG[2]!; // 10 years (next is 50 years)

      // Just under the boundary
      const min1 = new Date(2000, 0, 1);
      const max1 = new Date(2000 + config1.maxDurationYears - 1, 0, 1);
      const result1 = calculateDateTicks(min1, max1);
      expect(result1.major.length).toBeGreaterThan(0);

      // Just over the boundary
      const min2 = new Date(2000, 0, 1);
      const max2 = new Date(2000 + config1.maxDurationYears + 1, 0, 1);
      const result2 = calculateDateTicks(min2, max2);
      expect(result2.major.length).toBeGreaterThan(0);

      // The tick intervals should be different
      if (result1.major.length >= 2 && result2.major.length >= 2) {
        const interval1 = result1.major[1]!.getTime() - result1.major[0]!.getTime();
        const interval2 = result2.major[1]!.getTime() - result2.major[0]!.getTime();
        expect(interval1).not.toBe(interval2);
      }
    });
  });

  describe("tick count reasonableness", () => {
    it("should not generate excessive ticks for any config", () => {
      TICK_CONFIG.forEach((config, index) => {
        if (config.maxDurationYears === Infinity) return;

        const { min, max } = createDateRangeForConfig(index, 0.8);
        const result = calculateDateTicks(min, max);

        // Should have reasonable number of ticks (not too many)
        expect(result.major.length).toBeLessThan(200);
        expect(result.minor.length).toBeLessThan(1000);

        // Minor ticks should generally be more numerous than major
        expect(result.minor.length).toBeGreaterThanOrEqual(result.major.length);
      });
    });

    it("should generate enough ticks to be useful", () => {
      TICK_CONFIG.forEach((config, index) => {
        if (config.maxDurationYears === Infinity) return;

        const { min, max } = createDateRangeForConfig(index, 0.8);
        const result = calculateDateTicks(min, max);

        // Should have at least a few ticks
        expect(result.major.length).toBeGreaterThan(0);
        expect(result.minor.length).toBeGreaterThan(0);
      });
    });
  });

  describe("real-world scenarios", () => {
    it("should handle American Revolution timeline (1765-1783)", () => {
      const min = new Date(1765, 0, 1);
      const max = new Date(1783, 11, 31);
      const result = calculateDateTicks(min, max);

      expect(result.major.length).toBeGreaterThan(0);
      expect(result.minor.length).toBeGreaterThan(0);

      // All ticks should be within range
      result.major.forEach(tick => {
        expect(tick.getTime()).toBeGreaterThanOrEqual(min.getTime());
        expect(tick.getTime()).toBeLessThanOrEqual(max.getTime());
      });
    });

    it("should handle 20th century timeline (1900-2000)", () => {
      const min = new Date(1900, 0, 1);
      const max = new Date(2000, 0, 1);
      const result = calculateDateTicks(min, max);

      expect(result.major.length).toBeGreaterThan(0);
      expect(result.minor.length).toBeGreaterThan(0);

      // Should use 10-year major ticks per config
      if (result.major.length >= 2) {
        const interval = result.major[1]!.getFullYear() - result.major[0]!.getFullYear();
        expect(interval).toBe(10);
      }
    });

    it("should handle ancient history timeline (500 BCE - 500 CE)", () => {
      const min = new Date(-500, 0, 1);
      const max = new Date(500, 0, 1);
      const result = calculateDateTicks(min, max);

      expect(result.major.length).toBeGreaterThan(0);
      expect(result.minor.length).toBeGreaterThan(0);
    });
  });
});
