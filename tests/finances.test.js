import test from "node:test";
import assert from "node:assert/strict";
import { loadApp, findButton, click } from "./helpers.js";
import { createIncome } from "../src/data/income.js";
import { dueIncome } from "../src/data/recurring.js";
import { cashflowByPeriod } from "../src/data/cashflow.js";
import { localDay } from "../src/data/shopping-list.js";

const INCOME_KEY = "shopping-list-income";
const HISTORY_KEY = "shopping-list-history";

const stored = (app, key = INCOME_KEY) => JSON.parse(app.window.localStorage.getItem(key) ?? "[]");

function fill(app, prefix, values) {
  for (const [name, value] of Object.entries(values)) {
    app.document.querySelector(`#${prefix}-${name}`).value = value;
  }
  app.document.querySelector(`#${prefix}-form`).dispatchEvent(new app.window.Event("submit", { cancelable: true }));
}

const paycheck = { id: "pay", source: "Acme", amount: 1000, type: "Paycheck", every: 2, unit: "week", start: "2026-01-02", paidThrough: "" };

test("income needs a source, an amount above zero and a date", () => {
  const good = { source: " Acme ", amount: "1200.50", type: "Other", date: "2026-03-01" };
  assert.deepEqual(createIncome(good, "1"), { id: "1", source: "Acme", amount: 1200.5, type: "Other", date: "2026-03-01" });
  for (const bad of [{ source: " " }, { amount: "0" }, { amount: "-5" }, { amount: "1.234" }, { date: "" }]) {
    assert.throws(() => createIncome({ ...good, ...bad }), Error, JSON.stringify(bad));
  }
});

test("repeating income arrives once for each date that has passed", () => {
  const first = dueIncome([paycheck], "2026-01-30");
  assert.deepEqual(first.entries.map((entry) => entry.date), ["2026-01-02", "2026-01-16", "2026-01-30"]);
  assert.deepEqual(first.entries[0], { id: "recurring-pay-2026-01-02", source: "Acme", amount: 1000, type: "Paycheck", date: "2026-01-02" });
  assert.equal(first.records.length, 4);
  assert.equal(dueIncome(first.records, "2026-01-30").entries.length, 0);

  // One that was deleted stays deleted
  const kept = first.records.filter((record) => record.id !== "recurring-pay-2026-01-16");
  assert.equal(dueIncome(kept, "2026-01-30").entries.length, 0);
});

test("cash flow sets income against priced purchases in each period", () => {
  const history = [
    { id: "a", name: "Milk", quantity: 2, price: 0.1, purchasedAt: "2026-01-05T12:00:00.000" },
    { id: "b", name: "Rent", quantity: 1, price: 900, purchasedAt: "2026-03-01T12:00:00.000" },
    { id: "c", name: "Gift", quantity: 1, purchasedAt: "2026-02-01T12:00:00.000" }
  ];
  const income = [{ id: "1", source: "Acme", amount: 500.3, date: "2026-01-15" }];
  assert.deepEqual(cashflowByPeriod(history, income, "month"), [
    { start: "2026-01-01", in: 500.3, out: 0.2, net: 500.1 },
    { start: "2026-02-01", in: 0, out: 0, net: 0 },
    { start: "2026-03-01", in: 0, out: 900, net: -900 }
  ]);
  assert.deepEqual(cashflowByPeriod(history, income, "month", { from: "2026-03-01", to: "2026-03-31" }), [
    { start: "2026-03-01", in: 0, out: 900, net: -900 }
  ]);
  assert.deepEqual(cashflowByPeriod([], [], "month"), []);
});

test("income is added, edited and deleted", async () => {
  const app = await loadApp({ page: "income" });
  const { document } = app;

  click(document.querySelector("#show-income-form"));
  fill(app, "income", { date: "2026-03-01", source: "Acme", amount: "" });
  assert.match(document.querySelector("#income-message").textContent, /amount/);
  assert.deepEqual(stored(app), []);

  fill(app, "income", { date: "2026-03-01", source: "Acme", amount: "1500" });
  assert.equal(stored(app).length, 1);
  assert.match(document.querySelector("#income-list").textContent, /Acme.*\$1500\.00 · Paycheck/);

  click(document.querySelector("#income-list .edit-button"));
  fill(app, "income", { amount: "1600" });
  assert.deepEqual(stored(app).map((entry) => entry.amount), [1600]);

  click(document.querySelector("#income-list .delete-button"));
  assert.deepEqual(stored(app), []);
  assert.equal(document.querySelector("#income-empty-message").hidden, false);
});

test("repeating income is set up on the Recurring page, apart from purchases", async () => {
  const app = await loadApp({ page: "recurring" });
  const { document } = app;

  click(findButton(document, "+ Add repeating income"));
  fill(app, "paid", { source: "Acme", amount: "1000", every: "2", unit: "week", start: localDay(new Date()) });

  const records = stored(app);
  assert.deepEqual(records.map((record) => Boolean(record.every)), [true, false]);
  assert.deepEqual(stored(app, "shopping-list-recurring"), []);
  assert.deepEqual(stored(app, HISTORY_KEY), []);
  assert.match(document.querySelector("#paid-status").textContent, /Added 1 payment/);

  click(findButton(document, "Delete repeating Acme"));
  assert.deepEqual(stored(app).map((record) => record.source), ["Acme"]);
  assert.equal(document.querySelector("#paid-empty-message").hidden, false);
});

test("the cash flow page shows the totals and each period", async () => {
  const today = localDay(new Date());
  const { document } = await loadApp({
    page: "cashflow",
    storage: {
      [INCOME_KEY]: JSON.stringify([{ id: "1", source: "Acme", amount: 100, type: "Paycheck", date: today }]),
      [HISTORY_KEY]: JSON.stringify([
        { id: "a", name: "TV", quantity: 1, price: 130, purchasedAt: new Date().toISOString() },
        { id: "b", name: "Gift", quantity: 1, purchasedAt: new Date().toISOString() }
      ])
    }
  });

  assert.equal(document.querySelector("#cashflow-in").textContent, "$100.00");
  assert.equal(document.querySelector("#cashflow-out").textContent, "$130.00");
  assert.equal(document.querySelector("#cashflow-net").textContent, "−$30.00");
  assert.match(document.querySelector("#cashflow-summary").textContent, /1 purchase has no price/);
  // The past year by month, this one first
  const periods = document.querySelectorAll("#cashflow-periods li");
  assert.equal(periods.length, 13);
  assert.match(periods[0].textContent, /Net −\$30\.00.*In\$100\.00Out\$130\.00/);
});

test("repeating income with a past pay date asks first, and declining saves nothing", async () => {
  const app = await loadApp({ page: "recurring", confirmResult: false });
  click(findButton(app.document, "+ Add repeating income"));
  const start = new Date();
  start.setDate(start.getDate() - 28);
  fill(app, "paid", { source: "Acme", amount: "1000", every: "2", unit: "week", start: localDay(start) });

  assert.equal(app.confirmCalls.length, 1);
  assert.match(app.confirmCalls[0], /adds 3 payments to your income now/);
  assert.deepEqual(stored(app), []);
  assert.match(app.document.querySelector("#paid-message").textContent, /Nothing was saved/);
});
