import test from "node:test";
import assert from "node:assert/strict";
import { createItem } from "../src/data/shopping-list.js";
import { loadApp, addItemViaForm, findButton, click } from "./helpers.js";

function addBranded(document, name, brand) {
  document.querySelector("#item-brand").value = brand;
  addItemViaForm(document, name);
}

function brandCells(document) {
  return [...document.querySelectorAll("#history-list tr td:nth-child(3)")].map((cell) => cell.textContent);
}

function tickFirst(document) {
  click(document.querySelector("#shopping-list input[type='checkbox']"));
}

test("brand is trimmed, and omitted when blank", () => {
  assert.equal(createItem("Milk", 1, "", "a", "", "  Horizon ").brand, "Horizon");
  assert.equal("brand" in createItem("Milk", 1, "", "a", "", "  "), false);
});

test("the brand shows on the shopping list and then in the history", async () => {
  const app = await loadApp();

  addBranded(app.document, "Milk", "Horizon");
  assert.equal(app.document.querySelector("#shopping-list .brand").textContent, "Horizon");
  assert.equal(app.document.querySelector("#item-brand").value, "");

  tickFirst(app.document);
  const reloaded = await app.open("history");
  assert.deepEqual(brandCells(reloaded.document), ["Horizon"]);
});

test("the brand is autofilled from history and can be edited there", async () => {
  const app = await loadApp();
  addBranded(app.document, "Milk", "Horizon");
  tickFirst(app.document);

  const input = app.document.querySelector("#item-input");
  input.value = "milk";
  input.dispatchEvent(new app.document.defaultView.Event("change", { bubbles: true }));
  assert.equal(app.document.querySelector("#item-brand").value, "Horizon");

  const { document } = await app.open("history");
  click(findButton(document, "Edit Milk in history"));
  const form = document.querySelector("#history-list form");
  form.querySelector('[name="brand"]').value = "Organic Valley";
  form.dispatchEvent(new document.defaultView.Event("submit", { bubbles: true, cancelable: true }));

  assert.deepEqual(brandCells(document), ["Organic Valley"]);
});
