import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { budgetStatus } from "../src/budgets.js";
import { spendingByPeriod, spendingByCategory, spendingByStore, presetRange } from "../src/spending.js";
import { loadApp } from "./helpers.js";

const HISTORY_KEY = "shopping-list-history";

// Midday timestamps keep each purchase on the same calendar day in any time zone
const HISTORY = [
  { id: "a", name: "Milk", quantity: 3, store: "Costco", price: 0.1, purchasedAt: "2026-01-05T12:00:00.000Z" },
  { id: "b", name: "Aspirin", quantity: 1, store: "", category: "Medical", price: 9, purchasedAt: "2026-01-11T12:00:00.000Z" },
  { id: "c", name: "Bread", quantity: 2, store: "Costco", price: 2, purchasedAt: "2026-03-10T12:00:00.000Z" },
  { id: "d", name: "Gift", quantity: 1, store: "Aldi", purchasedAt: "2027-02-01T12:00:00.000Z" }
];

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

let loadCount = 0;

function chart(document, id) {
  return [...document.querySelectorAll(`${id} li`)].map((row) => [
    row.querySelector(".bar-label").textContent,
    row.querySelector(".bar-value").textContent
  ]);
}

// Loads spending.html with the given history, then runs its script against it
async function loadPage(history) {
  const html = readFileSync(new URL("../spending.html", import.meta.url), "utf8");
  const { window } = new JSDOM(html, { url: "http://localhost/" });
  window.localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  for (const key of ["window", "document", "localStorage"]) {
    Object.defineProperty(globalThis, key, { value: key === "window" ? window : window[key], configurable: true, writable: true });
  }
  loadCount += 1;
  await import(`../src/spending-page.js?load=${loadCount}`);
  return window.document;
}

function set(document, id, value) {
  const control = document.querySelector(id);
  control.value = value;
  control.dispatchEvent(new document.defaultView.Event("input", { bubbles: true }));
}

test("each preset ends today and has its own interval", () => {
  const today = new Date(2026, 11, 19);
  assert.deepEqual(presetRange("this-month", today), { from: "2026-12-01", to: "2026-12-19", interval: "week" });
  assert.deepEqual(presetRange("past-week", today), { from: "2026-12-13", to: "2026-12-19", interval: "day" });
  assert.deepEqual(presetRange("past-month", today), { from: "2026-11-19", to: "2026-12-19", interval: "week" });
  assert.deepEqual(presetRange("past-year", today), { from: "2025-12-19", to: "2026-12-19", interval: "month" });
});

test("presets cope with shorter months and leap days", () => {
  assert.equal(presetRange("past-month", new Date(2026, 2, 31)).from, "2026-02-28");
  assert.equal(presetRange("past-month", new Date(2026, 0, 15)).from, "2025-12-15");
  assert.equal(presetRange("past-year", new Date(2028, 1, 29)).from, "2027-02-28");
});

test("the page starts on this month and counts only that", async () => {
  const document = await loadPage([
    { id: "r", name: "Tea", quantity: 2, store: "Aldi", price: 1.5, purchasedAt: new Date().toISOString() },
    { id: "o", name: "Old", quantity: 1, store: "Costco", price: 100, purchasedAt: "2020-01-05T12:00:00.000Z" }
  ]);

  const range = presetRange("this-month", new Date());
  assert.equal(document.querySelector("#spending-from").value, range.from);
  assert.equal(document.querySelector("#spending-to").value, range.to);
  assert.equal(document.querySelector("#spending-summary").textContent, "Total spent: $3.00.");
  assert.deepEqual(chart(document, "#spending-by-store"), [["Aldi", "$3.00"]]);
});

test("a preset button sets the range and interval and is marked until they change", async () => {
  const document = await loadPage(HISTORY);

  for (const name of ["past-week", "past-month", "past-year"]) {
    const button = document.querySelector(`[data-preset="${name}"]`);
    button.click();
    const range = presetRange(name, new Date());
    assert.equal(document.querySelector("#spending-from").value, range.from);
    assert.equal(document.querySelector("#spending-to").value, range.to);
    assert.equal(document.querySelector("#spending-interval").value, range.interval);
    assert.equal(button.getAttribute("aria-pressed"), "true");
  }

  set(document, "#spending-from", "2026-01-01");
  assert.equal(document.querySelector('#spending-presets [aria-pressed="true"]'), null);
});

