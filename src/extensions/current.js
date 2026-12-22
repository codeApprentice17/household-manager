// The extensions that are on right now, read from what is saved on this device
import { enabledExtensions } from "./enabled.js";
import { loadList } from "../data/storage.js";
import { HISTORY_KEY, INCOME_KEY, BUDGETS_KEY, RECURRING_KEY, RECIPES_KEY, MEALPLAN_KEY, SETTINGS_KEY } from "../data/keys.js";

export const currentExtensions = () =>
  enabledExtensions(loadList(SETTINGS_KEY), {
    history: loadList(HISTORY_KEY),
    income: loadList(INCOME_KEY),
    budgets: loadList(BUDGETS_KEY),
    recurring: loadList(RECURRING_KEY),
    recipes: loadList(RECIPES_KEY),
    mealplan: loadList(MEALPLAN_KEY)
  });
