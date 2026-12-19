import test from "node:test";
import assert from "node:assert/strict";
import { createItem, CATEGORIES } from "../src/data/shopping-list.js";
import { loadApp, addItemViaForm, findButton, click } from "./helpers.js";

function addInCategory(document, name, category) {
  document.querySelector("#item-category").value = category;
  addItemViaForm(document, name);
}

function categoryCells(document) {
  return [...document.querySelectorAll("#history-list tr td:nth-child(4)")].map((cell) => cell.textContent);
}

function tickFirst(document) {
  click(document.querySelector("#shopping-list input[type='checkbox']"));
}

test("Grocery is the default, and unknown categories are rejected", () => {
  assert.equal(createItem("Milk", 1, "", "a").category, undefined);
  assert.equal(createItem("Oil", 1, "", "a", "", "", "Auto").category, "Auto");
  assert.throws(() => createItem("Milk", 1, "", "a", "", "", "Toys"), /Category must be one of/);
});

test("the form offers every category, with Grocery selected", async () => {
  const { document } = await loadApp();
  const select = document.querySelector("#item-category");

  assert.deepEqual([...select.options].map((option) => option.value), CATEGORIES);
  assert.equal(select.value, "Grocery");
});

test("the category shows on the list and history, and the form resets to Grocery", async () => {
  const app = await loadApp();

  addInCategory(app.document, "Aspirin", "Medical");
  assert.equal(app.document.querySelector("#shopping-list .category").textContent, "Medical");
  assert.equal(app.document.querySelector("#item-category").value, "Grocery");

  tickFirst(app.document);
  addItemViaForm(app.document, "Milk");
  tickFirst(app.document);

  const reloaded = await app.open("history");
  assert.deepEqual(categoryCells(reloaded.document).sort(), ["Grocery", "Medical"]);
});

test("the category is autofilled from history and can be edited there", async () => {
  const app = await loadApp();
  addInCategory(app.document, "Aspirin", "Medical");
  tickFirst(app.document);

  const input = app.document.querySelector("#item-input");
  input.value = "aspirin";
  input.dispatchEvent(new app.document.defaultView.Event("change", { bubbles: true }));
  assert.equal(app.document.querySelector("#item-category").value, "Medical");

  const { document } = await app.open("history");
  click(findButton(document, "Edit Aspirin in history"));
  const form = document.querySelector("#history-list form");
  form.querySelector('[name="category"]').value = "Other";
  form.dispatchEvent(new document.defaultView.Event("submit", { bubbles: true, cancelable: true }));

  assert.deepEqual(categoryCells(document), ["Other"]);
});
