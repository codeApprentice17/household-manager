import test from "node:test";
import assert from "node:assert/strict";
import { makeFood, nutrientsFor, perServing, packageContents } from "../src/data/foods.js";
import { toBasis, fromBasis } from "../src/data/units.js";
import { productToFood, parsePackage } from "../src/data/product-facts.js";

const oats = () => makeFood({ name: " Oats ", barcode: "0123456789012", nutrients: { calories: 380, protein: 13, sodium: 5, fat: "" }, serving: { amount: 40, unit: "g" }, package: { amount: 1000, unit: "g" }, conversions: { cup: 90, whole: 0 } });

test("a food keeps only what was filled in, and uses its barcode as id", () => {
  const food = oats();
  assert.equal(food.id, "0123456789012");
  assert.equal(food.name, "Oats");
  assert.deepEqual(food.nutrients, { calories: 380, protein: 13, sodium: 5 });
  assert.deepEqual(food.conversions, { cup: 90 });
  assert.equal(makeFood({ name: "Salt" }).nutrients, undefined);
});

test("a food without a name or with bad numbers is refused", () => {
  assert.throws(() => makeFood({ name: " " }), /name/);
  assert.throws(() => makeFood({ name: "x", nutrients: { fat: -1 } }), /fat/);
  assert.throws(() => makeFood({ name: "x", package: { amount: 0, unit: "g" } }), /Package/);
  assert.throws(() => makeFood({ name: "x", basis: { unit: "oz" } }), /100 g/);
});

test("units convert within weight and volume", () => {
  assert.equal(toBasis(2, "kg", "g"), 2000);
  assert.ok(Math.abs(toBasis(1, "lb", "g") - 453.592) < 0.001);
  assert.equal(toBasis(2, "l", "ml"), 2000);
  assert.equal(toBasis(1, "g", "ml"), null);
  assert.equal(toBasis(-1, "g", "g"), null);
});

test("weight and volume convert only through the food's own table, never a guess", () => {
  assert.equal(toBasis(1, "cup", "g"), null);
  assert.equal(toBasis(2, "cup", "g", { cup: 90 }), 180);
  // 1 cup weighs 90 g, so 1 tbsp weighs about 90 / 16 g
  assert.ok(Math.abs(toBasis(1, "tbsp", "g", { cup: 90 }) - 5.625) < 0.01);
  assert.equal(toBasis(3, "whole", "g", { whole: 50 }), 150);
  assert.equal(toBasis(3, "whole", "g"), null);
  // A drink whose kilo is 970 ml: 100 g is 97 ml
  assert.equal(toBasis(100, "g", "ml", { kg: 970 }), 97);
  assert.equal(toBasis(100, "g", "ml", { cup: 240 }), null);
  assert.equal(fromBasis(180, "cup", "g", { cup: 90 }), 2);
});

test("nutrients scale from the basis, and are unavailable when the unit cannot convert", () => {
  const food = oats();
  assert.deepEqual(nutrientsFor(food, 50, "g"), { calories: 190, protein: 6.5, sodium: 2.5 });
  assert.deepEqual(nutrientsFor(food, 1, "cup"), { calories: 342, protein: 11.7, sodium: 4.5 });
  assert.equal(nutrientsFor(food, 1, "clove"), null);
  assert.equal(nutrientsFor(makeFood({ name: "Salt" }), 1, "g"), null);
  assert.deepEqual(perServing(food), { calories: 152, protein: 5.2, sodium: 2 });
  assert.equal(packageContents(food, 2), 2000);
  assert.equal(packageContents(makeFood({ name: "Salt" }), 2), null);
});

test("package sizes are read from the text on the product", () => {
  assert.deepEqual(parsePackage("500 g"), { amount: 500, unit: "g" });
  assert.deepEqual(parsePackage("1,5 L"), { amount: 1500, unit: "ml" });
  assert.deepEqual(parsePackage("2 x 250 ml"), { amount: 500, unit: "ml" });
  assert.deepEqual(parsePackage("16 oz"), { amount: 453.6, unit: "g" });
  assert.equal(parsePackage("6 slices"), null);
  assert.equal(parsePackage(undefined), null);
});

test("a database product becomes a food", () => {
  const food = productToFood({
    product_name: "Rolled Oats", brands: "Acme, Other", quantity: "1 kg", serving_size: "40 g", serving_quantity: 40,
    nutriments: { "energy-kcal_100g": 380, proteins_100g: 13, carbohydrates_100g: 60, "saturated-fat_100g": 1.2, sodium_100g: 0.005 }
  }, "0123456789012");
  assert.deepEqual(food, {
    name: "Rolled Oats", barcode: "0123456789012", source: "Open Food Facts", brand: "Acme", basis: { amount: 100, unit: "g" },
    nutrients: { calories: 380, protein: 13, carbs: 60, saturatedFat: 1.2, sodium: 5 },
    serving: { amount: 40, unit: "g", label: "40 g" }, package: { amount: 1000, unit: "g" }
  });
  assert.doesNotThrow(() => makeFood(food));
});

test("a product that only gives per-serving numbers is scaled to 100", () => {
  const food = productToFood({ product_name: "Bar", serving_quantity: 50, nutriments: { "energy-kcal_serving": 200, proteins_serving: 10 } }, "1");
  assert.deepEqual(food.nutrients, { calories: 400, protein: 20 });
});

test("a drink is measured per 100 ml, and a product with no name is no food", () => {
  assert.equal(productToFood({ product_name: "Juice", quantity: "1 L", nutriments: { sugars_100g: 10 } }, "2").basis.unit, "ml");
  assert.equal(productToFood({ product_name: "Milk", nutrition_data_per: "100ml", nutriments: {} }, "3").basis.unit, "ml");
  assert.equal(productToFood({ brands: "Acme" }, "4"), null);
  assert.equal(productToFood(undefined, "5"), null);
});
