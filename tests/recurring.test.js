import test from "node:test";
import assert from "node:assert/strict";
import { loadApp, click, findButton } from "./helpers.js";
import { localDay } from "../src/data/shopping-list.js";
import { backlog, chargeDay, nextChargeDay, dueCharges } from "../src/data/recurring.js";

const plan = { id: "p", name: "Netflix", price: 15.49, store: "", every: 1, unit: "month", start: "2026-01-31", paidThrough: "" };

test("charges keep their day of the month, shortened only when the month is shorter", () => {
  assert.deepEqual([0, 1, 2, 3].map((i) => chargeDay(plan, i)), ["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30"]);
  assert.equal(chargeDay({ ...plan, unit: "week", every: 2, start: "2026-12-25" }, 1), "2027-01-08");
  assert.equal(chargeDay({ ...plan, unit: "year", start: "2024-02-29" }, 1), "2025-02-28");
  assert.equal(nextChargeDay({ ...plan, paidThrough: "2026-02-28" }), "2026-03-31");
});

test("each due charge is added once", () => {
  const first = dueCharges([plan], [], "2026-03-31");
  assert.deepEqual(first.entries.map((entry) => entry.id), ["recurring-p-2026-01-31", "recurring-p-2026-02-28", "recurring-p-2026-03-31"]);
  assert.equal(first.entries[0].price, 15.49);
  assert.equal(first.plans[0].paidThrough, "2026-03-31");

  assert.equal(dueCharges(first.plans, first.entries, "2026-04-29").entries.length, 0);
  // Another device with an older plan finds the entries already there
  assert.equal(dueCharges([plan], first.entries, "2026-03-31").entries.length, 0);
});

const stored = (app, key) => JSON.parse(app.window.localStorage.getItem(key) ?? "[]");

function save(app, values) {
  for (const [name, value] of Object.entries(values)) {
    app.document.querySelector(`#recurring-${name}`).value = value;
  }
  app.document.querySelector("#recurring-form").dispatchEvent(new app.window.Event("submit", { cancelable: true }));
}

test("adding a subscription charged today records it, and deleting it keeps the charge", async () => {
  const app = await loadApp({ page: "recurring" });
  click(app.document.querySelector("#show-recurring-form"));

  save(app, { name: "Netflix" });
  assert.match(app.document.querySelector("#recurring-message").textContent, /Enter an amount/);

  save(app, { name: "Netflix", price: "15.49" });
  assert.match(app.document.querySelector("#recurring-list").textContent, /Netflix.*\$15\.49 every month · next/);
  assert.equal(stored(app, "shopping-list-history").length, 1);

  click(findButton(app.document, "Delete Netflix"));
  assert.equal(stored(app, "shopping-list-recurring").length, 0);
  assert.equal(stored(app, "shopping-list-history").length, 1);
});

test("a future charge waits, and editing its amount leaves the date alone", async () => {
  const app = await loadApp({ page: "recurring" });
  click(app.document.querySelector("#show-recurring-form"));
  save(app, { name: "Gym", price: "30", start: "2099-01-31", every: "2" });

  click(findButton(app.document, "Edit Gym"));
  save(app, { price: "35" });

  const [saved] = stored(app, "shopping-list-recurring");
  assert.deepEqual([saved.price, saved.every, saved.start], [35, 2, "2099-01-31"]);
  assert.equal(stored(app, "shopping-list-history").length, 0);
});

test("a backlog is what saving would add for past days, and today or later is none", () => {
  assert.deepEqual(backlog(plan, [], "2026-03-31"), { count: 3, first: "2026-01-31", last: "2026-03-31", more: false });
  assert.equal(backlog(plan, [], "2026-01-31"), null);
  assert.equal(backlog(plan, [], "2026-01-30"), null);
  // What is already recorded is not counted again
  assert.equal(backlog(plan, [{ id: "recurring-p-2026-01-31" }], "2026-03-01").count, 1);
  assert.equal(backlog({ ...plan, unit: "week", start: "1990-01-01" }, [], "2026-03-31").more, true);
});

// Three weekly dates: two weeks ago, last week and today
function twoWeeksAgo() {
  const now = new Date();
  return localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 14, 12));
}

for (const { kind, open, prefix, values, key, listed, says } of [
  { kind: "purchase", open: "#show-recurring-form", prefix: "recurring", values: { name: "Gym", price: "10.10" }, key: "shopping-list-recurring", listed: "shopping-list-history", says: /adds 3 charges to your purchases, from .* to .*, \$30\.30 in total/ },
  { kind: "income", open: "#show-paid-form", prefix: "paid", values: { source: "Acme", amount: "10.10" }, key: "shopping-list-income", listed: "shopping-list-income", says: /adds 3 payments to your income, from .* to .*, \$30\.30 in total/ }
]) {
  test(`a repeating ${kind} with a past date says what it will add, and saves nothing if declined`, async () => {
    for (const confirmResult of [false, true]) {
      const app = await loadApp({ page: "recurring", confirmResult });
      click(app.document.querySelector(open));
      for (const [name, value] of Object.entries({ ...values, every: "1", unit: "week", start: twoWeeksAgo() })) {
        app.document.querySelector(`#${prefix}-${name}`).value = value;
      }
      const form = app.document.querySelector(`#${prefix}-form`);
      form.dispatchEvent(new app.window.Event("submit", { cancelable: true }));

      assert.equal(app.confirmCalls.length, 1);
      assert.match(app.confirmCalls[0], says);
      assert.equal(form.hidden, confirmResult);
      assert.equal(stored(app, listed).filter(({ id }) => id.startsWith("recurring-")).length, confirmResult ? 3 : 0);
      if (!confirmResult) {
        assert.deepEqual(stored(app, key), []);
        assert.match(app.document.querySelector(`#${prefix}-message`).textContent, /Nothing was saved/);
      }
    }
  });
}

test("a charge dated today is saved without asking", async () => {
  const app = await loadApp({ page: "recurring" });
  click(app.document.querySelector("#show-recurring-form"));
  save(app, { name: "Gym", price: "30" });
  assert.equal(app.confirmCalls.length, 0);
  assert.equal(stored(app, "shopping-list-history").length, 1);
});
