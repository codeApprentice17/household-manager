import test from "node:test";
import assert from "node:assert/strict";
import { loadApp, findButton, click } from "./helpers.js";
import { toLines, parseIngredient, quantityValue, checkPantry } from "../src/data/recipes.js";

function fill(app, { ingredients, ...values }) {
  if (ingredients !== undefined) {
    app.document.querySelector("#recipe-paste-text").value = ingredients;
    click(findButton(app.document, "Add these"));
  }
  for (const [name, value] of Object.entries(values)) {
    app.document.querySelector(`#recipe-${name}`).value = value;
  }
  app.document.querySelector("#recipe-form").dispatchEvent(new app.window.Event("submit", { cancelable: true }));
}

const texts = (document, selector) => [...document.querySelectorAll(selector)].map((node) => node.textContent);

test("pasted bullets and numbering are dropped, but amounts are kept", () => {
  assert.deepEqual(toLines("• 2 cups flour\n\n▢ 1.5 tsp salt\n- 2 eggs\n3 cloves garlic\r\n1. Mix.\n2) Bake."), [
    "2 cups flour",
    "1.5 tsp salt",
    "2 eggs",
    "3 cloves garlic",
    "Mix.",
    "Bake."
  ]);
});

test("a recipe is added, shown with its ingredients and steps, and kept", async () => {
  const app = await loadApp({ page: "recipes" });

  click(findButton(app.document, "+ Add recipe"));
  fill(app, { name: "Pancakes" });
  assert.match(app.document.querySelector("#recipe-message").textContent, /at least one/);
  fill(app, { servings: "4", cook: "20", ingredients: "2 cups flour\n2 eggs", steps: "1. Mix.\n2. Fry." });

  assert.deepEqual(texts(app.document, ".recipe-ingredients span"), ["2 cups flour", "2 eggs"]);
  assert.deepEqual(texts(app.document, ".recipe-steps li"), ["Mix.", "Fry."]);
  assert.equal(app.document.querySelector(".recipe-summary").textContent, "Serves 4 · Cook 20 min");
  assert.equal(app.document.querySelector("#recipe-view a"), null);

  const reloaded = await app.reload();
  click(findButton(reloaded.document, "Open Pancakes"));
  assert.deepEqual(texts(reloaded.document, ".recipe-steps li"), ["Mix.", "Fry."]);
});

test("a recipe can be edited, found by ingredient and deleted", async () => {
  const recipes = [
    { id: "1", name: "Soup", ingredients: [{ quantity: "3", unit: "whole", name: "leeks" }], steps: [] },
    { id: "2", name: "Toast", ingredients: [{ quantity: "2", unit: "slice", name: "bread" }], steps: [], source: "https://example.com/toast" }
  ];
  const app = await loadApp({ page: "recipes", storage: { "shopping-list-recipes": JSON.stringify(recipes) } });

  const search = app.document.querySelector("#recipe-search");
  search.value = "leek";
  search.dispatchEvent(new app.window.Event("input"));
  assert.deepEqual(texts(app.document, "#recipe-list strong"), ["Soup"]);

  click(findButton(app.document, "Open Soup"));
  click(findButton(app.document, "Edit Soup"));
  fill(app, { name: "Leek soup" });
  assert.equal(app.document.querySelector("#recipe-view h2").textContent, "Leek soup");

  click(findButton(app.document, "Delete Leek soup"));
  assert.deepEqual(JSON.parse(app.window.localStorage.getItem("shopping-list-recipes")).map((recipe) => recipe.id), ["2"]);
  assert.equal(app.document.querySelector("#recipe-overview").hidden, false);
});

