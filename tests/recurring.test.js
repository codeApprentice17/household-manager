import test from "node:test";
import assert from "node:assert/strict";
import { loadApp, click, findButton } from "./helpers.js";
import { chargeDay, nextChargeDay, dueCharges, dueDays, catchUpQuestion } from "../src/data/recurring.js";
import { localDay } from "../src/data/shopping-list.js";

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

test("the days a plan would add are listed before anything is saved, and only past ones need asking about", () => {
  assert.deepEqual(dueDays(plan, [], "2026-03-31"), ["2026-01-31", "2026-02-28", "2026-03-31"]);
  // What another device already recorded is not added again, so it is not counted
  assert.deepEqual(dueDays(plan, [{ id: "recurring-p-2026-01-31" }], "2026-03-31"), ["2026-02-28", "2026-03-31"]);
  assert.deepEqual(dueDays({ ...plan, paidThrough: "2026-02-28" }, [], "2026-03-31"), ["2026-03-31"]);

  const words = { one: "charge", many: "charges", where: "the history" };
  assert.equal(catchUpQuestion([], "2026-03-31", words), null);
  assert.equal(catchUpQuestion(["2026-03-31"], "2026-03-31", words), null);
  assert.match(catchUpQuestion(["2026-03-30"], "2026-03-31", words), /adds 1 charge to the history now, dated .*Add it\?/);
  assert.match(catchUpQuestion(["2026-01-31", "2026-02-28", "2026-03-31"], "2026-03-31", words), /adds 3 charges to the history now, from .* to .*Add them\?/);
});

function daysAgo(count) {
  const date = new Date();
  date.setDate(date.getDate() - count);
  return localDay(date);
}

test("a past start date asks first, and declining saves nothing", async () => {
  const app = await loadApp({ page: "recurring", confirmResult: false });
  click(app.document.querySelector("#show-recurring-form"));
  save(app, { name: "Gym", price: "30", every: "1", unit: "week", start: daysAgo(14) });

  assert.equal(app.confirmCalls.length, 1);
  assert.match(app.confirmCalls[0], /adds 3 charges to the history now/);
  assert.deepEqual(stored(app, "shopping-list-recurring"), []);
  assert.deepEqual(stored(app, "shopping-list-history"), []);
  assert.equal(app.document.querySelector("#recurring-form").hidden, false);
  assert.match(app.document.querySelector("#recurring-message").textContent, /Nothing was saved/);
});

test("a past start date that is confirmed adds each charge", async () => {
  const app = await loadApp({ page: "recurring" });
  click(app.document.querySelector("#show-recurring-form"));
  save(app, { name: "Gym", price: "30", every: "1", unit: "week", start: daysAgo(14) });

  assert.equal(app.confirmCalls.length, 1);
  assert.equal(stored(app, "shopping-list-history").length, 3);
  assert.match(app.document.querySelector("#recurring-status").textContent, /Added 3 charges/);
});

test("a start date of today adds its charge without asking", async () => {
  const app = await loadApp({ page: "recurring" });
  click(app.document.querySelector("#show-recurring-form"));
  save(app, { name: "Gym", price: "30" });

  assert.equal(app.confirmCalls.length, 0);
  assert.equal(stored(app, "shopping-list-history").length, 1);
});
