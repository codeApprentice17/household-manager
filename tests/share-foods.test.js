import test from "node:test";
import assert from "node:assert/strict";
import { loadApp, findButton, click } from "./helpers.js";
import { makeFood } from "../src/data/foods.js";
import { foodsForIngredients } from "../src/data/food-store.js";
import { cleanRecipe, decodeRecipe, encodeRecipe, shareCode, withSharedFoods } from "../src/data/share.js";

const FOODS = "shopping-list-foods";
const LINKS = "shopping-list-foodlinks";
const RECIPES = "shopping-list-recipes";
const list = (app, key) => JSON.parse(app.window.localStorage.getItem(key) ?? "[]");
const $ = (app, selector) => app.document.querySelector(selector);
const settle = () => new Promise((resolve) => setTimeout(resolve, 10));

const oats = makeFood({
  id: "mine", name: "Oats", brand: "Acme", barcode: "111111111111", source: "Open Food Facts", aliases: ["Porridge"], otherBarcodes: ["222222222222"],
  nutrients: { calories: 400, sugar: 1 }, serving: { amount: 40, unit: "g", label: "1 bowl" }, package: { amount: 500, unit: "g" }, conversions: { cup: 90 }
});
const lunch = makeFood({ id: "l", name: "Lunch", portion: { label: "1 plate", nutrients: { calories: 600 } } });
const salt = makeFood({ id: "s", name: "Salt" });
const recipe = { id: "r", name: "Porridge", servings: 2, ingredients: [
  { quantity: "1", unit: "cup", name: "rolled oats" }, { quantity: "1", unit: "whole", name: "lunch" }, { quantity: "1", unit: "tsp", name: "salt" }, { quantity: "1", unit: "cup", name: "water" }
], steps: ["Cook."] };
const links = [["mine", 0], ["l", 1], ["s", 2]].map(([foodId, index]) => ({ id: `recipe-r-${index}`, kind: "recipe", recipeId: "r", index, foodId }));

async function waitFor(condition) {
  for (let waited = 0; !condition(); waited += 1) {
    assert.ok(waited < 300, "it happens in time");
    await settle();
  }
}

test("a link carries the foods that say something, without where they came from", async () => {
  const decoded = await decodeRecipe(await shareCode(recipe, links, [oats, lunch, salt]));
  assert.deepEqual(decoded.foods.map(({ index, name }) => [index, name]), [[0, "Oats"], [1, "Lunch"]], "salt is only a name");
  const [shared] = decoded.foods;
  assert.deepEqual(shared.nutrients, oats.nutrients);
  assert.deepEqual(shared.conversions, { cup: 90 });
  assert.deepEqual(shared.package, oats.package);
  assert.equal(shared.barcode, "111111111111");
  for (const field of ["id", "source", "aliases", "otherBarcodes"]) {
    assert.equal(shared[field], undefined, field);
  }
  assert.deepEqual(decoded.foods[1].portion, lunch.portion);
  assert.equal(decoded.ingredients[0].name, "rolled oats");
});

test("a recipe with no foods to share makes the same link as before", async () => {
  assert.equal(withSharedFoods(recipe, [], []), recipe);
  assert.equal(await shareCode(recipe, [], []), await encodeRecipe(recipe));
  assert.equal((await decodeRecipe(await encodeRecipe(recipe))).foods, undefined);
});

test("foods that would make a link too long to open are left out, and the recipe still goes", async () => {
  // Numbers that do not repeat, since text that repeats packs down to nothing
  const noise = (seed) => Array.from({ length: 60 }, (_, index) => `${(seed * 7919 + index * 104729).toString(36)}${(index * seed * 6151 + 7).toString(36)}`).join("");
  const many = Array.from({ length: 200 }, (_, index) => makeFood({ id: `f${index}`, name: `Food ${index} ${noise(index + 1)}`, nutrients: { calories: index + 0.7 } }));
  const big = { id: "b", name: "Big", ingredients: many.map((food, index) => ({ quantity: "1", unit: "g", name: `item ${index}` })), steps: [] };
  const bigLinks = many.map((food, index) => ({ id: `recipe-b-${index}`, foodId: food.id }));
  assert.ok((await encodeRecipe(withSharedFoods(big, bigLinks, many))).length > 20_000, "the fixture really is too long");
  const decoded = await decodeRecipe(await shareCode(big, bigLinks, many));
  assert.equal(decoded.name, "Big");
  assert.equal(decoded.foods, undefined);
  assert.equal(decoded.ingredients.length, 200);
});

