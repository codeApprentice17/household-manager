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
    makeItem("item-1", "Milk", "Costco", { quantity: 2 }),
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

test("deleting asks first, and can be undone", async () => {
  const declined = await loadApp({ storage: seedItems(THREE_ITEMS), confirmResult: false });
  click(findButton(declined.document, "Delete Milk"));
  assert.match(declined.confirmCalls[0], /Delete Milk/);
  assert.ok(itemNames(declined.document).includes("Milk"));
  assert.equal(declined.document.querySelector(".toast"), null);

  const { document } = await loadApp({ storage: seedItems(THREE_ITEMS) });
  click(findButton(document, "Delete Milk"));
  assert.ok(!itemNames(document).includes("Milk"));
  click(document.querySelector(".toast button"));
  assert.deepEqual(JSON.parse(document.defaultView.localStorage.getItem(STORAGE_KEY)), THREE_ITEMS);
  assert.ok(itemNames(document).includes("Milk"));
});
