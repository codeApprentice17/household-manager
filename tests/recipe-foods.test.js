import test from "node:test";
import assert from "node:assert/strict";
import { recipeNutrition, withIngredientLinks, ingredientFoodIds, ingredientLinkId } from "../src/data/recipe-foods.js";

const oats = { id: "oats", name: "Oats", basis: { amount: 100, unit: "g" }, nutrients: { calories: 380, protein: 13 }, conversions: { cup: 90 } };
const egg = { id: "egg", name: "Egg", basis: { amount: 100, unit: "g" }, nutrients: { calories: 140, protein: 12 }, conversions: { whole: 50 } };
const plain = { id: "salt", name: "Salt", basis: { amount: 100, unit: "g" } };
const foods = [oats, egg, plain];
const recipe = (ingredients, extra = {}) => ({ id: "r1", name: "Porridge", ingredients, ...extra });
const link = (index, foodId) => ({ id: ingredientLinkId("r1", index), kind: "recipe", recipeId: "r1", index, foodId });

test("linked ingredients add up, per serving, and the recipe says it is complete", () => {
  const result = recipeNutrition(recipe([{ quantity: "2", unit: "cup", name: "oats" }, { quantity: "2", unit: "whole", name: "eggs" }], { servings: 2 }), [link(0, "oats"), link(1, "egg")], foods);
  // 2 cups of oats is 180 g (684 kcal, 23.4 g protein) and 2 eggs 100 g (140 kcal, 12 g), shared between 2
  assert.deepEqual(result.perServing, { calories: 412, protein: 17.7 });
  assert.equal(result.counted, 2);
  assert.equal(result.complete, true);
  assert.deepEqual(result.skipped, []);
});

test("an ingredient that cannot be counted is named with the reason, and the total is marked partial", () => {
  const result = recipeNutrition(
    recipe([
      { quantity: "100", unit: "g", name: "oats" },
      { quantity: "1", unit: "tbsp", name: "honey" },
      { quantity: "1", unit: "pinch", name: "salt" },
      { quantity: "", unit: "", name: "water" },
      { quantity: "1", unit: "clove", name: "garlic" },
      { quantity: "", unit: "", name: "pepper" }
    ]),
    [link(0, "oats"), link(2, "salt"), link(3, "oats"), link(4, "oats"), link(5, "gone")],
    foods
  );
  assert.equal(result.counted, 1);
  assert.equal(result.total, 6);
  assert.equal(result.complete, false);
  assert.deepEqual(result.skipped.map((each) => each.reason), [
    "no food chosen", "its food has no nutrition", "no amount", "no way to convert clove to g", "its food is missing"
  ]);
  assert.equal(result.perServing.calories, 380);
  assert.equal(result.servings, null);
});

test("nothing linked gives no numbers at all", () => {
  const result = recipeNutrition(recipe([{ quantity: "1", unit: "cup", name: "oats" }]), [], foods);
  assert.equal(result.perServing, null);
  assert.equal(result.counted, 0);
  assert.equal(recipeNutrition(recipe([]), [], foods).complete, false);
});

test("links are replaced as a set for one recipe and leave others alone", () => {
  const other = { id: "recipe-r2-0", kind: "recipe", recipeId: "r2", index: 0, foodId: "egg" };
  const links = withIngredientLinks([link(0, "oats"), link(1, "egg"), other], "r1", ["", "oats"]);
  assert.deepEqual(links.map((each) => each.id).sort(), ["recipe-r1-1", "recipe-r2-0"]);
  assert.deepEqual(ingredientFoodIds(recipe([{ name: "a" }, { name: "b" }]), links), [undefined, "oats"]);
  assert.deepEqual(withIngredientLinks(links, "r1", []).map((each) => each.id), ["recipe-r2-0"]);
});
