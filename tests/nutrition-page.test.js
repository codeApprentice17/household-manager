import test from "node:test";
import assert from "node:assert/strict";
import { loadApp, findButton, click } from "./helpers.js";
import { featuresForGoals } from "../src/extensions/goals.js";
import { homeFor, inferFromData, layout } from "../src/extensions/registry.js";

const LOG = "shopping-list-foodlog";
const FOODS = "shopping-list-foods";
const TARGETS = "shopping-list-targets";

const list = (app, key) => JSON.parse(app.window.localStorage.getItem(key) ?? "[]");
const seed = (lists) => Object.fromEntries(Object.entries(lists).map(([key, value]) => [key, JSON.stringify(value)]));
const $ = (app, selector) => app.document.querySelector(selector);

function type(app, selector, value) {
  const box = $(app, selector);
  box.value = value;
  box.dispatchEvent(new app.window.Event("input", { bubbles: true }));
}

function submit(app, selector = "#food-form") {
  $(app, selector).dispatchEvent(new app.window.Event("submit", { bubbles: true, cancelable: true }));
}

function eat(app, name, calories, extra = {}) {
  type(app, "#food-name", name);
  type(app, "#food-calories", calories);
  for (const [id, value] of Object.entries(extra)) {
    type(app, `#food-${id}`, value);
  }
  submit(app);
}

const totalsText = (app) => $(app, "#today-totals").textContent;

test("a food typed in is logged against the targets, remembered as a food, and can be deleted", async () => {
  const app = await loadApp({ page: "nutrition" });
  assert.match(totalsText(app), /0 \/ 2000 kcal/);
  assert.match($(app, "#food-rows").textContent, /Nothing added/);

  eat(app, "Beans", "200", { fiber: "12", serving: "150 g", servings: "1,5" });
  assert.match(totalsText(app), /300 \/ 2000 kcal/);
  assert.match(totalsText(app), /18 \/ 28 g10 g to go/);
  assert.match($(app, "#food-rows").textContent, /Beans1.5 × serving \(150 g\): 300 kcal, fiber 18 g/);
  assert.equal($(app, "#food-servings").value, "1", "the form is ready for the next food");

  const [entry] = list(app, LOG);
  const [food] = list(app, FOODS);
  assert.equal(entry.foodId, food.id);
  assert.deepEqual(food.serving, { amount: 150, unit: "g", label: "150 g" });
  assert.equal(food.nutrients.calories, 133.3);

  click(findButton(app.document, "Delete Beans"));
  assert.deepEqual(list(app, LOG), []);
  assert.equal(app.confirmCalls.length, 1);
  assert.match(totalsText(app), /0 \/ 2000 kcal/);
  assert.equal(list(app, FOODS).length, 1, "deleting an entry leaves the food");
});

test("nothing is logged without a name, calories and a sensible number of servings", async () => {
  const app = await loadApp({ page: "nutrition" });
  eat(app, "", "100");
  assert.match($(app, "#food-message").textContent, /name/);
  eat(app, "Egg", "");
  assert.match($(app, "#food-message").textContent, /calories/);
  eat(app, "Egg", "-5");
  assert.match($(app, "#food-message").textContent, /Calories/);
  eat(app, "Egg", "70", { servings: "0" });
  assert.match($(app, "#food-message").textContent, /above 0/);
  assert.deepEqual(list(app, LOG), []);
  assert.deepEqual(list(app, FOODS), []);
});

test("a food with no weight is eaten again from the suggestions, without touching the saved food", async () => {
  const app = await loadApp({ page: "nutrition" });
  eat(app, "Chicken sandwich", "450", { serving: "1 sandwich" });
  const saved = app.window.localStorage.getItem(FOODS);
  assert.deepEqual(JSON.parse(saved)[0].portion, { nutrients: { calories: 450 }, label: "1 sandwich" });

  type(app, "#food-name", "chick");
  const suggestion = $(app, "#food-suggestions button");
  assert.equal(suggestion.textContent, "Chicken sandwich, per serving (1 sandwich)");
  click(suggestion);
  assert.equal($(app, "#food-values").hidden, true);
  assert.match($(app, "#food-chosen").textContent, /Per serving \(1 sandwich\): 450 kcal/);
  assert.equal($(app, "#food-suggestions").children.length, 0);

  $(app, "#food-servings").value = "2";
  submit(app);
  assert.match(totalsText(app), /1350 \/ 2000 kcal/);
  assert.equal(app.window.localStorage.getItem(FOODS), saved);
  assert.equal(list(app, LOG)[0].foodId, JSON.parse(saved)[0].id);
});

