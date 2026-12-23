import test from "node:test";
import assert from "node:assert/strict";
import { loadApp, findButton, click, seedItems, addItemViaForm } from "./helpers.js";
import { availability, needsFromAvailability } from "../src/data/availability.js";
import { makeFood } from "../src/data/foods.js";
import { foodFromItem, foodsForIngredients } from "../src/data/food-store.js";
import { migratePantryFoods } from "../src/data/food-migration.js";
import { encodeRecipe } from "../src/data/share.js";

const FOODS = "shopping-list-foods";
const LINKS = "shopping-list-foodlinks";
const RECIPES = "shopping-list-recipes";
const PANTRY = "shopping-list-pantry";
const LOG = "shopping-list-foodlog";

const list = (app, key) => JSON.parse(app.window.localStorage.getItem(key) ?? "[]");
const seed = (lists) => Object.fromEntries(Object.entries(lists).map(([key, value]) => [key, JSON.stringify(value)]));
const $ = (app, selector) => app.document.querySelector(selector);
const settle = () => new Promise((resolve) => setTimeout(resolve, 10));
const event = (app, node, type) => node.dispatchEvent(new app.window.Event(type, { bubbles: true, cancelable: true }));

function type(app, node, value) {
  node.value = value;
  event(app, node, "input");
}

// Adds a recipe with the ingredients named
async function addRecipe(app, names) {
  click(findButton(app.document, "+ Add recipe"));
  type(app, $(app, "#recipe-name"), "Supper");
  names.forEach((name, index) => {
    if (index > 0) {
      click($(app, "#add-ingredient"));
    }
    const row = app.document.querySelectorAll(".recipe-ingredient")[index];
    type(app, row.querySelector('[data-part="name"]'), name);
    const options = [...row.querySelectorAll(".suggestions li")];
    click(options.find((option) => option.textContent.toLowerCase() === name.toLowerCase()) ?? options.at(-1));
  });
  event(app, $(app, "#recipe-form"), "submit");
}

const oats = makeFood({ id: "oats", name: "Oats", nutrients: { calories: 380 } });

test("a recipe's new ingredients become foods on saving, without notes, and known names use the food they name", () => {
  const { ids, added } = foodsForIngredients([
    { foodId: "", name: "oats" }, { foodId: "", name: "Garlic, minced" }, { foodId: "", name: "garlic (fresh)" },
    { foodId: "oats", name: "anything" }, { foodId: "gone", name: "Salt" }, { foodId: "", name: "  " }
  ], [oats]);
  assert.deepEqual(added.map(({ name, source }) => [name, source]), [["Garlic", "Recipe"], ["Salt", "Recipe"]]);
  assert.deepEqual(ids, ["oats", added[0].id, added[0].id, "oats", added[1].id, ""]);
  assert.deepEqual(foodsForIngredients([{ name: "porridge" }], [{ ...oats, aliases: ["Porridge"] }]).ids, ["oats"]);
});

test("saving a recipe adds its new foods, links them, says so, and can be undone", async () => {
  const app = await loadApp({ page: "recipes", storage: seed({ [FOODS]: [oats] }) });
  await addRecipe(app, ["oats", "Honey"]);
  assert.deepEqual(list(app, FOODS).map(({ name }) => name), ["Oats", "Honey"]);
  const recipe = list(app, RECIPES)[0];
  const honey = list(app, FOODS)[1];
  assert.deepEqual(list(app, LINKS).map(({ foodId }) => foodId), ["oats", honey.id]);
  assert.equal(list(app, LINKS)[0].recipeId, recipe.id);

  const toast = $(app, ".toast");
  assert.equal(toast.getAttribute("role"), "status");
  assert.match(toast.textContent, /Added to your foods: Honey/);
  assert.doesNotMatch(toast.textContent, /Oats/, "a food already there is not announced");

  click(findButton(app.document, "Undo"));
  assert.deepEqual(list(app, FOODS).map(({ name }) => name), ["Oats"]);
  assert.deepEqual(list(app, LINKS).map(({ foodId }) => foodId), ["oats"]);
  assert.equal(list(app, RECIPES)[0].ingredients[1].name, "Honey", "the recipe keeps what was typed");
  assert.match($(app, ".toast").textContent, /Removed from your foods: Honey/);
  assert.equal(findButton(app.document, "Undo"), null);
});

