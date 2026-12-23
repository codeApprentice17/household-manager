import test from "node:test";
import assert from "node:assert/strict";
import { availability, needsFromAvailability, itemsForNeeds, unmeasured, packageAmount, onHand } from "../src/data/availability.js";

const oats = { id: "oats", name: "Oats", basis: { amount: 100, unit: "g" }, package: { amount: 500, unit: "g" }, conversions: { cup: 90 } };
const milk = { id: "milk", name: "Milk", basis: { amount: 100, unit: "ml" }, package: { amount: 1, unit: "l" } };
const eggs = { id: "eggs", name: "Eggs", basis: { amount: 100, unit: "g" }, conversions: { whole: 50 } };
const foods = [oats, milk, eggs];
const link = (recipeId, index, foodId) => ({ id: `recipe-${recipeId}-${index}`, kind: "recipe", recipeId, index, foodId });
const pantryLink = (itemId, foodId) => ({ id: `pantry-${itemId}`, kind: "pantry", itemId, foodId });
const recipe = (id, ingredients) => ({ id, name: `Recipe ${id}`, ingredients });
const ing = (quantity, unit, name) => ({ quantity, unit, name });

function run(entries, { links = [], pantry = [] } = {}) {
  return availability(entries, { links, foods, pantry });
}

test("needs are added up per food across recipes and meals, in the food's unit", () => {
  const a = recipe("a", [ing("2", "cup", "oats"), ing("500", "ml", "milk")]);
  const b = recipe("b", [ing("100", "g", "oats")]);
  const links = [link("a", 0, "oats"), link("a", 1, "milk"), link("b", 0, "oats")];
  const result = run([{ recipe: a, times: 2 }, { recipe: b }], { links });
  const oatsNeed = result.foods.find((entry) => entry.food.id === "oats");
  assert.equal(oatsNeed.need, 2 * 180 + 100);
  assert.equal(result.foods.find((entry) => entry.food.id === "milk").need, 1000);
});

test("what is missing is bought in whole packages, rounded up", () => {
  const a = recipe("a", [ing("460", "g", "oats")]);
  const links = [link("a", 0, "oats"), pantryLink("item-oats", "oats")];
  const pantry = [{ id: "item-oats", quantity: 1 }];
  // 460 g needed, a 500 g bag in the house: enough
  assert.equal(run([{ recipe: a }], { links, pantry }).foods[0].verdict, "have");
  // twice as much: 920 g, 500 on hand, 420 short, so one more bag
  const twice = run([{ recipe: a, times: 2 }], { links, pantry }).foods[0];
  assert.deepEqual([twice.verdict, twice.missing, twice.packages], ["partial", 420, 1]);
  // nothing in the house: 2 bags
  const none = run([{ recipe: a, times: 2 }], { links }).foods[0];
  assert.deepEqual([none.verdict, none.onHand, none.packages], ["missing", 0, 2]);
});

test("a package size in another unit still counts, and rounding noise is not a shortfall", () => {
  const a = recipe("a", [ing("1000", "ml", "milk")]);
  const links = [link("a", 0, "milk"), pantryLink("m", "milk")];
  assert.equal(packageAmount(milk), 1000);
  assert.equal(run([{ recipe: a }], { links, pantry: [{ id: "m", quantity: 1 }] }).foods[0].verdict, "have");
  const slightly = recipe("s", [ing("1000.01", "ml", "milk")]);
  assert.equal(run([{ recipe: slightly }], { links: [link("s", 0, "milk"), pantryLink("m", "milk")], pantry: [{ id: "m", quantity: 1 }] }).foods[0].verdict, "have");
});

