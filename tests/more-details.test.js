import test from "node:test";
import assert from "node:assert/strict";
import { loadApp, findButton, click } from "./helpers.js";

const summary = (document, id) => document.querySelector(`#${id} summary`).textContent;
const isOpen = (document, id) => document.querySelector(`#${id}`).open;

test("the shopping list form starts with the name, Scan and quantity, and names details filled in from a past purchase", async () => {
  const history = [{ id: "h1", name: "Coffee", quantity: 1, store: "Costco", price: 12.99, brand: "Kirkland", category: "Grocery", purchasedAt: "2026-09-01T12:00:00.000Z" }];
  const app = await loadApp({ storage: { "shopping-list-history": JSON.stringify(history) } });
  const { document, window } = app;
  click(document.querySelector("#show-item-form"));

  assert.equal(isOpen(document, "item-more"), false);
  assert.equal(summary(document, "item-more"), "More details");
  assert.equal(document.querySelector("#scan-barcode").getAttribute("aria-label"), "Scan barcode");

  const name = document.querySelector("#item-input");
  name.value = "Coffee";
  name.dispatchEvent(new window.Event("change"));
  assert.equal(summary(document, "item-more"), "More details · Brand, Store, Price");
  assert.equal(isOpen(document, "item-more"), false);

  // What was filled in is saved even though it was never opened
  document.querySelector("#item-form").dispatchEvent(new window.Event("submit", { cancelable: true }));
  const [saved] = JSON.parse(window.localStorage.getItem("shopping-list-items"));
  assert.deepEqual([saved.brand, saved.store, saved.price], ["Kirkland", "Costco", 12.99]);

  // A new item starts closed again with nothing named
  click(document.querySelector("#show-item-form"));
  await new Promise((resolve) => setTimeout(resolve));
  assert.equal(summary(document, "item-more"), "More details");
});

test("editing a pantry item with details shows them, and a new item starts without", async () => {
  const records = [{ id: "p1", name: "Milk", brand: "Horizon", quantity: 2 }];
  const app = await loadApp({ page: "pantry", storage: { "shopping-list-pantry": JSON.stringify(records) } });
  const { document } = app;

  click(findButton(document, "Edit Milk"));
  assert.equal(isOpen(document, "pantry-more"), true);
  click(document.querySelector("#cancel-pantry"));

  click(document.querySelector("#show-pantry-form"));
  assert.equal(isOpen(document, "pantry-more"), false);
  assert.equal(summary(document, "pantry-more"), "More details");
});

test("editing a recipe with servings or notes shows them, and one without keeps them folded away", async () => {
  const recipes = [
    { id: "1", name: "Soup", servings: 4, ingredients: [], steps: [] },
    { id: "2", name: "Toast", ingredients: [], steps: [] }
  ];
  const app = await loadApp({ page: "recipes", storage: { "shopping-list-recipes": JSON.stringify(recipes) } });
  const { document } = app;

  click(findButton(document, "Open Soup"));
  click(findButton(document, "Edit Soup"));
  assert.equal(isOpen(document, "recipe-more"), true);
  click(document.querySelector("#cancel-recipe"));

  click(findButton(document, "Open Toast"));
  click(findButton(document, "Edit Toast"));
  assert.equal(isOpen(document, "recipe-more"), false);
});

test("a recipe whose servings cannot be read opens the details to show the problem", async () => {
  const app = await loadApp({ page: "recipes" });
  const { document, window } = app;
  click(document.querySelector("#show-recipe-form"));
  document.querySelector("#recipe-name").value = "Soup";
  const servings = document.querySelector("#recipe-servings");
  Object.defineProperty(servings, "validity", { value: { badInput: true } });
  document.querySelector("#recipe-form").dispatchEvent(new window.Event("submit", { cancelable: true }));
  assert.match(document.querySelector("#recipe-message").textContent, /must be numbers/);
  assert.equal(isOpen(document, "recipe-more"), true);
});

test("editing a recurring charge with a store shows it", async () => {
  const plans = [{ id: "r1", name: "Gym", price: 30, store: "Costco", every: 1, unit: "month", start: "2099-01-01", paidThrough: "" }];
  const app = await loadApp({ page: "recurring", storage: { "shopping-list-recurring": JSON.stringify(plans) } });
  click(findButton(app.document, "Edit Gym"));
  assert.equal(isOpen(app.document, "recurring-more"), true);
});

test("less used page actions sit behind More, which closes once one is chosen", async () => {
  const app = await loadApp({ page: "history" });
  const { document } = app;
  const menu = document.querySelector("#history-menu");
  assert.ok(menu.contains(document.querySelector("#import-button")));
  assert.ok(menu.contains(document.querySelector("#export-button")));
  menu.open = true;
  click(document.querySelector("#export-button"));
  assert.equal(menu.open, false);
  assert.match(document.querySelector("#import-status").textContent, /nothing to export/);
});

test("opening a shared link from the recipes menu puts the menu aside until the form closes", async () => {
  const app = await loadApp({ page: "recipes" });
  const { document } = app;
  const menu = document.querySelector("#recipes-menu");
  click(document.querySelector("#show-link-form"));
  assert.equal(menu.hidden, true);
  assert.equal(document.querySelector("#link-form").hidden, false);
  click(document.querySelector("#link-cancel"));
  assert.equal(menu.hidden, false);
});
