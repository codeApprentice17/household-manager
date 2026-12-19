// What is planned to be eaten on each day. A meal is either a saved recipe or a few words such as
// "Leftovers". A recipe's name is saved with the meal, so it still reads if the recipe is deleted.
import { dayToDate } from "./format.js";
import { localDay, itemsToBuy } from "./shopping-list.js";
import { checkPantry, shoppingName } from "./recipes.js";

// The seven days, Monday first, of the week that is "offset" weeks from today's
export function weekDays(today, offset = 0) {
  const monday = dayToDate(today);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7) + offset * 7);
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(monday);
    day.setDate(monday.getDate() + index);
    return localDay(day);
  });
}

export function createMeal(date, { recipe, text = "" }, id = crypto.randomUUID()) {
  if (text.trim()) {
    return { id, date, name: text.trim() };
  }
  if (!recipe) {
    throw new Error("Choose a recipe or type a meal.");
  }
  return { id, date, name: recipe.name, recipeId: recipe.id };
}

// What the recipes planned on these days need that the pantry does not have: each name once, with the
// recipes wanting it and whether it is already on the shopping list
export function shoppingNeeds(meals, days, recipes, pantryNames, list) {
  const wanted = new Set(days);
  const byId = new Map(recipes.map((recipe) => [recipe.id, recipe]));
  const needs = new Map();
  for (const meal of meals.filter((meal) => wanted.has(meal.date))) {
    const recipe = byId.get(meal.recipeId);
    if (!recipe) {
      continue;
    }
    for (const { name, found } of checkPantry(recipe.ingredients ?? [], pantryNames)) {
      if (found) {
        continue;
      }
      const shown = shoppingName(name);
      const key = shown.toLowerCase();
      const need = needs.get(key) ?? { name: shown, recipes: new Set(), listed: itemsToBuy([shown], list, []).length === 0 };
      need.recipes.add(recipe.name);
      needs.set(key, need);
    }
  }
  return [...needs.values()].map((need) => ({ ...need, recipes: [...need.recipes] })).sort((a, b) => a.name.localeCompare(b.name));
}
