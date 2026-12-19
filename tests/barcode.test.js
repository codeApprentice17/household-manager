import test from "node:test";
import assert from "node:assert/strict";
import { loadApp, click, findButton } from "./helpers.js";
import { cleanBarcode, findByBarcode } from "../src/ui/barcode.js";

const CODE = "0737628064502";
const tick = () => new Promise((resolve) => setTimeout(resolve));
const bought = { id: "a", name: "Noodles", brand: "Thai Kitchen", quantity: 2, store: "Aldi", price: 2.5, barcode: "737628064502", purchasedAt: "2026-01-02T12:00:00.000Z" };

// Replaces the network and records what was asked for
function stubFetch(answer) {
  const asked = [];
  globalThis.fetch = async (url) => {
    asked.push(url);
    return answer();
  };
  return asked;
}
const found = () => ({ ok: true, status: 200, json: async () => ({ product: { product_name: "Rice noodles", brands: "Thai Kitchen, Simply Asia" } }) });

async function openAndLookUp(storage, code = CODE) {
  const app = await loadApp({ storage });
  click(app.document.querySelector("#show-item-form"));
  click(app.document.querySelector("#scan-barcode"));
  app.document.querySelector("#barcode-number").value = code;
  click(app.document.querySelector("#barcode-lookup"));
  await tick();
  const value = (id) => app.document.querySelector(`#item-${id}`).value;
  const status = () => app.document.querySelector("#barcode-status").textContent;
  return { app, value, status };
}

test("only product barcodes are accepted, and leading zeros do not matter", () => {
  assert.equal(cleanBarcode(" 0 737628 064502 "), CODE);
  assert.equal(cleanBarcode("12ab"), "");
  assert.equal(findByBarcode([bought], CODE), bought);
});

test("a new barcode is looked up, and saved with the item", async () => {
  const asked = stubFetch(found);
  const { app, value, status } = await openAndLookUp({});

  assert.match(asked[0], /openfoodfacts\.org.*0737628064502/);
  assert.deepEqual([value("input"), value("brand"), value("price")], ["Rice noodles", "Thai Kitchen", ""]);
  assert.match(status(), /Open Food Facts/);

  app.document.querySelector("#item-form").dispatchEvent(new app.window.Event("submit", { cancelable: true }));
  const [item] = JSON.parse(app.window.localStorage.getItem("shopping-list-items"));
  assert.equal(item.barcode, CODE);

  // Editing and then buying it keeps the barcode for next time
  click(findButton(app.document, "Edit Rice noodles"));
  app.document.querySelector("#shopping-list form").dispatchEvent(new app.window.Event("submit", { cancelable: true }));
  app.document.querySelector("#shopping-list input[type='checkbox']").click();
  const [entry] = JSON.parse(app.window.localStorage.getItem("shopping-list-history"));
  assert.equal(entry.barcode, CODE);
});

test("a barcode bought before fills the form from history without asking the database", async () => {
  const asked = stubFetch(found);
  const { value } = await openAndLookUp({ "shopping-list-history": JSON.stringify([bought]) });

  assert.deepEqual(asked, []);
  assert.deepEqual([value("input"), value("price"), value("store"), value("quantity")], ["Noodles", "2.5", "Aldi", "2"]);
});

test("an unknown product and an unreachable database are explained", async () => {
  stubFetch(() => ({ ok: false, status: 404 }));
  assert.match((await openAndLookUp({})).status(), /not found/);

  stubFetch(() => {
    throw new Error("offline");
  });
  assert.match((await openAndLookUp({})).status(), /Could not reach/);
});

// Stands in for the camera and the scanning library
function stubScanner(app, { camera, detect }) {
  const used = { stopped: 0 };
  app.window.BarcodeDetectionAPI = {
    BarcodeDetector: class {
      detect = detect;
    }
  };
  Object.defineProperty(app.window.navigator, "mediaDevices", {
    value: {
      getUserMedia: async (constraints) => {
        used.video = constraints.video;
        camera?.();
        return { getTracks: () => [{ stop: () => (used.stopped += 1) }] };
      }
    }
  });
  app.window.HTMLMediaElement.prototype.play = async () => {};
  Object.defineProperty(app.document.querySelector("#scanner-video"), "readyState", { value: 4 });
  return used;
}

