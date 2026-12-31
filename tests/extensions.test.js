import test from "node:test";
import assert from "node:assert/strict";
import {
  EXTENSIONS, withRequirements, missingSuggestions, inferFromData, hasAnyData, layout, homeFor, extensionOfPage
} from "../src/extensions/registry.js";
import { enabledExtensions, withExtension, choiceEntry, explain, chosenIds, isNewAccount } from "../src/extensions/enabled.js";
import { GOALS, featuresForGoals } from "../src/extensions/goals.js";
import { summaryFor } from "../src/extensions/summaries.js";
import { filterHistory } from "../src/data/shopping-list.js";
import { setSynced } from "../src/cloud/sync.js";
import { loadApp, click, seedItems, makeItem, SETTINGS_KEY } from "./helpers.js";

const empty = { items: [], history: [], pantry: [], income: [], budgets: [], recurring: [], recipes: [], mealplan: [] };
const saved = (...ids) => ({ [SETTINGS_KEY]: JSON.stringify([{ id: "extensions", enabled: ids }]) });
const hrefs = (document, selector) => [...document.querySelectorAll(selector)].map((link) => link.getAttribute("href"));
const change = (app, box, checked) => {
  box.checked = checked;
  box.dispatchEvent(new app.window.Event("change"));
};

// Runs a test as if every list had been read from the cloud, then puts that back
async function whenSynced(body) {
  setSynced(true);
  try {
    await body();
  } finally {
    setSynced(false);
  }
}

test("turning one on brings in what it needs, and unknown ids are dropped", () => {
  assert.deepEqual([...withRequirements(["mealplan"])].sort(), ["mealplan", "recipes"]);
  assert.deepEqual([...withRequirements(["budget", "something-newer"])], ["budget"]);
  assert.deepEqual([...withRequirements([])], []);
});

test("every feature asks for and suggests only features that exist", () => {
  const ids = EXTENSIONS.map(({ id }) => id);
  for (const extension of EXTENSIONS) {
    assert.ok(extension.requires.every((id) => ids.includes(id)), extension.id);
    assert.ok(extension.suggests.every((id) => ids.includes(id)), extension.id);
  }
});

test("a suggestion is offered but never forced", () => {
  assert.deepEqual(missingSuggestions("recipes", new Set(["recipes"])), ["list", "pantry"]);
  assert.deepEqual(missingSuggestions("recipes", new Set(["recipes", "list"])), ["pantry"]);
  assert.deepEqual(missingSuggestions("list", new Set(["list"])), []);
  assert.deepEqual([...withExtension(new Set(), "recipes", true).enabled], ["recipes"]);
});

test("an account with data keeps the list and pantry, and what else it uses", () => {
  assert.equal(hasAnyData(empty), false);
  assert.deepEqual([...inferFromData(empty)], []);
  const used = (extra) => [...inferFromData({ ...empty, ...extra })].sort();
  assert.deepEqual(used({ items: [{ id: "i" }] }), ["list", "pantry"]);
  assert.deepEqual(used({ recipes: [{ id: "r" }] }), ["list", "pantry", "recipes"]);
  assert.deepEqual(used({ mealplan: [{ id: "m" }] }), ["list", "mealplan", "pantry", "recipes"]);
  assert.deepEqual(used({ income: [{ id: "i" }] }), ["budget", "list", "pantry"]);
  assert.deepEqual(used({ budgets: [{ id: "b" }] }), ["budget", "list", "pantry"]);
  assert.deepEqual(used({ recurring: [{ id: "r" }] }), ["budget", "list", "pantry"]);
  // Plain groceries without a price do not call for a budget; a price or another kind of purchase does
  assert.deepEqual(used({ history: [{ id: "h", name: "Milk" }] }), ["list", "pantry"]);
  assert.deepEqual(used({ history: [{ id: "h", price: 3 }] }), ["budget", "list", "pantry"]);
  assert.deepEqual(used({ history: [{ id: "h", category: "Auto" }] }), ["budget", "list", "pantry"]);
});

