// Which food each recipe ingredient is, and what that makes a recipe's nutrition. Links live in their own list
// (foodlinks), so the recipe and its ingredients stay exactly as older copies of the app and shared links expect.
import { quantityValue, formatIngredient } from "./recipes.js";
import { nutrientsFor, wholeMeans, NUTRIENT_KEYS } from "./foods.js";

export const ingredientLinkId = (recipeId, index) => `recipe-${recipeId}-${index}`;

// The food id chosen for each of a recipe's ingredients, by position: undefined where none was
export function ingredientFoodIds(recipe, links) {
  const byId = new Map(links.map((link) => [link.id, link.foodId]));
  return (recipe.ingredients ?? []).map((_, index) => byId.get(ingredientLinkId(recipe.id, index)));
}

// The links with this recipe's replaced by `foodIds` (one per ingredient, "" or undefined for none)
export function withIngredientLinks(links, recipeId, foodIds) {
  const prefix = `recipe-${recipeId}-`;
  const kept = links.filter((link) => !(link.kind === "recipe" && link.recipeId === recipeId) && !link.id.startsWith(prefix));
  const added = foodIds.flatMap((foodId, index) =>
    foodId ? [{ id: ingredientLinkId(recipeId, index), kind: "recipe", recipeId, index, foodId }] : []
  );
  return [...kept, ...added];
}

const round = (value) => Math.round(value * 10) / 10;

// What a recipe's linked ingredients add up to. `counted` of `total` ingredients went into it, and every one
// that did not is named with the reason, so a partial total is never passed off as the whole.
// `perServing` is for the whole recipe when it lists no servings, and `servings` says which. `assumed` names where one
// "whole" was taken from the food's serving.
export function recipeNutrition(recipe, links, foods) {
  const ingredients = recipe.ingredients ?? [];
  const foodIds = ingredientFoodIds(recipe, links);
  const byId = new Map(foods.map((food) => [food.id, food]));
  const totals = {};
  const skipped = [];
  const assumed = [];
  let counted = 0;
  ingredients.forEach((ingredient, index) => {
    const name = formatIngredient(ingredient);
    const food = byId.get(foodIds[index]);
    if (!food) {
      skipped.push({ name, reason: foodIds[index] ? "its food is missing" : "no food chosen" });
      return;
    }
    if (!food.nutrients && !food.portion) {
      skipped.push({ name, reason: "its food has no nutrition" });
      return;
    }
    const amount = quantityValue(ingredient.quantity ?? "");
    if (amount === null) {
      skipped.push({ name, reason: "no amount" });
      return;
    }
    const nutrients = nutrientsFor(food, amount, ingredient.unit || "whole");
    if (!nutrients) {
      const holds = food.nutrients ? "" : food.portion.label ?? "one serving";
      skipped.push({ name, reason: holds ? `its food only says what ${holds} holds, so count it in whole` : `no way to convert ${ingredient.unit || "whole"} to ${food.basis.unit}` });
      return;
    }
    const means = (ingredient.unit || "whole") === "whole" ? wholeMeans(food) : null;
    if (means) {
      assumed.push(`${food.name}: 1 whole counted as ${means}`);
    }
    counted += 1;
    for (const [key, value] of Object.entries(nutrients)) {
      totals[key] = (totals[key] ?? 0) + value;
    }
  });
  const servings = recipe.servings ?? 1;
  const perServing = Object.fromEntries(NUTRIENT_KEYS.filter((key) => key in totals).map((key) => [key, round(totals[key] / servings)]));
  return {
    perServing: counted > 0 ? perServing : null,
    servings: recipe.servings ?? null,
    counted,
    total: ingredients.length,
    complete: ingredients.length > 0 && counted === ingredients.length,
    skipped,
    // Said out loud, since nobody typed how much one whole is
    assumed: [...new Set(assumed)]
  };
}

// What one helping of a recipe holds, for logging, or null when nothing is known. A total that covers every ingredient
// comes first, then what the person typed in, and only then a partial total, which says how much it covers.
export function recipeServing(recipe, links, foods) {
  const found = recipeNutrition(recipe, links, foods);
  const whole = found.servings ? {} : { label: "whole recipe" };
  if (found.complete && found.perServing) {
    return { ...whole, per: found.perServing };
  }
  if (recipe.nutrition) {
    return { per: recipe.nutrition };
  }
  return found.perServing ? { ...whole, per: found.perServing, coverage: { counted: found.counted, total: found.total } } : null;
}
