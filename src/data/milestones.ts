import { z } from "zod";
import { epochize } from "epochal";
import milestonesCSV from "./milestones.csv?raw";
import { Continent } from "./periods";

const MilestoneSchema = z.object({
  id: z.string().regex(/^Q\d+$/),
  name: z.string().min(1),
  dateStr: z.string().min(1),
  description: z.string().min(1),
  wikipedia: z.string().url(),
  continents: z.array(z.nativeEnum(Continent)),
  date: z.date(),
});

const MilestonesSchema = z.array(MilestoneSchema);

export type Milestone = z.infer<typeof MilestoneSchema>;
export type Milestones = z.infer<typeof MilestonesSchema>;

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
 * Parse milestones CSV
 * Format: Id,Name,Date,Description,Wikipedia,Continents
 */
function parseCSV(csvText: string): unknown[] {
  const lines = csvText.trim().split("\n");
  const dataLines = lines.slice(1);

  return dataLines
    .filter((line) => line.trim())
    .map((line) => {
      const parts = line.split(",");
      const [id, name, dateStr, description, wikipedia, continents] = parts;

      const dateClean = unquote(dateStr);
      const dateResult = epochize(dateClean);

      if (!dateResult) {
        console.log(
          `Error detected with ${unquote(name)}. Date: ${dateClean}`
        );
      }

      return {
        id: unquote(id),
        name: unquote(name),
        dateStr: dateClean,
        description: unquote(description),
        wikipedia: unquote(wikipedia),
        continents: unquote(continents).split("|"),
        date: dateResult ? dateResult[0] : null,
      };
    });
}

export function loadMilestones(): Milestones {
  const rawData = parseCSV(milestonesCSV);
  return MilestonesSchema.parse(rawData);
}
