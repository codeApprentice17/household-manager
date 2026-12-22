import test from "node:test";
import assert from "node:assert/strict";
import { EXTENSIONS, withRequirements, inferFromData, layout, extensionOfPage } from "../src/extensions/registry.js";
import { enabledExtensions, withExtension, choiceEntry, explain, chosenIds } from "../src/extensions/enabled.js";
import { loadApp, SETTINGS_KEY } from "./helpers.js";

const empty = { history: [], income: [], budgets: [], recipes: [], mealplan: [] };
const saved = (...ids) => ({ [SETTINGS_KEY]: JSON.stringify([{ id: "extensions", enabled: ids }]) });
const hrefs = (document, selector) => [...document.querySelectorAll(selector)].map((link) => link.getAttribute("href"));

test("turning on an extension brings in what it needs, and unknown ids are dropped", () => {
  assert.deepEqual([...withRequirements(["mealplan"])].sort(), ["mealplan", "recipes"]);
  assert.deepEqual([...withRequirements(["budget", "something-newer"])], ["budget"]);
  assert.deepEqual([...withRequirements([])], []);
});

test("every extension asks only for extensions that exist", () => {
  const ids = EXTENSIONS.map(({ id }) => id);
  for (const extension of EXTENSIONS) {
    assert.ok(extension.requires.every((id) => ids.includes(id)), extension.id);
  }
});

test("an account that has never chosen sees what it already uses", () => {
  assert.deepEqual([...inferFromData(empty)], []);
  assert.deepEqual([...inferFromData({ ...empty, recipes: [{ id: "r" }] })], ["recipes"]);
  assert.deepEqual([...inferFromData({ ...empty, mealplan: [{ id: "m" }] })].sort(), ["mealplan", "recipes"]);
  assert.deepEqual([...inferFromData({ ...empty, income: [{ id: "i" }] })], ["budget"]);
  assert.deepEqual([...inferFromData({ ...empty, budgets: [{ id: "b" }] })], ["budget"]);
  assert.deepEqual([...inferFromData({ ...empty, recurring: [{ id: "r" }] })], ["budget"]);
  // Plain groceries without a price do not call for a budget; a price or another kind of purchase does
  assert.deepEqual([...inferFromData({ ...empty, history: [{ id: "h", name: "Milk" }] })], []);
  assert.deepEqual([...inferFromData({ ...empty, history: [{ id: "h", price: 3 }] })], ["budget"]);
  assert.deepEqual([...inferFromData({ ...empty, history: [{ id: "h", category: "Auto" }] })], ["budget"]);
});

test("a saved choice wins over what the data suggests, including choosing nothing", () => {
  const data = { ...empty, recipes: [{ id: "r" }], income: [{ id: "i" }] };
  assert.deepEqual([...enabledExtensions([{ id: "extensions", enabled: [] }], data)], []);
  assert.deepEqual([...enabledExtensions([{ id: "extensions", enabled: ["budget"] }], data)], ["budget"]);
  assert.deepEqual([...enabledExtensions([], data)].sort(), ["budget", "recipes"]);
  assert.equal(chosenIds([{ id: "extensions", enabled: "oops" }]), null);
  assert.equal(chosenIds([{ id: "other" }]), null);
});

test("switching one on or off says what else moved", () => {
  const on = withExtension(new Set(), "mealplan", true);
  assert.deepEqual([...on.enabled].sort(), ["mealplan", "recipes"]);
  assert.deepEqual(on.also, ["recipes"]);
  assert.equal(explain("mealplan", true, on.also), "Meal plan needs Recipes, so that is on too.");

  const off = withExtension(on.enabled, "recipes", false);
  assert.deepEqual([...off.enabled], []);
  assert.deepEqual(off.also, ["mealplan"]);
  assert.equal(explain("recipes", false, off.also), "Meal plan needs Recipes, so it is off too.");

  assert.equal(explain("budget", true, []), "");
  assert.deepEqual(withExtension(new Set(), "budget", true).also, []);
  assert.deepEqual(choiceEntry(new Set(["budget", "recipes"])), { id: "extensions", enabled: ["recipes", "budget"] });
});

test("the toolbar follows the extensions that are on", () => {
  const core = layout(new Set());
  assert.deepEqual(core.tabs.map(([, name]) => name), ["List", "Pantry", "Account"]);
  assert.deepEqual(core.groups, []);

  const all = layout(new Set(["recipes", "mealplan", "budget"]));
  assert.deepEqual(all.tabs.map(([, name]) => name), ["List", "Pantry", "Recipes", "Finances", "Account"]);
  const finances = all.groups.find((group) => group.tab === "cashflow.html");
  assert.deepEqual(finances.pages.map(([file]) => file), ["cashflow.html", "income.html", "history.html", "spending.html", "recurring.html"]);

  assert.deepEqual(layout(new Set(["recipes"])).groups.find((group) => group.tab === "recipes.html").pages.length, 1);
  assert.equal(extensionOfPage("spending.html"), "budget");
  assert.equal(extensionOfPage("history.html"), "budget");
  assert.equal(extensionOfPage("recurring.html"), "budget");
  assert.equal(extensionOfPage("pantry.html"), null);
  assert.equal(extensionOfPage("index.html"), null);
});

test("a new account sees only the core in the toolbar", async () => {
  const { document } = await loadApp({ extensions: "infer" });
  assert.deepEqual(hrefs(document, "nav.tab-bar a"), ["index.html", "pantry.html", "account.html"]);
});

