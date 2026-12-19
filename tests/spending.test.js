import test from "node:test";
import assert from "node:assert/strict";
import { spendingByPeriod, spendingByCategory, spendingByStore } from "../src/spending.js";
import { loadApp, findButton, click } from "./helpers.js";

const HISTORY_KEY = "shopping-list-history";

// Midday timestamps keep each purchase on the same calendar day in any time zone
const HISTORY = [
  { id: "a", name: "Milk", quantity: 3, store: "Costco", price: 0.1, purchasedAt: "2026-01-05T12:00:00.000Z" },
  { id: "b", name: "Aspirin", quantity: 1, store: "", category: "Medical", price: 9, purchasedAt: "2026-01-11T12:00:00.000Z" },
  { id: "c", name: "Bread", quantity: 2, store: "Costco", price: 2, purchasedAt: "2026-03-10T12:00:00.000Z" },
  { id: "d", name: "Gift", quantity: 1, store: "Aldi", purchasedAt: "2027-02-01T12:00:00.000Z" }
];

function load() {
  return loadApp({ storage: { [HISTORY_KEY]: JSON.stringify(HISTORY) } });
}

function chart(document, id) {
  return [...document.querySelectorAll(`${id} li`)].map((row) => [
    row.querySelector(".bar-label").textContent,
    row.querySelector(".bar-value").textContent
  ]);
}

test("totals by category and store use quantity and skip unpriced entries", () => {
  assert.deepEqual(spendingByCategory(HISTORY), [{ name: "Medical", amount: 9 }, { name: "Grocery", amount: 4.3 }]);
  assert.deepEqual(spendingByStore(HISTORY), [{ name: "No store", amount: 9 }, { name: "Costco", amount: 4.3 }]);
});

test("totals by period run oldest first and keep empty periods", () => {
  assert.deepEqual(spendingByPeriod(HISTORY, "month"), [
    { start: "2026-01-01", amount: 9.3 },
    { start: "2026-02-01", amount: 0 },
    { start: "2026-03-01", amount: 4 }
  ]);
  assert.deepEqual(spendingByPeriod(HISTORY, "year"), [{ start: "2026-01-01", amount: 13.3 }]);
  // 5 and 11 January 2026 are the Monday and Sunday of one week
  assert.deepEqual(spendingByPeriod(HISTORY, "week")[0], { start: "2026-01-05", amount: 9.3 });
  assert.equal(spendingByPeriod(HISTORY, "day").length, 65);
  assert.deepEqual(spendingByPeriod([], "day"), []);
});

test("the page shows the three charts and the total", async () => {
  const { document } = await load();

  assert.deepEqual(chart(document, "#spending-by-category"), [["Medical", "$9.00"], ["Grocery", "$4.30"]]);
  assert.deepEqual(chart(document, "#spending-by-store"), [["No store", "$9.00"], ["Costco", "$4.30"]]);
  assert.equal(chart(document, "#spending-by-period").length, 3);
  assert.match(document.querySelector("#spending-summary").textContent, /Total spent: \$13\.30; 1 purchase has no price/);
});

test("the charts follow the interval, the filters and deletions", async () => {
  const { document } = await load();
  const interval = document.querySelector("#spending-interval");

  interval.value = "year";
  interval.dispatchEvent(new document.defaultView.Event("change", { bubbles: true }));
  assert.equal(chart(document, "#spending-by-period").length, 1);

  const costco = [...document.querySelectorAll("#filter-stores label")].find((label) => label.textContent === "Costco");
  costco.querySelector("input").click();
  assert.deepEqual(chart(document, "#spending-by-category"), [["Grocery", "$4.30"]]);

  click(findButton(document, "Delete Bread from history"));
  assert.deepEqual(chart(document, "#spending-by-category"), [["Grocery", "$0.30"]]);
});

test("the spending section is hidden while there is no history", async () => {
  const { document } = await loadApp();

  assert.equal(document.querySelector("#spending").hidden, true);
});
