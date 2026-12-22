import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

const PANTRY = "shopping-list-pantry";
const HISTORY = "shopping-list-history";
const FOODS = "shopping-list-foods";
const LINKS = "shopping-list-foodlinks";

async function setUp(stored) {
  const { window } = new JSDOM("<body></body>", { url: "http://localhost/" });
  for (const [key, value] of Object.entries(stored)) {
    window.localStorage.setItem(key, JSON.stringify(value));
  }
  for (const [key, value] of Object.entries({ window, document: window.document, localStorage: window.localStorage })) {
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  }
  const { migratePantryFoods } = await import("../src/data/food-migration.js");
  const list = (key) => JSON.parse(window.localStorage.getItem(key) ?? "[]");
  return { migratePantryFoods, list, window };
}

const oats = { id: "item-oats", name: "Oats", brand: "Acme", servingSize: "40 g", nutrition: { calories: "152", protein: "5.2", fat: "" } };

test("an item's serving numbers become numbers per 100 g, and the item is linked", async () => {
  const { migratePantryFoods, list } = await setUp({ [PANTRY]: [oats] });
  assert.equal(migratePantryFoods(), 1);
  const [food] = list(FOODS);
  assert.equal(food.id, "pantry-item-oats");
  assert.deepEqual(food.nutrients, { calories: 380, protein: 13 });
  assert.deepEqual(food.serving, { amount: 40, unit: "g" });
  assert.equal(food.brand, "Acme");
  assert.deepEqual(list(LINKS), [{ id: "pantry-item-oats", kind: "pantry", itemId: "item-oats", foodId: "pantry-item-oats" }]);
});

test("running again changes nothing, and leaves edited foods alone", async () => {
  const { migratePantryFoods, list } = await setUp({ [PANTRY]: [oats] });
  migratePantryFoods();
  const edited = list(FOODS).map((food) => ({ ...food, name: "Porridge oats" }));
  localStorage.setItem(FOODS, JSON.stringify(edited));
  assert.equal(migratePantryFoods(), 0);
  assert.equal(list(FOODS)[0].name, "Porridge oats");
  assert.equal(list(FOODS).length, 1);
  assert.equal(list(LINKS).length, 1);
});

test("the pantry's own records are not changed", async () => {
  const { migratePantryFoods, list } = await setUp({ [PANTRY]: [oats] });
  migratePantryFoods();
  assert.deepEqual(list(PANTRY), [oats]);
});

test("nutrition with a serving that is not in g or ml stays in the pantry, never guessed", async () => {
  const { migratePantryFoods, list } = await setUp({ [PANTRY]: [{ id: "item-bar", name: "Bar", servingSize: "1 bar", nutrition: { calories: "200" } }] });
  assert.equal(migratePantryFoods(), 1);
  assert.equal(list(FOODS)[0].nutrients, undefined);
});

test("items with nothing to carry over get no food, and a shared barcode shares a food", async () => {
  const history = [
    { id: "h1", name: "Rice", barcode: "0123456789012", purchasedAt: "2026-01-01T00:00:00Z" },
    { id: "h2", name: "Rice 1kg", barcode: "0123456789012", purchasedAt: "2026-01-02T00:00:00Z" },
    { id: "h3", name: "Salt", purchasedAt: "2026-01-03T00:00:00Z" }
  ];
  const { migratePantryFoods, list } = await setUp({ [HISTORY]: history });
  assert.equal(migratePantryFoods(), 2);
  assert.deepEqual(list(FOODS).map((food) => food.id), ["0123456789012"]);
  assert.equal(new Set(list(LINKS).map((link) => link.foodId)).size, 1);
});
