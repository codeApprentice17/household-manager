// How money and dates are written, and read back

// An amount of money as it may be typed: "3", "3.5", "3.50" or ".5"
export const PRICE_PATTERN = /^(\d+(\.\d{1,2})?|\.\d{1,2})$/;

export const formatPrice = (amount) => `$${amount.toFixed(2)}`;

export const formatDate = (date) => new Date(date).toLocaleDateString(undefined, { dateStyle: "medium" });

// A "YYYY-MM-DD" day as a date at local noon, so that a change of clocks cannot move it to another day
export function dayToDate(day) {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date, 12);
}

export const formatDay = (day) => formatDate(dayToDate(day));
