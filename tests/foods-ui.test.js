import test from "node:test";
import assert from "node:assert/strict";
import { loadApp, findButton, click } from "./helpers.js";

const tick = () => new Promise((resolve) => setTimeout(resolve, 20));
const FOODS = "shopping-list-foods";
const LINKS = "shopping-list-foodlinks";
const stored = (app, key) => JSON.parse(app.window.localStorage.getItem(key) ?? "[]");
const submit = (app) => app.document.querySelector("#pantry-form").dispatchEvent(new app.window.Event("submit", { cancelable: true }));
const set = (app, id, value) => (app.document.querySelector(`#pantry-${id}`).value = value);

async function addOats(app) {
  click(findButton(app.document, "+ Add item"));
  set(app, "name", "Oats");
  set(app, "brand", "Acme");
  set(app, "serving", "40 g");
  app.document.querySelector("#pantry-nutrition-fields input").value = "152";
  set(app, "package", "1000");
  submit(app);
}

test("adding a pantry item makes a food with its package size, and links it", async () => {
  const app = await loadApp({ page: "pantry" });
  await addOats(app);
  const [food] = stored(app, FOODS);
  assert.equal(food.name, "Oats");
  assert.deepEqual(food.package, { amount: 1000, unit: "g" });
  assert.deepEqual(food.nutrients, { calories: 380 });
  assert.equal(stored(app, LINKS).length, 1);
  assert.equal(stored(app, "shopping-list-pantry")[0].nutrition, undefined, "the food holds what was typed");
  click(findButton(app.document, "Details of Oats"));
  assert.match(app.document.querySelector("#pantry-detail").textContent, /Package size: 1000 g/);
});

test("editing changes the same food, and clearing the package takes it away", async () => {
  const app = await loadApp({ page: "pantry" });
  await addOats(app);
  click(findButton(app.document, "Edit Oats"));
  assert.equal(app.document.querySelector("#pantry-package").value, "1000");
  set(app, "package", "500");
  submit(app);
  assert.equal(stored(app, FOODS).length, 1);
  assert.deepEqual(stored(app, FOODS)[0].package, { amount: 500, unit: "g" });

  click(findButton(app.document, "Edit Oats"));
  set(app, "package", "");
  submit(app);
  assert.equal(stored(app, FOODS)[0].package, undefined);
  assert.equal(stored(app, FOODS)[0].nutrients.calories, 380);
});

test("an item with no details gets no food, and a bad package size is refused", async () => {
  const app = await loadApp({ page: "pantry" });
  click(findButton(app.document, "+ Add item"));
  set(app, "name", "Salt");
  set(app, "quantity", "1");
  set(app, "package", "-3");
  submit(app);
  assert.match(app.document.querySelector("#pantry-message").textContent, /Package size/);
  set(app, "package", "");
  submit(app);
  assert.deepEqual(stored(app, FOODS), []);
});

test("a barcode that is already a food fills the form from it, without asking the database", async () => {
  const food = { id: "0737628064502", name: "Rice noodles", brand: "Thai Kitchen", barcode: "0737628064502", basis: { amount: 100, unit: "g" }, nutrients: { calories: 360, protein: 8 }, serving: { amount: 50, unit: "g" }, package: { amount: 400, unit: "g" } };
  const app = await loadApp({ page: "pantry", storage: { [FOODS]: JSON.stringify([food]) } });
  const real = globalThis.fetch;
  globalThis.fetch = async () => assert.fail("the database should not be asked");
  try {
    click(findButton(app.document, "+ Add item"));
    click(app.document.querySelector("#pantry-form .scan-button"));
    app.document.querySelector("#pantry-form .barcode-number").value = "737628064502";
    click(app.document.querySelector("#pantry-form .barcode-lookup"));
    await tick();
  } finally {
    globalThis.fetch = real;
  }
  assert.equal(app.document.querySelector("#pantry-name").value, "Rice noodles");
  assert.equal(app.document.querySelector("#pantry-serving").value, "50 g");
  assert.equal(app.document.querySelector("#pantry-nutrition-fields input").value, "180");
  assert.equal(app.document.querySelector("#pantry-package").value, "400");
});

