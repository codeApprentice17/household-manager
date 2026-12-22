// The features that are on right now, read from what is saved on this device
import { enabledExtensions, chosenIds, isNewAccount } from "./enabled.js";
import { loadList } from "../data/storage.js";
import {
  STORAGE_KEY, HISTORY_KEY, PANTRY_KEY, INCOME_KEY, BUDGETS_KEY, RECURRING_KEY, RECIPES_KEY, MEALPLAN_KEY, SETTINGS_KEY
} from "../data/keys.js";

// The lists used to tell what an account already uses
export const currentData = () => ({
  items: loadList(STORAGE_KEY),
  history: loadList(HISTORY_KEY),
  pantry: loadList(PANTRY_KEY),
  income: loadList(INCOME_KEY),
  budgets: loadList(BUDGETS_KEY),
  recurring: loadList(RECURRING_KEY),
  recipes: loadList(RECIPES_KEY),
  mealplan: loadList(MEALPLAN_KEY)
});

export function currentState() {
  const settings = loadList(SETTINGS_KEY);
  const data = currentData();
  return {
    enabled: enabledExtensions(settings, data),
    chosen: chosenIds(settings) !== null,
    newAccount: isNewAccount(settings, data)
  };
}

export const currentExtensions = () => currentState().enabled;
