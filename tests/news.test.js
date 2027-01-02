// The version and "What's new": which notes a person is shown on which page, and how a release gets its number
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { loadApp } from "./helpers.js";
import { CHANGELOG } from "../src/data/changelog.js";
import { setSynced } from "../src/cloud/sync.js";
import { createNews } from "../src/ui/news.js";
import { addNote } from "../scripts/changelog.js";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const note = (text, page) => (page ? { text, page } : { text });
const LOG = [
  { version: "1.1.0", notes: [note("Sort the list.", "index"), note("Sort the pantry.", "pantry")] },
  { version: "1.0.0", notes: [note("This app now tells you what is new.")] }
];

function fresh() {
  const { window } = new JSDOM("<body></body>", { url: "http://localhost/" });
  for (const [key, value] of Object.entries({ window, document: window.document, localStorage: window.localStorage })) {
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  }
}
const texts = (card) => [...card.querySelectorAll(":scope > ul li")].map((item) => item.textContent);

test("each page shows its own notes once, and general news only on the first", () => {
  fresh();
  const news = createNews(LOG, { existing: true });
  const card = news.card("pantry");
  assert.deepEqual(texts(card), ["Sort the pantry.", "This app now tells you what is new."]);
  card.querySelector("button").click();
  assert.equal(createNews(LOG).card("pantry"), null);
  assert.deepEqual(texts(createNews(LOG).card("index")), ["Sort the list."]);
});

test("someone new is shown nothing", () => {
  fresh();
  assert.equal(createNews(LOG, { existing: false }).card("index"), null);
});

test("someone already using the app is told once, above the page", async () => {
  const { window } = await loadApp();
  // Nothing shows until it is known whether the account is new
  assert.equal(window.document.querySelector(".news"), null);
  setSynced(true);
  window.dispatchEvent(new window.Event("storage"));
  const card = window.document.querySelector(".news");
  assert.ok(card.compareDocumentPosition(window.document.querySelector("main")) & window.Node.DOCUMENT_POSITION_FOLLOWING);
  // Redrawing keeps the one card
  window.dispatchEvent(new window.Event("storage"));
  assert.equal(window.document.querySelectorAll(".news").length, 1);
  card.querySelector("button").click();
  window.dispatchEvent(new window.Event("storage"));
  assert.equal(window.document.querySelector(".news"), null);
  setSynced(false);
});

test("a new account is shown no card", async () => {
  const { window } = await loadApp({ extensions: "infer" });
  setSynced(true);
  window.dispatchEvent(new window.Event("storage"));
  assert.equal(window.document.querySelector(".news"), null);
  // The same account, later, with things saved
  assert.equal(createNews(CHANGELOG).card("index"), null);
  setSynced(false);
});

test("the version is at the bottom of the Account page", async () => {
  const { window } = await loadApp({ page: "account" });
  assert.match(window.document.querySelector("main > .about:last-child").textContent, new RegExp(`Version ${CHANGELOG[0].version}`));
});

test("the package and the offline copy carry the newest version", () => {
  assert.equal(JSON.parse(read("package.json")).version, CHANGELOG[0].version);
  assert.ok(read("sw.js").includes(`const CACHE = "shopping-list-${CHANGELOG[0].version}";`));
});

test("a release gets one number, from what is in it", () => {
  const live = [{ version: "1.0.0", notes: [] }];
  const fixed = addNote(live, "1.0.0", { kind: "fix", text: "Dates are right again." });
  assert.equal(fixed[0].version, "1.0.1");
  const both = addNote(fixed, "1.0.0", { kind: "feature", page: "pantry", text: "Sort the pantry." });
  assert.deepEqual([both[0].version, both[0].notes.length, both.length], ["1.1.0", 2, 2]);
  assert.throws(() => addNote(live, "1.0.0", { kind: "chore", text: "x" }), /feature/);
});