test("a crafted link cannot bring bad foods", () => {
  const base = { name: "R", ingredients: [{ quantity: "1", unit: "g", name: "a" }, { quantity: "1", unit: "g", name: "b" }], steps: [] };
  const clean = (foods) => cleanRecipe({ ...base, foods }).foods;
  const good = { index: 0, name: "A", basis: { unit: "g" }, nutrients: { calories: 1 } };
  assert.equal(clean([good]).length, 1);
  for (const bad of [
    { ...good, index: 2 }, { ...good, index: -1 }, { ...good, index: "0" }, { ...good, name: " " }, { ...good, nutrients: { calories: -5 } },
    { ...good, basis: { unit: "stone" } }, { ...good, package: { amount: 0, unit: "g" } }, null, "text"
  ]) {
    assert.equal(clean([bad]), undefined, JSON.stringify(bad));
  }
  const [odd] = clean([{ ...good, id: "someone-elses-id", source: "Me", barcode: "<script>", addedBy: "x", nutrients: { calories: 1, poison: 9 }, conversions: { cup: 90, evil: 5 } }]);
  assert.equal(odd.id, undefined);
  assert.equal(odd.source, undefined);
  assert.equal(odd.barcode, undefined);
  assert.equal(odd.addedBy, undefined);
  assert.deepEqual(odd.nutrients, { calories: 1 });
  assert.deepEqual(odd.conversions, { cup: 90 });
  assert.equal(clean(Array.from({ length: 500 }, () => good)).length, 200);
});

test("keeping a shared recipe adds its foods, links them, and says so, with an undo", async () => {
  const code = await shareCode(recipe, links, [oats, lunch, salt]);
  const app = await loadApp({ page: "recipes", search: `#save=${code}` });
  await waitFor(() => !$(app, "#shared-offer").hidden && !$(app, "#shared-save").hidden);
  click($(app, "#shared-save"));
  const foods = list(app, FOODS);
  const byName = Object.fromEntries(foods.map((food) => [food.name, food]));
  assert.deepEqual(Object.keys(byName).sort(), ["Lunch", "Oats", "salt", "water"]);
  assert.equal(byName.Oats.id, "111111111111");
  assert.equal(byName.Oats.source, "Shared");
  assert.equal(byName.Oats.nutrients.calories, 400);
  assert.equal(byName.salt.nutrients, undefined);
  const saved = list(app, RECIPES)[0];
  assert.equal(saved.foods, undefined, "the recipe itself is saved as any other");
  assert.equal(saved.ingredients[0].name, "rolled oats");
  assert.deepEqual(list(app, LINKS).map(({ index, foodId }) => [index, foods.find(({ id }) => id === foodId).name]), [[0, "Oats"], [1, "Lunch"], [2, "salt"], [3, "water"]]);
  assert.match($(app, ".toast").textContent, /Added to your foods/);
  assert.match($(app, "#recipe-view").textContent, /Nutrition per serving/);

  click(findButton(app.document, "Undo"));
  assert.deepEqual(list(app, FOODS), []);
  assert.equal(list(app, RECIPES).length, 1);
});

test("a shared food never changes one this account already has", () => {
  const mine = makeFood({ id: "m", name: "My oats", barcode: "0111111111111", nutrients: { calories: 350 } });
  const named = makeFood({ id: "n", name: "lunch", nutrients: { calories: 1 } });
  const rows = [
    { name: "rolled oats", food: { index: 0, ...oats } },
    { name: "x", food: { index: 1, name: "Lunch", basis: { amount: 100, unit: "g" }, nutrients: { calories: 600 } } },
    { name: "y", food: { index: 2, name: "Quince", basis: { amount: 100, unit: "g" }, nutrients: { calories: 57 } } },
    { name: "z", food: { index: 3, name: "quince", basis: { amount: 100, unit: "g" }, nutrients: { calories: 99 } } }
  ];
  const { ids, added } = foodsForIngredients(rows, [mine, named]);
  assert.deepEqual(ids.slice(0, 2), ["m", "n"]);
  assert.deepEqual(added.map(({ name }) => name), ["Quince"], "two rows of one food make one");
  assert.equal(ids[2], ids[3]);
  assert.equal(added[0].index, undefined);
});

test("the shared page shows what the foods add up to, and prefers what the sender typed", async () => {
  const open = async (code) => {
    const app = await loadApp({ page: "shared", search: `#${code}` });
    await waitFor(() => $(app, "#shared-recipe h1"));
    return $(app, "#shared-recipe").textContent;
  };
  const oneServing = { ...recipe, ingredients: recipe.ingredients.slice(0, 2) };
  const text = await open(await shareCode(oneServing, links, [oats, lunch]));
  assert.match(text, /Nutrition per serving/);
  assert.match(text, /Calories: 480 kcal/);
  assert.doesNotMatch(text, /Estimated/);

  const partial = await open(await shareCode(recipe, links, [oats, lunch, salt]));
  assert.match(partial, /Estimated from 2 of 4 ingredients/);

  const typed = await open(await shareCode({ ...oneServing, nutrition: { calories: 111 } }, links, [oats, lunch]));
  assert.match(typed, /Calories: 111 kcal/);
  assert.doesNotMatch(typed, /Calories: 480/);

  const none = await open(await encodeRecipe({ ...recipe, steps: [] }));
  assert.doesNotMatch(none, /Nutrition/);
});
