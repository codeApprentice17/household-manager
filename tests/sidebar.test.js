import test from "node:test";
import assert from "node:assert/strict";
import { loadApp, click } from "./helpers.js";

const HISTORY = [{ id: "a", name: "Milk", quantity: 1, store: "Costco", price: 3, purchasedAt: new Date().toISOString() }];
const STORAGE = { "shopping-list-history": JSON.stringify(HISTORY) };

for (const page of ["history", "spending"]) {
  test(`the ${page} filters open in a sidebar and can be closed three ways`, async () => {
    const { document, window } = await loadApp({ page, storage: STORAGE });
    const panel = document.querySelector("#filters-panel");
    const opener = document.querySelector("#open-filters");
    assert.equal(panel.hidden, true);
    assert.ok(panel.querySelector("input[type='checkbox']"), "the filters are inside the sidebar");
    assert.equal(document.querySelector("main input"), null);

    const ways = [
      () => click(document.querySelector("#close-filters")),
      () => click(document.querySelector("#filters-backdrop")),
      () => document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
    ];
    for (const close of ways) {
      click(opener);
      assert.equal(panel.hidden, false);
      close();
      assert.equal(panel.hidden, true);
    }
  });

  test(`the ${page} Filters button counts the ticked filters`, async () => {
    const { document } = await loadApp({ page, storage: STORAGE });
    const opener = document.querySelector("#open-filters");
    assert.equal(opener.textContent, "Filters");

    document.querySelector("#filters-panel input[type='checkbox']").click();

    assert.equal(opener.textContent, "Filters (1)");
  });
}

test("the spending page says which date range it is showing", async () => {
  const { document } = await loadApp({ page: "spending" });

  assert.match(document.querySelector("#spending-caption").textContent, / – .*, by week$/);
});