test("a recipe that adds nothing shows nothing", async () => {
  const app = await loadApp({ page: "recipes", storage: seed({ [FOODS]: [oats] }) });
  await addRecipe(app, ["oats"]);
  assert.equal($(app, ".toast"), null);
});

test("a long list of new foods is shortened in the toast", async () => {
  const app = await loadApp({ page: "recipes" });
  await addRecipe(app, ["a", "b", "c", "d", "e"]);
  assert.match($(app, ".toast").textContent, /Added to your foods: a, b, c and 2 more/);
  assert.equal(list(app, FOODS).length, 5);
});

test("the toast goes away by itself, but not while it is being reached for", async () => {
  const app = await loadApp({ page: "recipes" });
  const { showToast } = await import("../src/ui/toast.js");
  showToast("Gone soon", { ms: 5 });
  await settle();
  assert.equal($(app, ".toast"), null);

  showToast("No button", { ms: 5 });
  event(app, $(app, ".toast"), "pointerenter");
  await settle();
  assert.equal($(app, ".toast"), null, "with nothing to reach for, it does not wait");

  showToast("Staying", { ms: 5, action: "Undo", onAction: () => {} });
  event(app, $(app, ".toast"), "pointerenter");
  await settle();
  assert.match($(app, ".toast").textContent, /Staying/);
  showToast("Next");
  assert.equal(app.document.querySelectorAll(".toast").length, 1);
});

test("changing the name after picking lets go of the food, and an untouched link stays", async () => {
  const recipe = { id: "r", name: "Porridge", ingredients: [{ quantity: "1", unit: "cup", name: "rolled oats" }, { quantity: "1", unit: "cup", name: "rolled oats" }] };
  const links = [0, 1].map((index) => ({ id: `recipe-r-${index}`, kind: "recipe", recipeId: "r", index, foodId: "oats" }));
  const app = await loadApp({ page: "recipes", storage: seed({ [FOODS]: [oats], [RECIPES]: [recipe], [LINKS]: links }) });
  click(findButton(app.document, "Open Porridge"));
  click(findButton(app.document, "Edit Porridge"));
  const [, second] = app.document.querySelectorAll(".recipe-ingredient");
  type(app, second.querySelector('[data-part="name"]'), "Barley");
  click(second.querySelector(".suggestions li:last-child"));
  event(app, $(app, "#recipe-form"), "submit");
  const barley = list(app, FOODS).find(({ name }) => name === "Barley");
  assert.deepEqual(list(app, LINKS).map(({ foodId }) => foodId), ["oats", barley.id]);
});

test("pantry items are still suggested on a recipe, and become a food only once used there", async () => {
  const app = await loadApp({ page: "recipes", storage: seed({ [PANTRY]: [{ id: "item-paprika", name: "Paprika", quantity: 1 }] }) });
  click(findButton(app.document, "+ Add recipe"));
  const name = $(app, '.recipe-ingredient [data-part="name"]');
  type(app, name, "pap");
  click($(app, ".recipe-ingredient .suggestions li"));
  assert.equal(name.value, "Paprika");
  assert.deepEqual(list(app, FOODS), []);
  type(app, $(app, "#recipe-name"), "Stew");
  event(app, $(app, "#recipe-form"), "submit");
  assert.deepEqual(list(app, FOODS).map((food) => food.name), ["Paprika"]);
});

test("keeping a shared recipe adds its foods", async () => {
  const code = await encodeRecipe({ name: "Shared", ingredients: [{ quantity: "1", unit: "cup", name: "Rice" }], steps: [] });
  const app = await loadApp({ page: "recipes", search: `#save=${code}`, storage: {} });
  // Reading the link takes as long as unpacking it does, which varies when many tests run at once
  for (let waited = 0; $(app, "#shared-save").hidden || $(app, "#shared-offer").hidden; waited += 1) {
    assert.ok(waited < 200, "the offer appears");
    await settle();
  }
  click($(app, "#shared-save"));
  assert.deepEqual(list(app, FOODS).map(({ name }) => name), ["Rice"]);
  assert.match($(app, ".toast").textContent, /Added to your foods: Rice/);
});