test("a product from the database brings its nutrition and package size", async () => {
  const app = await loadApp({ page: "pantry" });
  const real = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ product: { product_name: "Oat drink", quantity: "1 L", nutrition_data_per: "100ml", serving_quantity: 250, nutriments: { "energy-kcal_100g": 40 } } }) });
  try {
    click(findButton(app.document, "+ Add item"));
    click(app.document.querySelector("#pantry-form .scan-button"));
    app.document.querySelector("#pantry-form .barcode-number").value = "7350000000012";
    click(app.document.querySelector("#pantry-form .barcode-lookup"));
    await tick();
  } finally {
    globalThis.fetch = real;
  }
  assert.equal(app.document.querySelector("#pantry-package").value, "1000");
  assert.equal(app.document.querySelector("#pantry-package-unit").value, "ml");
  assert.equal(app.document.querySelector("#pantry-nutrition-fields input").value, "100");
  set(app, "quantity", "1");
  submit(app);
  assert.equal(stored(app, FOODS)[0].basis.unit, "ml");
  assert.deepEqual(stored(app, FOODS)[0].nutrients, { calories: 40 });
});

test("foods that were never bought are offered while typing a name", async () => {
  const food = { id: "f1", name: "Tahini", brand: "Al Wadi", basis: { amount: 100, unit: "g" }, package: { amount: 350, unit: "g" } };
  const app = await loadApp({ page: "pantry", storage: { [FOODS]: JSON.stringify([food]) } });
  click(findButton(app.document, "+ Add item"));
  const name = app.document.querySelector("#pantry-name");
  name.value = "tah";
  name.dispatchEvent(new app.window.Event("input"));
  const [option] = app.document.querySelectorAll("#pantry-suggestions li");
  assert.equal(option.textContent, "Tahini");
  click(option);
  assert.equal(name.value, "Tahini");
  assert.equal(app.document.querySelector("#pantry-brand").value, "Al Wadi");
  assert.equal(app.document.querySelector("#pantry-package").value, "350");
});

test("saving a pantry item keeps a portion its food holds", async () => {
  const { saveItemFood } = await import("../src/data/food-store.js");
  const food = { id: "pantry-item-lunch", name: "Lunch", basis: { amount: 100, unit: "g" }, portion: { label: "1 plate", nutrients: { calories: 500 } } };
  await loadApp({ page: "pantry", storage: {
    [FOODS]: JSON.stringify([food]),
    [LINKS]: JSON.stringify([{ id: "pantry-item-lunch", kind: "pantry", itemId: "item-lunch", foodId: food.id }])
  } });
  saveItemFood({ id: "item-lunch", name: "Lunch", brand: "Acme" });
  const [saved] = JSON.parse(localStorage.getItem(FOODS));
  assert.equal(saved.brand, "Acme");
  assert.deepEqual(saved.portion, food.portion);
});

const FORM_FOOD = { id: "pantry-item-oats", name: "oats", basis: { amount: 100, unit: "g" }, nutrients: { calories: 1.3, sugar: 0.2 }, serving: { amount: 33, unit: "g" }, conversions: { cup: 90 }, source: "Pantry", aliases: ["porridge"] };
const FORM_RECORD = { id: "item-oats", name: "oats", quantity: 1 };
const FORM_LINK = { id: "pantry-item-oats", kind: "pantry", itemId: "item-oats", foodId: FORM_FOOD.id };
const formStorage = (food = FORM_FOOD) => ({ "shopping-list-pantry": JSON.stringify([FORM_RECORD]), [FOODS]: JSON.stringify([food]), [LINKS]: JSON.stringify([FORM_LINK]) });

test("saving the pantry form without touching the numbers leaves the food's exactly as they were", async () => {
  const app = await loadApp({ page: "pantry", storage: formStorage() });
  click(findButton(app.document, "Edit oats"));
  assert.equal(app.document.querySelector("#pantry-serving").value, "33 g");
  set(app, "brand", "Acme");
  submit(app);
  const [food] = stored(app, FOODS);
  assert.equal(food.brand, "Acme");
  // 1.3 per 100 g is 0.4 per serving, which worked back would be 1.2
  assert.deepEqual(food.nutrients, FORM_FOOD.nutrients);
  assert.deepEqual(food.conversions, FORM_FOOD.conversions);
  assert.deepEqual(food.aliases, FORM_FOOD.aliases);
});

