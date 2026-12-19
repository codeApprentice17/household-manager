import test from "node:test";
import assert from "node:assert/strict";
import { loadApp, findButton, click } from "./helpers.js";
import { expiryState } from "../src/data/pantry.js";

const bought = (id, name, extra = {}) => ({ id, name, quantity: 1, store: "", purchasedAt: "2026-09-01T12:00:00.000Z", ...extra });
const withHistory = (...entries) => ({ "shopping-list-history": JSON.stringify(entries) });

const rows = (document, list = "#pantry-list") =>
  [...document.querySelectorAll(`${list} li`)].map((row) => `${row.querySelector("strong").textContent} x${row.querySelector("input").value}`);

// The history changing on another page or device
function buy(app, entry) {
  const history = JSON.parse(app.window.localStorage.getItem("shopping-list-history"));
  app.window.localStorage.setItem("shopping-list-history", JSON.stringify([entry, ...history]));
  app.window.dispatchEvent(new app.window.Event("storage"));
}

test("grocery purchases fill the pantry, one row per name", async () => {
  const { document } = await loadApp({
    page: "pantry",
    storage: withHistory(
      bought("1", "milk", { quantity: 2 }),
      bought("2", "Milk ", { purchasedAt: "2026-10-01T12:00:00.000Z" }),
      bought("3", "Wipers", { category: "Auto" }),
      bought("4", "Eggs")
    )
  });

  assert.deepEqual(rows(document), ["Eggs x1", "Milk  x3"]);
  assert.equal(document.querySelector("#pantry-used-up").hidden, true);
});

test("a count the user sets is kept, and later purchases add to it", async () => {
  const app = await loadApp({ page: "pantry", storage: withHistory(bought("1", "Eggs", { quantity: 3 })) });

  click(findButton(app.document, "One less Eggs"));
  assert.deepEqual(rows(app.document), ["Eggs x2"]);

  buy(app, bought("2", "Eggs", { quantity: 4 }));
  assert.deepEqual(rows(app.document), ["Eggs x6"]);

  const count = app.document.querySelector("#pantry-list input");
  count.value = "0";
  count.dispatchEvent(new app.window.Event("change"));
  assert.deepEqual(rows(app.document), []);
  assert.deepEqual(rows(app.document, "#pantry-used-up-list"), ["Eggs x0"]);

  const reloaded = await app.reload();
  assert.deepEqual(rows(reloaded.document, "#pantry-used-up-list"), ["Eggs x0"]);
});

