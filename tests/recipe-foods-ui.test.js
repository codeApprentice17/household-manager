import test from "node:test";
import assert from "node:assert/strict";
import { loadApp, findButton, click } from "./helpers.js";

const FOODS = "shopping-list-foods";
const LINKS = "shopping-list-foodlinks";
const stored = (app, key) => JSON.parse(app.window.localStorage.getItem(key) ?? "[]");
const submit = (app) => app.document.querySelector("#recipe-form").dispatchEvent(new app.window.Event("submit", { cancelable: true }));
const change = (app, node, value) => {
  node.value = value;
  node.dispatchEvent(new app.window.Event("input", { bubbles: true }));
  node.dispatchEvent(new app.window.Event("change", { bubbles: true }));
};

const oats = { id: "oats", name: "Oats", basis: { amount: 100, unit: "g" }, nutrients: { calories: 380, protein: 13 }, conversions: { cup: 90 } };
const recipe = { id: "r1", name: "Porridge", servings: 2, ingredients: [{ quantity: "2", unit: "cup", name: "rolled oats" }, { quantity: "1", unit: "pinch", name: "salt" }], steps: [] };
const withFoods = (extra = {}) => ({ [FOODS]: JSON.stringify([oats]), "shopping-list-recipes": JSON.stringify([recipe]), ...extra });

test("an ingredient's name box suggests foods, and picking one links it and uses its name", async () => {
  const app = await loadApp({ page: "recipes", storage: withFoods() });
  click(findButton(app.document, "Open Porridge"));
  click(findButton(app.document, "Edit Porridge"));
  const [first] = app.document.querySelectorAll(".recipe-ingredient");
  const name = first.querySelector('[data-part="name"]');
  assert.equal(first.querySelector("select[data-food]"), null, "there is no second box for the food");
  change(app, name, "rolled oats");
  const option = first.querySelector(".suggestions li");
  assert.equal(option.textContent, "Oats");
  click(option);
  assert.equal(name.value, "Oats");
  assert.match(first.querySelector(".food-status").textContent, /Food: Oats/);
  submit(app);
  const [link] = stored(app, LINKS).filter(({ index }) => index === 0);
  assert.deepEqual(link, { id: "recipe-r1-0", kind: "recipe", recipeId: "r1", index: 0, foodId: "oats" });
  assert.equal(stored(app, "shopping-list-recipes")[0].ingredients[0].name, "Oats");
});

test("a linked recipe shows nutrition worked out from its ingredients, and says what was not counted", async () => {
  const links = [{ id: "recipe-r1-0", kind: "recipe", recipeId: "r1", index: 0, foodId: "oats" }];
  const app = await loadApp({ page: "recipes", storage: withFoods({ [LINKS]: JSON.stringify(links) }) });
  click(findButton(app.document, "Open Porridge"));
  const text = app.document.querySelector("#recipe-view").textContent;
  assert.match(text, /Nutrition per serving/);
  assert.match(text, /Estimated from 1 of 2 ingredients/);
  assert.match(text, /Calories: 342 kcal/);
  assert.match(text, /pinch salt: not counted, no food chosen/);
});

test("with every ingredient counted it says so, and typed nutrition is kept underneath", async () => {
  const salt = { id: "salt", name: "Salt", basis: { amount: 100, unit: "g" }, nutrients: { sodium: 38000 }, conversions: { pinch: 0.4 } };
  const links = [0, 1].map((index) => ({ id: `recipe-r1-${index}`, kind: "recipe", recipeId: "r1", index, foodId: index ? "salt" : "oats" }));
  const typed = { ...recipe, nutrition: { calories: 999 } };
  const app = await loadApp({ page: "recipes", storage: { [FOODS]: JSON.stringify([oats, salt]), [LINKS]: JSON.stringify(links), "shopping-list-recipes": JSON.stringify([typed]) } });
  click(findButton(app.document, "Open Porridge"));
  const view = app.document.querySelector("#recipe-view");
  assert.match(view.textContent, /Worked out from the ingredients/);
  assert.doesNotMatch(view.textContent, /Not counted/);
  assert.match(view.querySelector("details").textContent, /Calories: 999 kcal/);
});

test("a recipe with no links still shows what was typed", async () => {
  const typed = { ...recipe, nutrition: { calories: 250 } };
  const app = await loadApp({ page: "recipes", storage: { [FOODS]: JSON.stringify([oats]), "shopping-list-recipes": JSON.stringify([typed]) } });
  click(findButton(app.document, "Open Porridge"));
  assert.match(app.document.querySelector("#recipe-view").textContent, /Nutrition per serving.*Calories: 250 kcal/s);
  assert.doesNotMatch(app.document.querySelector("#recipe-view").textContent, /Estimated/);
});

