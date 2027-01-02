import test from "node:test";
import assert from "node:assert/strict";
import { loadApp, findButton, click } from "./helpers.js";

const HISTORY_KEY = "shopping-list-history";

const HISTORY = [
  { id: "a", name: "Milk", brand: "Horizon", quantity: 2, store: "Costco", price: 3, purchasedAt: "2026-01-10T12:00:00.000" },
  { id: "b", name: "aspirin", quantity: 1, store: "", category: "Medical", price: 9, purchasedAt: "2026-03-10T12:00:00.000" },
  { id: "c", name: "Bread", quantity: 1, store: "Aldi", purchasedAt: "2026-02-10T12:00:00.000" }
];

function load() {
  return loadApp({ page: "history", storage: { [HISTORY_KEY]: JSON.stringify(HISTORY) } });
}

function names(document) {
  return [...document.querySelectorAll("#history-list .item-name")].map((cell) => cell.textContent);
}

function tickBox(document, group, label) {
  [...document.querySelectorAll(`${group} label`)]
    .find((element) => element.textContent === label)
    .querySelector("input")
    .click();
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

test("filters by search text and date range", async () => {
  const cases = [
    ["#filter-text", "hori", ["Milk"]],
    ["#filter-text", "ASP", ["aspirin"]],
    ["#filter-from", "2026-02-10", ["aspirin", "Bread"]],
    ["#filter-to", "2026-02-10", ["Bread", "Milk"]]
  ];

  for (const [id, value, expected] of cases) {
    const { document } = await load();
    setFilter(document, id, value);
    assert.deepEqual(names(document), expected, `${id} = "${value}"`);
  }
});

test("ticked boxes show entries that match any of them", async () => {
  const { document } = await load();

  tickBox(document, "#filter-categories", "Medical");
  assert.deepEqual(names(document), ["aspirin"]);

  tickBox(document, "#filter-stores", "Aldi");
  assert.deepEqual(names(document), ["aspirin", "Bread"]);

  tickBox(document, "#filter-stores", "Costco");
  assert.deepEqual(names(document), ["aspirin", "Bread", "Milk"]);

  tickBox(document, "#filter-categories", "Medical");
  assert.deepEqual(names(document), ["Bread", "Milk"]);
});

test("the purchase date is first and shows no time, but the timestamp is kept", async () => {
  const { document } = await load();
  const cell = document.querySelector("#history-list tr td");

  assert.equal(cell.textContent, new Date(HISTORY[1].purchasedAt).toLocaleDateString(undefined, { dateStyle: "medium" }));
  assert.equal(cell.querySelector("time").dateTime, HISTORY[1].purchasedAt);
});

test("search narrows the ticked matches, reports none and can be cleared", async () => {
  const { document } = await load();
  const message = document.querySelector("#history-empty-message");

  tickBox(document, "#filter-categories", "Grocery");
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

  tickBox(document, "#filter-stores", "Aldi");
  click(findButton(document, "Delete Bread from history"));
  // With its only purchase gone, so is the Aldi box
  assert.equal(document.querySelector('#filter-stores input[value="Aldi"]'), null);

  assert.deepEqual(names(document), ["aspirin", "Milk"]);
});

test("clearing the filters also restores the default sort", async () => {
  const { document } = await load();
  sortBy(document, "Total");
  assert.deepEqual(names(document), ["Milk", "aspirin", "Bread"]);

  click(findButton(document, "Clear filters"));
  await new Promise((resolve) => setTimeout(resolve, 10));

  assert.deepEqual(names(document), ["aspirin", "Bread", "Milk"]);
  assert.equal(document.querySelector('th[data-sort="purchasedAt"]').getAttribute("aria-sort"), "descending");
  assert.equal(document.querySelector('th[data-sort="total"]').hasAttribute("aria-sort"), false);
});
