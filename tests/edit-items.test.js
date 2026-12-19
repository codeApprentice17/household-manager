import test from "node:test";
import assert from "node:assert/strict";
import { STORAGE_KEY, loadApp, seedItems, makeItem, findButton, itemNames, click } from "./helpers.js";

const ITEMS = [
  makeItem("item-1", "Milk", "Costco", { quantity: 2, price: 3.5, brand: "Horizon" }),
  makeItem("item-2", "Bread", "Aldi")
];

function saved(app) {
  return JSON.parse(app.window.localStorage.getItem(STORAGE_KEY));
}

function editForm(document) {
  return document.querySelector("#shopping-list form");
}

function submitEdit(document, values) {
  const form = editForm(document);
  for (const [name, value] of Object.entries(values)) {
    form.querySelector(`[name="${name}"]`).value = value;
  }
  form.dispatchEvent(new document.defaultView.Event("submit", { bubbles: true, cancelable: true }));
}

test("editing an item saves the new details and moves it to its new store", async () => {
  const app = await loadApp({ storage: seedItems(ITEMS) });

  click(findButton(app.document, "Edit Milk"));
  assert.equal(editForm(app.document).querySelector('[name="purchasedAt"]'), null);
  submitEdit(app.document, { name: "Oat milk", brand: "Oatly", quantity: "3", store: "Aldi", price: "" });

  assert.deepEqual(saved(app)[0], {
    id: "item-1", name: "Oat milk", completed: false, quantity: 3, store: "Aldi", brand: "Oatly"
  });
  assert.equal(editForm(app.document), null);
  assert.deepEqual(itemNames(app.document), ["Bread", "Oat milk"]);

  const reloaded = await app.reload();
  assert.deepEqual(itemNames(reloaded.document), ["Bread", "Oat milk"]);
});

test("cancelling or entering invalid values changes nothing", async () => {
  const app = await loadApp({ storage: seedItems(ITEMS) });

  click(findButton(app.document, "Edit Milk"));
  submitEdit(app.document, { name: "   " });
  assert.deepEqual(saved(app), ITEMS);

  click(findButton(app.document, "Cancel editing"));
  assert.equal(editForm(app.document), null);
  assert.deepEqual(saved(app), ITEMS);
});

test("typing in the editor survives changes to other items", async () => {
  const { document } = await loadApp({ storage: seedItems(ITEMS) });

  click(findButton(document, "Edit Milk"));
  editForm(document).querySelector('[name="name"]').value = "Half typed";
  click(findButton(document, "Delete Bread"));

  assert.equal(editForm(document).querySelector('[name="name"]').value, "Half typed");
});
