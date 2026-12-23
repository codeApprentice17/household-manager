import test from "node:test";
import assert from "node:assert/strict";
import { loadApp, findButton, click, seedItems, makeItem } from "./helpers.js";
import { makeFood } from "../src/data/foods.js";
import { undoAddedFoods } from "../src/data/food-store.js";
import { migratePantryFoods } from "../src/data/food-migration.js";

const FOODS = "shopping-list-foods";
const LINKS = "shopping-list-foodlinks";
const ITEMS = "shopping-list-items";
const HISTORY = "shopping-list-history";
const PANTRY = "shopping-list-pantry";
const SETTINGS = "shopping-list-settings";

const list = (app, key) => JSON.parse(app.window.localStorage.getItem(key) ?? "[]");
const seed = (lists) => Object.fromEntries(Object.entries(lists).map(([key, value]) => [key, JSON.stringify(value)]));
const $ = (app, selector) => app.document.querySelector(selector);
const settle = () => new Promise((resolve) => setTimeout(resolve, 10));
// Waits for something to become true, since how long timers take depends on how busy the machine is
async function until(condition) {
  for (let waited = 0; !condition(); waited += 1) {
    assert.ok(waited < 500, "it happens in time");
    await settle();
  }
}
const event = (app, node, type) => node.dispatchEvent(new app.window.Event(type, { bubbles: true, cancelable: true }));
const tick = (app, name) => {
  const box = app.document.querySelector(`[aria-label="Mark ${name} complete"]`);
  click(box);
};
const enabled = (...ids) => ({ [SETTINGS]: [{ id: "extensions", enabled: ids }] });

test("ticking an item says where it went, and Undo puts it back as it was", async () => {
  const app = await loadApp({ storage: seedItems([makeItem("a", "Milk")]) });
  tick(app, "Milk");
  assert.deepEqual(list(app, ITEMS), []);
  assert.equal(list(app, HISTORY).length, 1);
  assert.match($(app, ".toast").textContent, /Bought Milk\. Moved to your pantry and your purchases\./);

  click(findButton(app.document, "Undo"));
  assert.deepEqual(list(app, HISTORY), []);
  const [item] = list(app, ITEMS);
  assert.deepEqual([item.id, item.name, item.completed, item.purchasedAt], ["a", "Milk", false, undefined]);
  assert.match($(app, "#shopping-list").textContent, /Milk/);
});

test("the message says only where the item really went", async () => {
  const items = [makeItem("a", "Milk"), makeItem("b", "Oil change", "Costco", { category: "Auto" })];
  const listOnly = await loadApp({ storage: { ...seedItems(items), ...seed(enabled("list")) } });
  tick(listOnly, "Milk");
  assert.equal($(listOnly, ".toast span").textContent, "Bought Milk.");
  const notFood = await loadApp({ storage: { ...seedItems(items), ...seed(enabled("list", "pantry", "budget")) } });
  tick(notFood, "Oil change");
  assert.equal($(notFood, ".toast span").textContent, "Bought Oil change. Moved to your purchases.");
});

test("ticking several makes one message, and one Undo brings back all of them", async () => {
  const app = await loadApp({ storage: seedItems([makeItem("a", "Milk"), makeItem("b", "Eggs"), makeItem("c", "Tea")]) });
  tick(app, "Milk");
  tick(app, "Eggs");
  assert.equal(app.document.querySelectorAll(".toast").length, 1);
  assert.equal($(app, ".toast span").textContent, "Bought 2 items.");
  click(findButton(app.document, "Undo"));
  assert.deepEqual(list(app, ITEMS).map(({ name }) => name).sort(), ["Eggs", "Milk", "Tea"]);
  assert.deepEqual(list(app, HISTORY), []);
  // A new tick starts counting again
  tick(app, "Tea");
  assert.match($(app, ".toast span").textContent, /^Bought Tea\./);
});

test("messages wait their turn, so neither loses its button", async () => {
  const app = await loadApp({ page: "recipes" });
  const { showToast } = await import("../src/ui/toast.js");
  showToast("First", { ms: 5, action: "Undo", onAction: () => {} });
  showToast("Second", { ms: 5 });
  assert.equal(app.document.querySelectorAll(".toast").length, 1);
  assert.equal($(app, ".toast span").textContent, "First");
  const seen = [];
  await until(() => {
    const now = $(app, ".toast span")?.textContent;
    if (now && !seen.includes(now)) {
      seen.push(now);
    }
    return seen.includes("Second") || !now;
  });
  await until(() => $(app, ".toast") === null);
});

test("a message that replaces another takes over its time, and ends it only once", async () => {
  const app = await loadApp({ page: "recipes" });
  const { showToast } = await import("../src/ui/toast.js");
  let closed = 0;
  showToast("One", { key: "k", ms: 5, onClose: () => (closed += 1) });
  showToast("Two", { key: "k", action: "Undo", onAction: () => {}, onClose: () => (closed += 1) });
  // Well past when the first one's time would have run out
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal($(app, ".toast span").textContent, "Two");
  assert.equal(closed, 0);
  showToast("Other", { ms: 5 });
  assert.equal(app.document.querySelectorAll(".toast").length, 1);
  click(findButton(app.document, "Undo"));
  assert.equal(closed, 1);
  assert.equal($(app, ".toast span").textContent, "Other");
  await until(() => $(app, ".toast") === null);
});

