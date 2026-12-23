import test from "node:test";
import assert from "node:assert/strict";
import { loadApp, findButton, click, addItemViaForm } from "./helpers.js";

const named = { "shopping-list-name": "Sam" };
const saved = (app, key) => JSON.parse(app.window.localStorage.getItem(key));
const submit = (app, selector) => app.document.querySelector(selector).dispatchEvent(new app.window.Event("submit", { cancelable: true }));

test("a list item says who added it, and editing by someone else keeps that", async () => {
  const app = await loadApp({ storage: named });
  addItemViaForm(app.document, "Milk");
  assert.match(app.document.querySelector("#shopping-list").textContent, /Added by Sam/);

  app.window.localStorage.setItem("shopping-list-name", "Alex");
  click(findButton(app.document, "Edit Milk"));
  submit(app, ".edit-form");
  assert.equal(saved(app, "shopping-list-items")[0].addedBy, "Sam");
});

test("without a display name nothing is marked", async () => {
  const app = await loadApp();
  addItemViaForm(app.document, "Milk");
  assert.equal("addedBy" in saved(app, "shopping-list-items")[0], false);
});

test("a recipe keeps its creator, and its missing ingredients are added by whoever asks", async () => {
  const app = await loadApp({ page: "recipes", storage: named });
  click(findButton(app.document, "+ Add recipe"));
  app.document.querySelector("#recipe-name").value = "Toast";
  const box = app.document.querySelector('[data-part="name"]');
  box.value = "bread";
  box.dispatchEvent(new app.window.Event("input", { bubbles: true }));
  click(app.document.querySelector(".suggestions li:last-child"));
  submit(app, "#recipe-form");
  assert.match(app.document.querySelector(".recipe-summary").textContent, /By Sam/);

  app.window.localStorage.setItem("shopping-list-name", "Alex");
  click(findButton(app.document, "Edit Toast"));
  submit(app, "#recipe-form");
  assert.equal(saved(app, "shopping-list-recipes")[0].createdBy, "Sam");

  click(findButton(app.document, "Add missing to shopping list"));
  assert.equal(saved(app, "shopping-list-items")[0].addedBy, "Alex");
});

test("a pantry item added by hand says who added it", async () => {
  const app = await loadApp({ page: "pantry", storage: named });
  click(findButton(app.document, "+ Add item"));
  app.document.querySelector("#pantry-name").value = "Rice";
  submit(app, "#pantry-form");
  assert.match(app.document.querySelector("#pantry-list").textContent, /added by Sam/);
});
