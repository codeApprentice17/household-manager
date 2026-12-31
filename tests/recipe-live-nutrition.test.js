import test from "node:test";
import assert from "node:assert/strict";
import { loadApp, findButton, click } from "./helpers.js";
import { availability } from "../src/data/availability.js";
import { basisAmount, defaultServing, makeFood, nutrientsFor, unitNeeds, wholeMeans } from "../src/data/foods.js";
import { recipeNutrition } from "../src/data/recipe-foods.js";

const FOODS = "shopping-list-foods";
const RECIPES = "shopping-list-recipes";
const SETTINGS = "shopping-list-settings";
const seed = (lists) => Object.fromEntries(Object.entries(lists).map(([key, value]) => [key, JSON.stringify(value)]));
const $ = (app, selector) => app.document.querySelector(selector);
const list = (app, key) => JSON.parse(app.window.localStorage.getItem(key) ?? "[]");
const event = (app, node, type) => node.dispatchEvent(new app.window.Event(type, { bubbles: true, cancelable: true }));

const oats = makeFood({ id: "oats", name: "Oats", nutrients: { calories: 400, protein: 10 } });
const milk = makeFood({ id: "milk", name: "Milk", basis: { unit: "ml" }, nutrients: { calories: 60 } });
const egg = makeFood({ id: "egg", name: "Egg", nutrients: { calories: 140 }, serving: { amount: 50, unit: "g" } });
const bar = makeFood({ id: "bar", name: "Bar", nutrients: { calories: 400 }, serving: { amount: 50, unit: "g", label: "1 bar" } });
const sandwich = makeFood({ id: "sand", name: "Sandwich", portion: { label: "1 sandwich", nutrients: { calories: 450 } } });

// Types a name, chooses it from the list, and sets what was given
function fill(app, index, { quantity, unit, name = "" }) {
  if (index > 0) {
    click($(app, "#add-ingredient"));
  }
  const row = app.document.querySelectorAll(".recipe-ingredient")[index];
  const box = row.querySelector('[data-part="name"]');
  box.value = name;
  event(app, box, "input");
  const options = [...row.querySelectorAll(".suggestions li")];
  click(options.find((option) => option.textContent.toLowerCase() === name.toLowerCase()) ?? options.at(-1));
  if (unit !== undefined) {
    const measure = row.querySelector('[data-part="unit"]');
    measure.value = unit;
    event(app, measure, "change");
  }
  if (quantity !== undefined) {
    const amount = row.querySelector('[data-part="quantity"]');
    amount.value = quantity;
    event(app, amount, "input");
  }
  return row;
}

async function openForm(lists = {}) {
  const app = await loadApp({ page: "recipes", storage: seed({ [FOODS]: [oats, milk, egg, bar, sandwich], ...lists }) });
  click(findButton(app.document, "+ Add recipe"));
  return app;
}

test("a food says what unit it is used in, and what another unit would need", () => {
  assert.deepEqual(defaultServing(oats), { quantity: 100, unit: "g" });
  assert.deepEqual(defaultServing(milk), { quantity: 100, unit: "ml" });
  assert.deepEqual(defaultServing(egg), { quantity: 50, unit: "g" });
  assert.deepEqual(defaultServing(bar), { quantity: 50, unit: "g" });
  assert.deepEqual(defaultServing(sandwich), { quantity: 1, unit: "whole" });
  assert.equal(defaultServing(makeFood({ id: "s", name: "Salt" })), null);
  assert.equal(unitNeeds(oats, "g"), null);
  assert.equal(unitNeeds(oats, "oz"), null, "weights convert by themselves");
  assert.equal(unitNeeds(milk, "cup"), null, "so do volumes");
  assert.deepEqual(unitNeeds(oats, "cup"), { kind: "weight", unit: "cup", basis: "g" });
  assert.equal(unitNeeds(makeFood({ ...oats, conversions: { cup: 90 } }), "cup"), null);
  assert.equal(unitNeeds(egg, "whole"), null);
  assert.deepEqual(unitNeeds(sandwich, "g"), { kind: "nutrition", label: "1 sandwich" });
  assert.equal(unitNeeds(sandwich, "whole"), null);
  assert.equal(unitNeeds(makeFood({ id: "s", name: "Salt" }), "cup"), null, "nothing to measure yet");
  assert.equal(unitNeeds(oats, ""), null);
});

