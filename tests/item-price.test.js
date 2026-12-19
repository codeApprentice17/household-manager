import test from "node:test";
import assert from "node:assert/strict";
import { createItem, totalPrice } from "../src/shopping-list.js";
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

test("the total is the unit price times the quantity", () => {
  assert.equal(totalPrice({ price: 3.5, quantity: 2 }), 7);
  assert.equal(totalPrice({ price: 0.1, quantity: 3 }), 0.3);
  assert.equal(totalPrice({ price: 2 }), 2);
  assert.equal(totalPrice({ quantity: 3 }), undefined);
});

test("both lists show the total, and editing the quantity updates it", async () => {
  const { document } = await loadApp();
  document.querySelector("#item-price").value = "1.25";
  addItemViaForm(document, "Milk", "4");

  assert.deepEqual(priceTexts(document), ["$1.25 each"]);
  assert.equal(document.querySelector("#shopping-list .total").textContent, "$5.00 total");

  document.querySelector("#shopping-list input[type='checkbox']").click();
  const cells = () => [...document.querySelectorAll("#history-list tr td")].map((cell) => cell.textContent);
  assert.deepEqual(cells().slice(4, 6), ["$1.25", "$5.00"]);

  document.querySelector("#history-list button").click();
  const form = document.querySelector("#history-list form");
  form.querySelector('[name="quantity"]').value = "2";
  form.dispatchEvent(new document.defaultView.Event("submit", { bubbles: true, cancelable: true }));
  assert.deepEqual(cells().slice(4, 6), ["$1.25", "$2.50"]);
});
