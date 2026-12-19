import test from "node:test";
import assert from "node:assert/strict";
import { loadApp, findButton, click } from "./helpers.js";

const HISTORY_KEY = "shopping-list-history";

const HISTORY = [
  { id: "a", name: "Milk", brand: "Horizon", quantity: 2, store: "Costco", price: 3, purchasedAt: "2026-01-10T12:00:00.000Z" },
  { id: "b", name: "aspirin", quantity: 1, store: "", category: "Medical", price: 9, purchasedAt: "2026-03-10T12:00:00.000Z" },
  { id: "c", name: "Bread", quantity: 1, store: "Aldi", purchasedAt: "2026-02-10T12:00:00.000Z" }
];

function load() {
  return loadApp({ storage: { [HISTORY_KEY]: JSON.stringify(HISTORY) } });
}

function names(document) {
  return [...document.querySelectorAll("#history-list .item-name")].map((cell) => cell.textContent);
}

function sortBy(document, label) {
  click([...document.querySelectorAll("#history-table th button")].find((button) => button.textContent === label));
}

function setFilter(document, id, value) {
  const control = document.querySelector(id);
  control.value = value;
  control.dispatchEvent(new document.defaultView.Event("input", { bubbles: true }));
}

test("sorts latest first until a column heading is chosen, then toggles", async () => {
  const { document } = await load();
  assert.deepEqual(names(document), ["aspirin", "Bread", "Milk"]);

  sortBy(document, "Item");
  assert.deepEqual(names(document), ["aspirin", "Bread", "Milk"]);
  sortBy(document, "Item");
  assert.deepEqual(names(document), ["Milk", "Bread", "aspirin"]);
  assert.equal(document.querySelector('th[data-sort="name"]').getAttribute("aria-sort"), "descending");

  sortBy(document, "Purchased");
  assert.deepEqual(names(document), ["aspirin", "Bread", "Milk"]);
});

test("sorts totals as numbers, with missing values last in both directions", async () => {
  const { document } = await load();

  sortBy(document, "Total");
  assert.deepEqual(names(document), ["Milk", "aspirin", "Bread"]);
  sortBy(document, "Total");
  assert.deepEqual(names(document), ["aspirin", "Milk", "Bread"]);
});

test("filters by search text, category, store and date range", async () => {
  const cases = [
    ["#filter-text", "hori", ["Milk"]],
    ["#filter-text", "ASP", ["aspirin"]],
    ["#filter-category", "Grocery", ["Bread", "Milk"]],
    ["#filter-store", "", ["aspirin"]],
    ["#filter-store", "Aldi", ["Bread"]],
    ["#filter-from", "2026-02-10", ["aspirin", "Bread"]],
    ["#filter-to", "2026-02-10", ["Bread", "Milk"]]
  ];

  for (const [id, value, expected] of cases) {
    const { document } = await load();
    setFilter(document, id, value);
    assert.deepEqual(names(document), expected, `${id} = "${value}"`);
  }
});

test("filters combine, report no matches and can be cleared", async () => {
  const { document } = await load();
  const message = document.querySelector("#history-empty-message");

  setFilter(document, "#filter-category", "Grocery");
  setFilter(document, "#filter-text", "asp");
  assert.deepEqual(names(document), []);
  assert.equal(message.hidden, false);
  assert.equal(message.textContent, "No purchases match these filters.");

  document.querySelector("#history-filters").reset();
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.deepEqual(names(document), ["aspirin", "Bread", "Milk"]);
  assert.equal(message.hidden, true);
});

test("deleting while filtered removes only that entry", async () => {
  const { document } = await load();

  setFilter(document, "#filter-store", "Aldi");
  click(findButton(document, "Delete Bread from history"));
  setFilter(document, "#filter-store", "all");

  assert.deepEqual(names(document), ["aspirin", "Milk"]);
});
