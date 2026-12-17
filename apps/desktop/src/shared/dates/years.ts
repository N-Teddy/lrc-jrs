export const getRecentYears = (
  count = 3,
  currentYear = new Date().getFullYear(),
): number[] => Array.from({ length: count }, (_, index) => currentYear - index);

/** Activities are planned ahead, so their filter also offers next year. */
export const getActivityYears = (
  count = 3,
  currentYear = new Date().getFullYear(),
): number[] => [currentYear + 1, ...getRecentYears(count, currentYear)];