test("adding to something already there with empty boxes does not clear its food", async () => {
  const app = await loadApp({ page: "pantry", storage: formStorage({ ...FORM_FOOD, package: { amount: 500, unit: "g" } }) });
  click(findButton(app.document, "+ Add item"));
  set(app, "name", "oats");
  submit(app);
  assert.match(app.document.querySelector("#pantry-status")?.textContent ?? app.document.body.textContent, /already in the pantry/);
  const [food] = stored(app, FOODS);
  assert.equal(food.nutrients.calories, 1.3);
  assert.deepEqual(food.package, { amount: 500, unit: "g" });
  assert.equal(stored(app, "shopping-list-pantry")[0].nutrition, undefined);
});

test("editing an item takes any old fields off its record", async () => {
  const old = { ...FORM_RECORD, servingSize: "33 g", nutrition: { calories: 999 } };
  const app = await loadApp({ page: "pantry", storage: { ...formStorage(), "shopping-list-pantry": JSON.stringify([old]) } });
  click(findButton(app.document, "Edit oats"));
  assert.equal(app.document.querySelector("#pantry-nutrition-fields input").value, "0.4", "the form reads the food, not the record");
  submit(app);
  const [record] = stored(app, "shopping-list-pantry");
  assert.equal(record.nutrition, undefined);
  assert.equal(record.servingSize, undefined);
  assert.equal(stored(app, FOODS)[0].nutrients.calories, 1.3);
});

test("a weightless food's portion shows in the form and the details, and can be changed", async () => {
  const plate = { id: "pantry-item-oats", name: "oats", basis: { amount: 100, unit: "g" }, portion: { label: "1 plate", nutrients: { calories: 500 } } };
  const app = await loadApp({ page: "pantry", storage: formStorage(plate) });
  click(findButton(app.document, "Details of oats"));
  assert.match(app.document.querySelector("#pantry-detail").textContent, /In your foods, per serving \(1 plate\)Calories: 500 kcal/);
  click(findButton(app.document, "Edit oats"));
  assert.equal(app.document.querySelector("#pantry-serving").value, "1 plate");
  app.document.querySelector("#pantry-nutrition-fields input").value = "550";
  submit(app);
  assert.equal(stored(app, FOODS)[0].portion.nutrients.calories, 550);
});

test("old fields on a record are not shown when no food holds them", async () => {
  const old = { ...FORM_RECORD, servingSize: "1 bar", nutrition: { calories: 999 } };
  const app = await loadApp({ page: "pantry", storage: { "shopping-list-pantry": JSON.stringify([old]) } });
  click(findButton(app.document, "Details of oats"));
  assert.doesNotMatch(app.document.querySelector("#pantry-detail").textContent, /999/);
});

test("a recipe shows facts from any food of that name", async () => {
  const recipe = { id: "r", name: "Stew", ingredients: [{ quantity: "100", unit: "g", name: "oats" }], steps: [] };
  const app = await loadApp({ page: "recipes", storage: { [FOODS]: JSON.stringify([{ ...FORM_FOOD, id: "f" }]), "shopping-list-recipes": JSON.stringify([recipe]) } });
  click(findButton(app.document, "Open Stew"));
  click(findButton(app.document, "Nutrition facts for oats"));
  assert.match(app.document.querySelector(".product-facts").textContent, /Calories: 0\.4 kcal/);
});

test("saving with nothing changed says nothing and writes nothing, whatever order the food's fields were saved in", async () => {
  const shuffled = { portion: { label: "1 plate", nutrients: { calories: 500 } }, basis: { unit: "g", amount: 100 }, name: "oats", id: "pantry-item-oats" };
  const app = await loadApp({ page: "pantry", storage: formStorage(shuffled) });
  const before = app.window.localStorage.getItem(FOODS);
  click(findButton(app.document, "Edit oats"));
  submit(app);
  assert.equal(app.document.querySelector(".toast"), null);
  assert.equal(app.window.localStorage.getItem(FOODS), before);
});
