// What is planned to be eaten on each day. A meal is either a saved recipe or a few words such as
// "Leftovers". A recipe's name is saved with the meal, so it still reads if the recipe is deleted.
import { dayToDate } from "./format.js";
import { localDay } from "./shopping-list.js";
import { checkPantry } from "./recipes.js";
import { availability, needsFromAvailability } from "./availability.js";
import { recipeServing } from "./recipe-foods.js";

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

// What the recipes planned on these days need, compared with what is in the house. A recipe planned twice
// needs twice as much. `context` is { links, foods, pantry } for ingredients linked to foods; without it every
// ingredient is judged by its name alone.
export function plannedAvailability(meals, days, recipes, context = {}) {
  const wanted = new Set(days);
  const byId = new Map(recipes.map((recipe) => [recipe.id, recipe]));
  const entries = meals
    .filter((meal) => wanted.has(meal.date) && byId.has(meal.recipeId))
    .map((meal) => ({ recipe: byId.get(meal.recipeId), times: 1 }));
  return availability(entries, { links: [], foods: [], pantry: [], ...context });
}

// What to buy for the planned recipes: each name once, with how many, the recipes wanting it, and whether it is
// already on the shopping list
export function shoppingNeeds(meals, days, recipes, pantryNames, list, context) {
  const found = (name) => checkPantry([{ name }], pantryNames)[0].found;
  return needsFromAvailability(plannedAvailability(meals, days, recipes, context), found, list);
}

// What a day's meals add up to for one person having one helping of each. `known` of `total` meals went into it:
// "Leftovers" or a recipe with no nutrition cannot be counted, and `partial` says a recipe itself was only part counted.
export function plannedNutrition(meals, recipes, links, foods) {
  const byId = new Map(recipes.map((recipe) => [recipe.id, recipe]));
  const amounts = {};
  let known = 0;
  let partial = false;
  for (const meal of meals) {
    const recipe = byId.get(meal.recipeId);
    const serving = recipe ? recipeServing(recipe, links, foods) : null;
    if (serving) {
      known += 1;
      partial ||= Boolean(serving.coverage);
      for (const [key, amount] of Object.entries(serving.per)) {
        amounts[key] = Math.round(((amounts[key] ?? 0) + amount) * 10) / 10;
      }
    }
  }
  return { amounts, known, total: meals.length, partial };
}