test("quantities and pasted lines are read", () => {
  assert.deepEqual(["2", "1.5", ".5", "3/4", "1 1/2", "1½"].map(quantityValue), [2, 1.5, 0.5, 0.75, 1.5, 1.5]);
  assert.deepEqual(["", "0", "-1", "two", "1/0", "2-3", "1e3"].map(quantityValue), [null, null, null, null, null, null, null]);
  assert.deepEqual(parseIngredient("2 Tablespoons of olive oil"), { quantity: "2", unit: "tbsp", name: "olive oil" });
  assert.deepEqual(parseIngredient("8 fl oz milk"), { quantity: "8", unit: "fl oz", name: "milk" });
  assert.deepEqual(parseIngredient("200g flour"), { quantity: "200", unit: "g", name: "flour" });
  assert.deepEqual(parseIngredient("2 eggs"), { quantity: "2", unit: "whole", name: "eggs" });
  assert.deepEqual(parseIngredient("salt to taste"), { quantity: "", unit: "", name: "salt to taste" });
  assert.deepEqual(parseIngredient("2-3 limes"), { quantity: "", unit: "", name: "2-3 limes" });
});

test("invalid values are explained and nothing is saved", async () => {
  const app = await loadApp({ page: "recipes" });
  const message = () => app.document.querySelector("#recipe-message").textContent;
  click(findButton(app.document, "+ Add recipe"));
  const row = (part) => app.document.querySelector(`.recipe-ingredient [data-part="${part}"]`);

  fill(app, { name: "Soup", servings: "1.5", steps: "Boil." });
  assert.match(message(), /Servings must be a whole number/);
  fill(app, { servings: "0" });
  assert.match(message(), /Servings/);
  fill(app, { servings: "2", prep: "1.5" });
  assert.match(message(), /Prep time must be a whole number of minutes/);
  fill(app, { prep: "1.5", "prep-unit": "hr", cook: "-5" });
  assert.match(message(), /Cook time/);
  fill(app, { cook: "", source: "example.com" });
  assert.match(message(), /source link/);

  row("name").value = "leeks";
  row("name").dispatchEvent(new app.window.Event("input", { bubbles: true }));
  click(app.document.querySelector(".suggestions li:last-child"));
  row("quantity").value = "two";
  fill(app, { source: "" });
  assert.match(message(), /Ingredient 1: enter a quantity/);
  row("quantity").value = "2";
  fill(app, {});
  assert.match(message(), /choose a unit/);
  row("unit").value = "whole";
  row("name").value = " ";
  fill(app, {});
  assert.match(message(), /enter the item name/);
  assert.equal(app.window.localStorage.getItem("shopping-list-recipes"), null);

  row("name").value = "leeks";
  fill(app, {});
  assert.equal(app.document.querySelector(".recipe-summary").textContent, "Serves 2 · Prep 1.5 hr");
  assert.deepEqual(texts(app.document, ".recipe-ingredients span"), ["2 leeks"]);
});

test("a quantity and unit can both be left out", async () => {
  const app = await loadApp({ page: "recipes" });
  click(findButton(app.document, "+ Add recipe"));
  fill(app, { name: "Eggs", ingredients: "salt to taste" });
  assert.deepEqual(texts(app.document, ".recipe-ingredients span"), ["salt to taste"]);
});

test("an ingredient is covered by a pantry name holding its words", () => {
  const found = (name, ...pantry) => checkPantry([{ name }], pantry)[0].found;
  assert.equal(found("milk", "Organic whole milk"), "Organic whole milk");
  assert.equal(found("milk", "Milk chocolate"), null);
  assert.equal(found("tomatoes, chopped", "Tomato"), "Tomato");
  assert.equal(found("eggs (large)", "Egg"), "Egg");
  assert.equal(found("oat milk", "Milk"), null);
});

