import test from "node:test";
import assert from "node:assert/strict";
import { createItem, toggleItem } from "../src/shopping-list.js";

test("creates an incomplete item with trimmed text", () => {
  assert.deepEqual(createItem("  Milk  ", "item-1"), {
    id: "item-1",
    name: "Milk",
    completed: false
  });
});

test("rejects an empty item name", () => {
  assert.throws(() => createItem("   ", "item-1"), {
    message: "Item name cannot be empty."
  });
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