async function scan(app) {
  click(app.document.querySelector("#show-item-form"));
  click(app.document.querySelector("#scan-barcode"));
  await tick();
  await tick();
}

test("without a camera the number can still be typed", async () => {
  const app = await loadApp();
  stubScanner(app, {
    camera: () => {
      throw Object.assign(new Error("no"), { name: "NotAllowedError" });
    }
  });
  await scan(app);

  assert.match(app.document.querySelector("#barcode-status").textContent, /not allowed/);
  assert.equal(app.document.querySelector("#scanner").hidden, false);
});

test("a barcode seen by the camera fills the form and turns the camera off", async () => {
  stubFetch(found);
  const app = await loadApp();
  const used = stubScanner(app, { detect: async () => [{ rawValue: CODE }] });
  await scan(app);

  assert.equal(app.document.querySelector("#item-input").value, "Rice noodles");
  assert.equal(app.document.querySelector("#scanner").hidden, true);
  assert.equal(used.stopped >= 1, true);
  assert.deepEqual([used.video.facingMode, used.video.width.ideal], ["environment", 1920]);
});

test("closing the form while scanning turns the camera off", async () => {
  const app = await loadApp();
  const used = stubScanner(app, { detect: async () => [] });
  await scan(app);
  assert.match(app.document.querySelector("#barcode-status").textContent, /Looking for a barcode/);

  click(app.document.querySelector("#cancel-item"));
  assert.equal(used.stopped, 1);
});

const milk = { id: "m", name: "Milk", completed: false, quantity: 3, store: "Costco", price: 4 };
const stored = (app, key) => JSON.parse(app.window.localStorage.getItem(key))[0];

async function editAndLookUp(storage, label = "Edit Milk", page = "list") {
  const app = await loadApp({ page, storage });
  click(findButton(app.document, label));
  const form = app.document.querySelector(".edit-form");
  click(form.querySelector(".scan-button"));
  form.querySelector(".barcode-number").value = CODE;
  click(form.querySelector(".barcode-lookup"));
  await tick();
  const save = () => form.dispatchEvent(new app.window.Event("submit", { cancelable: true }));
  return { app, form, save };
}

test("scanning while editing replaces the name and brand, keeping quantity, price and store", async () => {
  stubFetch(found);
  const { app, save } = await editAndLookUp({ "shopping-list-items": JSON.stringify([milk]) });
  assert.equal(stored(app, "shopping-list-items").name, "Milk");
  save();

  const item = stored(app, "shopping-list-items");
  assert.deepEqual(
    [item.name, item.brand, item.quantity, item.store, item.price, item.barcode],
    ["Rice noodles", "Thai Kitchen", 3, "Costco", 4, CODE]
  );
});

test("a barcode bought before also replaces the price and store", async () => {
  const { app, save } = await editAndLookUp({
    "shopping-list-items": JSON.stringify([milk]),
    "shopping-list-history": JSON.stringify([bought])
  });
  save();

  const item = stored(app, "shopping-list-items");
  assert.deepEqual([item.name, item.quantity, item.store, item.price], ["Noodles", 3, "Aldi", 2.5]);
});

test("an unknown barcode is remembered on a history entry without changing its details", async () => {
  stubFetch(() => ({ ok: false, status: 404 }));
  const entry = { id: "h", name: "Tofu", quantity: 1, store: "", purchasedAt: "2026-02-03T12:00:00.000Z" };
  const { app, save } = await editAndLookUp({ "shopping-list-history": JSON.stringify([entry]) }, "Edit Tofu in history", "history");
  save();

  assert.deepEqual(stored(app, "shopping-list-history"), { ...entry, barcode: CODE });
});
