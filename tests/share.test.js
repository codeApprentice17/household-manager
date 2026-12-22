import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadApp, findButton, click } from "./helpers.js";
import { encodeRecipe, decodeRecipe } from "../src/data/share.js";

const recipe = {
  id: "r",
  name: "Crêpes 🥞",
  servings: 2,
  cook: { amount: 10, unit: "min" },
  ingredients: [{ quantity: "1", unit: "cup", name: "flour" }],
  steps: ["<img src=x onerror=alert(1)>"],
  source: "javascript:alert(1)",
  createdBy: "Sam"
};

const settle = () => new Promise((resolve) => setTimeout(resolve, 100));
const saved = (app) => JSON.parse(app.window.localStorage.getItem("shopping-list-recipes") ?? "[]");

// The shared page as opened from a link
async function open(page, hash, storage = {}) {
  const app = await loadApp({ page, storage });
  app.window.location.hash = hash;
  app.window.dispatchEvent(new app.window.Event("hashchange"));
  await settle();
  return app;
}

test("a recipe survives the trip through a link, without its id", async () => {
  const { id, ...rest } = recipe;
  assert.deepEqual(await decodeRecipe(await encodeRecipe(recipe)), rest);
});

test("a damaged, oversized or nameless link holds no recipe", async () => {
  assert.equal(await decodeRecipe("not-a-recipe"), null);
  assert.equal(await decodeRecipe("a".repeat(30_000)), null);
  assert.equal(await decodeRecipe(await encodeRecipe({ name: " " })), null);
});

test("the shared page shows the recipe as plain text and needs no sign-in", async () => {
  const app = await open("shared", await encodeRecipe(recipe));

  assert.equal(app.document.querySelector("h1").textContent, "Crêpes 🥞");
  assert.match(app.document.querySelector("#shared-recipe").textContent, /By Sam · Serves 2 · Cook 10 min/);
  assert.equal(app.document.querySelector("#shared-recipe img"), null);
  assert.equal(app.document.querySelector(".recipe-source a"), null);
  assert.match(app.document.querySelector(".save-shared").getAttribute("href"), /^recipes\.html#save=/);
  assert.doesNotMatch(readFileSync(new URL("../shared.html", import.meta.url), "utf8"), /cloud-boot/);
});

test("a shared recipe is saved only when asked, and only once", async () => {
  const hash = `save=${await encodeRecipe(recipe)}`;
  const app = await open("recipes", hash);
  assert.equal(app.document.querySelector("#shared-offer").hidden, false);
  assert.deepEqual(saved(app), []);

  click(findButton(app.document, "Save to my recipes"));
  assert.equal(saved(app).length, 1);
  assert.equal(saved(app)[0].createdBy, "Sam");
  assert.equal(app.document.querySelector("#shared-offer").hidden, true);
  assert.equal(app.window.location.hash, "");

  const again = await open("recipes", hash, app.snapshotStorage());
  click(findButton(again.document, "Save to my recipes"));
  assert.equal(saved(again).length, 1);
});

test("Share gives a link to the open recipe", async () => {
  const app = await loadApp({ page: "recipes", storage: { "shopping-list-recipes": JSON.stringify([recipe]) } });
  click(findButton(app.document, "Open Crêpes 🥞"));
  click(findButton(app.document, "Share Crêpes 🥞"));
  await settle();

  const link = app.document.querySelector('[aria-label="Link to this recipe"]').value;
  assert.match(link, /^http:\/\/localhost\/shared\.html#/);
  assert.equal((await decodeRecipe(link.split("#")[1])).name, "Crêpes 🥞");
});

test("a pasted link offers the recipe inside the app", async () => {
  const app = await loadApp({ page: "recipes" });
  const paste = async (value) => {
    click(findButton(app.document, "Add from a link"));
    app.document.querySelector("#link-address").value = value;
    app.document.querySelector("#link-form").dispatchEvent(new app.window.Event("submit", { cancelable: true }));
    await settle();
  };

  await paste("https://example.test/shared.html#nonsense");
  assert.match(app.document.querySelector("#link-message").textContent, /not a shared recipe link/);

  await paste(`Crêpes https://example.test/shared.html#${await encodeRecipe(recipe)}`);
  assert.equal(app.document.querySelector("#link-form").hidden, true);
  click(findButton(app.document, "Save to my recipes"));
  assert.equal(saved(app)[0].name, "Crêpes 🥞");
});

test("the shared page copies its link, to paste into the installed app", async () => {
  const app = await open("shared", await encodeRecipe(recipe));
  const copied = [];
  const before = globalThis.navigator;
  Object.defineProperty(globalThis, "navigator", { value: { clipboard: { writeText: async (text) => copied.push(text) } }, configurable: true });
  try {
    click(findButton(app.document, "Copy link"));
    await settle();
    assert.deepEqual(copied, [app.window.location.href]);
  } finally {
    Object.defineProperty(globalThis, "navigator", { value: before, configurable: true });
  }
});
