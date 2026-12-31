// Says when the app did something by itself that a person would not assume. Recurring entries have no undo: each is
// real, the plan has moved on past it, and a single one can be deleted where it is listed.
import { addDueCharges, addDueIncome, backlog } from "../data/recurring.js";
import { formatDay, formatPrice } from "../data/format.js";
import { currentExtensions } from "../extensions/current.js";
import { showToast } from "./toast.js";

const count = (amount, one, many) => `${amount} ${amount === 1 ? one : many}`;

export function addDueIncomeAndSay() {
  const added = addDueIncome();
  // With Budget off they still arrive, and there is nowhere yet to go and see them
  if (added > 0 && currentExtensions().has("budget")) {
    showToast(`Added ${count(added, "repeating payment", "repeating payments")} to your income.`);
  }
}

export function addDueChargesAndSay() {
  const added = addDueCharges();
  if (added > 0 && currentExtensions().has("budget")) {
    showToast(`Added ${count(added, "recurring charge", "recurring charges")} to your purchases.`);
  }
}

// Asks before a plan with a date in the past fills in everything since then. Returns whether to go ahead.
export function agreeToBacklog(plan, known, { amount, one, many, where }) {
  const found = backlog(plan, known);
  if (!found) {
    return true;
  }
  const days = found.count === 1 ? `dated ${formatDay(found.first)}` : `from ${formatDay(found.first)} to ${formatDay(found.last)}`;
  const total = formatPrice((Math.round(amount * 100) * found.count) / 100);
  const rest = found.more ? " Later ones up to today will be added after that." : "";
  return window.confirm(`This adds ${count(found.count, one, many)} to your ${where}, ${days}, ${total} in total.${rest} Go ahead?`);
}
