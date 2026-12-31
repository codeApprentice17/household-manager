import test from "node:test";
import assert from "node:assert/strict";
import { loadApp, click, findButton, seedItems, makeItem } from "./helpers.js";
import { changedBetween, putBack } from "../src/data/undo.js";

const HISTORY = "shopping-list-history";
const stored = (app, key) => JSON.parse(app.window.localStorage.getItem(key) ?? "[]");

// The boxes of a form that can be seen
const asking = (form) => [...form.querySelectorAll("input, select, textarea")].filter((field) => !field.closest(".step-away, [hidden]")).map((field) => field.id || field.name);
const answers = (form) => [...form.querySelectorAll(".step-answer:not([hidden]) button")].map((line) => line.getAttribute("aria-label"));
const next = (form) => form.querySelector(".step-next");
const back = (form) => form.querySelector(".step-back");
const saveButton = (form) => form.querySelector(".recurring-every > [type='submit']");
const submit = (app, form) => form.dispatchEvent(new app.window.Event("submit", { cancelable: true, bubbles: true }));

function type(app, selector, value) {
  const field = app.document.querySelector(selector);
  field.value = value;
  field.dispatchEvent(new app.window.Event("input", { bubbles: true }));
}

test("adding an item has one way on, which asks everything in turn and ends with every answer", async () => {
  const app = await loadApp();
  const form = app.document.querySelector("#item-form");
  click(app.document.querySelector("#show-item-form"));
  assert.deepEqual(asking(form), ["item-input"]);
  assert.equal(back(form).hidden, true);

  // Nothing follows until the box is filled in
  click(next(form));
  assert.deepEqual(asking(form), ["item-input"]);
  assert.match(app.document.querySelector("#item-message").textContent, /Type what you need/);

  type(app, "#item-input", "Milk");
  for (const id of ["item-quantity", "item-store", "item-price", "item-brand", "item-category"]) {
    click(next(form));
    assert.deepEqual(asking(form), [id]);
    // Saving is not offered beside it
    assert.equal(saveButton(form).hidden, true);
  }
  click(back(form));
  assert.deepEqual(asking(form), ["item-brand"]);
  click(next(form));
  click(next(form));

  assert.deepEqual(asking(form), []);
  assert.equal(form.querySelector(".step-check").hidden, false);
  assert.equal(next(form).hidden, true);
  assert.equal(saveButton(form).hidden, false);
  assert.deepEqual(answers(form), ["Change Item: Milk", "Change Quantity: 1", "Change Store: No store", "Add Unit price", "Add Brand", "Change Category: Grocery"]);

  // An answer is changed where it stands, and that change alone can be taken back
  click(findButton(app.document, "Change Quantity: 1"));
  assert.equal(next(form).textContent, "Done");
  type(app, "#item-quantity", "9");
  click(back(form));
  assert.ok(findButton(app.document, "Change Quantity: 1"));
  click(findButton(app.document, "Change Quantity: 1"));
  type(app, "#item-quantity", "3");
  click(next(form));
  submit(app, form);
  assert.deepEqual(stored(app, "shopping-list-items").map(({ name, quantity }) => [name, quantity]), [["Milk", 3]]);
});

test("something bought before goes straight to its answers, and going over its name keeps later changes", async () => {
  const app = await loadApp({
    storage: { [HISTORY]: JSON.stringify([{ id: "h", name: "Milk", quantity: 2, store: "Costco", price: 3.5, purchasedAt: "2026-01-01T12:00:00.000Z" }]) }
  });
  const form = app.document.querySelector("#item-form");
  click(app.document.querySelector("#show-item-form"));
  type(app, "#item-input", "milk");
  click(next(form));
  assert.deepEqual(asking(form), []);
  assert.deepEqual(answers(form).slice(0, 4), ["Change Item: milk", "Change Quantity: 2", "Change Store: Costco", "Change Unit price: $3.5"]);

  click(findButton(app.document, "Change Quantity: 2"));
  type(app, "#item-quantity", "5");
  click(next(form));
  click(findButton(app.document, "Change Item: milk"));
  click(next(form));
  assert.equal(app.document.querySelector("#item-quantity").value, "5");
});

