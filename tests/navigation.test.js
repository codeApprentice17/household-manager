import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadApp, seedItems, makeItem, itemNames } from "./helpers.js";

const PAGES = { list: "index.html", pantry: "pantry.html", recipes: "recipes.html", history: "history.html", spending: "spending.html" };

test("every page has the toolbar, marking the page it is on", async () => {
  for (const [page, file] of Object.entries(PAGES)) {
    const { document } = await loadApp({ page });
    const links = [...document.querySelectorAll("nav.tab-bar a")];

    assert.deepEqual(links.map((link) => link.getAttribute("href")), Object.values(PAGES));
    assert.deepEqual(links.map((link) => link.textContent.trim()), ["List", "Pantry", "Recipes", "History", "Spending"]);
    const current = links.filter((link) => link.getAttribute("aria-current") === "page");
    assert.deepEqual(current.map((link) => link.getAttribute("href")), [file]);
  }
});

test("recurring purchases are reached from History, which stays marked there", async () => {
  const history = (await loadApp({ page: "history" })).document;
  assert.equal(history.querySelector("main .page-link").getAttribute("href"), "recurring.html");

  const recurring = (await loadApp({ page: "recurring" })).document;
  assert.equal(recurring.querySelector("main .page-link").getAttribute("href"), "history.html");
  assert.equal(recurring.querySelectorAll("nav.tab-bar a").length, 5);
  assert.equal(recurring.querySelector("nav.tab-bar [aria-current]").getAttribute("href"), "history.html");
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

test("every page links to the account page, which has the toolbar with no tab marked", () => {
  for (const file of Object.values(PAGES)) {
    assert.match(readFileSync(new URL(`../${file}`, import.meta.url), "utf8"), /class="account-link" href="account\.html"/, file);
  }
  const account = readFileSync(new URL("../account.html", import.meta.url), "utf8");
  assert.match(account, /<div id="account"><\/div>/);
  assert.equal(account.match(/<nav class="tab-bar"[\s\S]*<\/nav>/)[0].includes("aria-current"), false);
});
