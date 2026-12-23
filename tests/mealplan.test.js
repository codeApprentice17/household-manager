import test from "node:test";
import assert from "node:assert/strict";
import { loadApp, findButton, click } from "./helpers.js";
import { needsFromAvailability } from "../src/data/availability.js";
import { checkPantry } from "../src/data/recipes.js";
import { weekDays, createMeal, plannedAvailability } from "../src/data/mealplan.js";

// What the meal plan page adds up
const shoppingNeeds = (meals, days, recipes, pantryNames, list, context) =>
  needsFromAvailability(plannedAvailability(meals, days, recipes, context), (name) => checkPantry([{ name }], pantryNames)[0].found, list);
import { localDay } from "../src/data/shopping-list.js";

const MEALS = "shopping-list-mealplan";
const RECIPES = [
  { id: "soup", name: "Soup", ingredients: [{ quantity: "1", unit: "whole", name: "Onion, chopped" }, { quantity: "", unit: "", name: "Salt" }] },
  { id: "salad", name: "Salad", ingredients: [{ quantity: "", unit: "", name: "onion" }, { quantity: "", unit: "", name: "Lettuce" }] }
];

const stored = (app, key) => JSON.parse(app.window.localStorage.getItem(key) ?? "[]");

test("a week runs Monday to Sunday", () => {
  assert.deepEqual(weekDays("2026-03-01"), ["2026-02-23", "2026-02-24", "2026-02-25", "2026-02-26", "2026-02-27", "2026-02-28", "2026-03-01"]);
  assert.equal(weekDays("2026-03-01", 1)[0], "2026-03-02");
});

test("a meal is a recipe or a few words", () => {
  assert.deepEqual(createMeal("2026-03-02", { recipe: RECIPES[0] }, "1"), { id: "1", date: "2026-03-02", name: "Soup", recipeId: "soup" });
  assert.deepEqual(createMeal("2026-03-02", { recipe: RECIPES[0], text: " Leftovers " }, "2"), { id: "2", date: "2026-03-02", name: "Leftovers" });
  assert.throws(() => createMeal("2026-03-02", {}));
});

test("each missing ingredient is asked for once, naming the recipes that want it", () => {
  const meals = [
    { id: "1", date: "2026-03-02", recipeId: "soup" },
    { id: "2", date: "2026-03-03", recipeId: "salad" },
    { id: "3", date: "2026-03-09", recipeId: "salad" },
    { id: "4", date: "2026-03-03", name: "Leftovers" }
  ];
  const list = [{ id: "x", name: "lettuce", completed: false }];
  assert.deepEqual(shoppingNeeds(meals, weekDays("2026-03-02"), RECIPES, ["Salt"], list), [
    { name: "Lettuce", quantity: 1, detail: "", recipes: ["Salad"], listed: true },
    { name: "Onion", quantity: 1, detail: "", recipes: ["Soup", "Salad"], listed: false }
  ]);
});

test("meals are planned, their missing ingredients added, and removed", async () => {
  const app = await loadApp({ page: "mealplan", storage: { "shopping-list-recipes": JSON.stringify(RECIPES) } });
  const { document, window } = app;
  const today = localDay(new Date());
  const day = () => document.querySelector(`#meal-days li[data-date="${today}"]`);
  const add = (values) => {
    click([...day().querySelectorAll("button")].find((button) => button.textContent === "+ Add meal"));
    for (const [id, value] of Object.entries(values)) {
      document.querySelector(`#meal-${id}`).value = value;
    }
    document.querySelector("#meal-form").dispatchEvent(new window.Event("submit", { cancelable: true }));
  };

  add({ recipe: "soup" });
  add({ text: "Leftovers" });
  assert.deepEqual(stored(app, MEALS).map((meal) => [meal.date, meal.name]), [[today, "Soup"], [today, "Leftovers"]]);
  assert.equal(day().querySelector("a").getAttribute("href"), "recipes.html?open=soup");

  click(document.querySelector("#meal-shop"));
  const boxes = [...document.querySelectorAll("#meal-needs input")];
  assert.deepEqual(boxes.map((box) => box.value), ["Onion", "Salt"]);
  boxes[1].checked = false;
  document.querySelector("#meal-shop-form").dispatchEvent(new window.Event("submit", { cancelable: true }));
  assert.deepEqual(stored(app, "shopping-list-items").map((item) => item.name), ["Onion"]);
  assert.match(document.querySelector("#meal-status").textContent, /Onion/);

  click(day().querySelector(".delete-button"));
  assert.deepEqual(stored(app, MEALS).map((meal) => meal.name), ["Leftovers"]);
  assert.ok(findButton(document, "Next week"));
});