test("stock that cannot be measured is unknown, not missing; used-up items count as nothing", () => {
  const a = recipe("a", [ing("2", "whole", "eggs")]);
  const links = [link("a", 0, "eggs"), pantryLink("e", "eggs")];
  const unknown = run([{ recipe: a }], { links, pantry: [{ id: "e", quantity: 1 }] }).foods[0];
  assert.equal(unknown.verdict, "unknown");
  assert.match(unknown.reason, /package size/);
  const used = run([{ recipe: a }], { links, pantry: [{ id: "e", quantity: 0 }] }).foods[0];
  assert.deepEqual([used.verdict, used.packages], ["missing", null]);
  assert.deepEqual(onHand(oats, [], foods, []), { amount: 0 });
});

test("ingredients that cannot be worked out are reported apart, and unlinked ones go by name", () => {
  const a = recipe("a", [ing("1", "clove", "garlic"), ing("", "", "pepper"), ing("1", "tbsp", "honey"), ing("2", "cup", "oats")]);
  const links = [link("a", 0, "oats"), link("a", 1, "oats"), link("a", 3, "oats")];
  const result = run([{ recipe: a }], { links });
  assert.deepEqual(result.cantTell.map((row) => [row.name, row.reason]), [
    ["1 clove garlic", "no way to convert clove to g"]
  ]);
  // Pepper has a food but no amount, so like honey it can only be judged by name
  assert.deepEqual(result.unlinked.map((row) => row.name), ["pepper", "1 tbsp honey"]);
  assert.equal(result.foods.length, 1);
});

test("the shopping needs say how much, buy whole packages, skip the listed and the found, and merge by name", () => {
  const a = recipe("a", [ing("920", "g", "oats"), ing("1", "tbsp", "honey, runny"), ing("1", "whole", "lemon"), ing("1", "cup", "milk"), ing("1", "tbsp", "honey")]);
  const links = [link("a", 0, "oats"), link("a", 3, "milk")];
  const result = run([{ recipe: a }], { links });
  const needs = needsFromAvailability(result, (name) => name === "lemon", [{ id: "x", name: "milk", quantity: 1 }]);
  assert.deepEqual(needs.map((need) => [need.name, need.quantity, need.listed]), [["honey", 1, false], ["Milk", 1, true], ["Oats", 2, false]]);
  assert.equal(needs.find((need) => need.name === "Oats").detail, "need 920 g, 2 packages");
  assert.deepEqual(needs.find((need) => need.name === "honey").recipes, ["Recipe a"]);
});

test("a partial shortfall says how short, and a food with no package size adds one and says so", () => {
  const partial = run([{ recipe: recipe("a", [ing("920", "g", "oats")]) }], { links: [link("a", 0, "oats"), pantryLink("o", "oats")], pantry: [{ id: "o", quantity: 1 }] });
  assert.equal(needsFromAvailability(partial, () => false, [])[0].detail, "short by 420 g, 1 package");
  const bare = run([{ recipe: recipe("b", [ing("2", "whole", "eggs")]) }], { links: [link("b", 0, "eggs")] });
  const [need] = needsFromAvailability(bare, () => false, []);
  assert.equal(need.quantity, 1);
  assert.match(need.detail, /package size unknown/);
});

test("ticked needs become list items at their quantities", () => {
  const needs = [{ name: "Oats", quantity: 2 }, { name: "honey", quantity: 1 }];
  const items = itemsForNeeds(needs, [{ id: "x", name: "honey", quantity: 1 }], []);
  assert.deepEqual(items.map((item) => [item.name, item.quantity]), [["Oats", 2]]);
});

test("unmeasurable ingredients are listed with the reason, including stock that cannot be measured", () => {
  const a = recipe("a", [ing("1", "clove", "garlic"), ing("2", "whole", "eggs")]);
  const links = [link("a", 0, "oats"), link("a", 1, "eggs"), pantryLink("e", "eggs")];
  const result = run([{ recipe: a }], { links, pantry: [{ id: "e", quantity: 1 }] });
  assert.deepEqual(unmeasured(result).map((row) => [row.name, row.reason]), [
    ["1 clove garlic", "no way to convert clove to g"], ["2 eggs", "the pantry item has no package size"]
  ]);
});
