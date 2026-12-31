// The features that are on right now, read from what is saved on this device
import { enabledExtensions, chosenIds, isNewAccount } from "./enabled.js";
import { loadSavedList } from "../data/storage.js";
import {
  STORAGE_KEY, HISTORY_KEY, PANTRY_KEY, INCOME_KEY, BUDGETS_KEY, RECURRING_KEY, RECIPES_KEY, MEALPLAN_KEY, SETTINGS_KEY
} from "../data/keys.js";

// The lists used to tell what an account already uses. Always the real ones, so a walkthrough's practice copy
// cannot make the account look new or turn its features off.
export const currentData = () => ({
  items: loadSavedList(STORAGE_KEY),
  history: loadSavedList(HISTORY_KEY),
  pantry: loadSavedList(PANTRY_KEY),
  income: loadSavedList(INCOME_KEY),
  budgets: loadSavedList(BUDGETS_KEY),
  recurring: loadSavedList(RECURRING_KEY),
  recipes: loadSavedList(RECIPES_KEY),
  mealplan: loadSavedList(MEALPLAN_KEY)
});

export function currentState() {
  const settings = loadSavedList(SETTINGS_KEY);
  const data = currentData();
  return {
    enabled: enabledExtensions(settings, data),
    chosen: chosenIds(settings) !== null,
    newAccount: isNewAccount(settings, data)
  };
}

export const currentExtensions = () => currentState().enabled;
