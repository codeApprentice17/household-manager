// A monthly spending limit per category, and how this calendar month stands against it
import { PRICE_PATTERN } from "./format.js";
import { localDay, CATEGORIES } from "./shopping-list.js";
import { spendingByCategory } from "./spending.js";

export const BUDGETS_KEY = "shopping-list-budgets";

// The limit typed for a category: a number, null if left empty, or an error
export function readLimit(category, text) {
  const value = text.trim();
  if (!value) {
    return null;
  }
  if (!PRICE_PATTERN.test(value) || !(Number(value) > 0)) {
    throw new Error(`${category}: enter an amount above zero, with at most two decimal places, or leave it empty.`);
  }
  return Number(value);
}

// One row for each category with a limit, in the order categories are always listed
export function budgetStatus(history, budgets, today = localDay(new Date())) {
  const month = today.slice(0, 7);
  const spent = new Map(
    spendingByCategory(history.filter((entry) => localDay(entry.purchasedAt).startsWith(month))).map((row) => [row.name, row.amount])
  );
  const limits = new Map(budgets.map((budget) => [budget.id, budget.amount]));
  return CATEGORIES.filter((category) => limits.has(category)).map((category) => {
    const limit = limits.get(category);
    const amount = spent.get(category) ?? 0;
    return { category, limit, spent: amount, left: (Math.round(limit * 100) - Math.round(amount * 100)) / 100 };
  });
}
