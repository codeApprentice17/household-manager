// Says when the app did something by itself that a person would not assume. Recurring entries have no undo: each is
// real, the plan has moved on past it, and a single one can be deleted where it is listed.
import { addDueCharges, addDueIncome } from "../data/recurring.js";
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
