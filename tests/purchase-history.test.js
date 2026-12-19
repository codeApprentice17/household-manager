import test from "node:test";
import assert from "node:assert/strict";
import { purchaseCompleted } from "../src/data/shopping-list.js";
import { STORAGE_KEY, loadApp, seedItems, makeItem, findButton, itemNames, click, addItemViaForm } from "./helpers.js";

const HISTORY_KEY = "shopping-list-history";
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

function tick(document, name) {
  click(document.querySelector(`#shopping-list input[aria-label="Mark ${name} complete"]`));
}

test("ticking an item moves it to the history, and both lists survive a reload", async () => {
  const app = await loadApp({ storage: seedItems([ITEMS[1], makeItem("item-4", "Tea", "Aldi", { price: 3.5 })]) });

  tick(app.document, "Tea");

  assert.deepEqual(itemNames(app.document), ["Bread"]);
  const history = await app.open("history");
  assert.deepEqual(historyNames(history.document), ["Tea"]);
  const cells = [...history.document.querySelectorAll("#history-list tr td")].map((cell) => cell.textContent);
  assert.deepEqual(cells.slice(1, 7), ["Tea", "", "Grocery", "1", "Aldi", "$3.50"]);
  assert.equal(findButton(app.document, "Move completed to history"), null);

  const reloaded = await app.reload();
  assert.deepEqual(itemNames(reloaded.document), ["Bread"]);
});

test("items already marked complete move to the history on load", async () => {
  const app = await loadApp({ storage: seedItems(ITEMS) });

  assert.deepEqual(itemNames(app.document), ["Bread"]);
  assert.equal(JSON.parse(app.window.localStorage.getItem(STORAGE_KEY)).length, 1);

  const reloaded = await app.open("history");
  assert.deepEqual(historyNames(reloaded.document), ["Milk", "Eggs"]);
});

const ENTRIES = [
  { id: "item-1", name: "Milk", quantity: 2, store: "Costco", price: 3.5, purchasedAt: "2026-01-15T12:00:30.000Z" },
  { id: "item-3", name: "Eggs", quantity: 1, store: "Walmart", purchasedAt: WHEN }
];

function loadHistory() {
  return loadApp({ page: "history", storage: { [HISTORY_KEY]: JSON.stringify(ENTRIES) } });
}

function saved(app) {
  return JSON.parse(app.window.localStorage.getItem(HISTORY_KEY));
}

function submitEdit(document, values) {
  const form = document.querySelector("#history-list form");
  for (const [name, value] of Object.entries(values)) {
    form.querySelector(`[name="${name}"]`).value = value;
  }
  form.dispatchEvent(new document.defaultView.Event("submit", { bubbles: true, cancelable: true }));
}

test("deleting a history entry removes only that entry, also after reload", async () => {
  const app = await loadHistory();

  click(findButton(app.document, "Delete Milk from history"));

  assert.deepEqual(historyNames(app.document), ["Eggs"]);
  const reloaded = await app.reload();
  assert.deepEqual(historyNames(reloaded.document), ["Eggs"]);
});

test("editing saves the new details and keeps the original timestamp", async () => {
  const app = await loadHistory();

  click(findButton(app.document, "Edit Milk in history"));
  submitEdit(app.document, { name: "Oat milk", quantity: "3", store: "Aldi", price: "" });

  assert.deepEqual(saved(app)[0], {
    id: "item-1", name: "Oat milk", quantity: 3, store: "Aldi", purchasedAt: ENTRIES[0].purchasedAt
  });
  assert.deepEqual(saved(app)[1], ENTRIES[1]);
  assert.equal(app.document.querySelector("#history-list form"), null);
});

test("the purchase date can be edited, keeping the time of day", async () => {
  const app = await loadHistory();

  click(findButton(app.document, "Edit Milk in history"));
  submitEdit(app.document, { purchasedAt: "2026-02-01" });

  const expected = new Date(ENTRIES[0].purchasedAt);
  expected.setFullYear(2026, 1, 1);
  assert.equal(saved(app)[0].purchasedAt, expected.toISOString());
});

test("cancelling or entering invalid values changes nothing", async () => {
  const app = await loadHistory();

  click(findButton(app.document, "Edit Milk in history"));
  submitEdit(app.document, { name: "   " });
  assert.deepEqual(saved(app), ENTRIES);

  click(findButton(app.document, "Cancel editing"));
  assert.deepEqual(historyNames(app.document), ["Milk", "Eggs"]);
  assert.deepEqual(saved(app), ENTRIES);
});

const PAST = [
  { id: "a", name: "Milk", quantity: 1, store: "Aldi", price: 2, purchasedAt: "2026-01-01T00:00:00.000Z" },
  { id: "b", name: "milk", quantity: 2, store: "Costco", price: 3.5, purchasedAt: "2026-03-01T00:00:00.000Z" },
  { id: "c", name: "Eggs", quantity: 12, store: "Walmart", purchasedAt: "2026-02-01T00:00:00.000Z" }
];

function enterName(document, name) {
  const input = document.querySelector("#item-input");
  input.value = name;
  input.dispatchEvent(new document.defaultView.Event("change", { bubbles: true }));
}

function formValues(document) {
  return ["#item-quantity", "#item-store", "#item-price"].map((id) => document.querySelector(id).value);
}

function suggestionNames(document) {
  return [...document.querySelectorAll("#item-suggestions [role='option']")].map((option) => option.textContent);
}

