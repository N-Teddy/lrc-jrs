export const getRecentYears = (
  count = 3,
  currentYear = new Date().getFullYear(),
): number[] => Array.from({ length: count }, (_, index) => currentYear - index);
