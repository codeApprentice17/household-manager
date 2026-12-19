import { totalPrice, localDay, CATEGORIES } from "./shopping-list.js";

// Sums what was spent per group, in cents so that amounts add up exactly.
// Entries without a price are not counted.
function sumBy(history, keyOf) {
  const totals = new Map();

  for (const entry of history) {
    const total = totalPrice(entry);
    if (total !== undefined) {
      const key = keyOf(entry);
      totals.set(key, (totals.get(key) ?? 0) + Math.round(total * 100));
    }
  }

  return totals;
}

function largestFirst(totals) {
  return [...totals]
    .map(([name, cents]) => ({ name, amount: cents / 100 }))
    .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));
}

export function spendingByCategory(history) {
  return largestFirst(sumBy(history, (entry) => entry.category ?? CATEGORIES[0]));
}

export function spendingByStore(history) {
  return largestFirst(sumBy(history, (entry) => entry.store || "No store"));
}

// The first day of the period holding a date, as YYYY-MM-DD. Weeks start on Monday.
function periodStart(date, interval) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  if (interval === "week") {
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  } else if (interval === "month") {
    start.setDate(1);
  } else if (interval === "year") {
    start.setMonth(0, 1);
  }
  return localDay(start);
}

function nextPeriod(day, interval) {
  const [year, month, date] = day.split("-").map(Number);
  const next = new Date(year, month - 1, date, 12);
  if (interval === "day") {
    next.setDate(next.getDate() + 1);
  } else if (interval === "week") {
    next.setDate(next.getDate() + 7);
  } else if (interval === "month") {
    next.setMonth(next.getMonth() + 1);
  } else {
    next.setFullYear(next.getFullYear() + 1);
  }
  return localDay(next);
}

// The same day of the month some months back, or that month's last day if it is shorter
function monthsBefore(today, months) {
  const lastDay = new Date(today.getFullYear(), today.getMonth() - months + 1, 0).getDate();
  return new Date(today.getFullYear(), today.getMonth() - months, Math.min(today.getDate(), lastDay), 12);
}

// The date ranges on offer, each with the interval that suits it
export function presetRange(preset, today) {
  const year = today.getFullYear();
  const month = today.getMonth();
  const starts = {
    "this-month": [new Date(year, month, 1, 12), "week"],
    "past-week": [new Date(year, month, today.getDate() - 6, 12), "day"],
    "past-month": [monthsBefore(today, 1), "week"],
    "past-year": [monthsBefore(today, 12), "month"]
  };
  const [from, interval] = starts[preset];
  return { from: localDay(from), to: localDay(today), interval };
}

// Oldest first, including periods with no spending so that gaps stay visible.
// A date range extends the periods to its ends.
export function spendingByPeriod(history, interval = "month", { from, to } = {}) {
  const totals = sumBy(history, (entry) => periodStart(new Date(entry.purchasedAt), interval));
  const starts = [...totals.keys()].sort();
  if (starts.length === 0) {
    return [];
  }

  const startOfDay = (day) => periodStart(new Date(`${day}T12:00:00`), interval);
  const first = from ? startOfDay(from) : starts[0];
  const last = to ? startOfDay(to) : starts.at(-1);

  const periods = [];
  for (let start = first; start <= last; start = nextPeriod(start, interval)) {
    periods.push({ start, amount: (totals.get(start) ?? 0) / 100 });
  }
  return periods;
}
