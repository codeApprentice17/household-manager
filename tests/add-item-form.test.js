import test from "node:test";
import assert from "node:assert/strict";
import { loadApp, findButton, itemNames, click, addItemViaForm } from "./helpers.js";

function parts(document) {
  return {
    form: document.querySelector("#item-form"),
    opener: document.querySelector("#show-item-form"),
    name: document.querySelector("#item-input")
  };
}

function press(element, key) {
  element.dispatchEvent(new element.ownerDocument.defaultView.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
}

test("only the list shows until Add item is chosen", async () => {
  const { document } = await loadApp();
  const { form, opener, name } = parts(document);
  assert.equal(form.hidden, true);
  assert.equal(opener.hidden, false);

  click(findButton(document, "+ Add item"));

  assert.equal(form.hidden, false);
  assert.equal(opener.hidden, true);
  assert.equal(document.activeElement, name);
});

test("adding an item closes and clears the form", async () => {
  const { document } = await loadApp();
  const { form, opener, name } = parts(document);
  click(opener);

  addItemViaForm(document, "Milk", "3", "Aldi");

  assert.deepEqual(itemNames(document), ["Milk"]);
  assert.equal(form.hidden, true);
  assert.equal(opener.hidden, false);
  assert.equal(name.value, "");
  assert.equal(document.querySelector("#item-quantity").value, "1");
  assert.equal(document.querySelector("#item-store").value, "");
});

test("an invalid item leaves the form open", async () => {
  const { document } = await loadApp();
  const { form, opener } = parts(document);
  click(opener);

  addItemViaForm(document, "   ");

  assert.equal(form.hidden, false);
});

test("Cancel and Escape close the form without adding", async () => {
  const { document } = await loadApp();
  const { form, opener, name } = parts(document);

  for (const close of [() => click(findButton(document, "Cancel")), () => press(name, "Escape")]) {
    click(opener);
    name.value = "Half typed";
    close();
    assert.equal(form.hidden, true);
    assert.equal(name.value, "");
  }

  assert.deepEqual(itemNames(document), []);
});