test("a refused save opens the box it is about, even one that was put away", async () => {
  const app = await loadApp();
  const form = app.document.querySelector("#item-form");
  click(app.document.querySelector("#show-item-form"));
  type(app, "#item-input", "Milk");
  click(next(form));
  app.document.querySelector("#item-price").value = "-1";
  form.dispatchEvent(new app.window.Event("submit", { cancelable: true, bubbles: true }));
  assert.deepEqual(asking(form), ["item-price"]);
  assert.notEqual(app.document.querySelector("#item-message").textContent, "");
  assert.deepEqual(stored(app, "shopping-list-items"), []);
});

test("editing shows every answer at once and opens only the one tapped", async () => {
  const app = await loadApp({ storage: seedItems([makeItem("a", "Milk", "Costco", { price: 3 })]) });
  click(findButton(app.document, "Edit Milk"));
  const form = app.document.querySelector("#shopping-list form");
  assert.deepEqual(asking(form), []);
  assert.deepEqual(answers(form), ["Change Name: Milk", "Change Quantity: 1", "Change Store: Costco", "Change Unit price: $3", "Add Brand", "Change Category: Grocery"]);
  click(findButton(app.document, "Change Unit price: $3"));
  assert.deepEqual(asking(form), ["price"]);
  form.querySelector("[name='price']").value = "4";
  form.dispatchEvent(new app.window.Event("submit", { cancelable: true, bubbles: true }));
  assert.equal(stored(app, "shopping-list-items")[0].price, 4);
});

for (const [page, opener, formId, path] of [
  ["pantry", "#show-pantry-form", "#pantry-form", { "pantry-name": "Rice", "pantry-quantity": "1", "pantry-expires": "", "pantry-brand": "", "pantry-package": "" }],
  ["income", "#show-income-form", "#income-form", { "income-source": "Acme", "income-amount": "10", "income-date": "2026-01-02", "income-type": "Paycheck" }],
  ["recurring", "#show-recurring-form", "#recurring-form", { "recurring-name": "Gym", "recurring-price": "10", "recurring-every": "1", "recurring-start": "2099-01-02", "recurring-store": "", "recurring-category": "Grocery" }],
  ["recurring", "#show-paid-form", "#paid-form", { "paid-source": "Acme", "paid-amount": "10", "paid-every": "1", "paid-start": "2099-01-02", "paid-type": "Paycheck" }],
  ["nutrition", null, "#food-form", { "food-name": "Toast", "food-calories": "90", "food-servings": "1", "food-serving": "", "food-protein": "", "food-carbs": "", "food-fat": "", "food-fiber": "" }]
]) {
  test(`${formId} asks its questions in order, then shows them all to be saved`, async () => {
    const app = await loadApp({ page });
    const form = app.document.querySelector(formId);
    if (opener) {
      click(app.document.querySelector(opener));
    }
    for (const [id, value] of Object.entries(path)) {
      assert.equal(asking(form)[0], id);
      // An amount and its unit are one answer
      assert.ok(asking(form).length <= 2, asking(form).join());
      assert.equal(saveButton(form).hidden, true);
      type(app, `#${id}`, value);
      click(next(form));
    }
    assert.deepEqual(asking(form), []);
    assert.equal(saveButton(form).hidden, false);
    submit(app, form);
    assert.ok(form.hidden || form.querySelector("#food-name")?.value === "");
  });
}

test("a food eaten before asks only how much of it there was", async () => {
  const food = { id: "f", name: "Toast", basis: { amount: 100, unit: "g" }, portion: { label: "1 slice", nutrients: { calories: 90 } } };
  const app = await loadApp({ page: "nutrition", storage: { "shopping-list-foods": JSON.stringify([food]) } });
  const form = app.document.querySelector("#food-form");
  type(app, "#food-name", "toast");
  click(app.document.querySelector("#food-suggestions button"));
  assert.deepEqual(asking(form), ["food-servings"]);
  click(next(form));
  assert.deepEqual(asking(form), []);
  assert.deepEqual(answers(form), ["Change Food: Toast", "Change Servings eaten: 1"]);
});

