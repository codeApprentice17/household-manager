import test from "node:test";
import assert from "node:assert/strict";
import { createItem, toggleItem } from "../src/data/shopping-list.js";

test("creates an incomplete item with trimmed text", () => {
  assert.deepEqual(createItem("  Milk  ", 1, "Costco", "item-1"), {
    id: "item-1",
    name: "Milk",
    completed: false,
    quantity: 1,
    store: "Costco"
  });
});

test("rejects an empty item name", () => {
  assert.throws(() => createItem("   ", 1, "Costco", "item-1"), {
    message: "Item name cannot be empty."
  });
});

test("rejects invalid quantity (zero)", () => {
  assert.throws(() => createItem("Milk", 0, "Costco", "item-1"), {
    message: "Quantity must be a positive integer."
  });
});

test("rejects invalid quantity (negative)", () => {
  assert.throws(() => createItem("Milk", -1, "Costco", "item-1"), {
    message: "Quantity must be a positive integer."
  });
});

test("rejects invalid quantity (decimal)", () => {
  assert.throws(() => createItem("Milk", 1.5, "Costco", "item-1"), {
    message: "Quantity must be a positive integer."
  });
});

test("accepts an item without a store", () => {
  assert.strictEqual(createItem("Milk", 1, "", "item-1").store, "");
});

test("takes any store, without the spaces around it", () => {
  assert.strictEqual(createItem("Milk", 2, " Target ", "item-1").store, "Target");
});

test("toggles the selected item to complete", () => {
  const items = [{ id: "item-1", name: "Milk", completed: false }];

  assert.deepEqual(toggleItem(items, "item-1"), [
    { id: "item-1", name: "Milk", completed: true }
  ]);
});

test("toggles an item back to incomplete and leaves other items unchanged", () => {
  const items = [
    { id: "item-1", name: "Milk", completed: true },
    { id: "item-2", name: "Bread", completed: false }
  ];

  assert.deepEqual(toggleItem(items, "item-1"), [
    { id: "item-1", name: "Milk", completed: false },
    { id: "item-2", name: "Bread", completed: false }
  ]);
});

test("leaves the list unchanged when the item ID is not found", () => {
  const items = [{ id: "item-1", name: "Milk", completed: false }];

  assert.deepEqual(toggleItem(items, "missing"), items);
});
