import test from "node:test";
import assert from "node:assert/strict";
import { loadApp, click, ALL_EXTENSIONS, SETTINGS_KEY } from "./helpers.js";
import { tutorialFor, offered, withOffers, hasTutorial } from "../src/extensions/tutorials.js";
import { IDS } from "../src/extensions/registry.js";
import { setSynced } from "../src/cloud/sync.js";

const PRACTICE = "shopping-list-practice";
const ALL = new Set(IDS);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const settingsOf = (app) => JSON.parse(app.window.localStorage.getItem(SETTINGS_KEY));
// Offers wait until everything has been read from the cloud
async function whenSynced(body) {
  setSynced(true);
  try {
    await body();
  } finally {
    setSynced(false);
  }
}

const practising = (id, step = 0, enabled = [...ALL]) => ({ [PRACTICE]: JSON.stringify({ id, step, enabled }) });

// ---- What is offered, and what each walkthrough does ----

test("every feature has a walkthrough, ending with one step that clears the practice items", () => {
  for (const id of IDS) {
    assert.ok(hasTutorial(id), id);
    const { steps } = tutorialFor(id, ALL);
    assert.equal(steps.at(-1).do, "finish", id);
    assert.equal(steps.filter((step) => step.do === "finish").length, 1, id);
  }
});

test("Finances follows a purchase from the list when the list is on, and income when it is not", () => {
  const withList = tutorialFor("budget", ALL);
  assert.equal(withList.title, "Finances");
  assert.equal(withList.start, "index.html");
  assert.ok(withList.steps.some((step) => step.page === "spending.html"));

  const withoutList = tutorialFor("budget", new Set(["budget"]));
  assert.equal(withoutList.start, "cashflow.html");
  assert.ok(withoutList.steps.every((step) => step.page !== "index.html"));
  assert.ok(withoutList.steps.some((step) => step.page === "income.html"));
});

test("steps that need another feature are left out when it is off", () => {
  const onList = (id, enabled) => tutorialFor(id, enabled).steps.some((step) => step.page === "pantry.html" || /shopping list/i.test(step.say ?? ""));
  assert.equal(onList("recipes", ALL), true);
  assert.equal(onList("recipes", new Set(["recipes"])), false);
  assert.equal(tutorialFor("list", new Set(["list"])).steps.some((step) => step.page === "pantry.html"), false);
  assert.doesNotMatch(tutorialFor("pantry", new Set(["pantry"])).steps.at(-1).say, /shopping list/);
});

test("offers are kept apart from the other settings, and an account with no entry has never been asked", () => {
  const choice = { id: "extensions", enabled: ["list"] };
  assert.equal(offered([choice]), null);
  const asked = withOffers([choice], ["list", "pantry", "unknown"], true);
  assert.deepEqual(asked, [choice, { id: "tutorials", ask: ["list", "pantry"] }]);
  assert.deepEqual([...offered(asked)], ["list", "pantry"]);
  assert.deepEqual([...offered(withOffers(asked, ["list"], false))], ["pantry"]);
  // Told about walkthroughs, with none waiting
  assert.deepEqual([...offered(withOffers([choice], [], false))], []);
});

// ---- Offering one ----

test("a feature waiting to be offered asks once it is opened, and Don't ask again stops it", () => whenSynced(async () => {
  const settings = JSON.stringify([JSON.parse(ALL_EXTENSIONS[SETTINGS_KEY])[0], { id: "tutorials", ask: ["list", "pantry"] }]);
  const app = await loadApp({ storage: { [SETTINGS_KEY]: settings } });
  await wait(5);
  const offer = app.document.querySelector("#tutorial-offer");
  assert.match(offer.textContent, /New to the shopping list\?/);

  click([...offer.querySelectorAll("button")].find((button) => button.textContent === "Don't ask again"));
  assert.equal(app.document.querySelector("#tutorial-offer"), null);
  assert.deepEqual(settingsOf(app).find((entry) => entry.id === "tutorials").ask, ["pantry"]);
}));

