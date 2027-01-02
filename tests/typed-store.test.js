import test from "node:test";
import assert from "node:assert/strict";
import { knownStores, matchStore, filterHistory } from "../src/data/shopping-list.js";
import { readPurchases, describeImport } from "../src/data/import.js";
import { loadApp, click, findButton, addItemViaForm, seedItems, makeItem, STORAGE_KEY } from "./helpers.js";

const HISTORY_KEY = "shopping-list-history";
const bought = (id, store) => ({ id, name: id, quantity: 1, store, purchasedAt: "2026-09-01T12:00:00.000Z" });
const history = (...stores) => ({ [HISTORY_KEY]: JSON.stringify(stores.map((store, i) => bought(`p${i}`, store))) });
const headings = (document) => [...document.querySelectorAll("#shopping-list .section-heading")].map((el) => el.textContent);
const suggested = (input) => [...input.parentElement.querySelectorAll("[role=option]")].map((el) => el.textContent);
const saved = (app) => JSON.parse(app.window.localStorage.getItem(STORAGE_KEY));

function type(input, value) {
  input.value = value;
  input.dispatchEvent(new input.ownerDocument.defaultView.Event("input", { bubbles: true }));
}

test("the known stores are the ones used, once each and in order", () => {
  assert.deepEqual(knownStores([{ store: "Target" }, { store: "aldi" }, { store: "ALDI" }, { store: "" }, {}]), ["aldi", "Target"]);
  assert.equal(matchStore("  target ", ["Target"]), "Target");
  assert.equal(matchStore(" Home Depot ", ["Target"]), "Home Depot");
});

test("a typed store is saved, gets its own section, and keeps its first spelling", async () => {
  const app = await loadApp({ storage: history("Home Depot") });
  click(app.document.querySelector("#show-item-form"));
  addItemViaForm(app.document, "Screws", "1", "home depot");
  click(app.document.querySelector("#show-item-form"));
  addItemViaForm(app.document, "Glue", "1", "  Ace ");
  click(app.document.querySelector("#show-item-form"));
  addItemViaForm(app.document, "Batteries", "1", "");

  assert.deepEqual(saved(app).map((item) => item.store), ["Home Depot", "Ace", ""]);
  assert.deepEqual(headings(app.document), ["Ace", "Home Depot", "No store"]);
});

test("nothing is suggested until a store has been used", async () => {
  const { document } = await loadApp();
  click(document.querySelector("#show-item-form"));
  const input = document.querySelector("#item-store");
  assert.equal(input.tagName, "INPUT");
  input.focus();
  assert.deepEqual(suggested(input), []);
});

test("used stores are suggested in an empty box, narrow as it is typed in, and fill it when chosen", async () => {
  const app = await loadApp({ storage: { ...history("Costco", "Target"), ...seedItems([makeItem("1", "Milk", "Aldi")]) } });
  click(app.document.querySelector("#show-item-form"));
  const input = app.document.querySelector("#item-store");
  input.focus();
  assert.deepEqual(suggested(input), ["Aldi", "Costco", "Target"]);
  type(input, "tar");
  assert.deepEqual(suggested(input), ["Target"]);
  click(input.parentElement.querySelector("[role=option]"));
  assert.equal(input.value, "Target");
});

test("the edit form and the recurring form take a typed store too", async () => {
  const app = await loadApp({ storage: seedItems([makeItem("1", "Milk", "Aldi")]) });
  click(findButton(app.document, "Edit Milk"));
  const edit = app.document.querySelector("#shopping-list form");
  assert.equal(edit.querySelector('[name="store"]').tagName, "INPUT");
  // The only entry with this store can still have its spelling corrected
  edit.querySelector('[name="store"]').value = "ALDI";
  edit.dispatchEvent(new app.window.Event("submit", { bubbles: true, cancelable: true }));
  assert.equal(saved(app)[0].store, "ALDI");

  const recurring = await app.open("recurring");
  assert.equal(recurring.document.querySelector("#recurring-store").tagName, "INPUT");
});

test("history offers a filter box for each store used, whatever its case", async () => {
  const { document } = await loadApp({ page: "history", storage: history("Target", "Aldi", "") });
  assert.deepEqual([...document.querySelectorAll("#filter-stores input")].map((box) => box.value), ["Aldi", "Target", ""]);
  assert.equal(filterHistory([bought("a", "target")], { stores: ["Target"] }).length, 1);
});

test("spending offers a filter box for each store used", async () => {
  const { document } = await loadApp({ page: "spending", storage: history("Target") });
  assert.deepEqual([...document.querySelectorAll("#spending-stores input")].map((box) => box.value), ["Target", ""]);
});

test("an import keeps stores it has not seen, in the spelling already used", () => {
  const result = readPurchases("Date,Name,Store\n9/7,Oil,Target\n9/8,Tea,HOME DEPOT", [bought("a", "Home Depot")]);
  assert.deepEqual(result.entries.map((entry) => entry.store), ["Target", "Home Depot"]);
  assert.doesNotMatch(describeImport(result), /store/i);
});
