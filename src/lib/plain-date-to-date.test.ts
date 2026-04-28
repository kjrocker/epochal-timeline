import { describe, it, expect } from "vitest";
import { Temporal } from "@js-temporal/polyfill";
import { plainDateToDate } from "./plain-date-to-date";

describe("plainDateToDate", () => {
  it("converts a standard date to UTC midnight", () => {
    const result = plainDateToDate(Temporal.PlainDate.from("1789-07-14"));

    expect(result).toBeInstanceOf(Date);
    expect(result.getUTCFullYear()).toBe(1789);
    expect(result.getUTCMonth()).toBe(6); // July (0-indexed)
    expect(result.getUTCDate()).toBe(14);
    expect(result.getUTCHours()).toBe(0);
    expect(result.getUTCMinutes()).toBe(0);
    expect(result.getUTCSeconds()).toBe(0);
    expect(result.getUTCMilliseconds()).toBe(0);
  });

  it("handles leap-day dates", () => {
    const result = plainDateToDate(Temporal.PlainDate.from("2020-02-29"));

    expect(result.getUTCFullYear()).toBe(2020);
    expect(result.getUTCMonth()).toBe(1);
    expect(result.getUTCDate()).toBe(29);
  });

  it("preserves years below 100 without remapping into the 1900s", () => {
    const result = plainDateToDate(Temporal.PlainDate.from("0050-06-15"));

    expect(result.getUTCFullYear()).toBe(50);
  });

  it("preserves BCE / negative years", () => {
    // ISO 8601 extended year format: -000500 = 500 BCE (proleptic)
    const result = plainDateToDate(Temporal.PlainDate.from("-000500-01-01"));

    expect(result.getUTCFullYear()).toBe(-500);
    expect(result.getUTCMonth()).toBe(0);
    expect(result.getUTCDate()).toBe(1);
  });

  it("handles year boundaries (Jan 1 and Dec 31)", () => {
    const jan1 = plainDateToDate(Temporal.PlainDate.from("2000-01-01"));
    expect(jan1.getUTCFullYear()).toBe(2000);
    expect(jan1.getUTCMonth()).toBe(0);
    expect(jan1.getUTCDate()).toBe(1);

    const dec31 = plainDateToDate(Temporal.PlainDate.from("2000-12-31"));
    expect(dec31.getUTCFullYear()).toBe(2000);
    expect(dec31.getUTCMonth()).toBe(11);
    expect(dec31.getUTCDate()).toBe(31);
  });

  it("round-trips: PlainDate → Date → same Y/M/D", () => {
    const original = Temporal.PlainDate.from("1969-07-20");
    const date = plainDateToDate(original);

    expect(date.getUTCFullYear()).toBe(original.year);
    expect(date.getUTCMonth() + 1).toBe(original.month);
    expect(date.getUTCDate()).toBe(original.day);
  });
});