test("editing a food's values changes it for next time but not what was already logged", async () => {
  const app = await loadApp({ page: "nutrition" });
  eat(app, "Oats", "150", { serving: "40 g" });
  type(app, "#food-name", "oats");
  click($(app, "#food-suggestions button"));
  click($(app, "#food-edit-values"));
  assert.equal($(app, "#food-values").hidden, false);
  type(app, "#food-calories", "160");
  submit(app);
  assert.deepEqual(list(app, LOG).map((entry) => entry.calories), [150, 160]);
  assert.equal(list(app, FOODS).length, 1);
  assert.equal(list(app, FOODS)[0].nutrients.calories, 400);
});

test("typing the whole name of a food uses that food instead of making a second one", async () => {
  const app = await loadApp({ page: "nutrition" });
  eat(app, "Oats", "150", { serving: "40 g" });
  eat(app, "oats", "150", { serving: "40 g" });
  assert.equal(list(app, FOODS).length, 1);
  assert.equal(list(app, LOG)[0].foodId, list(app, LOG)[1].foodId);
  assert.equal(list(app, FOODS)[0].name, "Oats", "capitals alone do not rename it");
});

test("another day's entries do not count toward today", async () => {
  const old = { id: "old", name: "Old", day: "2001-01-01", at: "2001-01-01T12:00:00.000Z", calories: 999, per: { calories: 999 }, servings: 1 };
  const app = await loadApp({ page: "nutrition", storage: seed({ [LOG]: [old] }) });
  assert.match(totalsText(app), /0 \/ 2000 kcal/);
  assert.match($(app, "#food-rows").textContent, /Nothing added/);
});

test("a food's unseen nutrients stay in the entry, though only five are shown", async () => {
  const food = { id: "f", name: "Bar", basis: { amount: 100, unit: "g" }, nutrients: { calories: 400, protein: 10, carbs: 50, fat: 10, fiber: 5, sugar: 20, sodium: 100 }, serving: { amount: 50, unit: "g" } };
  const app = await loadApp({ page: "nutrition", storage: seed({ [FOODS]: [food] }) });
  type(app, "#food-name", "bar");
  click($(app, "#food-suggestions button"));
  submit(app);
  const [entry] = list(app, LOG);
  assert.equal(entry.sugar, 10);
  assert.equal(entry.sodium, 50);
  assert.equal(app.window.localStorage.getItem(FOODS), JSON.stringify([food]));
  assert.doesNotMatch($(app, "#today-totals").textContent, /sugar|sodium/i);
});

test("a saved food with no calories asks for them", async () => {
  const food = { id: "f", name: "Salt", basis: { amount: 100, unit: "g" }, barcode: "123456789012" };
  const app = await loadApp({ page: "nutrition", storage: seed({ [FOODS]: [food] }) });
  type(app, "#food-name", "salt");
  click($(app, "#food-suggestions button"));
  assert.equal($(app, "#food-values").hidden, false);
  assert.match($(app, "#food-message").textContent, /No calories/);
});

test("a food being typed in offers a web search for its nutrition facts", async () => {
  const app = await loadApp({ page: "nutrition" });
  assert.equal($(app, "#food-search").hidden, true);
  type(app, "#food-name", "Chick-fil-A sandwich");
  assert.equal($(app, "#food-search").hidden, false);
  assert.match($(app, "#food-search a").href, /Chick-fil-A%20sandwich%20nutrition%20facts/);
});

const BAR = { product_name: "Clif Bar", brands: "Clif", serving_size: "68 g", serving_quantity: 68, quantity: "6 x 68 g",
  nutriments: { "energy-kcal_100g": 382.35, proteins_100g: 16.18, carbohydrates_100g: 58.82, fat_100g: 10.29, sugars_100g: 30 } };

async function withProduct(body, run) {
  const real = globalThis.fetch;
  let asked = 0;
  globalThis.fetch = async () => {
    asked += 1;
    return body === "unreachable" ? Promise.reject(new Error("offline")) : { ok: true, status: 200, json: async () => body };
  };
  try {
    await run(() => asked);
  } finally {
    globalThis.fetch = real;
  }
}

async function scan(app, code) {
  $(app, ".barcode-number").value = code;
  click($(app, ".barcode-lookup"));
  await new Promise((resolve) => setTimeout(resolve, 0));
  await new Promise((resolve) => setTimeout(resolve, 0));
}