test("a removed item stays away until it is bought again, and the history is untouched", async () => {
  const app = await loadApp({ page: "pantry", storage: withHistory(bought("1", "Salt / pepper", { quantity: 5 })) });

  click(findButton(app.document, "Remove Salt / pepper from the pantry"));
  assert.deepEqual(rows(app.document), []);
  assert.equal(app.document.querySelector("#pantry-empty-message").hidden, false);
  assert.equal(JSON.parse(app.window.localStorage.getItem("shopping-list-history")).length, 1);
  assert.doesNotMatch(JSON.parse(app.window.localStorage.getItem("shopping-list-pantry"))[0].id, /\//);

  buy(app, bought("2", "Salt / pepper"));
  assert.deepEqual(rows(app.document), ["Salt / pepper x1"]);
});

function fill(app, values) {
  for (const [name, value] of Object.entries(values)) {
    app.document.querySelector(`#pantry-${name}`).value = value;
  }
  app.document.querySelector("#pantry-form").dispatchEvent(new app.window.Event("submit", { cancelable: true }));
}

test("items can be added by hand, and adding one already there adds to its count", async () => {
  const app = await loadApp({ page: "pantry", storage: withHistory(bought("1", "Eggs", { quantity: 2 })) });

  click(findButton(app.document, "+ Add item"));
  fill(app, { name: "Rice", brand: "Tilda", quantity: "3" });
  click(findButton(app.document, "+ Add item"));
  fill(app, { name: "eggs", quantity: "4" });

  const reloaded = await app.reload();
  assert.deepEqual(rows(reloaded.document), ["Eggs x6", "Rice x3"]);
  assert.match(reloaded.document.querySelector("#pantry-list").textContent, /Tilda · added by hand/);
});

test("an edited item keeps its new name and takes purchases under either name", async () => {
  const app = await loadApp({
    page: "pantry",
    storage: withHistory(bought("1", "Milk"), bought("2", "Eggs"), bought("3", "Oat milk", { quantity: 9 }))
  });

  click(findButton(app.document, "Edit Milk"));
  fill(app, { name: "Eggs" });
  assert.match(app.document.querySelector("#pantry-message").textContent, /already in the pantry/);

  click(findButton(app.document, "Remove Oat milk from the pantry"));
  click(findButton(app.document, "Edit Milk"));
  fill(app, { name: "Oat milk", brand: "Oatly", quantity: "2" });
  assert.deepEqual(rows(app.document), ["Eggs x1", "Oat milk x2"]);

  buy(app, bought("4", "Milk"));
  buy(app, bought("5", "Oat milk"));
  assert.deepEqual(rows(app.document), ["Eggs x1", "Oat milk x4"]);
  assert.match(app.document.querySelector("#pantry-list").textContent, /Oatly/);
});

test("remove all empties the pantry but not the history", async () => {
  const app = await loadApp({ page: "pantry", storage: withHistory(bought("1", "Eggs"), bought("2", "Milk")) });
  click(findButton(app.document, "+ Add item"));
  fill(app, { name: "Rice", quantity: "1" });

  click(findButton(app.document, "Remove all"));
  assert.match(app.confirmCalls[0], /all 3 items/);
  assert.deepEqual(rows(app.document), []);
  assert.equal(app.document.querySelector("#pantry-remove-all").hidden, true);
  assert.equal(JSON.parse(app.window.localStorage.getItem("shopping-list-history")).length, 2);

  buy(app, bought("3", "Milk"));
  assert.deepEqual(rows(app.document), ["Milk x1"]);
});

test("a used-up item can be put on the shopping list once", async () => {
  const app = await loadApp({
    page: "pantry",
    storage: withHistory(bought("1", "Eggs", { quantity: 1, store: "Aldi", price: 3.25, brand: "Farm" }), bought("2", "Milk"))
  });
  assert.equal(findButton(app.document, "Add Eggs to the shopping list"), null);

  click(findButton(app.document, "One less Eggs"));
  click(findButton(app.document, "Add Eggs to the shopping list"));

  const list = JSON.parse(app.window.localStorage.getItem("shopping-list-items"));
  assert.deepEqual(list.map((item) => [item.name, item.quantity, item.store, item.price, item.brand]), [["Eggs", 1, "Aldi", 3.25, "Farm"]]);
  assert.equal(findButton(app.document, "Eggs is on your list").disabled, true);
  assert.match(app.document.querySelector("#pantry-status").textContent, /Added Eggs/);
});

test("expiry states count whole days", () => {
  const state = (day) => expiryState(day, "2026-12-19");
  assert.deepEqual(["", "2026-12-18", "2026-12-19", "2026-12-26", "2026-12-27"].map(state), ["", "expired", "soon", "soon", "later"]);
});

test("an expiry date is shown, highlighted, and dropped when the item runs out", async () => {
  const app = await loadApp({ page: "pantry", storage: withHistory(bought("1", "Milk")) });
  const soon = () => app.document.querySelector("#pantry-soon");
  assert.equal(soon().hidden, true);

  click(findButton(app.document, "Edit Milk"));
  fill(app, { expires: "2000-01-01" });
  assert.equal(soon().textContent, "Expired: Milk.");
  assert.ok(app.document.querySelector("#pantry-list .expiry.expired"));

  // Adding more keeps the earlier of the two dates
  click(findButton(app.document, "+ Add item"));
  fill(app, { name: "milk", quantity: "1", expires: "2999-01-01" });
  assert.equal(soon().textContent, "Expired: Milk.");

  click(findButton(app.document, "One less Milk"));
  click(findButton(app.document, "One less Milk"));
  click(findButton(app.document, "One more Milk"));
  assert.equal(soon().hidden, true);
  assert.equal(app.document.querySelector(".expiry"), null);
  assert.equal("expires" in JSON.parse(app.window.localStorage.getItem("shopping-list-pantry"))[0], false);
});

test("searching narrows the pantry by name or brand, used-up items included", async () => {
  const app = await loadApp({
    page: "pantry",
    storage: withHistory(bought("1", "Brown rice", { brand: "Tilda" }), bought("2", "Milk", { brand: "Nestle" }), bought("3", "Rice vinegar"))
  });
  const search = app.document.querySelector("#pantry-search");
  const type = (value) => {
    search.value = value;
    search.dispatchEvent(new app.window.Event("input"));
  };

  type(" RICE ");
  assert.deepEqual(rows(app.document), ["Brown rice x1", "Rice vinegar x1"]);
  click(findButton(app.document, "One less Rice vinegar"));
  assert.deepEqual(rows(app.document), ["Brown rice x1"]);
  assert.deepEqual(rows(app.document, "#pantry-used-up-list"), ["Rice vinegar x0"]);

  type("nestle");
  assert.deepEqual(rows(app.document), ["Milk x1"]);
  assert.equal(app.document.querySelector("#pantry-used-up").hidden, true);

  type("quinoa");
  assert.deepEqual(rows(app.document), []);
  assert.equal(app.document.querySelector("#pantry-no-match").hidden, false);
  assert.equal(app.document.querySelector("#pantry-empty-message").hidden, true);

  click(findButton(app.document, "+ Add item"));
  fill(app, { name: "Oats", quantity: "1" });
  assert.equal(search.value, "");
  assert.deepEqual(rows(app.document), ["Brown rice x1", "Milk x1", "Oats x1"]);
});

test("adding suggests past grocery purchases and fills in the brand", async () => {
  const app = await loadApp({
    page: "pantry",
    storage: withHistory(
      bought("1", "Oat milk", { brand: "Oatly" }),
      bought("2", "Milk", { brand: "Horizon" }),
      bought("3", "Milk of magnesia", { category: "Medical" })
    )
  });
  const { document } = app;
  const input = document.querySelector("#pantry-name");
  const type = (value) => {
    input.value = value;
    input.dispatchEvent(new document.defaultView.Event("input", { bubbles: true }));
  };
  const offered = () => [...document.querySelectorAll("#pantry-suggestions li")].map((option) => option.textContent);

  click(document.querySelector("#show-pantry-form"));
  type("mil");
  assert.deepEqual(offered(), ["Milk", "Oat milk"]);

  click(document.querySelector("#pantry-suggestions li"));
  assert.equal(input.value, "Milk");
  assert.equal(document.querySelector("#pantry-brand").value, "Horizon");
  assert.deepEqual(offered(), []);

  click(findButton(document, "Edit Milk"));
  type("oat");
  assert.deepEqual(offered(), []);
});