test("one whole of a food is its serving or portion, and a stated weight wins", () => {
  assert.equal(basisAmount(egg, 2, "whole"), 100);
  assert.deepEqual(nutrientsFor(egg, 2, "whole"), { calories: 140 });
  assert.deepEqual(nutrientsFor(bar, 1, "whole"), { calories: 200 });
  assert.deepEqual(nutrientsFor(sandwich, 1.5, "whole"), { calories: 675 });
  assert.equal(nutrientsFor(sandwich, 100, "g"), null);
  assert.equal(nutrientsFor(oats, 1, "whole"), null);
  assert.equal(nutrientsFor(oats, 1, "cup"), null, "a cup of something measured in grams is never guessed");
  assert.equal(nutrientsFor(egg, 1, "cup"), null, "a serving says nothing about cups");

  const stated = makeFood({ ...egg, conversions: { whole: 60 } });
  assert.equal(basisAmount(stated, 1, "whole"), 60);
  assert.equal(wholeMeans(stated), null);
  assert.equal(wholeMeans(egg), "50 g");
  assert.equal(wholeMeans(bar), "1 bar");
  assert.equal(wholeMeans(sandwich), "1 sandwich");
  assert.equal(wholeMeans(oats), null);
});

test("a recipe says where one whole came from", () => {
  const recipe = { id: "r", servings: 2, ingredients: [{ quantity: "2", unit: "whole", name: "eggs" }, { quantity: "1", unit: "whole", name: "egg" }, { quantity: "100", unit: "g", name: "oats" }] };
  const links = [["egg", 0], ["egg", 1], ["oats", 2]].map(([foodId, index]) => ({ id: `recipe-r-${index}`, foodId }));
  const found = recipeNutrition(recipe, links, [egg, oats]);
  assert.equal(found.complete, true);
  assert.equal(found.perServing.calories, 305);
  assert.deepEqual(found.assumed, ["Egg: 1 whole counted as 50 g"]);
});

test("the pantry check measures a whole by its serving too, and a portion by name", () => {
  const recipe = { id: "r", name: "R", ingredients: [{ quantity: "2", unit: "whole", name: "egg" }, { quantity: "1", unit: "whole", name: "sandwich" }] };
  const links = [["egg", 0], ["sand", 1]].map(([foodId, index]) => ({ id: `recipe-r-${index}`, recipeId: "r", foodId }));
  const packaged = makeFood({ ...egg, package: { amount: 600, unit: "g" } });
  const pantry = [{ id: "e", quantity: 1 }];
  const result = availability([{ recipe }], { links: [...links, { id: "pantry-e", foodId: "egg" }], foods: [packaged, sandwich], pantry });
  assert.deepEqual(result.cantTell, []);
  assert.equal(result.foods[0].verdict, "have");
  assert.equal(result.foods[0].need, 100);
  assert.deepEqual(result.unlinked.map(({ ingredient }) => ingredient.name), ["sandwich"]);
});

test("the form works out the nutrition while ingredients are added, before anything is saved", async () => {
  const app = await openForm();
  const panel = $(app, "#recipe-computed");
  assert.equal(panel.hidden, true, "nothing to work out yet");

  fill(app, 0, { quantity: "100", unit: "g", name: "oats" });
  assert.equal(panel.hidden, false);
  assert.match(panel.textContent, /Worked out for the whole recipe/);
  assert.match(panel.textContent, /From all your ingredients/);
  assert.match(panel.textContent, /Calories: 400 kcal/);

  $(app, "#recipe-servings").value = "2";
  event(app, $(app, "#recipe-servings"), "input");
  assert.match(panel.textContent, /Worked out per serving/);
  assert.match(panel.textContent, /Calories: 200 kcal/);

  fill(app, 1, { quantity: "2", unit: "whole", name: "egg" });
  assert.match(panel.textContent, /Calories: 270 kcal/);
  assert.match(panel.textContent, /Egg: 1 whole counted as 50 g/);

  assert.deepEqual(list(app, FOODS).length, 5);
  assert.deepEqual(list(app, RECIPES), []);
});

