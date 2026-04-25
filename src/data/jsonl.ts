import { z } from "zod";

/**
 * Parse JSONL (one JSON object per line) into validated records.
 * Blank lines are skipped. Throws on the first invalid line.
 */
export function parseJsonl<T>(raw: string, schema: z.ZodType<T>): T[] {
  const out: T[] = [];
  const lines = raw.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line === "") continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch (e) {
      throw new Error(
        `JSONL parse error on line ${i + 1}: ${(e as Error).message}`,
      );
    }
    out.push(schema.parse(parsed));
  }
  return out;
}

/**
 * Safe variant: returns [] on error and logs, mirroring loadPeriodsSafe.
 */
export function parseJsonlSafe<T>(raw: string, schema: z.ZodType<T>): T[] {
  try {
    return parseJsonl(raw, schema);
  } catch (e) {
    console.error("parseJsonlSafe failed:", e);
    return [];
  }
}
