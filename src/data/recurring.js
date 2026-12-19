// Subscriptions and other charges that repeat. Each one adds an entry to the purchase history when it falls due.
import { createItem, localDay } from "./shopping-list.js";
import { HISTORY_KEY, loadList, saveList } from "../ui/common.js";

export const RECURRING_KEY = "shopping-list-recurring";
export const UNITS = ["week", "month", "year"];
// Stops a mistyped start year from filling the history
const MAX_CHARGES = 500;

// The date of charge number "index" (from 0), as YYYY-MM-DD. Counting from the start each time
// means a charge on the 31st returns to the 31st after a shorter month.
export function chargeDay({ start, every, unit }, index) {
  const [year, month, day] = start.split("-").map(Number);
  if (unit === "week") {
    return localDay(new Date(year, month - 1, day + 7 * every * index, 12));
  }
  const months = month - 1 + every * index * (unit === "year" ? 12 : 1);
  const lastDay = new Date(year, months + 1, 0).getDate();
  return localDay(new Date(year, months, Math.min(day, lastDay), 12));
}

export function nextChargeDay(plan) {
  let index = 0;
  while (chargeDay(plan, index) <= (plan.paidThrough ?? "")) {
    index += 1;
  }
  return chargeDay(plan, index);
}

// The history entries that have fallen due, and the plans moved on past them
export function dueCharges(plans, history, today = localDay(new Date())) {
  const known = new Set(history.map((entry) => entry.id));
  const entries = [];
  const updated = plans.map((plan) => {
    let paidThrough = plan.paidThrough ?? "";
    let index = 0;
    for (let added = 0; added < MAX_CHARGES; index += 1) {
      const day = chargeDay(plan, index);
      if (day > today) {
        break;
      }
      if (day <= paidThrough) {
        continue;
      }
      // The same charge always gets the same id, so two devices cannot add it twice
      const id = `recurring-${plan.id}-${day}`;
      if (!known.has(id)) {
        const { completed, ...details } = createItem(plan.name, 1, plan.store, id, plan.price, "", plan.category);
        const [year, month, date] = day.split("-").map(Number);
        entries.push({ ...details, purchasedAt: new Date(year, month - 1, date, 12).toISOString() });
      }
      paidThrough = day;
      added += 1;
    }
    return paidThrough === (plan.paidThrough ?? "") ? plan : { ...plan, paidThrough };
  });
  return { entries, plans: updated };
}

export function addDueCharges() {
  const plans = loadList(RECURRING_KEY);
  const history = loadList(HISTORY_KEY);
  const result = dueCharges(plans, history);
  // Save history first so a failed write cannot lose a charge
  if (result.entries.length > 0) {
    saveList(HISTORY_KEY, [...result.entries.reverse(), ...history]);
  }
  if (result.plans.some((plan, index) => plan !== plans[index])) {
    saveList(RECURRING_KEY, result.plans);
  }
  return result.entries.length;
}
