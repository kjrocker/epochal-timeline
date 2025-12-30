import { z } from "zod";
import { epochize } from "epochal";
import peopleCSV from "./people.csv?raw";

// Zod schema for a single person
const PersonSchema = z.object({
  name: z.string().min(1),
  born: z.string().min(1),
  died: z.string().min(1),
  description: z.string().min(1),
  wikipedia: z.string().url(),
  isRevolution: z.boolean(),
  start: z.date(),
  end: z.date(),
});

// Schema for the array of people
const PeopleSchema = z.array(PersonSchema);

// Infer TypeScript types from the schema
export type Person = z.infer<typeof PersonSchema>;
export type People = z.infer<typeof PeopleSchema>;

/**
 * Simple CSV parser for the people data
 * Assumes CSV format: Name,Born,Died,Description,Wikipedia,IsRevolution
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
      const [name, born, died, description, wikipedia, isRevolution] = line.split(",");

      // Convert whatever birth/death strings are present to exact dates
      const bornResult = epochize(born);
      const diedResult = epochize(died);

      return {
        name: name?.trim(),
        born: born?.trim(),
        died: died?.trim(),
        description: description?.trim(),
        wikipedia: wikipedia?.trim(),
        isRevolution: isRevolution?.trim().toLowerCase() === "true",
        start: bornResult ? bornResult[0] : null,
        end: diedResult ? diedResult[1] : null,
      };
    });
}

/**
 * Loads and validates the people data from the CSV file
 * @returns Validated array of Person objects
 * @throws ZodError if validation fails
 */
export async function loadPeople(): Promise<People> {
  // Parse the CSV
  const rawData = parseCSV(peopleCSV);

  // Validate with Zod
  const validatedData = PeopleSchema.parse(rawData);

  return validatedData;
}

/**
 * Loads people data with error handling
 * @returns Validated data or null if parsing/validation fails
 */
export async function loadPeopleSafe(): Promise<People | null> {
  try {
    return await loadPeople();
  } catch (error) {
    console.error("Failed to load people data:", error);
    return null;
  }
}