test("a chosen date range and interval redraw the charts, keeping empty periods", async () => {
  const document = await loadPage(HISTORY);
  assert.equal(document.querySelector("#spending-summary").textContent, "No purchases in this date range.");

  set(document, "#spending-from", "2026-01-01");
  set(document, "#spending-to", "2026-04-30");
  set(document, "#spending-interval", "month");

  assert.deepEqual(chart(document, "#spending-by-period").map(([, amount]) => amount), ["$9.30", "$0.00", "$4.00", "$0.00"]);
  assert.deepEqual(chart(document, "#spending-by-category"), [["Medical", "$9.00"], ["Grocery", "$4.30"]]);

  set(document, "#spending-from", "2026-05-01");
  assert.equal(document.querySelector("#spending-summary").textContent, "The From date is after the To date.");
  assert.deepEqual(chart(document, "#spending-by-category"), []);
});


function tick(document, group, label) {
  [...document.querySelectorAll(`${group} label`)]
    .find((element) => element.textContent === label)
    .querySelector("input")
    .click();
}

test("ticked categories and stores limit the charts to purchases matching any of them", async () => {
  const document = await loadPage(HISTORY);
  set(document, "#spending-from", "2026-01-01");
  set(document, "#spending-to", "2026-12-31");
  const summary = document.querySelector("#spending-summary");

  tick(document, "#spending-categories", "Medical");
  assert.equal(summary.textContent, "Total spent: $9.00.");

  tick(document, "#spending-stores", "Costco");
  assert.equal(summary.textContent, "Total spent: $13.30.");

  document.querySelector("#spending-clear").click();
  assert.equal(document.querySelectorAll("#spending-range input:checked").length, 0);
  assert.equal(document.querySelector("#spending-from").value, "2026-01-01");

  tick(document, "#spending-stores", "Walmart");
  assert.equal(summary.textContent, "No purchases in this date range match these filters.");
  assert.deepEqual(chart(document, "#spending-by-store"), []);
});

test("budget status covers this calendar month only", () => {
  const entry = (purchasedAt, price, extra = {}) => ({ id: purchasedAt + price, name: "x", quantity: 1, price, purchasedAt, ...extra });
  const rows = budgetStatus(
    [entry("2026-12-02T12:00:00.000Z", 30.1), entry("2026-12-03T12:00:00.000Z", 0.2), entry("2026-11-30T12:00:00.000Z", 99), entry("2026-12-04T12:00:00.000Z", 60, { category: "Auto" })],
    [{ id: "Auto", amount: 50 }, { id: "Grocery", amount: 100 }],
    "2026-12-19"
  );
  assert.deepEqual(rows, [
    { category: "Grocery", limit: 100, spent: 30.3, left: 69.7 },
    { category: "Auto", limit: 50, spent: 60, left: -10 }
  ]);
});

test("budgets are set, checked, shown and removed", async () => {
  const now = new Date().toISOString();
  const document = await loadPage([{ id: "1", name: "Milk", quantity: 1, price: 12, store: "", purchasedAt: now }]);
  const window = document.defaultView;
  const click = (selector) => document.querySelector(selector).dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  const submit = () => document.querySelector("#budget-form").dispatchEvent(new window.Event("submit", { cancelable: true }));
  const grocery = () => document.querySelector('#budget-fields input[data-category="Grocery"]');

  click("#edit-budgets");
  grocery().value = "0";
  submit();
  assert.match(document.querySelector("#budget-message").textContent, /Grocery: enter an amount above zero/);

  grocery().value = "10";
  submit();
  assert.match(document.querySelector("#budget-list").textContent, /Grocery\$12\.00 of \$10\.00⚠ Over by \$2\.00/);
  assert.equal(document.querySelector("#budget-list li").classList.contains("over"), true);

  click("#edit-budgets");
  grocery().value = "";
  submit();
  assert.equal(document.querySelectorAll("#budget-list li").length, 0);
  assert.equal(document.querySelector("#budgets-note").textContent, "No budgets set.");
});
