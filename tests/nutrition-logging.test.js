import test from "node:test";
import assert from "node:assert/strict";
import { loadApp, findButton, click } from "./helpers.js";
import { makeFood } from "../src/data/foods.js";
import { plannedNutrition } from "../src/data/mealplan.js";
import { itemServing } from "../src/data/nutrition.js";
import { recipeServing } from "../src/data/recipe-foods.js";
import { localDay } from "../src/data/shopping-list.js";

const LOG = "shopping-list-foodlog";
const FOODS = "shopping-list-foods";
const LINKS = "shopping-list-foodlinks";
const RECIPES = "shopping-list-recipes";
const MEALS = "shopping-list-mealplan";
const PANTRY = "shopping-list-pantry";
const SETTINGS = "shopping-list-settings";

const list = (app, key) => JSON.parse(app.window.localStorage.getItem(key) ?? "[]");
const seed = (lists) => Object.fromEntries(Object.entries(lists).map(([key, value]) => [key, JSON.stringify(value)]));
const $ = (app, selector) => app.document.querySelector(selector);
const off = { [SETTINGS]: [{ id: "extensions", enabled: ["list", "pantry", "recipes", "mealplan"] }] };

const oats = makeFood({ id: "oats", name: "Oats", nutrients: { calories: 400, protein: 10, sugar: 1 } });
const milk = makeFood({ id: "milk", name: "Milk", basis: { unit: "ml" }, nutrients: { calories: 60 } });
const link = (recipeId, index, foodId) => ({ id: `recipe-${recipeId}-${index}`, kind: "recipe", recipeId, index, foodId });
const porridge = { id: "r", name: "Porridge", servings: 2, ingredients: [{ quantity: "100", unit: "g", name: "oats" }, { quantity: "200", unit: "ml", name: "milk" }] };
const bothLinked = [link("r", 0, "oats"), link("r", 1, "milk")];

const openRecipe = async (lists) => loadApp({ page: "recipes", search: "?open=r", storage: seed({ [RECIPES]: [porridge], ...lists }) });

test("a helping of a recipe is its full total, then what was typed, then a part total that says so", () => {
  assert.deepEqual(recipeServing(porridge, bothLinked, [oats, milk]), { per: { calories: 260, protein: 5, sugar: 0.5 } });

  const typed = { ...porridge, nutrition: { calories: 300 } };
  assert.deepEqual(recipeServing(typed, bothLinked, [oats, milk]).per.calories, 260);
  assert.deepEqual(recipeServing(typed, [link("r", 0, "oats")], [oats, milk]), { per: { calories: 300 } });

  const part = recipeServing(porridge, [link("r", 0, "oats")], [oats, milk]);
  assert.equal(part.per.calories, 200);
  assert.deepEqual(part.coverage, { counted: 1, total: 2 });

  assert.equal(recipeServing(porridge, [], [oats]), null);
  const unsized = { ...porridge, servings: undefined };
  assert.equal(recipeServing(unsized, bothLinked, [oats, milk]).label, "whole recipe");
});

test("a recipe can be added to today, and the entry keeps its numbers after the food changes", async () => {
  const app = await openRecipe({ [FOODS]: [oats, milk], [LINKS]: bothLinked });
  assert.match($(app, "#recipe-view").textContent, /Log what you ate/);
  assert.match($(app, "#recipe-view").textContent, /Per serving: 260 kcal/);
  $(app, ".log-servings").value = "1,5";
  click(findButton(app.document, "Add Porridge to today"));
  const [entry] = list(app, LOG);
  assert.equal(entry.calories, 390);
  assert.equal(entry.recipeId, "r");
  assert.equal(entry.sugar, 0.8);
  assert.match($(app, "#recipe-view").textContent, /Added to today: 390 kcal/);
  assert.equal($(app, ".log-servings").value, "1");

  $(app, ".log-servings").value = "0";
  click(findButton(app.document, "Add Porridge to today"));
  assert.match($(app, "#recipe-view").textContent, /above 0/);
  assert.equal(list(app, LOG).length, 1);

  const today = await app.open("nutrition");
  assert.match($(today, "#today-totals").textContent, /390 \/ 2000 kcal/);
  assert.match($(today, "#food-rows").textContent, /Porridge1.5 × serving: 390 kcal/);
});

test("a part total is labelled when logged and on Today", async () => {
  const app = await openRecipe({ [FOODS]: [oats, milk], [LINKS]: [link("r", 0, "oats")] });
  assert.match($(app, "#recipe-view").textContent, /Estimated from 1 of 2 ingredients/);
  click(findButton(app.document, "Add Porridge to today"));
  assert.deepEqual(list(app, LOG)[0].coverage, { counted: 1, total: 2 });
  const today = await app.open("nutrition");
  assert.match($(today, "#food-rows").textContent, /Estimated from 1 of 2 ingredients, so the real amounts are higher/);
});

test("a recipe with nothing known, or no calories, offers no logging", async () => {
  const app = await openRecipe({});
  assert.doesNotMatch($(app, "#recipe-view").textContent, /Log what you ate/);
  const noCalories = makeFood({ id: "oats", name: "Oats", nutrients: { protein: 10 } });
  const other = await openRecipe({ [FOODS]: [noCalories], [LINKS]: [link("r", 0, "oats")] });
  assert.doesNotMatch($(other, "#recipe-view").textContent, /Log what you ate/);
});

