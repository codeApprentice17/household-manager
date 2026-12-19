import test from "node:test";
import assert from "node:assert/strict";
import { createItem } from "../src/shopping-list.js";
import { STORAGE_KEY, loadApp, seedItems, makeItem, addItemViaForm } from "./helpers.js";

function priceTexts(document) {
  return [...document.querySelectorAll("#shopping-list .price")].map((el) => el.textContent);
}

test("stores a price as a number", () => {
  for (const [input, expected] of [["3.49", 3.49], ["2", 2], [".5", 0.5], ["0", 0]]) {
    assert.strictEqual(createItem("Milk", 1, "Costco", "item-1", input).price, expected);
  }
});

test("omits the price when it is left blank", () => {
  assert.equal("price" in createItem("Milk", 1, "Costco", "item-1", "  "), false);
});

test("rejects invalid prices", () => {
  for (const input of ["-1", "1.234", "abc", "Infinity"]) {
    assert.throws(() => createItem("Milk", 1, "Costco", "item-1", input), /Price must be/);
  }
});

test("a price entered in the form is shown, saved and kept after reload", async () => {
  const app = await loadApp();
  app.document.querySelector("#item-price").value = "3.5";

  addItemViaForm(app.document, "Milk");

  assert.deepEqual(priceTexts(app.document), ["$3.50"]);
  assert.equal(app.document.querySelector("#item-price").value, "");
  assert.equal(JSON.parse(app.window.localStorage.getItem(STORAGE_KEY))[0].price, 3.5);

  const reloaded = await app.reload();
  assert.deepEqual(priceTexts(reloaded.document), ["$3.50"]);
});

test("items without a price show none, and a zero price is shown", async () => {
  const { document } = await loadApp({
    storage: seedItems([makeItem("item-1", "Bread"), makeItem("item-2", "Sample", "Aldi", { price: 0 })])
  });

  assert.deepEqual(priceTexts(document), ["$0.00"]);
});
