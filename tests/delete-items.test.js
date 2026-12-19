import test from "node:test";
import assert from "node:assert/strict";
import {
  STORAGE_KEY,
  loadApp,
  seedItems,
  makeItem,
  findButton,
  itemNames,
  click,
  addItemViaForm
} from "./helpers.js";

const THREE_ITEMS = [
  makeItem("item-1", "Milk", "Costco"),
  makeItem("item-2", "Bread", "Aldi"),
  makeItem("item-3", "Eggs", "Walmart")
];

// ---------------------------------------------------------------------------
// Individual delete
// ---------------------------------------------------------------------------

test("each item has a 'Delete <item name>' button", async () => {
  const { document } = await loadApp({ storage: seedItems(THREE_ITEMS) });

  for (const name of ["Milk", "Bread", "Eggs"]) {
    assert.ok(findButton(document, `Delete ${name}`), `expected a "Delete ${name}" button`);
  }
});

test("items added through the form get a delete button", async () => {
  const { document } = await loadApp();

  addItemViaForm(document, "Apples", "3", "Aldi");

  assert.deepEqual(itemNames(document), ["Apples"]);
  assert.ok(findButton(document, "Delete Apples"));
});

test("clicking 'Delete <item>' removes only that item", async () => {
  const { document } = await loadApp({ storage: seedItems(THREE_ITEMS) });

  click(findButton(document, "Delete Bread"));

  assert.deepEqual(itemNames(document).sort(), ["Eggs", "Milk"]);
  assert.equal(findButton(document, "Delete Bread"), null);
  assert.ok(findButton(document, "Delete Milk"));
  assert.ok(findButton(document, "Delete Eggs"));
});

test("deleting one item leaves other items' data intact", async () => {
  const items = [
    makeItem("item-1", "Milk", "Costco", { completed: true, quantity: 2 }),
    makeItem("item-2", "Bread", "Costco", { quantity: 4 })
  ];
  const { document } = await loadApp({ storage: seedItems(items) });

  click(findButton(document, "Delete Bread"));

  const saved = JSON.parse(document.defaultView.localStorage.getItem(STORAGE_KEY));
  assert.deepEqual(saved, [items[0]]);
});

test("items can be deleted one after another until the list is empty", async () => {
  const { document } = await loadApp({ storage: seedItems(THREE_ITEMS) });

  click(findButton(document, "Delete Milk"));
  click(findButton(document, "Delete Eggs"));
  click(findButton(document, "Delete Bread"));

  assert.deepEqual(itemNames(document), []);
  assert.equal(document.querySelector("#empty-message").hidden, false);
});

test("individual delete does not ask for confirmation", async () => {
  const { document, confirmCalls } = await loadApp({ storage: seedItems(THREE_ITEMS) });

  click(findButton(document, "Delete Milk"));

  assert.equal(confirmCalls.length, 0);
  assert.ok(!itemNames(document).includes("Milk"));
});

// ---------------------------------------------------------------------------
// Delete all
// ---------------------------------------------------------------------------

test("'Delete all' removes every item at once", async () => {
  const { document } = await loadApp({ storage: seedItems(THREE_ITEMS) });

  click(findButton(document, "Delete all"));

  assert.deepEqual(itemNames(document), []);
  assert.equal(document.querySelectorAll("#shopping-list .section-heading").length, 0);
  assert.equal(document.querySelector("#empty-message").hidden, false);
});

test("'Delete all' does not ask for confirmation", async () => {
  const { document, confirmCalls } = await loadApp({
    storage: seedItems(THREE_ITEMS),
    confirmResult: false
  });

  click(findButton(document, "Delete all"));

  assert.equal(confirmCalls.length, 0);
  assert.deepEqual(itemNames(document), []);
});

test("'Delete all' clears the saved list in storage", async () => {
  const { document } = await loadApp({ storage: seedItems(THREE_ITEMS) });

  click(findButton(document, "Delete all"));

  assert.equal(document.defaultView.localStorage.getItem(STORAGE_KEY), "[]");
});

test("'Delete all' is disabled when the list starts empty", async () => {
  const { document } = await loadApp();

  const button = findButton(document, "Delete all");
  assert.ok(button, 'expected a "Delete all" button');
  assert.equal(button.disabled, true);
});

test("'Delete all' is enabled when the list has items", async () => {
  const { document } = await loadApp({ storage: seedItems(THREE_ITEMS) });

  assert.equal(findButton(document, "Delete all").disabled, false);
});

test("'Delete all' becomes enabled after adding an item", async () => {
  const { document } = await loadApp();

  addItemViaForm(document, "Milk");

  assert.equal(findButton(document, "Delete all").disabled, false);
});

test("'Delete all' becomes disabled after it clears the list", async () => {
  const { document } = await loadApp({ storage: seedItems(THREE_ITEMS) });

  click(findButton(document, "Delete all"));

  assert.equal(findButton(document, "Delete all").disabled, true);
});

test("'Delete all' becomes disabled after the last item is deleted individually", async () => {
  const { document } = await loadApp({ storage: seedItems([makeItem("item-1", "Milk")]) });

  click(findButton(document, "Delete Milk"));

  assert.equal(findButton(document, "Delete all").disabled, true);
});

test("'Delete all' stays enabled and clears the list when every item is checked off", async () => {
  const items = THREE_ITEMS.map((item) => ({ ...item, completed: true }));
  const { document } = await loadApp({ storage: seedItems(items) });

  const button = findButton(document, "Delete all");
  assert.equal(button.disabled, false);

  click(button);

  assert.deepEqual(itemNames(document), []);
  assert.equal(findButton(document, "Delete all").disabled, true);
});

// ---------------------------------------------------------------------------
// Persistence
// ---------------------------------------------------------------------------

test("list stays empty after 'Delete all' and a page reload", async () => {
  const app = await loadApp({ storage: seedItems(THREE_ITEMS) });

  click(findButton(app.document, "Delete all"));
  const reloaded = await app.reload();

  assert.deepEqual(itemNames(reloaded.document), []);
  assert.equal(findButton(reloaded.document, "Delete all").disabled, true);
});

test("items added after 'Delete all' persist across reload", async () => {
  const app = await loadApp({ storage: seedItems(THREE_ITEMS) });

  click(findButton(app.document, "Delete all"));
  addItemViaForm(app.document, "Cheese", "1", "Walmart");
  const reloaded = await app.reload();

  assert.deepEqual(itemNames(reloaded.document), ["Cheese"]);
  assert.ok(findButton(reloaded.document, "Delete Cheese"));
});
