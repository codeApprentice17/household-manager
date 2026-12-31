// Subscriptions and other charges that repeat. Each one adds an entry to the purchase history when it falls due.
import { HISTORY_KEY, RECURRING_KEY, INCOME_KEY } from "./keys.js";
import { incomeEntries, incomePlans } from "./income.js";
import { dayToDate, formatDay } from "./format.js";
import { createItem, localDay } from "./shopping-list.js";
import { loadList, saveList } from "./storage.js";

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

export const UNIT_CHOICES = [["week", "weeks"], ["month", "months"], ["year", "years"]];

export const interval = ({ every, unit }) => (every === 1 ? `every ${unit}` : `every ${every} ${unit}s`);

// A saved plan's place in its schedule, given the date showing in the form and whether it was left as it was
export function restartedPlan(plan, previous, date, untouched) {
  const kept = previous && untouched;
  // A new interval counts from the date shown
  if (!kept || plan.every !== previous.every || plan.unit !== previous.unit) {
    return { ...plan, start: date, paidThrough: "" };
  }
  // An untouched date keeps the original start, so month-end days stay at month end
  return { ...plan, start: previous.start, paidThrough: previous.paidThrough ?? "" };
}

export function nextChargeDay(plan) {
  let index = 0;
  while (chargeDay(plan, index) <= (plan.paidThrough ?? "")) {
    index += 1;
  }
  return chargeDay(plan, index);
}

// What each plan owes up to today, and the plans moved on past it. "known" holds what is already
// recorded, and "record" makes the entry for one plan on one day.
function collectDue(plans, known, today, record) {
  const ids = new Set(known.map((entry) => entry.id));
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
      // The same day of the same plan always gets the same id, so two devices cannot add it twice
      const id = `recurring-${plan.id}-${day}`;
      if (!ids.has(id)) {
        entries.push(record(plan, day, id));
      }
      paidThrough = day;
      added += 1;
    }
    return paidThrough === (plan.paidThrough ?? "") ? plan : { ...plan, paidThrough };
  });
  return { entries, plans: updated };
}

// The days one plan would add now, oldest first, so a form can say what saving will do before it does it.
// "known" is what is already recorded, as for dueCharges and dueIncome.
export function dueDays(plan, known, today = localDay(new Date())) {
  return collectDue([plan], known, today, (_plan, day) => day).entries;
}

// What saving a plan would add, worded for a question, or null when nothing before today would be added.
// A charge falling today is what anyone expects, so it alone does not need asking about.
export function catchUpQuestion(days, today, { one, many, where }) {
  if (!days.some((day) => day < today)) {
    return null;
  }
  const range = days.length === 1 ? `dated ${formatDay(days[0])}` : `from ${formatDay(days[0])} to ${formatDay(days.at(-1))}`;
  const count = days.length === 1 ? `1 ${one}` : `${days.length} ${many}`;
  return `This start date adds ${count} to ${where} now, ${range}. Add ${days.length === 1 ? "it" : "them"}?\n\nChoose Cancel to change the date instead.`;
}

// The history entries that have fallen due, and the plans moved on past them
export function dueCharges(plans, history, today = localDay(new Date())) {
  return collectDue(plans, history, today, (plan, day, id) => {
    const { completed, ...details } = createItem(plan.name, 1, plan.store, id, plan.price, "", plan.category);
    return { ...details, purchasedAt: dayToDate(day).toISOString() };
  });
}

// The income that has arrived, and the income list with its plans moved on
export function dueIncome(records, today = localDay(new Date())) {
  const { entries, plans } = collectDue(incomePlans(records), incomeEntries(records), today, ({ source, amount, type }, day, id) => ({
    id,
    source,
    amount,
    type,
    date: day
  }));
  const moved = new Map(plans.map((plan) => [plan.id, plan]));
  return { entries, records: [...records.map((record) => moved.get(record.id) ?? record), ...entries] };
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

export function addDueIncome() {
  const records = loadList(INCOME_KEY);
  const result = dueIncome(records);
  if (result.records.some((record, index) => record !== records[index])) {
    saveList(INCOME_KEY, result.records);
  }
  return result.entries.length;
}
