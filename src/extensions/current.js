// The features that are on right now, read from what is saved on this device
import { enabledExtensions, chosenIds, isNewAccount } from "./enabled.js";
import { loadSaved } from "../data/storage.js";
import {
  STORAGE_KEY, HISTORY_KEY, PANTRY_KEY, INCOME_KEY, BUDGETS_KEY, RECURRING_KEY, RECIPES_KEY, MEALPLAN_KEY, SETTINGS_KEY
} from "../data/keys.js";

// The lists used to tell what an account already uses. The saved ones, since practice data says nothing about that.
export const currentData = () => ({
  items: loadSaved(STORAGE_KEY),
  history: loadSaved(HISTORY_KEY),
  pantry: loadSaved(PANTRY_KEY),
  income: loadSaved(INCOME_KEY),
  budgets: loadSaved(BUDGETS_KEY),
  recurring: loadSaved(RECURRING_KEY),
  recipes: loadSaved(RECIPES_KEY),
  mealplan: loadSaved(MEALPLAN_KEY)
});

export function currentState() {
  const settings = loadSaved(SETTINGS_KEY);
  const data = currentData();
  return {
    enabled: enabledExtensions(settings, data),
    chosen: chosenIds(settings) !== null,
    newAccount: isNewAccount(settings, data)
  };
}

export const currentExtensions = () => currentState().enabled;
