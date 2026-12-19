import test from "node:test";
import assert from "node:assert/strict";
import { purchaseCompleted } from "../src/shopping-list.js";
import { STORAGE_KEY, loadApp, seedItems, makeItem, findButton, itemNames, click } from "./helpers.js";

const HISTORY_KEY = "shopping-list-history";
const BUTTON = "Move completed to history";
const WHEN = "2026-01-15T12:00:00.000Z";

const ITEMS = [
  makeItem("item-1", "Milk", "Costco", { completed: true, quantity: 2, price: 3.5 }),
  makeItem("item-2", "Bread", "Aldi"),
  makeItem("item-3", "Eggs", "Walmart", { completed: true })
];

function historyNames(document) {
  return [...document.querySelectorAll("#history-list .item-name")].map((el) => el.textContent);
}

test("moves only completed items, keeping their details, newest first", () => {
  const older = { id: "old", name: "Jam", purchasedAt: "2025-12-01T00:00:00.000Z" };
  const result = purchaseCompleted(ITEMS, [older], WHEN);

  assert.deepEqual(result.items, [ITEMS[1]]);
  assert.deepEqual(result.history, [
    { id: "item-1", name: "Milk", quantity: 2, store: "Costco", price: 3.5, purchasedAt: WHEN },
    { id: "item-3", name: "Eggs", quantity: 1, store: "Walmart", purchasedAt: WHEN },
    older
  ]);
});

test("the button transfers completed items and both lists survive a reload", async () => {
  const app = await loadApp({ storage: seedItems(ITEMS) });

  click(findButton(app.document, BUTTON));

  assert.deepEqual(itemNames(app.document), ["Bread"]);
  assert.deepEqual(historyNames(app.document), ["Milk", "Eggs"]);
  assert.match(app.document.querySelector("#history-list li").textContent, /Qty: 2 · Costco · \$3\.50/);
  assert.equal(findButton(app.document, BUTTON).disabled, true);
  assert.equal(JSON.parse(app.window.localStorage.getItem(STORAGE_KEY)).length, 1);
  assert.equal(JSON.parse(app.window.localStorage.getItem(HISTORY_KEY)).length, 2);

  const reloaded = await app.reload();
  assert.deepEqual(itemNames(reloaded.document), ["Bread"]);
  assert.deepEqual(historyNames(reloaded.document), ["Milk", "Eggs"]);
});

test("the button is disabled until an item is marked complete", async () => {
  const { document } = await loadApp({ storage: seedItems([makeItem("item-1", "Milk")]) });

  assert.equal(findButton(document, BUTTON).disabled, true);
  click(document.querySelector("#shopping-list input[type='checkbox']"));
  assert.equal(findButton(document, BUTTON).disabled, false);
});

test("'Delete all' leaves the purchase history alone", async () => {
  const { document } = await loadApp({ storage: seedItems(ITEMS) });

  click(findButton(document, BUTTON));
  click(findButton(document, "Delete all"));

  assert.deepEqual(historyNames(document), ["Milk", "Eggs"]);
});
