// Money coming in. One synced list holds both what has been received (entries, with a date) and income
// that repeats (plans, with "every"). Versions of the app from before income existed never read this
// list, so they cannot mistake a paycheck for a charge.
import { PRICE_PATTERN } from "./format.js";

export const INCOME_TYPES = ["Paycheck", "Other"];

export const incomeEntries = (records) => records.filter((record) => !record.every);
export const incomePlans = (records) => records.filter((record) => record.every);

// The source, amount and type shared by an entry and a plan, checked
export function incomeDetails({ source, amount, type }) {
  const name = source.trim();
  const value = String(amount).trim();
  if (!name) {
    throw new Error("Enter where the money comes from.");
  }
  if (!PRICE_PATTERN.test(value) || !(Number(value) > 0)) {
    throw new Error("Enter an amount above zero, with at most two decimal places.");
  }
  return { source: name, amount: Number(value), type: INCOME_TYPES.includes(type) ? type : INCOME_TYPES[0] };
}

export function createIncome({ date, ...fields }, id = crypto.randomUUID()) {
  const details = incomeDetails(fields);
  if (!date) {
    throw new Error("Enter the date it was received.");
  }
  return { id, ...details, date };
}