test("with Nutrition off, computed nutrition and logging hide but what was typed stays", async () => {
  const app = await openRecipe({ ...off, [FOODS]: [oats, milk], [LINKS]: bothLinked });
  const text = $(app, "#recipe-view").textContent;
  assert.doesNotMatch(text, /Worked out from the ingredients/);
  assert.doesNotMatch(text, /Log what you ate/);

  const typed = await loadApp({ page: "recipes", search: "?open=r", storage: seed({ ...off, [RECIPES]: [{ ...porridge, nutrition: { calories: 300 } }], [FOODS]: [oats, milk], [LINKS]: bothLinked }) });
  const shown = $(typed, "#recipe-view").textContent;
  assert.match(shown, /Nutrition per serving.*Calories: 300 kcal/s);
  assert.doesNotMatch(shown, /Worked out from the ingredients/);
});

test("a pantry item's serving comes from its food, or else from what was typed on it", () => {
  const food = makeFood({ id: "f", name: "Bar", nutrients: { calories: 400 }, serving: { amount: 50, unit: "g" } });
  assert.deepEqual(itemServing({ id: "i", nutrition: { calories: 1 } }, food), { label: "50 g", per: { calories: 200 } });
  assert.deepEqual(itemServing({ id: "i", servingSize: "1 bar", nutrition: { calories: "180", fat: "", protein: 4 } }), { label: "1 bar", per: { calories: 180, protein: 4 } });
  assert.equal(itemServing({ id: "i" }), null);
  assert.equal(itemServing({ id: "i", nutrition: {} }, makeFood({ id: "n", name: "Salt" })), null);
});

const bar = { id: "item-bar", name: "bar", quantity: 3, servingSize: "1 bar", nutrition: { calories: 180 } };

async function openPantryItem(lists) {
  const app = await loadApp({ page: "pantry", storage: seed({ [PANTRY]: [bar], ...lists }) });
  click(app.document.querySelector(".pantry-open, #pantry-list li button, li[data-id] button"));
  return app;
}

test("a pantry item can be added to today, without changing how many there are", async () => {
  const app = await openPantryItem({});
  click(findButton(app.document, "Add bar to today"));
  const [entry] = list(app, LOG);
  assert.equal(entry.calories, 180);
  assert.equal(entry.serving, "1 bar");
  assert.equal(list(app, PANTRY)[0].quantity, 3);
  const off_ = await openPantryItem(off);
  assert.equal(findButton(off_.document, "Add bar to today"), null);
});

const todayMeal = () => ({ id: "m1", date: localDay(new Date()), name: "Porridge", recipeId: "r" });

test("today's planned meal can be logged once, and says so", async () => {
  const app = await loadApp({ page: "mealplan", storage: seed({ [RECIPES]: [porridge], [FOODS]: [oats, milk], [LINKS]: bothLinked, [MEALS]: [todayMeal()] }) });
  click(findButton(app.document, "Log one serving of Porridge"));
  const [entry] = list(app, LOG);
  assert.equal(entry.mealId, "m1");
  assert.equal(entry.servings, 1);
  assert.equal(entry.calories, 260);
  assert.match($(app, "#meal-status").textContent, /Logged one serving of Porridge/);
  assert.equal(findButton(app.document, "Log one serving of Porridge"), null);
  assert.match($(app, ".meal-logged").textContent, /Logged/);
});

test("only today's meals can be logged, and only with Nutrition on", async () => {
  const other = { ...todayMeal(), date: "2001-01-01" };
  const past = await loadApp({ page: "mealplan", storage: seed({ [RECIPES]: [porridge], [FOODS]: [oats, milk], [LINKS]: bothLinked, [MEALS]: [other] }) });
  assert.equal(findButton(past.document, "Log one serving of Porridge"), null);
  const hidden = await loadApp({ page: "mealplan", storage: seed({ ...off, [RECIPES]: [porridge], [FOODS]: [oats, milk], [LINKS]: bothLinked, [MEALS]: [todayMeal()] }) });
  assert.equal(findButton(hidden.document, "Log one serving of Porridge"), null);
  assert.equal($(hidden, ".meal-total"), null);
});

test("a day's plan adds up, and says what it could not count", async () => {
  const recipes = [porridge, { id: "x", name: "Mystery", ingredients: [{ quantity: "1", unit: "", name: "thing" }] }];
  const meals = [{ id: "1", recipeId: "r" }, { id: "2", recipeId: "r" }, { id: "3", recipeId: "x" }, { id: "4", name: "Leftovers" }, { id: "5", recipeId: "deleted" }];
  const result = plannedNutrition(meals, recipes, bothLinked, [oats, milk]);
  assert.deepEqual(result, { amounts: { calories: 520, protein: 10, sugar: 1 }, known: 2, total: 5, partial: false });
  assert.equal(plannedNutrition(meals.slice(0, 1), recipes, [link("r", 0, "oats")], [oats, milk]).partial, true);

  const app = await loadApp({ page: "mealplan", storage: seed({ [RECIPES]: recipes, [FOODS]: [oats, milk], [LINKS]: bothLinked, [MEALS]: [todayMeal(), { id: "m2", date: todayMeal().date, name: "Leftovers" }] }) });
  assert.match($(app, ".meal-total").textContent, /One serving of each: 260 kcal, protein 5 g \(1 of 2 meals counted\)/);
});
