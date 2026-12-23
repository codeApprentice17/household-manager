import test from "node:test";
import assert from "node:assert/strict";
import { loadApp, findButton, click } from "./helpers.js";
import { makeFood } from "../src/data/foods.js";
import { findFoodByBarcode, saveItemFood } from "../src/data/food-store.js";
import { foodFromLog, foodNamed, mergedFood, relabelled, repointed, withProduct } from "../src/data/nutrition.js";

const LOG = "shopping-list-foodlog";
const FOODS = "shopping-list-foods";
const LINKS = "shopping-list-foodlinks";

const list = (app, key) => JSON.parse(app.window.localStorage.getItem(key) ?? "[]");
const seed = (lists) => Object.fromEntries(Object.entries(lists).map(([key, value]) => [key, JSON.stringify(value)]));
const $ = (app, selector) => app.document.querySelector(selector);
const settle = () => new Promise((resolve) => setTimeout(resolve, 5));

function type(app, selector, value) {
  const box = $(app, selector);
  box.value = value;
  box.dispatchEvent(new app.window.Event("input", { bubbles: true }));
}
const submit = (app) => $(app, "#edit-form").dispatchEvent(new app.window.Event("submit", { bubbles: true, cancelable: true }));

const oats = makeFood({ id: "oats", name: "Oats", brand: "Acme", barcode: "111111111111", nutrients: { calories: 400, protein: 13, sugar: 1 }, serving: { amount: 40, unit: "g" }, package: { amount: 500, unit: "g" }, conversions: { cup: 90 } });
const sandwich = makeFood({ id: "sand", name: "Sandwich", portion: { label: "1 sandwich", nutrients: { calories: 450 } } });
const salt = makeFood({ id: "salt", name: "Salt" });

test("foods are listed by name with what one serving holds, and can be searched", async () => {
  const app = await loadApp({ page: "nutrition-foods", storage: seed({ [FOODS]: [sandwich, salt, oats] }) });
  const rows = () => [...app.document.querySelectorAll("#foods-rows li")].map((row) => row.textContent);
  assert.match(rows()[0], /^Oats \(Acme\)Per serving \(40 g\): 160 kcal, protein 5.2 g/);
  assert.match(rows()[1], /^SaltNo nutrition yet/);
  assert.match(rows()[2], /^SandwichPer serving \(1 sandwich\): 450 kcal/);
  type(app, "#foods-search", "acm");
  assert.equal(rows().length, 1);
  type(app, "#foods-search", "zzz");
  assert.match(rows()[0], /No food with that name/);
  const empty = await loadApp({ page: "nutrition-foods" });
  assert.match($(empty, "#foods-rows").textContent, /Foods you add on Today/);
});

test("editing a food keeps what the form does not show, and leaves days already logged alone", async () => {
  const entry = { id: "e", name: "Oats", day: "2027-01-05", at: "2027-01-05T08:00:00.000Z", calories: 160, per: { calories: 160 }, servings: 1, foodId: "oats" };
  const app = await loadApp({ page: "nutrition-foods", storage: seed({ [FOODS]: [oats], [LOG]: [entry] }) });
  click(findButton(app.document, "Edit Oats"));
  assert.equal($(app, "#foods-list").hidden, true);
  assert.equal($(app, "#edit-calories").value, "160");
  assert.match($(app, "#edit-barcode").textContent, /111111111111/);
  assert.equal($(app, "#edit-merge").hidden, true, "nothing to merge with");

  type(app, "#edit-calories", "200");
  submit(app);
  const [food] = list(app, FOODS);
  assert.equal(food.nutrients.calories, 500);
  assert.equal(food.nutrients.sugar, 1);
  assert.deepEqual(food.package, oats.package);
  assert.deepEqual(food.conversions, oats.conversions);
  assert.equal(food.brand, "Acme");
  assert.deepEqual(list(app, LOG), [entry]);
  assert.match($(app, "#foods-notice").textContent, /Saved Oats/);
  assert.equal($(app, "#edit-form").hidden, true);
});

test("a rename leaves the numbers exactly as they were, and the old name still finds the food", async () => {
  const small = makeFood({ id: "s", name: "Stock", nutrients: { calories: 1.3 }, serving: { amount: 33, unit: "g" } });
  const app = await loadApp({ page: "nutrition-foods", storage: seed({ [FOODS]: [small] }) });
  click(findButton(app.document, "Edit Stock"));
  type(app, "#edit-name", "Broth");
  // 1.3 per 100 g is 0.4 per serving, which worked back would be 1.2
  type(app, "#edit-calories", "5");
  type(app, "#edit-calories", "0.4");
  submit(app);
  const [food] = list(app, FOODS);
  assert.equal(food.name, "Broth");
  assert.equal(food.nutrients.calories, 1.3);
  assert.deepEqual(food.aliases, ["Stock"]);
  assert.equal(foodNamed([food], "stock").id, "s");
});

