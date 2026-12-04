import { describe, expect, it } from "vitest";
import { financeYears, previousFinancePeriod } from "@/lib/finance-period";

describe("finance planning years", () => {
  it("copies December 2026 when the destination is January 2027", () => {
    expect(previousFinancePeriod(2027, 0)).toEqual({ year: 2026, month: 11 });
  });
  it("uses the previous month within the same year", () => {
    expect(previousFinancePeriod(2027, 1)).toEqual({ year: 2027, month: 0 });
  });
  it("allows switching from 2026 to organization for 2027 while retaining 2026", () => {
    expect(financeYears(2026)).toEqual([2025, 2026, 2027]);
  });
  it("keeps 2027 and allows next-year planning once the calendar reaches 2027", () => {
    expect(financeYears(2027)).toEqual([2026, 2027, 2028]);
  });
});