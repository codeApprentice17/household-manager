import test from "node:test";
import assert from "node:assert/strict";
import { makeFood, nutrientsFor } from "../src/data/foods.js";
import {
  TRACKED, DEFAULT_TARGETS, amountsLine, entriesOn, fill, foodFromLog, foodNamed, foodProblem, logEntry, matchingFoods, missingAmounts, nutritionSearchUrl, progress,
  readAmounts, sameFacts, servingFacts, servingName, servingsProblem, targetsFrom, totals, withUnseen
} from "../src/data/nutrition.js";
import { recipeNutrition } from "../src/data/recipe-foods.js";

test("a food needs a name and calories, and no negative or unreadable amounts", () => {
  assert.match(foodProblem("", {}), /name/);
  assert.match(foodProblem("Egg", {}), /calories/);
  assert.match(foodProblem("Egg", readAmounts({ calories: "70", fat: "-1" })), /Fat/);
  assert.match(foodProblem("Egg", readAmounts({ calories: "seventy" })), /Calories/);
  assert.equal(foodProblem("Egg", readAmounts({ calories: "70", protein: "6,3" })), "");
  assert.deepEqual(readAmounts({ calories: "70", protein: " ", fat: "1,5" }), { calories: 70, fat: 1.5 });
});

test("totals include all five, without rounding errors or netting carbs", () => {
  assert.deepEqual(totals([{ calories: 100, carbs: 20, fiber: 0.1 }, { calories: 50, carbs: 5, fiber: 0.2 }]),
    { calories: 150, protein: 0, carbs: 25, fat: 0, fiber: 0.3 });
});

test("progress says what is left, over or reached", () => {
  const [calories, protein] = TRACKED;
  assert.equal(progress(calories, 1500, 2000), "500 kcal left");
  assert.equal(progress(calories, 2100, 2000), "100 kcal over");
  assert.equal(progress(protein, 90, 120), "30 g to go");
  assert.equal(progress(protein, 130, 120), "Target reached");
  assert.equal(progress(protein, 130, undefined), "No target set");
});

test("a bar fills toward the target and stops when full", () => {
  assert.equal(fill(50, 200), 25);
  assert.equal(fill(300, 200), 100);
  assert.equal(fill(50, undefined), 0);
  assert.equal(fill(0, 0), 0);
  assert.equal(fill(5, 0), 100);
});

test("recommended targets apply until a person sets their own", () => {
  assert.deepEqual(targetsFrom(), DEFAULT_TARGETS);
  assert.deepEqual(targetsFrom({ id: "daily", protein: 140, fat: 0 }), { ...DEFAULT_TARGETS, protein: 140, fat: 0 });
});

test("a log entry holds what was eaten and what one serving held, for the local day", () => {
  const when = new Date(2027, 0, 5, 23, 59);
  const entry = logEntry({ name: "Oats", per: { calories: 150, protein: 5.5, sugar: 1 }, servings: 1.5, serving: "40 g", foodId: "f1" }, when, "e1");
  assert.deepEqual(entry, {
    id: "e1", name: "Oats", day: "2027-01-05", at: when.toISOString(), serving: "40 g", foodId: "f1",
    calories: 225, protein: 8.3, sugar: 1.5, per: { calories: 150, protein: 5.5, sugar: 1 }, servings: 1.5
  });
  assert.match(servingsProblem(0), /above 0/);
  assert.match(servingsProblem(NaN), /above 0/);
  assert.equal(servingsProblem(0.5), "");
});

test("empty details are left out of a log entry", () => {
  const entry = logEntry({ name: "Egg", per: { calories: 70 }, servings: 1, serving: "", code: "", foodId: undefined }, new Date(2027, 0, 5), "e");
  assert.deepEqual(Object.keys(entry).sort(), ["at", "calories", "day", "id", "name", "per", "servings"]);
});

test("changing a food later does not change an entry already logged", () => {
  const food = makeFood({ id: "f", name: "Oats", nutrients: { calories: 400 }, serving: { amount: 50, unit: "g" } });
  const entry = logEntry({ name: food.name, per: servingFacts(food).per, servings: 1, foodId: food.id }, new Date(2027, 0, 5), "e");
  food.nutrients.calories = 999;
  assert.equal(entry.calories, 200);
  assert.equal(entry.per.calories, 200);
});

test("a day lists only its own entries, newest first", () => {
  const entries = [{ day: "d1", at: "1", name: "a" }, { day: "d1", at: "3", name: "b" }, { day: "d2", at: "2", name: "c" }];
  assert.deepEqual(entriesOn(entries, "d1").map(({ name }) => name), ["b", "a"]);
});