test("a barcode finds the product, saves it only once eaten, and the next scan uses the saved food", async () => {
  await withProduct({ product: BAR }, async (asked) => {
    const app = await loadApp({ page: "nutrition" });
    await scan(app, "722252160812");
    assert.equal($(app, "#food-name").value, "Clif Bar");
    assert.equal($(app, "#food-calories").value, "260");
    assert.match($(app, "#food-message").textContent, /No fiber listed/);
    assert.equal($(app, "#food-source").hidden, false);
    assert.deepEqual(list(app, FOODS), [], "looking something up does not save it");

    submit(app);
    const [food] = list(app, FOODS);
    assert.equal(food.id, "722252160812");
    assert.deepEqual(food.package, { amount: 408, unit: "g" });
    assert.equal(food.source, "Open Food Facts");
    assert.equal(list(app, LOG)[0].code, "722252160812");
    assert.equal(list(app, LOG)[0].sugar, 20.4);

    await scan(app, "0722252160812");
    assert.equal(asked(), 1, "the leading zero is the same product");
    assert.equal($(app, "#food-values").hidden, true);
    assert.equal($(app, "#food-name").value, "Clif Bar");
  });
});

test("an unknown or unreachable barcode can be entered by hand, and is remembered", async () => {
  await withProduct({ product: {} }, async () => {
    const app = await loadApp({ page: "nutrition" });
    await scan(app, "111111111111");
    assert.match(app.document.querySelector(".barcode-status").textContent, /not found/);
    eat(app, "Local bread", "90");
    assert.equal(list(app, FOODS)[0].barcode, "111111111111");
    await scan(app, "111111111111");
    assert.equal($(app, "#food-name").value, "Local bread");
  });
  await withProduct("unreachable", async () => {
    const app = await loadApp({ page: "nutrition" });
    await scan(app, "222222222222");
    assert.match(app.document.querySelector(".barcode-status").textContent, /Could not reach/);
    eat(app, "Jam", "50");
    assert.equal(list(app, FOODS)[0].barcode, "222222222222");
  });
});

test("targets are saved, reach Today, go back to recommended, and refuse a bad number", async () => {
  const app = await loadApp({ page: "nutrition-targets" });
  assert.equal($(app, "#target-calories").value, "2000");
  type(app, "#target-fiber", "30");
  type(app, "#target-protein", "");
  submit(app, "#target-form");
  assert.match($(app, "#target-message").textContent, /Saved/);
  assert.deepEqual(list(app, TARGETS).map(({ id, fiber, protein }) => [id, fiber, protein]), [["daily", 30, undefined]]);
  assert.equal($(app, "#target-protein").value, "50", "a blank box goes back to the recommended amount");

  const today = await app.open("nutrition");
  assert.match(totalsText(today), /0 \/ 30 g/);

  const again = await today.open("nutrition-targets");
  type(again, "#target-fat", "lots");
  submit(again, "#target-form");
  assert.match($(again, "#target-message").textContent, /Fat/);
  assert.equal(list(again, TARGETS)[0].fat, 78, "a refused number saves nothing");
  click($(again, "#target-recommended"));
  assert.equal($(again, "#target-fiber").value, "28");
});

test("a change from another device does not overwrite targets being typed", async () => {
  const app = await loadApp({ page: "nutrition-targets" });
  type(app, "#target-fiber", "35");
  app.window.localStorage.setItem(TARGETS, JSON.stringify([{ id: "daily", fiber: 10 }]));
  app.window.dispatchEvent(new app.window.Event("storage"));
  assert.equal($(app, "#target-fiber").value, "35");
});

test("Nutrition can be the only feature, with no list or pantry, and the app still opens", async () => {
  const only = featuresForGoals(["nutrition"]);
  assert.deepEqual([...only], ["nutrition"]);
  assert.equal(homeFor(only), "nutrition.html");
  assert.deepEqual(layout(only).tabs.map(([, name]) => name), ["Nutrition", "Account"]);

  const settings = { "shopping-list-settings": JSON.stringify([{ id: "extensions", enabled: ["nutrition"] }]) };
  const home = await loadApp({ page: "list", storage: settings });
  assert.deepEqual(home.redirects, ["nutrition.html"]);
  const app = await loadApp({ page: "nutrition", storage: settings });
  eat(app, "Egg", "70");
  assert.match(totalsText(app), /70 \/ 2000 kcal/);
});

test("Nutrition is turned off by default for an existing account, and turning it off keeps the log", async () => {
  assert.ok(!inferFromData({ recipes: [{ id: "r" }], foodlog: [{ id: "e" }] }).has("nutrition"));

  const entry = { id: "e", name: "Egg", day: "2027-01-05", at: "2027-01-05T08:00:00.000Z", calories: 70, per: { calories: 70 }, servings: 1 };
  const settings = [{ id: "extensions", enabled: ["list"] }];
  const app = await loadApp({ page: "nutrition", storage: seed({ [LOG]: [entry], "shopping-list-settings": settings }) });
  assert.equal($(app, "main").hidden, true);
  assert.match($(app, ".extension-off").textContent, /Nutrition is turned off/);
  assert.deepEqual(list(app, LOG), [entry]);
});
