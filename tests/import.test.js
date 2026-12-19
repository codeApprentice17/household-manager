import test from "node:test";
import assert from "node:assert/strict";
import { loadApp } from "./helpers.js";
import { parseCsv, parseDate, readPurchases, describeImport } from "../src/data/import.js";

const HEADER = "ID,Date,Name,Price,Category,Brand,Store";
const SAMPLE = `${HEADER}\n43F6B927,9/7,Milo,$5.68,Grocery,Nestle,Walmart`;
const NOW = new Date(2026, 11, 19);

test("the sample line becomes a history entry", () => {
  const [entry] = readPurchases(SAMPLE, [], NOW).entries;

  assert.deepEqual(entry, {
    id: "import-43F6B927",
    name: "Milo",
    quantity: 1,
    store: "Walmart",
    price: 5.68,
    brand: "Nestle",
    purchasedAt: new Date(2026, 8, 7, 12).toISOString()
  });
});

test("quoted fields, a byte order mark and Windows line endings are read", () => {
  assert.deepEqual(parseCsv('\uFEFFa,b\r\n"Chips, salted","12"" pizza"\r\n'), [["a", "b"], ["Chips, salted", '12" pizza'], [""]]);
});

test("a date without a year is the latest one that is not in the future", () => {
  assert.equal(parseDate("12/19", NOW).getFullYear(), 2026);
  assert.equal(parseDate("12/20", NOW).getFullYear(), 2025);
  assert.equal(parseDate("2/29", NOW).getFullYear(), 2024);
  assert.equal(parseDate("3/4/25", NOW).getFullYear(), 2025);
  assert.equal(parseDate("2/30", NOW), null);
  assert.equal(parseDate("soon", NOW), null);
});

test("problems are reported and nothing already imported is added twice", () => {
  const text = [HEADER, '1,9/7,Oil,"$1,234.50",auto,,Target', "2,,No date,,,,", "3,9/8,Tea,free,Snacks,,aldi", "43F6B927,9/7,Milo,,,,"].join("\n");
  const result = readPurchases(text, [{ id: "import-43F6B927" }], NOW);

  assert.deepEqual(result.entries.map(({ name, price, category, store }) => [name, price, category, store]), [
    ["Oil", 1234.5, "Auto", ""],
    ["Tea", undefined, "Other", "Aldi"]
  ]);
  const summary = describeImport(result);
  for (const part of ["Import 2 purchases", "Skipping 1 already", "date: 3.", "1 unreadable price", "Target", "Snacks"]) {
    assert.ok(summary.includes(part), part);
  }
  assert.throws(() => readPurchases("just,some,data", [], NOW), /column headers/);
});

async function choose(app, text) {
  const input = app.document.querySelector("#import-file");
  Object.defineProperty(input, "files", { value: [{ text: async () => text }], configurable: true });
  input.dispatchEvent(new app.window.Event("change"));
  await new Promise((resolve) => setTimeout(resolve));
}

test("a chosen file is imported after confirming", async () => {
  const app = await loadApp({ page: "history" });
  await choose(app, SAMPLE);

  assert.match(app.confirmCalls[0], /Import 1 purchase/);
  assert.match(app.document.querySelector("#history-list").textContent, /Milo.*Nestle.*Walmart.*\$5\.68/);
  assert.equal(app.document.querySelector("#import-status").textContent, "Imported 1.");
});

test("declining the confirmation imports nothing", async () => {
  const app = await loadApp({ page: "history", confirmResult: false });
  await choose(app, SAMPLE);

  assert.equal(app.document.querySelectorAll("#history-list tr").length, 0);
});
