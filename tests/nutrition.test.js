import test from "node:test";
import assert from "node:assert/strict";
import { loadApp, findButton, click } from "./helpers.js";
import { encodeRecipe, decodeRecipe } from "../src/data/share.js";
import { recipesToText } from "../src/data/export.js";
import { lookUpFacts } from "../src/data/product-facts.js";

const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
const recipes = (app) => JSON.parse(app.window.localStorage.getItem("shopping-list-recipes") ?? "[]");
const recipe = { id: "r", name: "Porridge", ingredients: [{ quantity: "1", unit: "cup", name: "oats" }, { quantity: "", unit: "", name: "salt" }], steps: [] };

// Stands in for Open Food Facts while "run" runs
async function withDatabase(respond, run) {
  const real = globalThis.fetch;
  const asked = [];
  globalThis.fetch = async (url) => {
    asked.push(url);
    return respond(url);
  };
  try {
    await run(asked);
  } finally {
    globalThis.fetch = real;
  }
}
const found = (product) => () => ({ ok: true, status: 200, json: async () => ({ product }) });

test("per-serving nutrition is saved, shown, shared and exported", async () => {
  const app = await loadApp({ page: "recipes", storage: { "shopping-list-recipes": JSON.stringify([recipe]) } });
  click(findButton(app.document, "Open Porridge"));
  click(findButton(app.document, "Edit Porridge"));
  const inputs = app.document.querySelectorAll("#recipe-nutrition-fields input");
  inputs[0].value = "250";
  inputs[1].value = "0";
  app.document.querySelector("#recipe-form").dispatchEvent(new app.window.Event("submit", { cancelable: true }));

  const [saved] = recipes(app);
  assert.deepEqual(saved.nutrition, { calories: 250, protein: 0 });
  assert.match(app.document.querySelector(".recipe-facts").textContent, /Calories: 250 kcalProtein: 0 g/);
  assert.deepEqual((await decodeRecipe(await encodeRecipe(saved))).nutrition, saved.nutrition);
  assert.match(recipesToText([saved]), /Nutrition per serving\nCalories: 250 kcal/);
});

test("a negative nutrition amount is refused", async () => {
  const app = await loadApp({ page: "recipes", storage: { "shopping-list-recipes": JSON.stringify([recipe]) } });
  click(findButton(app.document, "Open Porridge"));
  click(findButton(app.document, "Edit Porridge"));
  app.document.querySelector("#recipe-nutrition-fields input").value = "-1";
  app.document.querySelector("#recipe-form").dispatchEvent(new app.window.Event("submit", { cancelable: true }));

  assert.match(app.document.querySelector("#recipe-message").textContent, /Calories must be a number/);
  assert.equal(recipes(app)[0].nutrition, undefined);
});

test("an ingredient bought by barcode can show that product's facts", async () => {
  const history = [{ id: "1", name: "Rolled oats", barcode: "0123456789012", quantity: 1, purchasedAt: "2026-09-01T12:00:00.000Z" }];
  const product = {
    product_name: "Rolled Oats", brands: "Acme", labels_tags: ["en:no-added-sugar", "fr:bio"], allergens_tags: ["en:gluten"],
    nutriments: { "energy-kcal_100g": 379, sodium_100g: 0.006 }
  };
  await withDatabase(found(product), async (asked) => {
    const app = await loadApp({ page: "recipes", storage: { "shopping-list-recipes": JSON.stringify([recipe]), "shopping-list-history": JSON.stringify(history) } });
    click(findButton(app.document, "Open Porridge"));
    assert.equal(asked.length, 0);
    assert.equal(findButton(app.document, "Nutrition facts for salt"), null);

    click(findButton(app.document, "Nutrition facts for oats"));
    await settle();
    const text = app.document.querySelector(".product-facts").textContent;
    assert.match(asked[0], /0123456789012/);
    for (const part of ["Rolled Oats · Acme", "Per 100 g", "Calories: 379 kcal", "Sodium: 6 mg", "Labels: No added sugar", "Allergens: Gluten"]) {
      assert.ok(text.includes(part), part);
    }

    click(findButton(app.document, "Nutrition facts for oats"));
    assert.equal(app.document.querySelector(".product-facts"), null);
  });
});

test("a product with nothing but a name has no facts", async () => {
  await withDatabase(found({ product_name: "Mystery" }), async () => {
    assert.equal(await lookUpFacts("12345678"), null);
  });
  await withDatabase(() => ({ ok: false, status: 404 }), async () => {
    assert.equal(await lookUpFacts("12345678"), null);
  });
});

const stored = (app) => JSON.parse(app.window.localStorage.getItem("shopping-list-pantry") ?? "[]");