test("an existing account keeps the tabs for what it uses", async () => {
  const storage = { "shopping-list-recipes": JSON.stringify([{ id: "r", name: "Soup", ingredients: [], steps: [] }]), "shopping-list-income": JSON.stringify([{ id: "i" }]) };
  const { document } = await loadApp({ extensions: "infer", storage });
  assert.deepEqual(hrefs(document, "nav.tab-bar a"), ["index.html", "pantry.html", "recipes.html", "cashflow.html", "account.html"]);
});

test("the pantry stands alone in the core, with no section bar", async () => {
  const { document } = await loadApp({ page: "pantry", storage: saved() });
  assert.equal(document.querySelector("main .section-nav"), null);
  assert.equal(document.querySelector(".tab-bar [aria-current]").getAttribute("href"), "pantry.html");
});

test("Purchases and Recurring come with Budget, under Finances", async () => {
  for (const page of ["history", "recurring"]) {
    const on = (await loadApp({ page, storage: saved("budget") })).document;
    assert.equal(on.querySelector("main").hidden, false, page);
    assert.equal(on.querySelector(".tab-bar [aria-current]").getAttribute("href"), "cashflow.html", page);
    assert.deepEqual(hrefs(on, "main .section-nav a"), ["cashflow.html", "income.html", "history.html", "spending.html", "recurring.html"], page);

    const off = (await loadApp({ page, storage: saved("recipes") })).document;
    assert.equal(off.querySelector("main").hidden, true, page);
    assert.match(off.querySelector(".extension-off").textContent, /Budget is turned off/, page);
  }
});

test("nothing in the core links to Purchases or Recurring", async () => {
  for (const page of ["list", "pantry", "account"]) {
    const { document } = await loadApp({ page, storage: saved() });
    const links = hrefs(document, "a");
    assert.equal(links.some((href) => /history\.html|recurring\.html/.test(href)), false, page);
  }
});

test("a page whose extension is off says so, and keeps what it saved", async () => {
  const storage = { ...saved(), "shopping-list-income": JSON.stringify([{ id: "i", source: "Pay", amount: 100, type: "Paycheck", date: "2026-01-02" }]) };
  const app = await loadApp({ page: "income", storage });
  const notice = app.document.querySelector(".extension-off");

  assert.equal(app.document.querySelector("main").hidden, true);
  assert.equal(notice.hidden, false);
  assert.match(notice.textContent, /Budget is turned off/);
  assert.equal(notice.querySelector("a").getAttribute("href"), "account.html");
  assert.deepEqual(JSON.parse(app.snapshotStorage()["shopping-list-income"]).length, 1);

  const open = (await loadApp({ page: "income", storage: saved("budget") })).document;
  assert.equal(open.querySelector("main").hidden, false);
  assert.equal(open.querySelector(".extension-off").hidden, true);
});

test("the toolbar redraws when the choice changes, and keeps the invitation badge", async () => {
  const app = await loadApp({ page: "account", storage: saved() });
  const { window, document } = app;
  assert.deepEqual(hrefs(document, "nav.tab-bar a"), ["index.html", "pantry.html", "account.html"]);

  const account = document.querySelector('.tab-bar a[href="account.html"]');
  account.dataset.badge = "2";
  account.setAttribute("aria-label", "Account, 2 invitations");
  window.localStorage.setItem(SETTINGS_KEY, JSON.stringify([{ id: "extensions", enabled: ["budget"] }]));
  window.dispatchEvent(new window.Event("storage"));

  assert.deepEqual(hrefs(document, "nav.tab-bar a"), ["index.html", "pantry.html", "cashflow.html", "account.html"]);
  const again = document.querySelector('.tab-bar a[href="account.html"]');
  assert.equal(again.dataset.badge, "2");
  assert.equal(again.getAttribute("aria-label"), "Account, 2 invitations");
});

test("the Features panel lists each extension and saves a change to the toolbar", async () => {
  const app = await loadApp({ page: "account", storage: saved("recipes") });
  const { document } = app;
  const box = (id) => document.querySelector(`#feature-${id}`);
  assert.deepEqual([...document.querySelectorAll("#features-list input")].map((input) => input.id), ["feature-recipes", "feature-mealplan", "feature-budget"]);
  assert.equal(box("recipes").checked, true);
  assert.equal(box("budget").checked, false);

  box("budget").checked = true;
  box("budget").dispatchEvent(new app.window.Event("change"));
  assert.deepEqual(JSON.parse(app.snapshotStorage()[SETTINGS_KEY]), [{ id: "extensions", enabled: ["recipes", "budget"] }]);
  assert.deepEqual(hrefs(document, "nav.tab-bar a"), ["index.html", "pantry.html", "recipes.html", "cashflow.html", "account.html"]);

  box("mealplan").checked = false;
  box("mealplan").checked = true;
  box("mealplan").dispatchEvent(new app.window.Event("change"));
  assert.equal(box("recipes").checked, true);

  box("recipes").checked = false;
  box("recipes").dispatchEvent(new app.window.Event("change"));
  assert.equal(box("mealplan").checked, false);
  assert.match(document.querySelector("#features-message").textContent, /Meal plan needs Recipes, so it is off too/);
});

test("turning something off and on again leaves its data as it was", async () => {
  const recipe = JSON.stringify([{ id: "r", name: "Soup", ingredients: [], steps: [] }]);
  const app = await loadApp({ page: "account", storage: { ...saved("recipes"), "shopping-list-recipes": recipe } });
  const box = app.document.querySelector("#feature-recipes");
  for (const checked of [false, true]) {
    box.checked = checked;
    box.dispatchEvent(new app.window.Event("change"));
  }
  assert.equal(app.snapshotStorage()["shopping-list-recipes"], recipe);
});
