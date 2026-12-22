import test from "node:test";
import assert from "node:assert/strict";
import { loadApp, findButton, click } from "./helpers.js";
import { localDay } from "../src/data/shopping-list.js";

const FOODS = "shopping-list-foods";
const LINKS = "shopping-list-foodlinks";
const stored = (app, key) => JSON.parse(app.window.localStorage.getItem(key) ?? "[]");

const oats = { id: "oats", name: "Oats", basis: { amount: 100, unit: "g" }, package: { amount: 500, unit: "g" }, conversions: { cup: 90 } };
const eggs = { id: "eggs", name: "Eggs", basis: { amount: 100, unit: "g" }, conversions: { whole: 50 } };
const recipe = {
  id: "r1", name: "Porridge", servings: 2, steps: [],
  ingredients: [{ quantity: "10", unit: "cup", name: "rolled oats" }, { quantity: "2", unit: "whole", name: "eggs" }, { quantity: "1", unit: "tbsp", name: "honey" }]
};
const link = (index, foodId) => ({ id: `recipe-r1-${index}`, kind: "recipe", recipeId: "r1", index, foodId });
const pantry = [{ id: "item-oats", name: "Oats", quantity: 1 }, { id: "item-eggs", name: "Eggs", quantity: 1 }];
const pantryLinks = [{ id: "pantry-item-oats", kind: "pantry", itemId: "item-oats", foodId: "oats" }, { id: "pantry-item-eggs", kind: "pantry", itemId: "item-eggs", foodId: "eggs" }];
const storage = (extra = {}) => ({
  [FOODS]: JSON.stringify([oats, eggs]),
  [LINKS]: JSON.stringify([link(0, "oats"), link(1, "eggs"), ...pantryLinks]),
  "shopping-list-recipes": JSON.stringify([recipe]),
  "shopping-list-pantry": JSON.stringify(pantry),
  ...extra
});

test("the recipe page says how much is short, what cannot be told, and adds whole packages", async () => {
  const app = await loadApp({ page: "recipes", storage: storage() });
  click(findButton(app.document, "Open Porridge"));
  const notes = [...app.document.querySelectorAll(".recipe-ingredients small")].map((note) => note.textContent);
  // 10 cups of oats is 900 g against one 500 g bag; the eggs' pantry item has no package size; honey has no food
  assert.deepEqual(notes, ["Have some, short by 400 g", "Cannot tell: the pantry item has no package size", "Not in pantry"]);
  assert.match(app.document.querySelector(".pantry-check").textContent, /Could not tell for 1: eggs/);

  click(findButton(app.document, "Add missing to shopping list"));
  const list = stored(app, "shopping-list-items");
  assert.deepEqual(list.map((item) => [item.name, item.quantity]), [["honey", 1], ["Oats", 1]]);
  assert.match(app.document.querySelector(".recipe-added").textContent, /honey, Oats/);
});

test("enough of everything measurable is a probable yes, not a firm one", async () => {
  const small = { ...recipe, ingredients: [{ quantity: "2", unit: "cup", name: "rolled oats" }, { quantity: "2", unit: "whole", name: "eggs" }] };
  const app = await loadApp({ page: "recipes", storage: storage({ "shopping-list-recipes": JSON.stringify([small]) }) });
  assert.match(app.document.querySelector("#recipe-list").textContent, /Probably/);
  click(findButton(app.document, "Open Porridge"));
  assert.match(app.document.querySelector(".pantry-check").textContent, /Everything that could be checked is in your pantry/);
});

test("the meal plan adds up recipes and meals, and buys whole packages", async () => {
  const today = localDay(new Date());
  const meals = [{ id: "m1", date: today, name: "Porridge", recipeId: "r1" }, { id: "m2", date: today, name: "Porridge", recipeId: "r1" }];
  const app = await loadApp({ page: "mealplan", storage: storage({ "shopping-list-mealplan": JSON.stringify(meals) }) });
  click(app.document.querySelector("#meal-shop"));
  const labels = [...app.document.querySelectorAll("#meal-needs li")].map((row) => row.textContent);
  // two meals need 1800 g of oats; one 500 g bag is in the house, so 1300 g short: 3 bags
  assert.equal(labels.some((text) => /Oats.*3 to buy.*short by 1300 g, 3 packages/.test(text)), true);
  assert.match(app.document.querySelector("#meal-unmeasured").textContent, /2 eggs \(Porridge\): the pantry item has no package size/);

  app.document.querySelector("#meal-shop-form").dispatchEvent(new app.window.Event("submit", { cancelable: true }));
  const oatsItem = stored(app, "shopping-list-items").find((item) => item.name === "Oats");
  assert.equal(oatsItem.quantity, 3);
  assert.match(app.document.querySelector("#meal-status").textContent, /Oats \(3\)/);
});

test("without foods, the recipe page and meal plan judge by name as before", async () => {
  const plain = { id: "r2", name: "Toast", steps: [], ingredients: [{ quantity: "2", unit: "slice", name: "bread" }] };
  const app = await loadApp({ page: "recipes", storage: { "shopping-list-recipes": JSON.stringify([plain]) } });
  click(findButton(app.document, "Open Toast"));
  assert.match(app.document.querySelector(".pantry-check").textContent, /Missing 1 of 1 from your pantry: bread/);
  click(findButton(app.document, "Add missing to shopping list"));
  assert.deepEqual(stored(app, "shopping-list-items").map((item) => [item.name, item.quantity]), [["bread", 1]]);
});
