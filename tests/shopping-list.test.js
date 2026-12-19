import test from "node:test";
import assert from "node:assert/strict";
import { createItem, toggleItem, VALID_STORES } from "../src/shopping-list.js";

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

test("rejects missing store", () => {
  assert.throws(() => createItem("Milk", 1, "", "item-1"), {
    message: "Store must be one of: Costco, Aldi, Walmart."
  });
});

test("rejects invalid store", () => {
  assert.throws(() => createItem("Milk", 1, "Target", "item-1"), {
    message: "Store must be one of: Costco, Aldi, Walmart."
  });
});

test("creates item with valid store options", () => {
  for (const store of VALID_STORES) {
    const item = createItem("Milk", 2, store, "item-1");
    assert.strictEqual(item.store, store);
    assert.strictEqual(item.quantity, 2);
  }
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
