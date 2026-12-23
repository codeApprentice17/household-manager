import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { loadApp, seedItems, makeItem, itemNames } from "./helpers.js";

const PAGES = { list: "index.html", pantry: "pantry.html", recipes: "recipes.html", nutrition: "nutrition.html", cashflow: "cashflow.html", account: "account.html" };

test("every page has the toolbar, marking the page it is on", async () => {
  for (const [page, file] of Object.entries(PAGES)) {
    const { document } = await loadApp({ page });
    const links = [...document.querySelectorAll("nav.tab-bar a")];

    assert.deepEqual(links.map((link) => link.getAttribute("href")), Object.values(PAGES));
    assert.deepEqual(links.map((link) => link.textContent.trim()), ["List", "Pantry", "Recipes", "Nutrition", "Finances", "Account"]);
    const current = links.filter((link) => link.getAttribute("aria-current") === "page");
    assert.deepEqual(current.map((link) => link.getAttribute("href")), [file]);
  }
});

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

test("the pages under the Finances tab switch between each other", async () => {
  const files = ["cashflow.html", "income.html", "history.html", "spending.html", "recurring.html"];
  for (const file of files) {
    const { document } = await loadApp({ page: file.replace(".html", "") });
    const sections = [...document.querySelectorAll("main .section-nav a")];
    assert.deepEqual(sections.map((link) => link.getAttribute("href")), files, file);
    assert.equal(document.querySelector(".section-nav [aria-current]").getAttribute("href"), file);
    assert.equal(document.querySelector(".tab-bar").dataset.current, "cashflow.html", file);
  }
});

test("Recipes and Meal plan switch between each other under the Recipes tab", async () => {
  const files = ["recipes.html", "mealplan.html"];
  for (const file of files) {
    const { document } = await loadApp({ page: file.replace(".html", "") });
    const sections = [...document.querySelectorAll("main .section-nav a")];
    assert.deepEqual(sections.map((link) => link.getAttribute("href")), files, file);
    assert.equal(document.querySelector(".section-nav [aria-current]").getAttribute("href"), file);
    assert.equal(document.querySelector(".tab-bar").dataset.current, "recipes.html", file);
  }
});

test("Today, Foods and Targets switch between each other under the Nutrition tab", async () => {
  const files = ["nutrition.html", "nutrition-foods.html", "nutrition-targets.html"];
  for (const file of files) {
    const { document } = await loadApp({ page: file.replace(".html", "") });
    const sections = [...document.querySelectorAll("main .section-nav a")];
    assert.deepEqual(sections.map((link) => link.getAttribute("href")), files, file);
    assert.equal(document.querySelector(".section-nav [aria-current]").getAttribute("href"), file);
    assert.equal(document.querySelector(".tab-bar").dataset.current, "nutrition.html", file);
  }
});

test("each page holds only its own content", async () => {
  const list = (await loadApp()).document;
  assert.equal(list.querySelector("#history-table"), null);
  assert.equal(list.querySelector(".bar-chart"), null);

  const history = (await loadApp({ page: "history" })).document;
  assert.equal(history.querySelector("#item-form"), null);
  assert.equal(history.querySelector(".bar-chart"), null);
});

test("a page picks up changes saved elsewhere when it is shown again", async () => {
  const app = await loadApp({ storage: seedItems([makeItem("item-1", "Milk")]) });

  app.window.localStorage.setItem("shopping-list-items", JSON.stringify([makeItem("item-2", "Tea")]));
  app.window.dispatchEvent(new app.window.Event("pageshow"));

  assert.deepEqual(itemNames(app.document), ["Tea"]);
});

test("the account page has a place for the account panels", () => {
  const { document } = new JSDOM(read("account.html")).window;
  assert.ok(document.querySelector("#account"));
});