test("a food that is only a name leaves its ingredient judged by name", () => {
  const eggs = makeFood({ id: "e", name: "Eggs", source: "Recipe" });
  const recipe = { id: "r", name: "R", ingredients: [{ quantity: "2", unit: "whole", name: "eggs" }, { quantity: "1", unit: "cup", name: "milk" }] };
  const links = [{ id: "recipe-r-0", recipeId: "r", foodId: "e" }];
  const result = availability([{ recipe }], { links, foods: [eggs], pantry: [] });
  assert.deepEqual(result.cantTell, []);
  assert.deepEqual(result.foods, []);
  assert.deepEqual(result.unlinked.map(({ name }) => name), ["2 eggs", "1 cup milk"]);
  assert.deepEqual(needsFromAvailability(result, (name) => name === "eggs", []).map(({ name }) => name), ["milk"]);
});

test("an ingredient with no amount is judged by name, even with a food that has nutrition", () => {
  const salt = makeFood({ id: "s", name: "Salt", nutrients: { sodium: 38000 }, package: { amount: 500, unit: "g" } });
  const recipe = { id: "r", name: "R", ingredients: [{ quantity: "", unit: "", name: "salt, to taste" }] };
  const result = availability([{ recipe }], { links: [{ id: "recipe-r-0", recipeId: "r", foodId: "s" }], foods: [salt], pantry: [] });
  assert.deepEqual(result.cantTell, []);
  assert.deepEqual(result.unlinked.map(({ ingredient }) => ingredient.name), ["salt, to taste"]);
});

test("a food given nutrition with no package is not bought again when its name is in the pantry", () => {
  const milk = makeFood({ id: "m", name: "Milk", basis: { unit: "ml" }, nutrients: { calories: 60 } });
  const recipe = { id: "r", name: "R", ingredients: [{ quantity: "200", unit: "ml", name: "milk" }] };
  const result = availability([{ recipe }], { links: [{ id: "recipe-r-0", recipeId: "r", foodId: "m" }], foods: [milk], pantry: [] });
  assert.deepEqual(needsFromAvailability(result, () => true, []), []);
  assert.equal(needsFromAvailability(result, () => false, []).length, 1);
});

test("a pantry item's nutrition with no weight reaches its food", () => {
  const food = foodFromItem({ id: "item-bar", name: "Bar", servingSize: "1 bar", nutrition: { calories: 180, fat: "" } });
  assert.equal(food.nutrients, undefined);
  assert.deepEqual(food.portion, { nutrients: { calories: 180 }, label: "1 bar" });
  const weighed = foodFromItem({ id: "item-o", name: "Oats", servingSize: "40 g", nutrition: { calories: 160 } });
  assert.equal(weighed.portion, undefined);
  assert.equal(weighed.nutrients.calories, 400);
  assert.equal(foodFromItem({ id: "item-b", name: "B", brand: "Acme" }).portion, undefined);
});

function pantryForm(app, name, nutrition = {}) {
  click($(app, "#pantry-add") ?? findButton(app.document, "+ Add item"));
  $(app, "#pantry-name").value = name;
  const [calories] = app.document.querySelectorAll("#pantry-nutrition-fields input");
  calories.value = nutrition.calories ?? "";
  event(app, $(app, "#pantry-form"), "submit");
}

test("saving a pantry item with details adds a food with an undo, and the sync does not bring it back", async () => {
  const app = await loadApp({ page: "pantry" });
  pantryForm(app, "Bar", { calories: "180" });
  const [food] = list(app, FOODS);
  assert.equal(food.portion.nutrients.calories, 180);
  assert.match($(app, ".toast").textContent, /Added to your foods: Bar/);
  const [record] = list(app, PANTRY);

  click(findButton(app.document, "Undo"));
  assert.deepEqual(list(app, FOODS), []);
  assert.deepEqual(list(app, LINKS).map(({ id, declined }) => [id, declined]), [[`pantry-${record.id}`, true]]);
  assert.equal(list(app, PANTRY)[0].name, "Bar");
  migratePantryFoods();
  assert.deepEqual(list(app, FOODS), [], "the next sync leaves it out");
});