async function scanIntoPantry(app, code) {
  app.document.querySelector(".barcode-number").value = code;
  click(app.document.querySelector(".barcode-lookup"));
  await settle();
}

const submit = (app) => app.document.querySelector("#pantry-form").dispatchEvent(new app.window.Event("submit", { cancelable: true }));

test("a pantry item can be added by barcode, and its page shows the facts", async () => {
  const product = { product_name: "Oat Milk", brands: "Acme", nutriments: { "energy-kcal_100g": 45 } };
  await withDatabase(found(product), async () => {
    const app = await loadApp({ page: "pantry" });
    click(findButton(app.document, "+ Add item"));
    await scanIntoPantry(app, "00000012345670");
    assert.equal(app.document.querySelector("#pantry-name").value, "Oat Milk");
    assert.equal(app.document.querySelector("#pantry-brand").value, "Acme");
    submit(app);
    assert.equal(stored(app)[0].barcode, "00000012345670");

    click(findButton(app.document, "Details of Oat Milk"));
    await settle();
    const detail = app.document.querySelector("#pantry-detail");
    assert.equal(app.document.querySelector("#pantry-overview").hidden, true);
    assert.match(detail.textContent, /Quantity: 1.*Calories: 45 kcal/);
    click(findButton(app.document, "Back to pantry"));
    assert.equal(detail.hidden, true);

    // Scanning it again fills the form from the pantry and adds to the count
    click(findButton(app.document, "+ Add item"));
    await scanIntoPantry(app, "00000012345670");
    submit(app);
    assert.equal(stored(app).length, 1);
    assert.equal(stored(app)[0].quantity, 2);
  });
});

test("an item without a barcode can be given one by editing it", async () => {
  const history = [{ id: "1", name: "Rice", quantity: 1, purchasedAt: "2026-09-01T12:00:00.000Z" }];
  await withDatabase(found({ product_name: "Basmati Rice", nutriments: { proteins_100g: 8 } }), async () => {
    const app = await loadApp({ page: "pantry", storage: { "shopping-list-history": JSON.stringify(history) } });
    click(findButton(app.document, "Details of Rice"));
    assert.match(app.document.querySelector("#pantry-detail").textContent, /Nothing yet/);

    click(findButton(app.document, "Edit Rice"));
    await scanIntoPantry(app, "12345678");
    submit(app);
    click(findButton(app.document, "Details of Basmati Rice"));
    await settle();
    assert.match(app.document.querySelector("#pantry-detail").textContent, /Protein: 8 g/);
  });
});

test("nutrition can be typed in for a pantry item, shown on recipes, and cleared again", async () => {
  const app = await loadApp({ page: "pantry", storage: { "shopping-list-recipes": JSON.stringify([recipe]) } });
  const nutrient = () => app.document.querySelector("#pantry-nutrition-fields input");
  click(findButton(app.document, "+ Add item"));
  app.document.querySelector("#pantry-name").value = "Oats";
  app.document.querySelector("#pantry-serving").value = "40 g";
  nutrient().value = "-5";
  submit(app);
  assert.match(app.document.querySelector("#pantry-message").textContent, /Calories must be a number/);
  nutrient().value = "150";
  submit(app);
  assert.equal(stored(app)[0].nutrition, undefined, "the record does not hold it");
  assert.equal(stored(app)[0].servingSize, undefined);
  const food = () => JSON.parse(app.snapshotStorage()["shopping-list-foods"])[0];
  assert.deepEqual(food().serving, { amount: 40, unit: "g" });
  assert.equal(food().nutrients.calories, 375);

  click(findButton(app.document, "Details of Oats"));
  assert.match(app.document.querySelector("#pantry-detail").textContent, /per serving \(40 g\)Calories: 150 kcal/);

  const recipePage = await loadApp({ page: "recipes", storage: app.snapshotStorage() });
  click(findButton(recipePage.document, "Open Porridge"));
  click(findButton(recipePage.document, "Nutrition facts for oats"));
  assert.match(recipePage.document.querySelector(".product-facts").textContent, /Calories: 150 kcal/);

  const again = await loadApp({ page: "pantry", storage: app.snapshotStorage() });
  click(findButton(again.document, "Edit Oats"));
  assert.equal(again.document.querySelector("#pantry-nutrition-fields input").value, "150", "the form reads the food");
  assert.equal(again.document.querySelector("#pantry-serving").value, "40 g");
  again.document.querySelector("#pantry-nutrition-fields input").value = "";
  again.document.querySelector("#pantry-serving").value = "";
  assert.equal(again.document.querySelector("#pantry-serving").value, "");
  submit(again);
  const cleared = JSON.parse(again.snapshotStorage()["shopping-list-foods"])[0];
  assert.equal(cleared.nutrients, undefined);
  assert.equal(cleared.serving, undefined);
});
