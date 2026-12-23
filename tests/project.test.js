import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { EXTENSIONS, IDS, extensionOfPage, layout } from "../src/extensions/registry.js";
import { GOALS } from "../src/extensions/goals.js";
import { LISTS, PERSONAL_LISTS } from "../src/cloud/sync.js";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const allOn = layout(new Set(IDS));
const pages = [...new Set([...allOn.tabs.map(([file]) => file), ...allOn.groups.flatMap(({ pages: group }) => group.map(([file]) => file))])];

test("every page in the toolbar exists, is kept for offline use, and belongs to a feature or is the account page", () => {
  const worker = read("sw.js");
  for (const page of pages) {
    assert.ok(existsSync(new URL(`../${page}`, import.meta.url)), page);
    assert.ok(worker.includes(`"${page}"`), `${page} in sw.js`);
    assert.ok(page === "account.html" || IDS.includes(extensionOfPage(page)), page);
  }
});

test("every feature has a page, and what it needs or suggests is a feature", () => {
  for (const { id, requires, suggests } of EXTENSIONS) {
    assert.ok(pages.some((page) => extensionOfPage(page) === id), id);
    for (const other of [...requires, ...suggests]) {
      assert.ok(IDS.includes(other), `${id}: ${other}`);
    }
  }
  for (const { features } of GOALS) {
    assert.ok(features.every((feature) => IDS.includes(feature)));
  }
});

test("the rules share exactly the lists that are meant to be shared", () => {
  const shared = /list in \[([^\]]*)\]/.exec(read("firestore.rules"))[1].split(",").map((name) => name.trim().replaceAll("'", "")).sort();
  assert.deepEqual(shared, Object.values(LISTS).sort());
  for (const name of Object.values(PERSONAL_LISTS)) {
    assert.ok(!shared.includes(name), name);
  }
});

test("what a household is told it shares names every shared list", () => {
  const told = read("src/cloud/household.js");
  for (const word of ["shopping list", "history", "pantry", "recipes", "foods", "budgets", "income", "meal plan", "recurring purchases"]) {
    assert.ok(told.includes(word), word);
  }
  assert.match(read("SETUP.md"), /Nutrition/);
});