function type(document, text) {
  const input = document.querySelector("#item-input");
  input.value = text;
  input.dispatchEvent(new document.defaultView.Event("input", { bubbles: true }));
}

function press(document, key) {
  document.querySelector("#item-input").dispatchEvent(
    new document.defaultView.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })
  );
}

function loadPast() {
  return loadApp({ storage: { [HISTORY_KEY]: JSON.stringify(PAST) } });
}

test("matching names pop up while typing, each listed once", async () => {
  const { document } = await loadPast();
  const list = document.querySelector("#item-suggestions");
  assert.equal(list.hidden, true);

  type(document, "mi");
  assert.equal(list.hidden, false);
  assert.deepEqual(suggestionNames(document), ["milk"]);

  type(document, "g");
  assert.deepEqual(suggestionNames(document), ["Eggs"]);

  type(document, "zzz");
  assert.equal(list.hidden, true);

  type(document, "");
  assert.equal(list.hidden, true);
});

test("clicking a suggestion fills the form and closes the list", async () => {
  const { document } = await loadPast();

  type(document, "mi");
  click(document.querySelector("#item-suggestions [role='option']"));

  assert.equal(document.querySelector("#item-input").value, "milk");
  assert.deepEqual(formValues(document), ["2", "Costco", "3.5"]);
  assert.equal(document.querySelector("#item-suggestions").hidden, true);
});

test("a suggestion can be chosen with the keyboard or dismissed", async () => {
  const { document } = await loadPast();

  type(document, "eg");
  press(document, "Escape");
  assert.equal(document.querySelector("#item-suggestions").hidden, true);

  type(document, "eg");
  press(document, "ArrowDown");
  press(document, "Enter");
  assert.equal(document.querySelector("#item-input").value, "Eggs");
  assert.deepEqual(formValues(document), ["12", "Walmart", ""]);
});

test("fills the details of the most recent purchase", async () => {
  const { document } = await loadApp({ storage: { [HISTORY_KEY]: JSON.stringify(PAST) } });

  enterName(document, " MILK ");
  assert.deepEqual(formValues(document), ["2", "Costco", "3.5"]);

  enterName(document, "Eggs");
  assert.deepEqual(formValues(document), ["12", "Walmart", ""]);
});

test("leaves the form alone for an unknown name", async () => {
  const { document } = await loadApp({ storage: { [HISTORY_KEY]: JSON.stringify(PAST) } });

  enterName(document, "Mil");

  assert.deepEqual(formValues(document), ["1", "", ""]);
});

test("suggestions follow new purchases and deletions", async () => {
  const app = await loadApp({ storage: seedItems([makeItem("item-1", "Milk")]) });
  type(app.document, "milk");
  assert.deepEqual(suggestionNames(app.document), []);

  tick(app.document, "Milk");
  type(app.document, "milk");
  assert.deepEqual(suggestionNames(app.document), ["Milk"]);

  const history = await app.open("history");
  click(findButton(history.document, "Delete Milk from history"));
  const back = await history.open("list");
  type(back.document, "milk");
  assert.deepEqual(suggestionNames(back.document), []);
});

test("the history is a table with a header row, hidden while empty", async () => {
  const app = await loadApp({ storage: seedItems([makeItem("item-1", "Milk")]) });
  const empty = await app.open("history");
  assert.equal(empty.document.querySelector("#history-table").hidden, true);

  const list = await empty.open("list");
  tick(list.document, "Milk");
  const { document } = await list.open("history");
  const table = document.querySelector("#history-table");

  assert.equal(table.hidden, false);
  assert.deepEqual(
    [...table.querySelectorAll("thead th")].map((th) => th.textContent),
    ["Purchased", "Item", "Brand", "Category", "Qty", "Store", "Total", "Actions"]
  );
  assert.equal(table.querySelectorAll("tbody tr").length, 1);
});

test("rows are sorted latest first, also after a date is edited", async () => {
  const app = await loadApp({ page: "history", storage: { [HISTORY_KEY]: JSON.stringify(PAST) } });
  assert.deepEqual(historyNames(app.document), ["milk", "Eggs", "Milk"]);

  click(findButton(app.document, "Edit Eggs in history"));
  submitEdit(app.document, { purchasedAt: "2026-04-01" });

  assert.deepEqual(historyNames(app.document), ["Eggs", "milk", "Milk"]);
  const reloaded = await app.reload();
  assert.deepEqual(historyNames(reloaded.document), ["Eggs", "milk", "Milk"]);
});

test("items can be added with Trader Joe's or with no store, and moved to history", async () => {
  const app = await loadApp();
  const { document } = app;

  addItemViaForm(document, "Hummus", "1", "Trader Joe's");
  addItemViaForm(document, "Salt", "1", "");

  const headings = [...document.querySelectorAll("#shopping-list .section-heading")];
  assert.deepEqual(headings.map((el) => el.textContent), ["Trader Joe's", "No store"]);

  tick(document, "Salt");
  const history = await app.open("history");
  assert.equal(history.document.querySelector("#history-list tr td:nth-child(6)").textContent, "No store");
});

test("a history entry's store can be cleared", async () => {
  const app = await loadHistory();

  click(findButton(app.document, "Edit Milk in history"));
  submitEdit(app.document, { store: "" });

  assert.equal(saved(app)[0].store, "");
});