test("recurring charges and income say they arrived, with no undo, and only with Budget on", async () => {
  const charge = { id: "p", name: "Phone", every: 1, unit: "month", start: "2020-01-01", price: 10, store: "Costco", category: "Utilities" };
  const { dueCharges } = await import("../src/data/recurring.js");
  assert.ok(dueCharges([charge], [], "2020-01-01").entries.length > 0, "the fixture falls due");
  const { addDueChargesAndSay, addDueIncomeAndSay } = await import("../src/ui/notices.js");
  const app = await loadApp({ page: "recipes", storage: seed({ "shopping-list-recurring": [charge] }) });
  addDueChargesAndSay();
  assert.match($(app, ".toast span").textContent, /^Added \d+ recurring charges? to your purchases\.$/);
  assert.equal(findButton(app.document, "Undo"), null);
  addDueChargesAndSay();
  assert.equal(app.document.querySelectorAll(".toast").length, 1, "nothing new, nothing to say");

  const hidden = await loadApp({ page: "recipes", storage: seed({ "shopping-list-recurring": [charge], ...enabled("list", "recipes") }) });
  addDueChargesAndSay();
  addDueIncomeAndSay();
  assert.equal($(hidden, ".toast"), null);
  assert.ok(list(hidden, HISTORY).length > 0, "they still arrive with Budget off");
});

test("the sync reports foods made from the pantry, and undoing keeps them from coming back", async () => {
  const records = [
    { id: "item-a", name: "A", quantity: 1, brand: "Acme" },
    { id: "item-b", name: "B", quantity: 1, barcode: "111111111111" },
    { id: "item-c", name: "C", quantity: 1, barcode: "111111111111" }
  ];
  const app = await loadApp({ page: "pantry", storage: seed({ [PANTRY]: records }) });
  let heard;
  assert.equal(migratePantryFoods((report) => (heard = report)), 3);
  assert.deepEqual(heard.foods.map(({ name }) => name), ["A", "B"]);
  assert.deepEqual(heard.itemIds, ["item-a", "item-b"]);
  let again = null;
  migratePantryFoods((report) => (again = report));
  assert.equal(again, null, "nothing changed, nothing is reported");

  undoAddedFoods(heard.foods.map(({ id }) => id), heard.itemIds);
  assert.deepEqual(list(app, FOODS), []);
  // C shared B's food, so it has no link any more and may make a food; the ones undone stay undone
  migratePantryFoods();
  assert.deepEqual(list(app, FOODS).filter(({ name }) => name === "A"), []);
  assert.ok(list(app, LINKS).some(({ id, declined }) => id === "pantry-item-a" && declined));
});

test("logging different values for a food says it changed it, and Undo puts it back but keeps the log", async () => {
  const oats = makeFood({ id: "o", name: "Oats", nutrients: { calories: 400 }, serving: { amount: 50, unit: "g" } });
  const app = await loadApp({ page: "nutrition", storage: seed({ [FOODS]: [oats] }) });
  const type = (selector, value) => {
    $(app, selector).value = value;
    event(app, $(app, selector), "input");
  };
  type("#food-name", "oats");
  type("#food-serving", "50 g");
  type("#food-calories", "220");
  event(app, $(app, "#food-form"), "submit");
  assert.equal(list(app, FOODS)[0].nutrients.calories, 440);
  assert.match($(app, ".toast").textContent, /Updated in your foods: /);
  click(findButton(app.document, "Undo"));
  assert.equal(list(app, FOODS)[0].nutrients.calories, 400);
  assert.equal(list(app, "shopping-list-foodlog")[0].calories, 220);
  assert.match($(app, ".toast").textContent, /Put back: Oats/);

  // Logging the same values changes nothing, so there is nothing to say
  $(app, ".toast").remove();
  type("#food-name", "oats");
  type("#food-serving", "50 g");
  type("#food-calories", "200");
  event(app, $(app, "#food-form"), "submit");
  assert.equal($(app, ".toast"), null);
});

test("Undo leaves a food alone if it has changed again since", async () => {
  const oats = makeFood({ id: "o", name: "Oats", nutrients: { calories: 400 } });
  const after = { ...oats, nutrients: { calories: 420 } };
  const newer = { ...oats, nutrients: { calories: 500 } };
  const app = await loadApp({ page: "recipes", storage: seed({ [FOODS]: [after] }) });
  const { announceUpdatedFood } = await import("../src/ui/added-foods.js");
  announceUpdatedFood(oats, after);
  app.window.localStorage.setItem(FOODS, JSON.stringify([newer]));
  click(findButton(app.document, "Undo"));
  assert.equal(list(app, FOODS)[0].nutrients.calories, 500);
});

test("editing a pantry item's nutrition says its food changed, and Undo restores it", async () => {
  const food = makeFood({ id: "pantry-item-bar", name: "bar", portion: { label: "1 bar", nutrients: { calories: 180 } } });
  const record = { id: "item-bar", name: "bar", quantity: 1, servingSize: "1 bar", nutrition: { calories: 180 } };
  const app = await loadApp({ page: "pantry", storage: seed({ [PANTRY]: [record], [FOODS]: [food], [LINKS]: [{ id: "pantry-item-bar", kind: "pantry", itemId: "item-bar", foodId: food.id }] }) });
  click(findButton(app.document, "Edit bar"));
  app.document.querySelector("#pantry-nutrition-fields input").value = "190";
  event(app, $(app, "#pantry-form"), "submit");
  assert.equal(list(app, FOODS)[0].portion.nutrients.calories, 190);
  assert.match($(app, ".toast").textContent, /Updated in your foods: bar/);
  click(findButton(app.document, "Undo"));
  assert.equal(list(app, FOODS)[0].portion.nutrients.calories, 180);
});
