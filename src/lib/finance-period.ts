// Keep the previous year available and allow planning at least through 2027.
export function financeYears(currentYear: number): number[] {
  const lastYear = Math.max(2027, currentYear + 1);
  return Array.from({ length: lastYear - currentYear + 2 }, (_, index) => currentYear - 1 + index);
}