test("a recipe goes from its name to servings, ingredients and steps, with one ingredient open at a time", async () => {
  const app = await loadApp({ page: "recipes" });
  const form = app.document.querySelector("#recipe-form");
  click(app.document.querySelector("#show-recipe-form"));
  assert.deepEqual(asking(form), ["recipe-name"]);
  type(app, "#recipe-name", "Pancakes");
  click(next(form));
  click(next(form));

  const rows = () => [...form.querySelectorAll(".recipe-ingredient")];
  const name = (row, text) => {
    const box = row.querySelector('[data-part="name"]');
    box.value = text;
    box.dispatchEvent(new app.window.Event("input", { bubbles: true }));
    click(row.querySelector('[role="option"]:last-child'));
  };
  assert.ok(rows()[0].classList.contains("naming"));
  name(rows()[0], "Flour");
  assert.ok(!rows()[0].classList.contains("naming"));
  rows()[0].querySelector('[data-part="quantity"]').value = "2";
  // An amount without its unit is asked about now, not when the recipe is saved
  click(app.document.querySelector("#add-ingredient"));
  assert.equal(rows().length, 1);
  assert.match(app.document.querySelector("#recipe-message").textContent, /choose a unit/);
  rows()[0].querySelector('[data-part="unit"]').value = "cup";
  click(app.document.querySelector("#add-ingredient"));
  assert.ok(rows()[0].classList.contains("folded"));
  assert.match(rows()[0].querySelector(".ingredient-answer").textContent, /^2 cups Flour/);
  // An empty one is used before another is added
  click(app.document.querySelector("#add-ingredient"));
  assert.equal(rows().length, 2);

  click(next(form));
  assert.deepEqual(asking(form), ["recipe-steps"]);
  form.dispatchEvent(new app.window.Event("submit", { cancelable: true, bubbles: true }));
  assert.deepEqual(stored(app, "shopping-list-recipes")[0].ingredients.map((each) => each.name), ["Flour"]);
});

test("a meal is a recipe or something typed, one or the other", async () => {
  const app = await loadApp({ page: "mealplan", storage: { "shopping-list-recipes": JSON.stringify([{ id: "r", name: "Soup", ingredients: [], steps: ["Heat"] }]) } });
  click(app.document.querySelector("#meal-days button"));
  const form = app.document.querySelector("#meal-form");
  assert.deepEqual(asking(form), ["meal-recipe"]);
  app.document.querySelector("#meal-recipe").value = "r";
  click(app.document.querySelector("#meal-swap"));
  assert.deepEqual(asking(form), ["meal-text"]);
  assert.equal(app.document.querySelector("#meal-recipe").value, "");
});

test("taking a deletion back leaves other changes alone", () => {
  const before = [{ id: "a", n: 1 }, { id: "b", n: 1 }, { id: "c", n: 1 }];
  const changes = changedBetween(before, [{ id: "a", n: 1 }, { id: "c", n: 2 }, { id: "d" }]);
  // Something arrived from another device in the meantime
  assert.deepEqual(putBack([{ id: "a", n: 5 }, { id: "c", n: 2 }, { id: "d" }, { id: "e" }], changes), [{ id: "a", n: 5 }, { id: "b", n: 1 }, { id: "c", n: 1 }, { id: "e" }]);
});

test("undoing a pantry removal and a recipe deletion brings back all of it", async () => {
  const pantry = await loadApp({ page: "pantry", storage: { "shopping-list-pantry": JSON.stringify([{ id: "item-rice", name: "Rice", quantity: 2 }]) } });
  const saved = stored(pantry, "shopping-list-pantry");
  click(findButton(pantry.document, "Remove Rice from the pantry"));
  assert.equal(pantry.document.querySelectorAll("#pantry-list li").length, 0);
  click(pantry.document.querySelector(".toast button"));
  assert.deepEqual(stored(pantry, "shopping-list-pantry"), saved);

  const recipe = { id: "r", name: "Soup", ingredients: [{ quantity: "1", unit: "cup", name: "Leek" }], steps: [] };
  const links = [{ id: "recipe-r-0", kind: "recipe", recipeId: "r", foodId: "f", name: "Leek" }];
  const recipes = await loadApp({ page: "recipes", storage: { "shopping-list-recipes": JSON.stringify([recipe]), "shopping-list-foodlinks": JSON.stringify(links) } });
  click(findButton(recipes.document, "Open Soup"));
  click(findButton(recipes.document, "Delete Soup"));
  assert.deepEqual([stored(recipes, "shopping-list-recipes"), stored(recipes, "shopping-list-foodlinks")], [[], []]);
  click(recipes.document.querySelector(".toast button"));
  assert.deepEqual([stored(recipes, "shopping-list-recipes"), stored(recipes, "shopping-list-foodlinks")], [[recipe], links]);
});
