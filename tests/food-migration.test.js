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

const OUTBOX = "shopping-list-outbox";
const serverConfirms = () => localStorage.removeItem(OUTBOX);

test("a record keeps the old fields until the server has its food, and then gives them up", async () => {
  const { migratePantryFoods, list } = await setUp({ [PANTRY]: [{ ...oats, quantity: 2, expires: "2030-01-01" }] });
  migratePantryFoods();
  assert.deepEqual(list(PANTRY)[0].nutrition, oats.nutrition, "the food has not reached the server yet");
  migratePantryFoods();
  assert.deepEqual(list(PANTRY)[0].nutrition, oats.nutrition, "still waiting");

  serverConfirms();
  migratePantryFoods();
  const [record] = list(PANTRY);
  assert.equal(record.nutrition, undefined);
  assert.equal(record.servingSize, undefined);
  assert.deepEqual([record.id, record.name, record.brand, record.quantity, record.expires], ["item-oats", "Oats", "Acme", 2, "2030-01-01"], "the rest stays");
  assert.equal(list(FOODS)[0].nutrients.calories, 380, "and the numbers are in the food");
});

test("the old fields are never cleared while they are the only copy", async () => {
  const numbers = { id: "item-a", name: "A", servingSize: "1 a", nutrition: { calories: 50 } };
  const { migratePantryFoods, list } = await setUp({
    [PANTRY]: [numbers],
    [FOODS]: [{ id: "gone", name: "Other", basis: { amount: 100, unit: "g" } }],
    [LINKS]: [{ id: "pantry-item-a", kind: "pantry", itemId: "item-a", foodId: "missing" }]
  });
  serverConfirms();
  migratePantryFoods();
  assert.deepEqual(list(PANTRY)[0].nutrition, numbers.nutrition, "the link points at no food");
});

test("a food with its own numbers wins, and nothing is brought back for a food taken back with Undo", async () => {
  const own = { id: "pantry-item-a", name: "A", basis: { amount: 100, unit: "g" }, nutrients: { calories: 5 } };
  const records = [
    { id: "item-a", name: "A", servingSize: "40 g", nutrition: { calories: 999 } },
    { id: "item-b", name: "B", servingSize: "1 b", nutrition: { calories: 70 } }
  ];
  const { migratePantryFoods, list } = await setUp({
    [PANTRY]: records,
    [FOODS]: [own],
    [LINKS]: [{ id: "pantry-item-a", kind: "pantry", itemId: "item-a", foodId: own.id }, { id: "pantry-item-b", kind: "pantry", itemId: "item-b", declined: true }]
  });
  serverConfirms();
  migratePantryFoods();
  assert.deepEqual(list(FOODS).map(({ name, nutrients }) => [name, nutrients?.calories]), [["A", 5]]);
  const [a, b] = list(PANTRY);
  assert.equal(a.nutrition, undefined);
  assert.deepEqual(b.nutrition, { calories: 70 }, "kept, unread");
});

test("a record with nothing usable in its old fields gives them up", async () => {
  const food = { id: "pantry-item-a", name: "A", basis: { amount: 100, unit: "g" } };
  const { migratePantryFoods, list } = await setUp({
    [PANTRY]: [{ id: "item-a", name: "A", servingSize: "1 a", nutrition: { calories: "" } }],
    [FOODS]: [food],
    [LINKS]: [{ id: "pantry-item-a", kind: "pantry", itemId: "item-a", foodId: food.id }]
  });
  serverConfirms();
  migratePantryFoods();
  assert.equal(list(PANTRY)[0].servingSize, undefined);
});

test("nutrition with a serving that is not in g or ml is kept as a portion, never guessed", async () => {
  const { migratePantryFoods, list } = await setUp({ [PANTRY]: [{ id: "item-bar", name: "Bar", servingSize: "1 bar", nutrition: { calories: "200" } }] });
  assert.equal(migratePantryFoods(), 1);
  assert.equal(list(FOODS)[0].nutrients, undefined);
  assert.deepEqual(list(FOODS)[0].portion, { label: "1 bar", nutrients: { calories: 200 } });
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
