import { z } from "zod";
import { epochize } from "epochal";
import periodsCSV from "./periods.csv?raw";

export enum Continent {
  AFRICA = "Africa",
  EUROPE = "Europe",
  ASIA = "Asia",
  NORTH_AMERICA = "North America",
  SOUTH_AMERICA = "South America",
  AUSTRALIA = "Australia",
  GLOBAL = "Global",
}

// Zod schema for a single period
const PeriodSchema = z.object({
  id: z.string().regex(/^Q\d+$/).or(z.string().uuid()),
  name: z.string().min(1),
  startDate: z.string().min(1),
  endDate: z.string().min(1),
  description: z.string().optional(),
  wikipedia: z.string().url().optional(),
  continents: z.array(z.nativeEnum(Continent)),
  regions: z.array(z.string()),
  type: z.array(z.string()),
  group: z.string(),
  start: z.date(),
  end: z.date(),
});

// Schema for the array of periods
const PeriodsSchema = z.array(PeriodSchema);

// Infer TypeScript types from the schema
export type Period = z.infer<typeof PeriodSchema>;
export type Periods = z.infer<typeof PeriodsSchema>;

/**
 * Remove surrounding quotes from a field value if present
 */
function unquote(field: string | undefined): string {
  if (!field) return "";
  const trimmed = field.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

/**
 * Simple CSV parser for the periods data
 * Assumes CSV format: Id,Name,Start,End,Description,Wikipedia,Continents,Regions,Type,Group
 * Handles quoted fields (e.g., "https://...")
 */
function parseCSV(csvText: string): unknown[] {
  const lines = csvText.trim().split("\n");

  // Skip header row
  const dataLines = lines.slice(1);

  return dataLines
    .filter((line) => line.trim()) // Filter out empty lines
    .map((line) => {
      // Simple CSV parsing - splits on comma
      // Note: This assumes no commas within fields (descriptions are safe)
      const parts = line.split(",");

      const [
        id,
        name,
        startDate,
        endDate,
        description,
        wikipedia,
        continents,
        regions,
        type,
        group,
      ] = parts;

      // Convert date strings to date ranges using epochize
      const startDateClean = unquote(startDate);
      const endDateClean = unquote(endDate);

      const startResult = epochize(startDateClean);
      const endResult = epochize(endDateClean);

      if (!startResult || !endResult) {
        console.log(
          `Error detected with ${unquote(
            name
          )}. Start: ${startDateClean}, End: ${endDateClean}`
        );
      }

      return {
        id: unquote(id),
        name: unquote(name),
        startDate: startDateClean,
        endDate: endDateClean,
        description: unquote(description),
        wikipedia: unquote(wikipedia),
        continents: unquote(continents).split("|"),
        regions: unquote(regions).split("|"),
        type: unquote(type).split("|"),
        group: unquote(group),
        start: startResult ? startResult[0] : null,
        end: endResult ? endResult[1] : null,
      };
    });
}

/**
 * Loads and validates the periods data from the CSV file
 * @returns Validated array of Period objects
 * @throws ZodError if validation fails
 */
export function loadAllPeriods(): Periods {
  const rawData = parseCSV(periodsCSV);
  return PeriodsSchema.parse(rawData);
}

export function loadPeriods(): Periods {
  return loadAllPeriods().filter((p) => !p.group);
}

/**
 * Loads periods data with error handling
 * @returns Validated data or null if parsing/validation fails
 */
export function loadPeriodsSafe(): Periods | null {
  try {
    return loadPeriods();
  } catch (error) {
    console.error("Failed to load periods data:", error);
    return null;
  }
}