test("a bad edit is refused and cancelling changes nothing", async () => {
  const app = await loadApp({ page: "nutrition-foods", storage: seed({ [FOODS]: [oats] }) });
  const before = JSON.stringify(list(app, FOODS));
  click(findButton(app.document, "Edit Oats"));
  type(app, "#edit-calories", "");
  submit(app);
  assert.match($(app, "#edit-message").textContent, /calories/);
  type(app, "#edit-calories", "-1");
  submit(app);
  assert.match($(app, "#edit-message").textContent, /Calories/);
  click($(app, "#edit-cancel"));
  assert.equal($(app, "#edit-form").hidden, true);
  assert.equal(JSON.stringify(list(app, FOODS)), before);
});

const BAR = { product_name: "Clif Bar", brands: "Clif", serving_size: "1 bar (68 g)", serving_quantity: 68, quantity: "6 x 68 g",
  nutriments: { "energy-kcal_100g": 382.35, proteins_100g: 16.18, sugars_100g: 30 } };

async function withProduct_(body, run) {
  const real = globalThis.fetch;
  globalThis.fetch = async () => (body === "unreachable" ? Promise.reject(new Error("offline")) : { ok: true, status: 200, json: async () => body });
  try {
    await run();
  } finally {
    globalThis.fetch = real;
  }
}

async function scan(app, code) {
  $(app, ".barcode-number").value = code;
  click($(app, ".barcode-lookup"));
  await settle();
}

test("a barcode fills the boxes and nothing changes until saved, keeping what the database lacks", async () => {
  const mine = makeFood({ id: "bar", name: "My bar", portion: { label: "1 bar", nutrients: { calories: 100, fiber: 3 } } });
  await withProduct_({ product: BAR }, async () => {
    const app = await loadApp({ page: "nutrition-foods", storage: seed({ [FOODS]: [mine] }) });
    const before = JSON.stringify(list(app, FOODS));
    click(findButton(app.document, "Edit My bar"));
    await scan(app, "722252160812");
    assert.equal($(app, "#edit-name").value, "Clif Bar");
    assert.equal($(app, "#edit-calories").value, "260");
    assert.equal($(app, "#edit-fiber").value, "3");
    assert.equal($(app, "#edit-source").hidden, false);
    assert.match($(app, "#edit-message").textContent, /Check total carbs and fat and fiber/);
    assert.equal(JSON.stringify(list(app, FOODS)), before);

    submit(app);
    const [food] = list(app, FOODS);
    assert.equal(food.id, "bar");
    assert.equal(food.name, "Clif Bar");
    assert.equal(food.barcode, "722252160812");
    assert.equal(food.portion, undefined);
    assert.deepEqual(food.serving, { amount: 68, unit: "g", label: "1 bar (68 g)" });
    assert.deepEqual(food.package, { amount: 408, unit: "g" });
    assert.deepEqual(food.aliases, ["My bar"]);
  });
});

test("a barcode another food has is refused, and one not found can still be kept", async () => {
  await withProduct_({ product: {} }, async () => {
    const app = await loadApp({ page: "nutrition-foods", storage: seed({ [FOODS]: [oats, sandwich] }) });
    click(findButton(app.document, "Edit Sandwich"));
    await scan(app, "0111111111111");
    assert.match($(app, ".barcode-status").textContent, /already belongs to Oats/);
    assert.match($(app, "#edit-barcode").textContent, /No barcode/);

    await scan(app, "222222222222");
    assert.match($(app, ".barcode-status").textContent, /not found/);
    submit(app);
    const saved = list(app, FOODS).find(({ id }) => id === "sand");
    assert.equal(saved.barcode, "222222222222");
    assert.deepEqual(saved.portion, sandwich.portion);
  });
});