test("someone who used the app before walkthroughs is told about ? once, and not asked", () => whenSynced(async () => {
  const app = await loadApp({ storage: { [SETTINGS_KEY]: JSON.stringify([{ id: "extensions", enabled: ["list"] }]) } });
  await wait(5);
  assert.equal(app.document.querySelector("#tutorial-offer"), null);
  assert.match(app.document.querySelector(".toast").textContent, /tap \? at the top of a page/);
  assert.deepEqual(settingsOf(app).find((entry) => entry.id === "tutorials"), { id: "tutorials", ask: [] });
}));

test("? on a page offers its walkthrough, and Start begins it on a practice copy", async () => {
  const app = await loadApp({ page: "pantry" });
  const navigated = [];
  app.window.addEventListener("tutorial-navigate", (event) => {
    event.preventDefault();
    navigated.push(event.detail.to);
  });
  await wait(5);
  click(app.document.querySelector("#tutorial-help"));
  assert.match(app.document.querySelector("#tutorial-offer").textContent, /Walk through the pantry\?/);
  click(app.document.querySelector(".tutorial-start"));
  assert.deepEqual(navigated, ["pantry.html"]);
  assert.equal(JSON.parse(app.window.sessionStorage.getItem(PRACTICE)).id, "pantry");
});

// ---- Running one ----

test("while practising, the lists are a practice copy: real ones stay as they were and nothing is queued to sync", async () => {
  const real = JSON.stringify([{ id: "r1", name: "REAL", quantity: 1, completed: false }]);
  const app = await loadApp({ storage: { "shopping-list-items": real }, session: practising("list") });
  await wait(5);
  assert.doesNotMatch(app.document.querySelector("#shopping-list").textContent, /REAL/);

  const { saveList, loadList, loadSavedList, endPractice } = await import("../src/data/storage.js");
  saveList("shopping-list-items", [{ id: "p1", name: "Milk", quantity: 1, completed: false }]);
  assert.equal(loadList("shopping-list-items")[0].name, "Milk");
  assert.equal(app.window.localStorage.getItem("shopping-list-items"), real);
  assert.equal(loadSavedList("shopping-list-items")[0].name, "REAL");
  assert.equal(app.window.localStorage.getItem("shopping-list-outbox"), null);
  // Settings stay real, because they are about the account
  assert.equal(loadList(SETTINGS_KEY).length, 2);

  endPractice();
  assert.equal(loadList("shopping-list-items")[0].name, "REAL");
  assert.equal(app.window.sessionStorage.length, 0);
});

test("a step moves on only when the thing it points at is used", async () => {
  const app = await loadApp({ session: practising("list") });
  await wait(5);
  const { document, window } = app;
  const state = () => JSON.parse(window.sessionStorage.getItem(PRACTICE));
  assert.match(document.querySelector("#tutorial-card").textContent, /Tap \+ Add item/);

  // Something else does not count
  click(document.querySelector("main h1"));
  click(document.querySelector("#tutorial-card .tutorial-next"));
  assert.equal(state().step, 0);

  click(document.querySelector("#show-item-form"));
  assert.equal(state().step, 1);
  await wait(80);
  assert.match(document.querySelector("#tutorial-card").textContent, /Type Milk/);

  const name = document.querySelector("#item-input");
  name.value = "Bread";
  name.dispatchEvent(new window.Event("input", { bubbles: true }));
  await wait(500);
  assert.equal(state().step, 1);
  name.value = "milk";
  name.dispatchEvent(new window.Event("input", { bubbles: true }));
  await wait(500);
  assert.equal(state().step, 2);
});

test("a walkthrough left for another page says so and offers the way back; skipping throws the practice copy away", async () => {
  const app = await loadApp({ page: "recipes", session: { ...practising("list"), "shopping-list-practice:shopping-list-items": "[]" } });
  const navigated = [];
  app.window.addEventListener("tutorial-navigate", (event) => {
    event.preventDefault();
    navigated.push(event.detail.to);
  });
  await wait(5);
  const card = app.document.querySelector("#tutorial-card");
  assert.match(card.textContent, /You left the shopping list walkthrough/);
  click(card.querySelector(".tutorial-next"));
  assert.deepEqual(navigated, ["index.html"]);

  click(card.querySelector(".tutorial-skip"));
  assert.equal(app.window.sessionStorage.getItem(PRACTICE), null);
  assert.equal(app.window.sessionStorage.getItem("shopping-list-practice:shopping-list-items"), null);
});