test("the form says what is not counted and why, and what to do about it", async () => {
  const app = await openForm();
  const panel = $(app, "#recipe-computed");
  fill(app, 0, { quantity: "1", unit: "cup", name: "oats" });
  assert.match(panel.textContent, /Nothing can be counted yet/);
  assert.match(panel.textContent, /1 cup Oats: no way to convert cup to g/);
  assert.match(panel.textContent, /Add nutrition or Edit food/);

  fill(app, 1, { quantity: "100", unit: "g", name: "Honey" });
  assert.match(panel.textContent, /100 g Honey: its food has no nutrition yet/);

  fill(app, 2, { quantity: "200", unit: "ml", name: "milk" });
  assert.match(panel.textContent, /From 1 of 3 ingredients, so the real amounts are higher/);
  assert.match(panel.textContent, /Calories: 120 kcal/);
  assert.match(panel.textContent, /Not counted yet/);
});

test("saying what a cup weighs counts it at once, and the saved recipe agrees", async () => {
  const app = await openForm();
  const panel = $(app, "#recipe-computed");
  const row = fill(app, 0, { quantity: "1", unit: "cup", name: "oats" });
  click(findButton(app.document, "Edit the food Oats"));
  const weighs = [...row.querySelectorAll(".food-editor label")].find((label) => /1 cup weighs/.test(label.textContent)).querySelector("input");
  weighs.value = "90";
  click(findButton(row.querySelector(".food-editor"), "Save food"));
  assert.match(panel.textContent, /Calories: 360 kcal/);
  assert.match(panel.textContent, /From all your ingredients/);
  $(app, "#recipe-name").value = "Porridge";
  event(app, $(app, "#recipe-form"), "submit");
  assert.match($(app, "#recipe-view").textContent, /Calories: 360 kcal/);
  assert.match($(app, "#recipe-view").textContent, /Worked out from the ingredients/);
});

test("a food with no nutrition offers to add it, and adding it counts at once", async () => {
  const salt = makeFood({ id: "salt", name: "Salt" });
  const app = await loadApp({ page: "recipes", storage: seed({ [FOODS]: [salt] }) });
  click(findButton(app.document, "+ Add recipe"));
  const row = fill(app, 0, { quantity: "100", unit: "g", name: "salt" });
  assert.ok(findButton(app.document, "Add nutrition for Salt"));
  click(findButton(app.document, "Add nutrition for Salt"));
  row.querySelector(".food-editor .nutrition-fields input").value = "50";
  click(findButton(row.querySelector(".food-editor"), "Save food"));
  assert.match($(app, "#recipe-computed").textContent, /Calories: 50 kcal/);
  assert.ok(findButton(app.document, "Edit the food Salt"));
});

test("removing an ingredient and picking a suggestion both update the sums", async () => {
  const app = await openForm();
  const panel = $(app, "#recipe-computed");
  fill(app, 0, { quantity: "100", unit: "g", name: "oats" });
  click($(app, "#add-ingredient"));
  const second = app.document.querySelectorAll(".recipe-ingredient")[1];
  const box = second.querySelector('[data-part="name"]');
  box.value = "mi";
  event(app, box, "input");
  assert.doesNotMatch(panel.textContent, /Calories: 460/, "typed but not chosen is not counted");
  click(second.querySelector(".suggestions li"));
  assert.match(panel.textContent, /Calories: 460 kcal/, "choosing counts one serving at once");
  click(findButton(app.document, "Remove ingredient 2"));
  assert.match(panel.textContent, /Calories: 400 kcal/);
  click(findButton(app.document, "Remove ingredient 1"));
  assert.equal(panel.hidden, true);
});

test("editing a saved recipe shows its sums straight away, and Nutrition off hides them", async () => {
  const recipe = { id: "r", name: "Porridge", servings: 1, ingredients: [{ quantity: "100", unit: "g", name: "rolled oats" }] };
  const links = [{ id: "recipe-r-0", kind: "recipe", recipeId: "r", index: 0, foodId: "oats" }];
  const lists = { [FOODS]: [oats], [RECIPES]: [recipe], "shopping-list-foodlinks": links };
  const app = await loadApp({ page: "recipes", storage: seed(lists) });
  click(findButton(app.document, "Open Porridge"));
  click(findButton(app.document, "Edit Porridge"));
  assert.match($(app, "#recipe-computed").textContent, /Calories: 400 kcal/);

  const off = await loadApp({ page: "recipes", storage: seed({ ...lists, [SETTINGS]: [{ id: "extensions", enabled: ["list", "recipes"] }] }) });
  click(findButton(off.document, "Open Porridge"));
  click(findButton(off.document, "Edit Porridge"));
  assert.equal($(off, "#recipe-computed").hidden, true);
});