test("a new account starts with the list; a saved choice wins, including choosing nothing", () => {
  assert.deepEqual([...enabledExtensions([], empty)], ["list"]);
  assert.equal(isNewAccount([], empty), true);

  const data = { ...empty, recipes: [{ id: "r" }], income: [{ id: "i" }] };
  assert.equal(isNewAccount([], data), false);
  assert.deepEqual([...enabledExtensions([{ id: "extensions", enabled: [] }], data)], []);
  assert.deepEqual([...enabledExtensions([{ id: "extensions", enabled: ["budget"] }], data)], ["budget"]);
  assert.deepEqual([...enabledExtensions([], data)].sort(), ["budget", "list", "pantry", "recipes"]);
  assert.equal(isNewAccount([{ id: "extensions", enabled: [] }], empty), false);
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
  assert.deepEqual(choiceEntry(new Set(["budget", "recipes", "list"])), { id: "extensions", enabled: ["list", "recipes", "budget"] });
});

test("the toolbar follows the features that are on, and Account is always there", () => {
  assert.deepEqual(layout(new Set()).tabs, [["account.html", "Account"]]);
  assert.deepEqual(layout(new Set(["pantry"])).tabs.map(([, name]) => name), ["Pantry", "Account"]);
  assert.deepEqual(layout(new Set(["list"])).groups, []);

  const all = layout(new Set(["list", "pantry", "recipes", "mealplan", "budget"]));
  assert.deepEqual(all.tabs.map(([, name]) => name), ["List", "Pantry", "Recipes", "Finances", "Account"]);
  const finances = all.groups.find((group) => group.tab === "cashflow.html");
  assert.deepEqual(finances.pages.map(([file]) => file), ["cashflow.html", "income.html", "history.html", "spending.html", "recurring.html"]);

  assert.equal(layout(new Set(["recipes"])).groups.find((group) => group.tab === "recipes.html").pages.length, 1);
  assert.equal(extensionOfPage("spending.html"), "budget");
  assert.equal(extensionOfPage("history.html"), "budget");
  assert.equal(extensionOfPage("recurring.html"), "budget");
  assert.equal(extensionOfPage("pantry.html"), "pantry");
  assert.equal(extensionOfPage("index.html"), "list");
  assert.equal(extensionOfPage("account.html"), null);
});

test("the app opens on the first feature that is on, or on Account when none is", () => {
  assert.equal(homeFor(new Set(["list", "pantry"])), "index.html");
  assert.equal(homeFor(new Set(["pantry", "budget"])), "pantry.html");
  assert.equal(homeFor(new Set(["budget"])), "cashflow.html");
  assert.equal(homeFor(new Set()), "account.html");
});

test("each answer to the first-run question brings the right features", () => {
  const features = (...goals) => [...featuresForGoals(goals)].sort();
  assert.deepEqual(features("shopping"), ["list", "pantry"]);
  assert.deepEqual(features("cooking"), ["list", "mealplan", "pantry", "recipes"]);
  assert.deepEqual(features("money"), ["budget", "list"]);
  assert.deepEqual(features("shopping", "money"), ["budget", "list", "pantry"]);
  // Nothing picked is the same as skipping
  assert.deepEqual(features(), ["list"]);
  assert.deepEqual(features("something-newer"), ["list"]);
  // Every feature a goal names exists
  const ids = EXTENSIONS.map(({ id }) => id);
  assert.ok(GOALS.every((goal) => goal.features.every((id) => ids.includes(id))));
});