test("recipes say what is missing, and ingredient names are suggested from the pantry", async () => {
  const purchase = (id, name) => ({ id, name, quantity: 1, store: "", purchasedAt: "2026-09-01T12:00:00.000Z" });
  const app = await loadApp({
    page: "recipes",
    storage: {
      "shopping-list-history": JSON.stringify([purchase("1", "Whole milk"), purchase("2", "Flour"), purchase("3", "Butter")]),
      "shopping-list-pantry": JSON.stringify([{ id: "item-butter", quantity: 0, counted: ["3"] }]),
      "shopping-list-recipes": JSON.stringify([
        { id: "r", name: "Roux", ingredients: [{ quantity: "", unit: "", name: "flour" }, { quantity: "", unit: "", name: "butter" }], steps: [] }
      ])
    }
  });
  assert.match(app.document.querySelector("#recipe-list").textContent, /Missing 1/);
  click(findButton(app.document, "Open Roux"));
  assert.equal(app.document.querySelector(".pantry-check").textContent, "Missing 1 of 2 from your pantry: butter.");

  // Restocking it elsewhere updates the open recipe
  app.window.localStorage.setItem("shopping-list-pantry", "[]");
  app.window.dispatchEvent(new app.window.Event("storage"));
  assert.match(app.document.querySelector(".pantry-check").textContent, /You can make this/);

  click(findButton(app.document, "Edit Roux"));
  const name = app.document.querySelector('.recipe-ingredient [data-part="name"]');
  name.value = "mil";
  name.dispatchEvent(new app.window.Event("input"));
  const options = () => texts(app.document, ".suggestions li");
  assert.deepEqual(options(), ["Whole milk", 'Create "mil"']);
  click(app.document.querySelector(".suggestions li"));
  assert.equal(name.value, "Whole milk");
  assert.deepEqual(options(), []);
});

test("missing ingredients go on the shopping list once, with last purchase details", async () => {
  const app = await loadApp({
    page: "recipes",
    storage: {
      "shopping-list-items": JSON.stringify([{ id: "a", name: "Sugar", completed: false, quantity: 2, store: "" }]),
      "shopping-list-history": JSON.stringify([
        { id: "1", name: "Butter", brand: "Kerry", price: 4.5, store: "Aldi", quantity: 3, purchasedAt: "2026-09-01T12:00:00.000Z" }
      ]),
      "shopping-list-pantry": JSON.stringify([{ id: "item-butter", quantity: 0, counted: ["1"] }]),
      "shopping-list-recipes": JSON.stringify([
        { id: "r", name: "Cake", steps: [], ingredients: ["sugar", "butter, softened", "flour", "Flour (sifted)"].map((name) => ({ quantity: "", unit: "", name })) }
      ])
    }
  });

  click(findButton(app.document, "Open Cake"));
  click(findButton(app.document, "Add missing to shopping list"));

  const list = JSON.parse(app.window.localStorage.getItem("shopping-list-items"));
  assert.deepEqual(list.map((item) => [item.name, item.quantity, item.store, item.price, item.brand]), [
    ["Sugar", 2, "", undefined, undefined],
    ["butter", 1, "Aldi", 4.5, "Kerry"],
    ["flour", 1, "", undefined, undefined]
  ]);
  assert.equal(app.document.querySelector(".recipe-added").textContent, "Added to your shopping list: butter, flour.");
  assert.equal(findButton(app.document, "Add missing to shopping list"), null);
});

test("recipes that can be made come first, then those missing the least", async () => {
  const recipe = (id, name, ...ingredients) => ({ id, name, steps: ["Cook."], ingredients: ingredients.map((n) => ({ quantity: "", unit: "", name: n })) });
  const app = await loadApp({
    page: "recipes",
    storage: {
      "shopping-list-history": JSON.stringify([{ id: "1", name: "Rice", quantity: 1, store: "", purchasedAt: "2026-09-01T12:00:00.000Z" }]),
      "shopping-list-recipes": JSON.stringify([
        recipe("a", "Apple pie", "apples", "flour"),
        recipe("b", "Boiled water"),
        recipe("c", "Curry", "rice", "curry paste"),
        recipe("d", "Dal", "lentils"),
        recipe("e", "Egg rice", "rice")
      ])
    }
  });
  const names = () => texts(app.document, "#recipe-list strong");
  // Ties stay in name order
  assert.deepEqual(names(), ["Egg rice", "Curry", "Dal", "Apple pie", "Boiled water"]);

  const search = app.document.querySelector("#recipe-search");
  search.value = "rice";
  search.dispatchEvent(new app.window.Event("input"));
  assert.deepEqual(names(), ["Egg rice", "Curry"]);
});
