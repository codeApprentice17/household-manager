import test from "node:test";
import assert from "node:assert/strict";
import { loadApp } from "./helpers.js";

const HISTORY = [{ id: "a", name: "Milk", quantity: 1, store: "Costco", price: 3, purchasedAt: new Date().toISOString() }];
const STORAGE = { "shopping-list-history": JSON.stringify(HISTORY) };

for (const page of ["history", "spending"]) {
  test(`the ${page} filters are always showing in a sidebar`, async () => {
    const { document } = await loadApp({ page, storage: STORAGE });
    const panel = document.querySelector("#filters-panel");

    assert.equal(panel.hidden, false);
    assert.ok(panel.querySelector("input[type='checkbox']"), "the filters are inside the sidebar");
    assert.equal(document.querySelector("main input"), null);
    assert.equal(panel.nextElementSibling, document.querySelector("main"));
  });
}

test("the history sidebar is left out when there is no history", async () => {
  const { document } = await loadApp({ page: "history" });

  assert.equal(document.querySelector("#filters-panel").hidden, true);
});

test("the spending page says which date range it is showing", async () => {
  const { document } = await loadApp({ page: "spending" });

  assert.match(document.querySelector("#spending-caption").textContent, / – .*, by week$/);
});