test("what carried over is counted when a feature is turned on", () => {
  const history = [
    { id: "a", name: "Tea", quantity: 2, price: 3.5, purchasedAt: "2026-01-01T00:00:00.000Z" },
    { id: "b", name: "Bread", quantity: 1, purchasedAt: "2026-01-02T00:00:00.000Z" }
  ];
  assert.deepEqual(summaryFor("budget", { history }), { id: "budget", purchases: 2, priced: 1, unpriced: 1 });
  assert.equal(summaryFor("budget", { history: [] }), null);
  assert.equal(summaryFor("recipes", { history }), null);

  const pantry = summaryFor("pantry", { history });
  assert.equal(pantry.inStock, 2);
  assert.deepEqual(pantry.items.map((item) => item.name).sort(), ["Bread", "Tea"]);
  assert.equal(summaryFor("pantry", { history: [] }), null);
});

test("purchases with no price can be listed on their own", () => {
  const history = [{ id: "a", name: "Tea", price: 3.5 }, { id: "b", name: "Bread" }, { id: "c", name: "Free", price: 0 }];
  assert.deepEqual(filterHistory(history, { noPrice: true }).map((entry) => entry.id), ["b"]);
  assert.deepEqual(filterHistory(history, {}).map((entry) => entry.id), ["a", "b", "c"]);
});

test("a new account sees only the list and Account in the toolbar", async () => {
  const { document } = await loadApp({ extensions: "infer" });
  assert.deepEqual(hrefs(document, "nav.tab-bar a"), ["index.html", "account.html"]);
});

test("an existing account keeps the tabs for what it uses", async () => {
  const storage = { "shopping-list-recipes": JSON.stringify([{ id: "r", name: "Soup", ingredients: [], steps: [] }]), "shopping-list-income": JSON.stringify([{ id: "i" }]) };
  const { document } = await loadApp({ extensions: "infer", storage });
  assert.deepEqual(hrefs(document, "nav.tab-bar a"), ["index.html", "pantry.html", "recipes.html", "cashflow.html", "account.html"]);
});