test("merging keeps the chosen food, moves recipes and the log to it, and asks first", async () => {
  const dupe = makeFood({ id: "dupe", name: "PB", barcode: "333333333333", nutrients: { calories: 90 } });
  const keep = makeFood({ id: "keep", name: "Peanut butter", barcode: "444444444444", nutrients: { calories: 600 } });
  const links = [{ id: "recipe-r-0", kind: "recipe", recipeId: "r", index: 0, foodId: "dupe" }, { id: "pantry-x", kind: "pantry", itemId: "x", foodId: "other" }];
  const entry = { id: "e", name: "PB", day: "2027-01-05", at: "2027-01-05T08:00:00.000Z", calories: 90, per: { calories: 90 }, servings: 1, foodId: "dupe" };
  const storage = seed({ [FOODS]: [dupe, keep], [LINKS]: links, [LOG]: [entry] });

  const declined = await loadApp({ page: "nutrition-foods", storage, confirmResult: false });
  click(findButton(declined.document, "Edit PB"));
  click($(declined, "#edit-merge-button"));
  assert.match($(declined, "#edit-message").textContent, /Choose the food to keep/);
  $(declined, "#edit-merge-into").value = "keep";
  click($(declined, "#edit-merge-button"));
  assert.match(declined.confirmCalls[0], /Merge PB into Peanut butter\? Peanut butter keeps its values/);
  assert.equal(list(declined, FOODS).length, 2);

  const app = await loadApp({ page: "nutrition-foods", storage });
  click(findButton(app.document, "Edit PB"));
  $(app, "#edit-merge-into").value = "keep";
  click($(app, "#edit-merge-button"));
  const foods = list(app, FOODS);
  assert.deepEqual(foods.map(({ id }) => id), ["keep"]);
  assert.equal(foods[0].nutrients.calories, 600);
  assert.deepEqual(foods[0].aliases, ["PB"]);
  assert.equal(findFoodByBarcode(foods, "333333333333").id, "keep");
  assert.equal(list(app, LINKS)[0].foodId, "keep");
  assert.equal(list(app, LINKS)[1].foodId, "other");
  const [logged] = list(app, LOG);
  assert.equal(logged.foodId, "keep");
  assert.equal(logged.calories, 90, "the day logged keeps its numbers");
  assert.match($(app, "#foods-notice").textContent, /Merged into Peanut butter/);
});

test("a merge fills in only what the kept food lacks", () => {
  const keep = makeFood({ id: "k", name: "Flour", conversions: { cup: 120 } });
  const gone = makeFood({ id: "g", name: "AP flour", brand: "Acme", barcode: "555555555555", nutrients: { calories: 360 }, serving: { amount: 30, unit: "g" }, package: { amount: 1000, unit: "g" }, conversions: { cup: 125, tbsp: 8 } });
  const merged = mergedFood(keep, gone);
  assert.equal(merged.id, "k");
  assert.equal(merged.name, "Flour");
  assert.equal(merged.brand, "Acme");
  assert.equal(merged.barcode, "555555555555");
  assert.equal(merged.nutrients.calories, 360);
  assert.deepEqual(merged.conversions, { cup: 120, tbsp: 8 });
  assert.deepEqual(merged.package, gone.package);

  const withOwn = makeFood({ id: "o", name: "Flour", nutrients: { calories: 340 }, barcode: "0555555555555" });
  const again = mergedFood(withOwn, gone);
  assert.equal(again.nutrients.calories, 340);
  assert.equal(again.serving, undefined, "a serving goes only with its numbers");
  assert.equal(again.otherBarcodes, undefined, "a leading zero is the same barcode");
});

test("a new barcode sends the old one to the earlier ones, so both still find the food", () => {
  const changed = relabelled(oats, "Oats", "999999999999");
  assert.equal(changed.barcode, "999999999999");
  assert.equal(changed.id, "oats");
  assert.deepEqual(changed.otherBarcodes, ["111111111111"]);
  assert.equal(findFoodByBarcode([changed], "111111111111").id, "oats");
  assert.equal(findFoodByBarcode([changed], "999999999999").id, "oats");
  assert.equal(relabelled(oats, "oats", "0111111111111").otherBarcodes, undefined);
  assert.deepEqual(foodFromLog({ name: "Oats", label: "40 g", per: { calories: 1 }, code: "999999999999" }, oats).otherBarcodes, ["111111111111"]);
});

test("going back to an earlier name takes it off the earlier names", () => {
  const renamed = relabelled(oats, "Porridge");
  assert.deepEqual(renamed.aliases, ["Oats"]);
  assert.deepEqual(relabelled(renamed, "Oats").aliases, ["Porridge"]);
});

test("a product with no numbers leaves the food's own alone", () => {
  const kept = withProduct(oats, { nutrients: {}, brand: "Other" });
  assert.equal(kept.nutrients.calories, 400);
  assert.equal(kept.brand, "Other");
  assert.equal(kept.name, "Oats");
});

test("a list with nothing pointing at the merged food is left as it is", () => {
  const untouched = [{ foodId: "a" }];
  assert.equal(repointed(untouched, "b", "c"), untouched);
});

test("a pantry save keeps a food's earlier names and barcodes", async () => {
  const food = makeFood({ id: "pantry-item-a", name: "A", aliases: ["B"], otherBarcodes: ["777777777777"] });
  await loadApp({ page: "pantry", storage: seed({ [FOODS]: [food], [LINKS]: [{ id: "pantry-item-a", kind: "pantry", itemId: "item-a", foodId: food.id }] }) });
  saveItemFood({ id: "item-a", name: "A", brand: "Acme" });
  const [saved] = JSON.parse(localStorage.getItem(FOODS));
  assert.deepEqual(saved.aliases, ["B"]);
  assert.deepEqual(saved.otherBarcodes, ["777777777777"]);
});
