import test from "node:test";
import assert from "node:assert/strict";
import { loadApp, click, findButton } from "./helpers.js";
import { OFFERED, TUTORIALS, tutorialSteps } from "../src/extensions/tutorials.js";
import { EXTENSIONS, IDS, extensionOfPage } from "../src/extensions/registry.js";
import { endPractice, isPractising } from "../src/data/practice.js";
import { setSynced } from "../src/cloud/sync.js";

const START = "shopping-list-start-tutorial";
const SEEN = "shopping-list-tutorials";
const MINE = { "shopping-list-items": JSON.stringify([{ id: "mine", name: "My own item", completed: false, quantity: 1, store: "" }]) };
const FILES = { "index.html": "list" };
const pageName = (file) => FILES[file] ?? file.replace(".html", "");
const frame = () => new Promise((resolve) => setTimeout(resolve, 25));
const showing = (node) => !node.closest("[hidden], .step-away");
const visible = (app, selector) => [...app.document.querySelectorAll(selector)].find(showing);

// Loads a page the way asking for its tutorial does, and says when it asks to load it again
async function begin(file, options = {}) {
  const app = await loadApp({ page: pageName(file), storage: MINE, session: { [START]: file }, ...options });
  app.reloads = [];
  app.window.addEventListener("tutorial-reload", (event) => {
    event.preventDefault();
    app.reloads.push(event.detail.page);
  });
  await frame();
  return app;
}

test("every feature offers a tutorial, on a page of its own", () => {
  assert.deepEqual(OFFERED.map(extensionOfPage).sort(), EXTENSIONS.map(({ id }) => id).sort());
  for (const page of Object.keys(TUTORIALS)) {
    assert.ok(IDS.includes(extensionOfPage(page)), page);
  }
  const alone = tutorialSteps("index.html", new Set(["list"]));
  assert.equal(alone.some(({ text }) => /pantry/.test(text)), false);
});

// Plays each one as a person would, so that a change to a page that breaks its tutorial shows up here
for (const file of Object.keys(TUTORIALS)) {
  test(`the tutorial of ${file} can be followed to the end, and touches nothing saved`, async () => {
    const app = await begin(file);
    const before = app.snapshotStorage();
    const steps = tutorialSteps(file, new Set(IDS));
    assert.equal(isPractising(), true);
    try {
      for (let turns = 0; app.reloads.length === 0; turns += 1) {
        const bubble = app.document.querySelector(".tutorial-bubble");
        const number = Number(bubble.dataset.step);
        assert.ok(turns < 80, `stuck at step ${number}: ${steps[number - 1].text}`);
        const fill = bubble.querySelector(".tutorial-fill");
        if (!fill.hidden) {
          click(fill);
        }
        click(visible(app, steps[number - 1].tap ?? ".tutorial-next"));
        assert.deepEqual(app.snapshotStorage()["shopping-list-items"], before["shopping-list-items"]);
        await frame();
      }
      const { [SEEN]: seen, "shopping-list-outbox": outbox, ...after } = app.snapshotStorage();
      assert.deepEqual(after, before);
      assert.deepEqual(JSON.parse(seen), [{ id: file }]);
      assert.deepEqual(Object.keys(JSON.parse(outbox)), [`tutorials/${file}`]);
      assert.deepEqual(app.reloads, [file]);
      assert.equal(isPractising(), false);
    } finally {
      endPractice();
    }
  });
}

test("only what is pointed at can be used, and what to type is held to", async () => {
  const app = await begin("index.html");
  try {
    assert.doesNotMatch(app.document.querySelector("#shopping-list").textContent, /My own item/);
    click(findButton(app.document, "Delete Bread"));
    assert.ok(findButton(app.document, "Delete Bread"));
    assert.equal(app.confirmCalls.length, 0);

    click(app.document.querySelector("#show-item-form"));
    await frame();
    const input = app.document.querySelector("#item-input");
    input.value = "Something else";
    click(app.document.querySelector("#item-form .step-next"));
    assert.ok(showing(input));
    input.value = "milk";
    click(app.document.querySelector("#item-form .step-next"));
    assert.ok(!showing(input));
  } finally {
    click(app.document.querySelector(".tutorial-skip"));
    endPractice();
  }
  assert.deepEqual(app.reloads, ["index.html"]);
});

test("loading the page again leaves the tutorial, and the help button starts it", async () => {
  const app = await loadApp({ storage: MINE });
  assert.equal(isPractising(), false);
  let asked = null;
  app.window.addEventListener("tutorial-reload", (event) => {
    event.preventDefault();
    asked = event.detail.page;
  });
  click(app.document.querySelector(".help-button"));
  assert.equal(asked, "index.html");
  assert.equal(app.window.sessionStorage.getItem(START), "index.html");

  const started = await begin("index.html");
  // Used up, so that loading the page once more is an ordinary visit
  assert.equal(started.window.sessionStorage.getItem(START), null);
  click(started.document.querySelector(".tutorial-skip"));
  endPractice();
});

test("the tutorial is offered once everything has been read, until it is turned down", async () => {
  const app = await loadApp({ storage: MINE });
  assert.equal(app.document.querySelector(".tutorial-offer"), null);
  setSynced(true);
  try {
    app.window.dispatchEvent(new app.window.Event("storage"));
    click(findButton(app.document, "No thanks"));
    app.window.dispatchEvent(new app.window.Event("storage"));
    assert.equal(app.document.querySelector(".tutorial-offer"), null);
    assert.ok(app.document.querySelector(".help-button"));
  } finally {
    setSynced(false);
  }
});