test("a serving says how much it is, when given", () => {
  assert.equal(servingName("40 g"), "serving (40 g)");
  assert.equal(servingName(undefined), "serving");
});

test("the amounts line leaves out what is not known, rather than showing zero", () => {
  assert.equal(amountsLine({ calories: 70, fat: 0, sugar: 3 }), "70 kcal, fat 0 g");
  assert.deepEqual(missingAmounts({ calories: 1, protein: 1, carbs: 0 }).map(({ key }) => key), ["fat", "fiber"]);
});

test("suggestions match part of a name: those starting with it first, then the most recently eaten", () => {
  const foods = [{ id: "1", name: "Rice pudding" }, { id: "2", name: "Brown rice" }, { id: "3", name: "Egg" }, { id: "4", name: "Rice cake" }, { id: "5", name: "Wild rice" }];
  const entries = [{ foodId: "1", at: "2027-01-01" }, { foodId: "1", at: "2027-01-02" }, { foodId: "5", at: "2027-01-09" }, { foodId: "2", at: "2027-01-03" }];
  assert.deepEqual(matchingFoods(foods, " RIC", entries).map(({ name }) => name), ["Rice pudding", "Rice cake", "Wild rice", "Brown rice"]);
  assert.deepEqual(matchingFoods(foods, "ric", [], 2).map(({ name }) => name), ["Rice cake", "Rice pudding"]);
  assert.deepEqual(matchingFoods(foods, ""), []);
  assert.equal(foodNamed(foods, " egg ")?.id, "3");
  assert.equal(foodNamed(foods, "eggs"), undefined);
});

test("a serving comes from the portion, the serving size, or plainly what the food is measured per", () => {
  const portion = makeFood({ id: "p", name: "Sandwich", portion: { label: "1 sandwich", nutrients: { calories: 450 } } });
  assert.deepEqual(servingFacts(portion), { label: "1 sandwich", per: { calories: 450 } });
  const sized = makeFood({ id: "s", name: "Oats", nutrients: { calories: 400 }, serving: { amount: 40, unit: "g" } });
  assert.deepEqual(servingFacts(sized), { label: "40 g", per: { calories: 160 } });
  const labelled = makeFood({ id: "l", name: "Bar", nutrients: { calories: 400 }, serving: { amount: 50, unit: "g", label: "1 bar" } });
  assert.equal(servingFacts(labelled).label, "1 bar");
  const plain = makeFood({ id: "b", name: "Milk", basis: { unit: "ml" }, nutrients: { calories: 60 } });
  assert.deepEqual(servingFacts(plain), { label: "100 ml", per: { calories: 60 } });
  assert.equal(servingFacts(makeFood({ id: "n", name: "Salt" })), null);
});

test("a size in g or ml makes a food recipes can measure", () => {
  const food = foodFromLog({ name: "Oats", label: "40 g", per: { calories: 150, protein: 5.5 } });
  assert.equal(food.portion, undefined);
  assert.deepEqual(food.basis, { amount: 100, unit: "g" });
  assert.deepEqual(food.nutrients, { calories: 375, protein: 13.8 });
  assert.deepEqual(food.serving, { amount: 40, unit: "g", label: "40 g" });
  assert.equal(servingFacts(food).per.calories, 150);
  assert.equal(food.source, "Nutrition");
  assert.equal(foodFromLog({ name: "Juice", label: "250 ml", per: { calories: 100 } }).basis.unit, "ml");
});

test("a serving with no weight is kept as a portion, and nothing is guessed", () => {
  for (const label of ["1 sandwich", "1 cup", "", undefined]) {
    const food = foodFromLog({ name: "Lunch", label, per: { calories: 450 } });
    assert.equal(food.nutrients, undefined, String(label));
    assert.equal(nutrientsFor(food, 100, "g"), null);
    assert.equal(servingFacts(food).per.calories, 450);
    assert.equal(servingFacts(food).label, label || undefined);
  }
});

test("recipes count a portion-only food by the whole, and will not weigh it", () => {
  const food = foodFromLog({ name: "Lunch", label: "1 sandwich", per: { calories: 450 } });
  const recipe = { id: "r", ingredients: [{ quantity: "100", unit: "g", name: "lunch" }] };
  const links = [{ id: "recipe-r-0", foodId: food.id }];
  const found = recipeNutrition(recipe, links, [food]);
  assert.equal(found.perServing, null);
  assert.equal(found.skipped[0].reason, "its food only says what 1 sandwich holds, so count it in whole");
  const counted = recipeNutrition({ id: "r", ingredients: [{ quantity: "2", unit: "whole", name: "lunch" }] }, links, [food]);
  assert.equal(counted.perServing.calories, 900);
  assert.deepEqual(counted.assumed, ["Lunch: 1 whole counted as 1 sandwich"]);
});

