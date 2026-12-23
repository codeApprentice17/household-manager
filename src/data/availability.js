// What recipes need compared with what is in the pantry, in the food's own unit (g or ml), and what to buy:
// whole packages. Nothing is guessed. An ingredient whose amount cannot be worked out is reported on its own,
// and one with no food keeps being judged by its name, as it was before foods existed.
import { quantityValue, formatIngredient, shoppingName, parseIngredient } from "./recipes.js";
import { ingredientFoodIds } from "./recipe-foods.js";
import { foodForItem } from "./food-store.js";
import { toBasis } from "./units.js";
import { basisAmount } from "./foods.js";
import { itemsToBuy } from "./shopping-list.js";

// Smaller than this much of an ingredient is rounding, not a shortfall
const TOLERANCE = 0.05;

// One package of the food, in its basis unit; null if it has no package size or it cannot be converted
export function packageAmount(food) {
  return food.package ? toBasis(food.package.amount, food.package.unit, food.basis.unit, food.conversions) : null;
}

// How much of a food is in the house: { amount } or { reason } when some of it cannot be measured.
// `pantry` is the pantry's items; an item with none left counts as nothing whatever its package.
export function onHand(food, pantry, foods, links) {
  let amount = 0;
  for (const item of pantry) {
    if (foodForItem(item.id, foods, links)?.id !== food.id || item.quantity === 0) {
      continue;
    }
    const each = packageAmount(food);
    if (each === null) {
      return { reason: "the pantry item has no package size" };
    }
    amount += item.quantity * each;
  }
  return { amount };
}

// A food that is only a name, as one made from a recipe's ingredient is at first, or holds only what a portion of no
// known weight has in it, has nothing to measure with. Its
// ingredient goes on being judged by name, and "2 eggs" does not turn into "cannot tell" just for having a food.
const onlyAName = (food, pantry, foods, links) =>
  !food.package && !food.nutrients && !food.conversions && !pantry.some((item) => foodForItem(item.id, foods, links)?.id === food.id);

// entries: [{ recipe, times }]. Returns
//   foods:    one per food the recipes need, with `need`, `onHand`, `missing`, `packages`, a verdict
//             ("have", "partial", "missing" or "unknown") and the `rows` (recipe id and ingredient position) it covers
//   cantTell: linked ingredients whose amount could not be worked out, with the reason
//   unlinked: ingredients with no food, to be judged by name
export function availability(entries, { links, foods, pantry }) {
  const byFood = new Map();
  const cantTell = [];
  const unlinked = [];
  const foodById = new Map(foods.map((food) => [food.id, food]));
  for (const { recipe, times = 1 } of entries) {
    const foodIds = ingredientFoodIds(recipe, links);
    (recipe.ingredients ?? []).forEach((saved, index) => {
      // Recipes saved long ago hold each ingredient as a line of text
      const ingredient = typeof saved === "string" ? parseIngredient(saved) : saved;
      const row = { recipeId: recipe.id, recipe: recipe.name, index, name: formatIngredient(ingredient), ingredient };
      const food = foodById.get(foodIds[index]);
      if (!food || onlyAName(food, pantry, foods, links)) {
        unlinked.push(row);
        return;
      }
      const amount = quantityValue(ingredient.quantity ?? "");
      // "Salt, to taste" has no amount to compare, so all that can be asked is whether it is in the house
      if (amount === null) {
        unlinked.push(row);
        return;
      }
      const unit = ingredient.unit || "whole";
      const basis = basisAmount(food, amount, unit);
      if (basis === null) {
        cantTell.push({ ...row, reason: `no way to convert ${unit} to ${food.basis.unit}` });
        return;
      }
      const entry = byFood.get(food.id) ?? { food, need: 0, rows: [] };
      entry.need += basis * times;
      entry.rows.push(row);
      byFood.set(food.id, entry);
    });
  }
  const result = [...byFood.values()].map((entry) => {
    const have = onHand(entry.food, pantry, foods, links);
    if (have.reason) {
      return { ...entry, verdict: "unknown", reason: have.reason };
    }
    const missing = entry.need - have.amount < TOLERANCE ? 0 : entry.need - have.amount;
    const each = packageAmount(entry.food);
    return {
      ...entry,
      onHand: have.amount,
      missing,
      // Null when the food has no package size: it is missing, but how many to buy cannot be said
      packages: missing === 0 ? 0 : each === null ? null : Math.ceil((missing - TOLERANCE) / each),
      verdict: missing === 0 ? "have" : have.amount > 0 ? "partial" : "missing"
    };
  });
  return { foods: result.sort((a, b) => a.food.name.localeCompare(b.food.name)), cantTell, unlinked };
}

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

// What to buy, one entry per shopping list name: { name, quantity, detail, recipes, listed }.
// Foods are bought in whole packages; an unlinked ingredient is one, by name, unless `found(name)` finds it in the
// pantry. `listed` says it is already on the list, which is then left as it is.
export function needsFromAvailability(result, found, list) {
  const listed = new Set(list.map((item) => item.name.trim().toLowerCase()));
  const needs = new Map();
  const add = (name, quantity, detail, recipes) => {
    const key = name.trim().toLowerCase();
    const need = needs.get(key) ?? { name, quantity, detail, recipes: new Set(), listed: listed.has(key) };
    recipes.forEach((recipe) => need.recipes.add(recipe));
    needs.set(key, need);
  };
  for (const entry of result.foods) {
    if (entry.verdict !== "partial" && entry.verdict !== "missing") {
      continue;
    }
    // Nothing says how much there is, and the name says it is in the house, which is what the recipe page shows too
    if (entry.verdict === "missing" && entry.onHand === 0 && entry.packages === null && entry.rows.every((row) => found(row.ingredient.name))) {
      continue;
    }
    const unit = entry.food.basis.unit;
    const short = `${entry.verdict === "partial" ? "short by" : "need"} ${Math.round(entry.missing)} ${unit}`;
    const detail = entry.packages === null ? `${short}; package size unknown, so one is added` : `${short}, ${plural(entry.packages, "package")}`;
    add(entry.food.name, entry.packages ?? 1, detail, entry.rows.map((row) => row.recipe));
  }
  for (const row of result.unlinked) {
    if (!found(row.ingredient.name)) {
      add(shoppingName(row.ingredient.name), 1, "", [row.recipe]);
    }
  }
  return [...needs.values()].map((need) => ({ ...need, recipes: [...need.recipes] })).sort((a, b) => a.name.localeCompare(b.name));
}

// Shopping list items for the ticked needs, at the quantities worked out; what is already listed is not added again
export function itemsForNeeds(needs, list, history) {
  const quantity = new Map(needs.map((need) => [need.name.trim().toLowerCase(), need.quantity]));
  return itemsToBuy(needs.map((need) => need.name), list, history).map((item) => ({ ...item, quantity: quantity.get(item.name.trim().toLowerCase()) ?? 1 }));
}

// Ingredients that could not be measured, for saying so: one line each, with why
export function unmeasured(result) {
  return [
    ...result.cantTell.map((row) => ({ name: row.name, recipe: row.recipe, reason: row.reason })),
    ...result.foods.filter((entry) => entry.verdict === "unknown").flatMap((entry) => entry.rows.map((row) => ({ name: row.name, recipe: row.recipe, reason: entry.reason })))
  ];
}