test("the pantry stands alone, with no section bar", async () => {
  const { document } = await loadApp({ page: "pantry", storage: saved("pantry") });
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

test("a page whose feature is off says so, and keeps what it saved", async () => {
  const storage = { ...saved("list"), "shopping-list-income": JSON.stringify([{ id: "i", source: "Pay", amount: 100, type: "Paycheck", date: "2026-01-02" }]) };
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

  const pantry = (await loadApp({ page: "pantry", storage: saved("list") })).document;
  assert.match(pantry.querySelector(".extension-off").textContent, /Pantry is turned off/);
});

test("with the list off, the front door opens the first feature that is on", async () => {
  const pantryFirst = await loadApp({ storage: saved("pantry", "budget") });
  assert.deepEqual(pantryFirst.redirects, ["pantry.html"]);
  assert.equal(pantryFirst.document.querySelector("main").hidden, true);
  assert.match(pantryFirst.document.querySelector(".extension-off").textContent, /Shopping list is turned off/);

  const nothing = await loadApp({ storage: saved() });
  assert.deepEqual(nothing.redirects, ["account.html"]);

  const listOn = await loadApp({ storage: saved("list", "pantry") });
  assert.deepEqual(listOn.redirects, []);
  assert.equal(listOn.document.querySelector("main").hidden, false);

  // Other pages never send anyone anywhere
  assert.deepEqual((await loadApp({ page: "pantry", storage: saved() })).redirects, []);
});

test("the toolbar redraws when the choice changes, and keeps the invitation badge", async () => {
  const app = await loadApp({ page: "account", storage: saved("list") });
  const { window, document } = app;
  assert.deepEqual(hrefs(document, "nav.tab-bar a"), ["index.html", "account.html"]);

  const account = document.querySelector('.tab-bar a[href="account.html"]');
  account.dataset.badge = "2";
  account.setAttribute("aria-label", "Account, 2 invitations");
  window.localStorage.setItem(SETTINGS_KEY, JSON.stringify([{ id: "extensions", enabled: ["list", "budget"] }]));
  window.dispatchEvent(new window.Event("storage"));

  assert.deepEqual(hrefs(document, "nav.tab-bar a"), ["index.html", "cashflow.html", "account.html"]);
  const again = document.querySelector('.tab-bar a[href="account.html"]');
  assert.equal(again.dataset.badge, "2");
  assert.equal(again.getAttribute("aria-label"), "Account, 2 invitations");
});

test("the Features panel lists each feature and saves a change to the toolbar", async () => {
  const app = await loadApp({ page: "account", storage: saved("list", "recipes") });
  const { document } = app;
  const box = (id) => document.querySelector(`#feature-${id}`);
  assert.deepEqual(
    [...document.querySelectorAll("#features-list input")].map((input) => input.id),
    ["feature-list", "feature-pantry", "feature-recipes", "feature-mealplan", "feature-nutrition", "feature-budget"]
  );
  assert.equal(box("recipes").checked, true);
  assert.equal(box("budget").checked, false);
  // A feature on without what it works better with says so, and nothing is forced
  assert.equal(document.querySelector("#feature-recipes-hint").textContent, "Works best with Pantry.");
  assert.equal(document.querySelector("#feature-list-hint").textContent, "");

  change(app, box("budget"), true);
  // Turning a feature on also offers its walkthrough the first time it is opened
  assert.deepEqual(JSON.parse(app.snapshotStorage()[SETTINGS_KEY]), [
    { id: "extensions", enabled: ["list", "recipes", "budget"] },
    { id: "tutorials", ask: ["budget"] }
  ]);
  assert.deepEqual(hrefs(document, "nav.tab-bar a"), ["index.html", "recipes.html", "cashflow.html", "account.html"]);

  change(app, box("mealplan"), true);
  assert.equal(box("recipes").checked, true);

  change(app, box("recipes"), false);
  assert.equal(box("mealplan").checked, false);
  assert.match(document.querySelector("#features-message").textContent, /Meal plan needs Recipes, so it is off too/);
});

test("turning something off and on again leaves its data as it was", async () => {
  const recipe = JSON.stringify([{ id: "r", name: "Soup", ingredients: [], steps: [] }]);
  const app = await loadApp({ page: "account", storage: { ...saved("recipes"), "shopping-list-recipes": recipe } });
  const box = app.document.querySelector("#feature-recipes");
  for (const checked of [false, true]) {
    change(app, box, checked);
  }
  assert.equal(app.snapshotStorage()["shopping-list-recipes"], recipe);
});

test("what was bought while Budget was off is all there when Budget is turned on", async () => {
  // Someone who only uses the list: Tea has a price, Bread does not
  const items = [makeItem("t", "Tea", "Aldi", { price: 3.5, quantity: 2 }), makeItem("b", "Bread", "Aldi")];
  let app = await loadApp({ storage: { ...saved("list"), ...seedItems(items) } });
  for (const name of ["Tea", "Bread"]) {
    click(app.document.querySelector(`#shopping-list input[aria-label="Mark ${name} complete"]`));
  }
  assert.equal(app.document.querySelector(".tab-bar a[href='cashflow.html']"), null);

  // A month later they turn Budget on, and are told what carried over
  app = await app.open("account");
  change(app, app.document.querySelector("#feature-budget"), true);
  const note = app.document.querySelector("#features-summary").textContent;
  assert.match(note, /You have 2 purchases so far/);
  assert.match(note, /1 has a price. The other 1 adds nothing to your spending until it gets one/);
  assert.equal(app.document.querySelector("#features-summary a").getAttribute("href"), "history.html?filter=no-price");

  // The purchases are on the Purchases page, and the priced one is in the totals, with no import or typing
  const history = await app.open("history");
  assert.deepEqual([...history.document.querySelectorAll("#history-list .item-name")].map((node) => node.textContent).sort(), ["Bread", "Tea"]);

  const cashflow = await app.open("cashflow");
  assert.equal(cashflow.document.querySelector("#cashflow-out").textContent, "$7.00");
  // And it says what could not be counted, so the missing price can be added
  assert.match(cashflow.document.querySelector("#cashflow-summary").textContent, /1 purchase has no price/);
});

test("the link after turning Budget on opens the purchases that have no price", async () => {
  const history = [
    { id: "a", name: "Tea", quantity: 1, price: 3.5, purchasedAt: new Date().toISOString() },
    { id: "b", name: "Bread", quantity: 1, purchasedAt: new Date().toISOString() }
  ];
  const storage = { ...saved("budget"), "shopping-list-history": JSON.stringify(history) };
  const names = (app) => [...app.document.querySelectorAll("#history-list .item-name")].map((node) => node.textContent);

  assert.deepEqual(names(await loadApp({ page: "history", storage })).sort(), ["Bread", "Tea"]);

  const filtered = await loadApp({ page: "history", storage, search: "?filter=no-price" });
  assert.deepEqual(names(filtered), ["Bread"]);
  assert.equal(filtered.document.querySelector("#filter-no-price").checked, true);

  // The box does the same by hand
  const app = await loadApp({ page: "history", storage });
  app.document.querySelector("#filter-no-price").click();
  assert.deepEqual(names(app), ["Bread"]);
});

test("turning the pantry on later can start it from today", async () => {
  const history = [{ id: "a", name: "Tea", quantity: 2, purchasedAt: new Date().toISOString() }];
  const app = await loadApp({ page: "account", storage: { ...saved("list"), "shopping-list-history": JSON.stringify(history) } });
  change(app, app.document.querySelector("#feature-pantry"), true);
  assert.match(app.document.querySelector("#features-summary").textContent, /1 item shows as at home/);

  click(app.document.querySelector("#pantry-start-today"));
  assert.match(app.document.querySelector("#features-summary").textContent, /The pantry is empty now/);

  const pantry = await app.open("pantry");
  assert.equal(pantry.document.querySelectorAll("#pantry-list li").length, 0);
  // The purchase itself is still in the history
  assert.equal(JSON.parse(app.snapshotStorage()["shopping-list-history"]).length, 1);
});

test("price, store and category stay on the add form whether or not Budget is on", async () => {
  const { document } = await loadApp({ storage: saved("list") });
  for (const id of ["#item-price", "#item-store", "#item-category"]) {
    const field = document.querySelector(id);
    assert.ok(field, id);
    assert.equal(field.closest("[data-extension]"), null, id);
  }
});

test("a new account is asked what it wants once everything has been read, and not before", async () => {
  const before = await loadApp({ extensions: "infer" });
  assert.equal(before.document.querySelector("#first-run"), null);

  await whenSynced(async () => {
    const app = await loadApp({ extensions: "infer" });
    assert.ok(app.document.querySelector("#first-run"));
    assert.equal(app.document.querySelector("#first-run-title").textContent, "What do you want to use this for?");
    assert.deepEqual([...app.document.querySelectorAll("#first-run-goals input")].map((box) => box.id), ["goal-shopping", "goal-cooking", "goal-nutrition", "goal-money"]);
    // What is behind it cannot be reached while it is open
    assert.equal(app.document.querySelector("main").hasAttribute("inert"), true);
  });
});

test("answering the question sets the starting features, and it can be adjusted before finishing", async () => {
  await whenSynced(async () => {
    const app = await loadApp({ extensions: "infer" });
    const { document } = app;
    document.querySelector("#goal-cooking").checked = true;
    document.querySelector("#first-run-goals").dispatchEvent(new app.window.Event("submit", { cancelable: true }));

    const on = () => [...document.querySelectorAll("#first-run-features input")].filter((box) => box.checked).map((box) => box.value);
    assert.deepEqual(on(), ["list", "pantry", "recipes", "mealplan"]);
    assert.equal(document.querySelector("#first-run-title").textContent, "Here is what we will set up");

    // Going back asks again; going on lets the person change their mind
    click(document.querySelector("#first-run-back"));
    assert.ok(document.querySelector("#first-run-goals"));
    document.querySelector("#goal-money").checked = true;
    document.querySelector("#first-run-goals").dispatchEvent(new app.window.Event("submit", { cancelable: true }));
    document.querySelector("#first-run-pantry").checked = false;
    document.querySelector("#first-run-features").dispatchEvent(new app.window.Event("submit", { cancelable: true }));

    assert.equal(document.querySelector("#first-run"), null);
    assert.equal(document.querySelector("main").hasAttribute("inert"), false);
    const settings = JSON.parse(app.snapshotStorage()[SETTINGS_KEY]);
    assert.deepEqual(settings[0], { id: "extensions", enabled: ["list", "recipes", "mealplan", "budget"] });
    // Each starting feature offers its walkthrough
    assert.deepEqual(settings[1].ask.sort(), ["budget", "list", "mealplan", "recipes"]);
    assert.deepEqual(hrefs(document, "nav.tab-bar a"), ["index.html", "recipes.html", "cashflow.html", "account.html"]);
  });
});

test("skipping the question, or answering nothing, gives the shopping list", async () => {
  await whenSynced(async () => {
    const skipped = await loadApp({ extensions: "infer" });
    click(skipped.document.querySelector("#first-run-skip"));
    assert.deepEqual(JSON.parse(skipped.snapshotStorage()[SETTINGS_KEY]), [{ id: "extensions", enabled: ["list"] }, { id: "tutorials", ask: ["list"] }]);
    assert.equal(skipped.document.querySelector("#first-run"), null);

    const none = await loadApp({ extensions: "infer" });
    none.document.querySelector("#first-run-goals").dispatchEvent(new none.window.Event("submit", { cancelable: true }));
    none.document.querySelector("#first-run-features").dispatchEvent(new none.window.Event("submit", { cancelable: true }));
    assert.deepEqual(JSON.parse(none.snapshotStorage()[SETTINGS_KEY]), [{ id: "extensions", enabled: ["list"] }, { id: "tutorials", ask: ["list"] }]);
  });
});

test("someone who picks only Budget gets no list or pantry tab, and the app still opens", async () => {
  await whenSynced(async () => {
    const app = await loadApp({ extensions: "infer" });
    app.document.querySelector("#goal-money").checked = true;
    app.document.querySelector("#first-run-goals").dispatchEvent(new app.window.Event("submit", { cancelable: true }));
    app.document.querySelector("#first-run-list").checked = false;
    app.document.querySelector("#first-run-features").dispatchEvent(new app.window.Event("submit", { cancelable: true }));
    assert.deepEqual(hrefs(app.document, "nav.tab-bar a"), ["cashflow.html", "account.html"]);

    // The front door goes to Finances, and the pantry page says it is off
    assert.deepEqual((await app.open("list")).redirects, ["cashflow.html"]);
    assert.match((await app.open("pantry")).document.querySelector(".extension-off").textContent, /Pantry is turned off/);
  });
});

test("an account that already has data, or has already chosen, is never asked", async () => {
  await whenSynced(async () => {
    const used = await loadApp({ extensions: "infer", storage: seedItems([makeItem("a", "Milk")]) });
    assert.equal(used.document.querySelector("#first-run"), null);

    const chosen = await loadApp({ storage: saved("pantry") });
    assert.equal(chosen.document.querySelector("#first-run"), null);

    // Choosing nothing is a choice
    assert.equal((await loadApp({ storage: saved() })).document.querySelector("#first-run"), null);
  });
});

test("the question goes away when the choice arrives from another device", async () => {
  await whenSynced(async () => {
    const app = await loadApp({ extensions: "infer" });
    assert.ok(app.document.querySelector("#first-run"));
    app.window.localStorage.setItem(SETTINGS_KEY, JSON.stringify([{ id: "extensions", enabled: ["pantry"] }]));
    app.window.dispatchEvent(new app.window.Event("storage"));
    assert.equal(app.document.querySelector("#first-run"), null);
    assert.deepEqual(hrefs(app.document, "nav.tab-bar a"), ["pantry.html", "account.html"]);
  });
});
