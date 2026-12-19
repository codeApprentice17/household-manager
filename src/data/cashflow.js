// Money in set against money out. Out is every priced purchase, recurring charges included.
import { dayToDate } from "./format.js";
import { filterHistory, totalPrice } from "./shopping-list.js";
import { periodStart, periodsBetween } from "./spending.js";

// Worked in cents so that amounts add up exactly
const toCents = (amount) => Math.round(amount * 100);

// The entries and purchases that fall in a date range. Either end may be left open.
export function inRange(history, income, { from, to } = {}) {
  return {
    purchases: filterHistory(history, { from, to }),
    received: income.filter((entry) => (!from || entry.date >= from) && (!to || entry.date <= to))
  };
}

export function totals(history, income) {
  const moneyIn = income.reduce((sum, entry) => sum + toCents(entry.amount), 0);
  const moneyOut = history.reduce((sum, entry) => sum + toCents(totalPrice(entry) ?? 0), 0);
  return { in: moneyIn / 100, out: moneyOut / 100, net: (moneyIn - moneyOut) / 100 };
}

// Oldest first, including quiet periods. A date range extends the periods to its ends.
export function cashflowByPeriod(history, income, interval = "month", range = {}) {
  const { purchases, received } = inRange(history, income, range);
  const priced = purchases.filter((entry) => totalPrice(entry) !== undefined);
  const groups = new Map();
  const group = (date) => {
    const start = periodStart(date, interval);
    if (!groups.has(start)) {
      groups.set(start, { purchases: [], received: [] });
    }
    return groups.get(start);
  };
  priced.forEach((entry) => group(new Date(entry.purchasedAt)).purchases.push(entry));
  received.forEach((entry) => group(dayToDate(entry.date)).received.push(entry));

  return periodsBetween([...groups.keys()], interval, range).map((start) => {
    const found = groups.get(start) ?? { purchases: [], received: [] };
    return { start, ...totals(found.purchases, found.received) };
  });
}