const unitOf = (row) => row.querySelector('[data-part="unit"]').value;

const nameBox = (row) => row.querySelector('[data-part="name"]');
const amountBox = (row) => row.querySelector('[data-part="quantity"]');
const typeName = (app, row, text) => {
  nameBox(row).value = text;
  event(app, nameBox(row), "input");
};
const optionTexts = (row) => [...row.querySelectorAll(".suggestions li")].map(({ textContent }) => textContent);

test("an ingredient starts as its name alone, and choosing brings up one serving, ready to change", async () => {
  const app = await openForm();
  const row = app.document.querySelector(".recipe-ingredient");
  assert.equal(amountBox(row).hidden, true);
  assert.equal(row.querySelector('[data-part="unit"]').hidden, true);
  assert.equal(row.querySelector(".food-actions button").hidden, true);
  assert.equal(row.querySelector('button[aria-label="Remove ingredient 1"]').hidden, false);

  typeName(app, row, "yog");
  assert.equal(amountBox(row).hidden, true, "typing is not choosing");
  assert.match(row.querySelector(".food-status").textContent, /Choose from the list/);
  click(row.querySelector(".suggestions li:last-child"));
  assert.equal(amountBox(row).hidden, false);
  assert.equal(app.document.activeElement, amountBox(row));
});

for (const [name, quantity, unit] of [["egg", "50", "g"], ["bar", "50", "g"], ["milk", "100", "ml"], ["oats", "100", "g"], ["sandwich", "1", "whole"]]) {
  test(`choosing ${name} fills in ${quantity} ${unit}`, async () => {
    const app = await openForm();
    const row = fill(app, 0, { name });
    assert.equal(amountBox(row).value, quantity);
    assert.equal(unitOf(row), unit);
    assert.equal(row.querySelector(".food-unit-note").hidden, true);
  });
}

test("what was typed is always the last option, unless it is exactly a food already listed", async () => {
  const many = ["Oat milk", "Oat bran", "Oat flour", "Oat cakes", "Oatmeal", "Oat bar", "Oat drink"].map((name, index) => makeFood({ id: `o${index}`, name }));
  const app = await loadApp({ page: "recipes", storage: seed({ [FOODS]: many }) });
  click(findButton(app.document, "+ Add recipe"));
  const row = app.document.querySelector(".recipe-ingredient");
  typeName(app, row, "oat");
  assert.equal(optionTexts(row).length, 6);
  assert.equal(optionTexts(row).at(-1), 'Create "oat"', "many matches do not push it off");
  typeName(app, row, "Oat Bran");
  assert.equal(optionTexts(row).includes('Create "Oat Bran"'), false, "it would only make a second Oat bran");
  assert.equal(optionTexts(row)[0], "Oat bran");
  typeName(app, row, "Oat bran, toasted");
  assert.equal(optionTexts(row).at(-1), 'Use "Oat bran, toasted" (Oat bran)');
  click(row.querySelector(".suggestions li:last-child"));
  assert.equal(nameBox(row).value, "Oat bran, toasted", "the notes stay in the recipe");
  assert.match(row.querySelector(".food-status").textContent, /Food: Oat bran/);
});