test("a name alone in the pantry or on the list adds no food", async () => {
  const pantry = await loadApp({ page: "pantry" });
  pantryForm(pantry, "Paper towels");
  assert.deepEqual(list(pantry, FOODS), []);
  assert.equal($(pantry, ".toast"), null);
  const shopping = await loadApp();
  addItemViaForm(shopping.document, "Paper towels");
  assert.deepEqual(list(shopping, FOODS), []);
});

test("the sync gives an older linked food the nutrition its pantry item holds, and leaves others alone", async () => {
  const empty = makeFood({ id: "pantry-item-bar", name: "Bar" });
  const own = makeFood({ id: "pantry-item-mine", name: "Mine", nutrients: { calories: 5 } });
  const records = [
    { id: "item-bar", name: "Bar", quantity: 1, servingSize: "1 bar", nutrition: { calories: 180 } },
    { id: "item-mine", name: "Mine", quantity: 1, servingSize: "1 bar", nutrition: { calories: 999 } }
  ];
  const links = records.map(({ id }) => ({ id: `pantry-${id}`, kind: "pantry", itemId: id, foodId: `pantry-${id}` }));
  const app = await loadApp({ page: "pantry", storage: seed({ [PANTRY]: records, [FOODS]: [empty, own], [LINKS]: links }) });
  migratePantryFoods();
  const foods = list(app, FOODS);
  assert.equal(foods[0].portion.nutrients.calories, 180);
  assert.equal(foods[1].nutrients.calories, 5);
  assert.equal(foods[1].portion, undefined);
  const once = JSON.stringify(foods);
  migratePantryFoods();
  assert.equal(JSON.stringify(list(app, FOODS)), once);
});

const BAR = { product_name: "Clif Bar", brands: "Clif", serving_quantity: 68, nutriments: { "energy-kcal_100g": 382 } };

async function withProduct(body, run) {
  const real = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => body });
  try {
    await run();
  } finally {
    globalThis.fetch = real;
  }
}

test("a product scanned onto the shopping list becomes a food once the item is added, with an undo", async () => {
  await withProduct({ product: BAR }, async () => {
    const app = await loadApp({ storage: seedItems([]) });
    $(app, "#barcode-number").value = "722252160812";
    click($(app, "#barcode-lookup"));
    await settle();
    assert.deepEqual(list(app, FOODS), [], "looking it up saves nothing");
    $(app, "#item-store").value = "Costco";
    event(app, $(app, "#item-form"), "submit");
    const [food] = list(app, FOODS);
    assert.equal(food.id, "722252160812");
    assert.equal(food.nutrients.calories, 382);
    assert.match($(app, ".toast").textContent, /Added to your foods: Clif Bar/);

    click(findButton(app.document, "Undo"));
    assert.deepEqual(list(app, FOODS), []);
    assert.equal(list(app, "shopping-list-items").length, 1, "the item stays");
  });
});

test("a food new on Today is announced, and undoing keeps what was logged", async () => {
  const app = await loadApp({ page: "nutrition" });
  const eat = (name) => {
    type(app, $(app, "#food-name"), name);
    type(app, $(app, "#food-calories"), "100");
    event(app, $(app, "#food-form"), "submit");
  };
  eat("Toast");
  assert.match($(app, ".toast").textContent, /Added to your foods: Toast/);
  click(findButton(app.document, "Undo"));
  assert.deepEqual(list(app, FOODS), []);
  assert.equal(list(app, LOG).length, 1);
  assert.match($(app, "#today-totals").textContent, /100 \/ 2000 kcal/);

  eat("Egg");
  $(app, ".toast").remove();
  eat("Egg");
  assert.equal($(app, ".toast"), null, "a food already there is not announced");
});