test("saving from the log keeps what the form never shows", () => {
  const current = makeFood({
    id: "f", name: "Oats", brand: "Acme", barcode: "123456789012", source: "Open Food Facts",
    nutrients: { calories: 400, sugar: 2, sodium: 5 }, serving: { amount: 50, unit: "g" },
    package: { amount: 500, unit: "g" }, conversions: { cup: 90 }
  });
  const sized = foodFromLog({ name: "Oats", label: "40 g", per: { calories: 150 } }, current);
  assert.equal(sized.id, "f");
  assert.deepEqual(sized.nutrients, { calories: 375, sugar: 2, sodium: 5 });
  for (const field of ["brand", "barcode", "package", "conversions", "source"]) {
    assert.deepEqual(sized[field], current[field], field);
  }
  // A typed serving with no weight leaves the numbers per 100 g for recipes, and takes over on the log
  const portion = foodFromLog({ name: "Oats", label: "1 bowl", per: { calories: 300 } }, current);
  assert.deepEqual(portion.nutrients, current.nutrients);
  assert.deepEqual(servingFacts(portion), { label: "1 bowl", per: { calories: 300 } });
  // A weight again replaces the portion
  assert.equal(foodFromLog({ name: "Oats", label: "40 g", per: { calories: 150 } }, portion).portion, undefined);
});

test("a named serving with a known weight stays a weight when its numbers are edited", () => {
  const current = makeFood({ id: "f", name: "Bar", nutrients: { calories: 400 }, serving: { amount: 50, unit: "g", label: "1 bar" } });
  const food = foodFromLog({ name: "Bar", label: "1 bar", per: { calories: 210 } }, current);
  assert.equal(food.portion, undefined);
  assert.equal(food.nutrients.calories, 420);
  assert.deepEqual(food.serving, { amount: 50, unit: "g", label: "1 bar" });
});

test("numbers per 100 g are not mixed with ones per 100 ml", () => {
  const current = makeFood({ id: "f", name: "Milk", basis: { unit: "g" }, nutrients: { calories: 60, sugar: 5 } });
  assert.deepEqual(foodFromLog({ name: "Milk", label: "100 ml", per: { calories: 62 } }, current).nutrients, { calories: 62 });
});

test("a scanned barcode is added to the food", () => {
  assert.equal(foodFromLog({ name: "Bar", label: "1 bar", per: { calories: 1 }, code: "123456789012" }).barcode, "123456789012");
});

test("only a change in what was typed counts as a change", () => {
  const facts = { label: "40 g", per: { calories: 150, protein: 5 } };
  assert.equal(sameFacts(facts, "40 g", { calories: 150, protein: 5 }), true);
  assert.equal(sameFacts(facts, "40 g", { calories: 151, protein: 5 }), false);
  assert.equal(sameFacts(facts, "40 g", { calories: 150 }), false);
  assert.equal(sameFacts(facts, "50 g", { calories: 150, protein: 5 }), false);
  assert.equal(sameFacts(null, "40 g", { calories: 150 }), false);
  assert.equal(sameFacts({ per: { calories: 1 } }, "", { calories: 1 }), true);
});

test("nutrients the form does not show stay with the entry, for the same size of serving only", () => {
  const facts = { label: "40 g", per: { calories: 150, sugar: 3, protein: 5 } };
  assert.deepEqual(withUnseen({ calories: 160 }, facts, "40 g"), { sugar: 3, calories: 160 });
  assert.deepEqual(withUnseen({ calories: 160 }, facts, "80 g"), { calories: 160 });
  assert.deepEqual(withUnseen({ calories: 160 }, null, "40 g"), { calories: 160 });
});

test("a food keeps a portion through being made again, and refuses a bad number in it", () => {
  const food = makeFood({ name: "Lunch", portion: { label: " 1 plate ", nutrients: { calories: "500", fat: "" } } });
  assert.deepEqual(food.portion, { nutrients: { calories: 500 }, label: "1 plate" });
  assert.deepEqual(makeFood(food).portion, food.portion);
  assert.throws(() => makeFood({ name: "Lunch", portion: { nutrients: { calories: -1 } } }), /calories/);
  assert.equal(makeFood({ name: "Lunch", portion: { nutrients: {} } }).portion, undefined);
});

test("a food being typed in can be searched for", () => {
  assert.equal(nutritionSearchUrl(" Chick-fil-A sandwich "), "https://www.google.com/search?q=Chick-fil-A%20sandwich%20nutrition%20facts");
});