test("a food can be made from an ingredient, with how much one unit weighs, and is linked at once", async () => {
  const app = await loadApp({ page: "recipes", storage: { "shopping-list-recipes": JSON.stringify([{ ...recipe, ingredients: [{ quantity: "2", unit: "whole", name: "Egg" }] }]) } });
  click(findButton(app.document, "Open Porridge"));
  click(findButton(app.document, "Edit Porridge"));
  const row = app.document.querySelector(".recipe-ingredient");
  click(row.querySelector(".food-actions button:not([hidden])"));
  const panel = row.querySelector(".food-editor");
  assert.equal(panel.hidden, false);
  assert.equal(panel.querySelector("input").value, "Egg");
  const [calories] = panel.querySelectorAll(".nutrition-fields input");
  calories.value = "140";
  const weight = [...panel.querySelectorAll("label")].find((label) => /1 whole weighs/.test(label.textContent)).querySelector("input");
  assert.equal(weight.closest("label").hidden, false);
  weight.value = "50";
  click(findButton(panel, "Save food"));

  const [food] = stored(app, FOODS);
  assert.deepEqual([food.name, food.nutrients, food.conversions], ["Egg", { calories: 140 }, { whole: 50 }]);
  assert.match(row.querySelector(".food-status").textContent, /Food: Egg/);
  submit(app);
  assert.equal(stored(app, LINKS)[0].foodId, food.id);
  assert.match(app.document.querySelector("#recipe-view").textContent, /Calories: 70 kcal/);
});

test("Enter in the food editor does not save the recipe, and a food with no name is refused", async () => {
  const app = await loadApp({ page: "recipes", storage: { "shopping-list-recipes": JSON.stringify([recipe]) } });
  click(findButton(app.document, "Open Porridge"));
  click(findButton(app.document, "Edit Porridge"));
  const row = app.document.querySelector(".recipe-ingredient");
  click(row.querySelector(".food-actions button:not([hidden])"));
  const name = row.querySelector(".food-editor input");
  name.value = "";
  name.dispatchEvent(new app.window.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
  assert.match(row.querySelector(".food-editor [role=alert]").textContent, /needs a name/);
  assert.equal(app.document.querySelector("#recipe-form").hidden, false);
});

test("deleting a recipe removes its links, and an unlinked edit writes none", async () => {
  const links = [{ id: "recipe-r1-0", kind: "recipe", recipeId: "r1", index: 0, foodId: "oats" }, { id: "recipe-r2-0", kind: "recipe", recipeId: "r2", index: 0, foodId: "oats" }];
  const app = await loadApp({ page: "recipes", storage: withFoods({ [LINKS]: JSON.stringify(links) }) });
  click(findButton(app.document, "Open Porridge"));
  click(findButton(app.document, "Delete Porridge"));
  assert.deepEqual(stored(app, LINKS).map((link) => link.id), ["recipe-r2-0"]);
});

test("a removed ingredient takes its link with it and later ones keep theirs", async () => {
  const links = [0, 1].map((index) => ({ id: `recipe-r1-${index}`, kind: "recipe", recipeId: "r1", index, foodId: "oats" }));
  const app = await loadApp({ page: "recipes", storage: withFoods({ [LINKS]: JSON.stringify(links) }) });
  click(findButton(app.document, "Open Porridge"));
  click(findButton(app.document, "Edit Porridge"));
  click(findButton(app.document, "Remove ingredient 1"));
  submit(app);
  assert.deepEqual(stored(app, LINKS).map((link) => link.id), ["recipe-r1-0"]);
});

test("typing changes the suggestions, and says when a name will be a new food", async () => {
  const app = await loadApp({ page: "recipes", storage: withFoods() });
  click(findButton(app.document, "+ Add recipe"));
  const row = app.document.querySelector(".recipe-ingredient");
  const name = row.querySelector('[data-part="name"]');
  assert.equal(row.querySelector(".food-status").textContent, "");
  change(app, name, "porridge oats");
  assert.equal(row.querySelector(".suggestions li").textContent, "Oats");
  assert.match(row.querySelector(".food-status").textContent, /Choose from the list/);
  change(app, name, "flour");
  assert.deepEqual([...row.querySelectorAll(".suggestions li")].map(({ textContent }) => textContent), ['Create "flour"']);
  change(app, name, "OATS");
  click(row.querySelector(".suggestions li"));
  assert.match(row.querySelector(".food-status").textContent, /Food: Oats/);
});
