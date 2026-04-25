import { describe, it, expect, vi } from "vitest";
import { z } from "zod";
import { parseJsonl, parseJsonlSafe } from "./jsonl";

const SampleSchema = z.object({
  id: z.string(),
  n: z.number(),
});

describe("parseJsonl", () => {
  it("parses valid JSONL into typed records", () => {
    const raw = `{"id":"a","n":1}\n{"id":"b","n":2}`;
    const result = parseJsonl(raw, SampleSchema);
    expect(result).toEqual([
      { id: "a", n: 1 },
      { id: "b", n: 2 },
    ]);
  });

  it("skips blank lines and trailing newline", () => {
    const raw = `\n{"id":"a","n":1}\n\n{"id":"b","n":2}\n`;
    const result = parseJsonl(raw, SampleSchema);
    expect(result).toHaveLength(2);
  });

  it("throws on malformed JSON with line number", () => {
    const raw = `{"id":"a","n":1}\nnot-json`;
    expect(() => parseJsonl(raw, SampleSchema)).toThrow(/line 2/);
  });

  it("throws on schema mismatch", () => {
    const raw = `{"id":"a","n":"oops"}`;
    expect(() => parseJsonl(raw, SampleSchema)).toThrow();
  });
});

describe("parseJsonlSafe", () => {
  it("returns [] on malformed input", () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const result = parseJsonlSafe(`not-json`, SampleSchema);
    expect(result).toEqual([]);
    expect(errSpy).toHaveBeenCalled();
    errSpy.mockRestore();
  });

  it("returns parsed records on valid input", () => {
    const raw = `{"id":"a","n":1}`;
    expect(parseJsonlSafe(raw, SampleSchema)).toEqual([{ id: "a", n: 1 }]);
  });
});
