import test from "node:test";
import assert from "node:assert/strict";
import { resolveObjectURL } from "node:buffer";
import { loadApp, findButton, click } from "./helpers.js";
import { historyToCsv } from "../src/data/export.js";
import { readPurchases } from "../src/data/import.js";

const history = [
  {
    id: "0f8fad5b-d9cb-469f-a165-70867728950e",
    name: 'Chips, "salted"',
    quantity: 3,
    store: "Aldi",
    price: 2.5,
    brand: "=Brand",
    barcode: "012345678905",
    purchasedAt: new Date(2026, 8, 7, 12).toISOString()
  },
  { id: "import-43F6B927", name: "Oil", quantity: 1, store: "", category: "Auto", purchasedAt: new Date(2026, 8, 8, 12).toISOString() }
];

test("an exported history imports back as it was, and not twice", () => {
  const csv = historyToCsv(history);
  assert.match(csv, /,'=Brand,/);
  assert.deepEqual(readPurchases(csv, []).entries, history);
  assert.equal(readPurchases(csv, history).duplicates, 2);
});

// The file a button hands over
async function download(app, button) {
  let file;
  app.window.HTMLAnchorElement.prototype.click = function () {
    file = { name: this.download, blob: resolveObjectURL(this.href) };
  };
  click(findButton(app.document, button));
  await new Promise((resolve) => setImmediate(resolve));
  return { name: file.name, text: await file.blob.text() };
}

test("the history page exports every purchase", async () => {
  const app = await loadApp({ page: "history", storage: { "shopping-list-history": JSON.stringify(history) } });
  const file = await download(app, "Export CSV");

  assert.match(file.name, /^purchase-history-\d{4}-\d{2}-\d{2}\.csv$/);
  assert.equal(file.text.trim().split("\r\n").length, 3);
  assert.equal(app.document.querySelector("#import-status").textContent, "Exported 2 purchases.");
});

test("recipes export as readable text", async () => {
  const recipes = [{ id: "r", name: "Toast", servings: 1, ingredients: [{ quantity: "2", unit: "slice", name: "bread" }], steps: ["Toast it."] }];
  const app = await loadApp({ page: "recipes", storage: { "shopping-list-recipes": JSON.stringify(recipes) } });
  const file = await download(app, "Export recipes");

  assert.equal(file.text, "Toast\nServes 1\n\nIngredients\n2 slices bread\n\nSteps\n1. Toast it.\n");
});