test("saving waits for a choice, says which ingredient, and offers the list again", async () => {
  const app = await openForm();
  $(app, "#recipe-name").value = "Stew";
  fill(app, 0, { name: "oats" });
  click($(app, "#add-ingredient"));
  const second = app.document.querySelectorAll(".recipe-ingredient")[1];
  typeName(app, second, "Quince");
  nameBox(second).focus();
  nameBox(second).blur();
  assert.equal(second.querySelector(".suggestions").hidden, true);
  event(app, $(app, "#recipe-form"), "submit");
  assert.match($(app, "#recipe-message").textContent, /Ingredient 2: choose from the list/);
  assert.deepEqual(list(app, RECIPES), []);
  assert.equal(list(app, FOODS).length, 5);
  assert.equal($(app, "#recipe-form").hidden, false);
  assert.equal(app.document.activeElement, nameBox(second));
  assert.deepEqual(optionTexts(second), ['Create "Quince"']);

  click(second.querySelector(".suggestions li"));
  event(app, $(app, "#recipe-form"), "submit");
  assert.deepEqual(list(app, RECIPES)[0].ingredients.map(({ name }) => name), ["Oats", "Quince"]);
  assert.equal(list(app, FOODS).at(-1).name, "Quince");
});

test("Enter in the name box never saves past an unchosen ingredient, and picks what is highlighted", async () => {
  const app = await openForm();
  const row = app.document.querySelector(".recipe-ingredient");
  typeName(app, row, "Quince");
  const enter = () => {
    const key = new app.window.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
    nameBox(row).dispatchEvent(key);
    return key.defaultPrevented;
  };
  assert.equal(enter(), true);
  assert.equal(amountBox(row).hidden, true);
  nameBox(row).dispatchEvent(new app.window.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
  enter();
  assert.equal(amountBox(row).hidden, false);
  assert.equal(nameBox(row).value, "Quince");
});

test("a new food starts with no amount, and can have none", async () => {
  const app = await openForm();
  const row = fill(app, 0, { name: "Quince" });
  assert.equal(amountBox(row).hidden, false);
  assert.equal(amountBox(row).value, "");
  assert.equal(unitOf(row), "");
  assert.match(row.querySelector(".food-status").textContent, /New food/);
  $(app, "#recipe-name").value = "Jam";
  event(app, $(app, "#recipe-form"), "submit");
  assert.deepEqual(list(app, RECIPES)[0].ingredients[0], { quantity: "", unit: "", name: "Quince" });
});

test("an amount can be cleared for something like salt to taste", async () => {
  const app = await openForm();
  const row = fill(app, 0, { name: "oats" });
  amountBox(row).value = "";
  event(app, amountBox(row), "input");
  assert.equal(unitOf(row), "");
  $(app, "#recipe-name").value = "Mix";
  event(app, $(app, "#recipe-form"), "submit");
  assert.deepEqual(list(app, RECIPES)[0].ingredients[0], { quantity: "", unit: "", name: "Oats" });
});

test("changing a chosen name means choosing again, and keeps what was typed for the amount", async () => {
  const app = await openForm();
  const row = fill(app, 0, { name: "oats", quantity: "250" });
  typeName(app, row, "oat");
  assert.equal(amountBox(row).hidden, true);
  assert.match(row.querySelector(".food-status").textContent, /Choose from the list/);
  typeName(app, row, "milk");
  click(row.querySelector(".suggestions li"));
  assert.equal(amountBox(row).value, "250", "an amount someone typed is not replaced");
  assert.equal(unitOf(row), "ml");

  // A filled-in serving does follow a different food
  const other = fill(app, 1, { name: "egg" });
  assert.equal(amountBox(other).value, "50");
  typeName(app, other, "sandwich");
  click(other.querySelector(".suggestions li"));
  assert.equal(amountBox(other).value, "1");
  assert.equal(unitOf(other), "whole");
});

test("clearing a name leaves nothing hidden to be saved", async () => {
  const app = await openForm();
  $(app, "#recipe-name").value = "Toast";
  const row = fill(app, 0, { name: "oats" });
  typeName(app, row, "");
  assert.equal(amountBox(row).value, "");
  assert.equal(unitOf(row), "");
  // The emptied one is used for the next ingredient, rather than leaving two empty
  click($(app, "#add-ingredient"));
  fill(app, 0, { name: "egg" });
  click($(app, "#add-ingredient"));
  event(app, $(app, "#recipe-form"), "submit");
  assert.deepEqual(list(app, RECIPES)[0].ingredients.map(({ name }) => name), ["Egg"]);
});

test("saved recipes and pasted lists show their amounts straight away, with nothing to choose", async () => {
  const recipe = { id: "r", name: "Porridge", ingredients: [{ quantity: "2", unit: "cup", name: "rolled oats" }] };
  const app = await loadApp({ page: "recipes", storage: seed({ [FOODS]: [oats], [RECIPES]: [recipe] }) });
  click(findButton(app.document, "Open Porridge"));
  click(findButton(app.document, "Edit Porridge"));
  const row = app.document.querySelector(".recipe-ingredient");
  assert.equal(amountBox(row).hidden, false);
  assert.equal(amountBox(row).value, "2");
  assert.equal(unitOf(row), "cup");
  $(app, "#recipe-paste-text").value = "1 cup flour";
  click($(app, "#recipe-paste-add"));
  const pasted = app.document.querySelectorAll(".recipe-ingredient")[1];
  assert.equal(amountBox(pasted).hidden, false);
  event(app, $(app, "#recipe-form"), "submit");
  assert.equal(list(app, RECIPES)[0].ingredients[1].name, "flour");
});

test("a unit someone chose stays when the food changes", async () => {
  const app = await openForm();
  const row = fill(app, 0, { quantity: "1", unit: "oz", name: "oats" });
  assert.equal(unitOf(row), "oz");
  assert.equal(row.querySelector(".food-unit-note").hidden, true, "ounces convert by themselves");
  typeName(app, row, "milk");
  click(row.querySelector(".suggestions li"));
  assert.equal(unitOf(row), "oz", "the choice survives a different food");
});

test("a unit the food cannot convert says what to add, and counts once it is added", async () => {
  const app = await openForm();
  const row = fill(app, 0, { quantity: "1", unit: "cup", name: "oats" });
  const note = row.querySelector(".food-unit-note");
  assert.equal(note.hidden, false);
  assert.match(note.textContent, /Oats is measured in g\. Using cup means adding this by hand, or it will not be counted/);
  assert.match(note.textContent, /1 cup of Oats weighs \(g\)/);

  const weight = note.querySelector("input");
  click(findButton(note, "Save how much 1 cup of Oats weighs"));
  assert.match(note.textContent, /above 0/);
  assert.equal(list(app, FOODS)[0].conversions, undefined);

  weight.value = "90";
  weight.dispatchEvent(new app.window.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
  assert.equal($(app, "#recipe-form").hidden, false, "Enter does not save the recipe");
  assert.deepEqual(list(app, FOODS)[0].conversions, { cup: 90 });
  assert.equal(note.hidden, true);
  assert.match($(app, "#recipe-computed").textContent, /Calories: 360 kcal/);
});

test("the food's own unit is one tap away", async () => {
  const app = await openForm();
  const row = fill(app, 0, { quantity: "1", unit: "cup", name: "oats" });
  click(findButton(row, "Use g for Oats instead"));
  assert.equal(unitOf(row), "g");
  assert.equal(row.querySelector(".food-unit-note").hidden, true);
  assert.match($(app, "#recipe-computed").textContent, /Calories: 4 kcal/);
  assert.equal(list(app, FOODS)[0].conversions, undefined, "nothing was added to the food");
});

test("a portion in grams says it needs nutrition by weight, and offers whole", async () => {
  const app = await openForm();
  const row = fill(app, 0, { quantity: "100", unit: "g", name: "sandwich" });
  const note = row.querySelector(".food-unit-note");
  assert.match(note.textContent, /Sandwich only says what 1 sandwich holds\. Using g means adding its nutrition by weight/);
  assert.equal(note.querySelector("input"), null);
  click(findButton(row, "Use whole for Sandwich instead"));
  assert.equal(note.hidden, true);
});

test("a new food made for a cup of something is measured by volume, so no weight is asked for", async () => {
  const app = await openForm();
  const row = fill(app, 0, { quantity: "1", unit: "cup", name: "Broth" });
  click(findButton(app.document, "Add nutrition for Broth"));
  const editor = row.querySelector(".food-editor");
  assert.equal(editor.querySelector("select").value, "ml");
  editor.querySelector(".nutrition-fields input").value = "10";
  click(findButton(editor, "Save food"));
  assert.equal(list(app, FOODS).find(({ name }) => name === "Broth").basis.unit, "ml");
  assert.equal(row.querySelector(".food-unit-note").hidden, true);
  assert.match($(app, "#recipe-computed").textContent, /Calories: 23\.7 kcal/);
});
