import { z } from "zod";
import { epochize } from "epochal";
import eventsCSV from "./events.csv?raw";

// Zod schema for a single event
const EventSchema = z.object({
  name: z.string().min(1),
  date: z.string().min(1),
  description: z.string().min(1),
  wikipedia: z.string().url(),
  isRevolution: z.boolean(),
  start: z.date(),
  end: z.date(),
});

// Schema for the array of events
const EventsSchema = z.array(EventSchema);

// Infer TypeScript types from the schema
export type Event = z.infer<typeof EventSchema>;
export type Events = z.infer<typeof EventsSchema>;

/**
 * Simple CSV parser for the events data
 * Assumes CSV format: Name,Date,Description,Wikipedia,IsRevolution
 */
function parseCSV(csvText: string): unknown[] {
  const lines = csvText.trim().split("\n");

  // Skip header row
  const dataLines = lines.slice(1);

  return dataLines
    .filter((line) => line.trim()) // Filter out empty lines
    .map((line) => {
      // Simple CSV parsing - splits on comma
      // Note: This assumes no commas within fields
      const [name, date, description, wikipedia, isRevolution] = line.split(",");

      // Convert date string to date range using epochize
      const dateResult = epochize(date);

      return {
        name: name?.trim(),
        date: date?.trim(),
        description: description?.trim(),
        wikipedia: wikipedia?.trim(),
        isRevolution: isRevolution?.trim().toLowerCase() === "true",
        start: dateResult ? dateResult[0] : null,
        end: dateResult ? dateResult[1] : null,
      };
    });
}

/**
 * Loads and validates the events data from the CSV file
 * @returns Validated array of Event objects
 * @throws ZodError if validation fails
 */
export async function loadEvents(): Promise<Events> {
  // Parse the CSV
  const rawData = parseCSV(eventsCSV);

  // Validate with Zod
  const validatedData = EventsSchema.parse(rawData);

  return validatedData;
}

/**
 * Loads events data with error handling
 * @returns Validated data or null if parsing/validation fails
 */
export async function loadEventsSafe(): Promise<Events | null> {
  try {
    return await loadEvents();
  } catch (error) {
    console.error("Failed to load events data:", error);
    return null;
  }
}
