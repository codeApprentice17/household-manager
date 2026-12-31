import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import { JSDOM } from "jsdom";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PAGES = {
  recurring: { html: "recurring.html", script: "pages/recurring-page.js" },
  cashflow: { html: "cashflow.html", script: "pages/cashflow-page.js" },
  income: { html: "income.html", script: "pages/income-page.js" },
  list: { html: "index.html", script: "pages/list-page.js" },
  pantry: { html: "pantry.html", script: "pages/pantry-page.js" },
  recipes: { html: "recipes.html", script: "pages/recipes-page.js" },
  mealplan: { html: "mealplan.html", script: "pages/mealplan-page.js" },
  nutrition: { html: "nutrition.html", script: "pages/nutrition-page.js" },
  "nutrition-foods": { html: "nutrition-foods.html", script: "pages/nutrition-foods-page.js" },
  "nutrition-targets": { html: "nutrition-targets.html", script: "pages/nutrition-targets-page.js" },
  account: { html: "account.html", script: "pages/account-page.js" },
  shared: { html: "shared.html", script: "pages/shared-page.js" },
  history: { html: "history.html", script: "pages/history-page.js" },
  spending: { html: "spending.html", script: "pages/spending-page.js" }
};

export const STORAGE_KEY = "shopping-list-items";
export const SETTINGS_KEY = "shopping-list-settings";

// What a person who has turned every extension on has saved. Pages load this way unless a test says otherwise.
export const ALL_EXTENSIONS = {
  // Someone settled in, who has been told about the walkthroughs and has none waiting to be offered
  [SETTINGS_KEY]: JSON.stringify([{ id: "extensions", enabled: ["list", "pantry", "recipes", "mealplan", "nutrition", "budget"] }, { id: "tutorials", ask: [] }])
};

let loadCount = 0;

/**
 * Loads a page (the shopping list unless told otherwise) into a fresh jsdom
 * window and runs its script against it.
 * `storage` is a plain object of localStorage contents to carry over, which
 * lets a test simulate a page reload or moving to another page.
 */
export async function loadApp({ page = "list", storage = {}, session = {}, confirmResult = true, extensions = "all", search = "" } = {}) {
  const { html, script } = PAGES[page];
  // "infer" leaves the choice unsaved, as for an account that has never opened the Features panel
  if (extensions === "all" && !(SETTINGS_KEY in storage)) {
    storage = { ...ALL_EXTENSIONS, ...storage };
  }
  const dom = new JSDOM(readFileSync(path.join(ROOT, html), "utf8"), { url: `http://localhost/${search}`, pretendToBeVisual: true });
  const { window } = dom;

  for (const [key, value] of Object.entries(storage)) {
    window.localStorage.setItem(key, value);
  }
  // This tab's own storage, where a walkthrough keeps its progress and practice lists
  for (const [key, value] of Object.entries(session)) {
    window.sessionStorage.setItem(key, value);
  }

  // A page that is turned off sends the person home; a test window cannot navigate, so it is noted instead
  const redirects = [];
  window.addEventListener("home-redirect", (event) => {
    event.preventDefault();
    redirects.push(event.detail.to);
  });

  const confirmCalls = [];
  const confirmStub = (message) => {
    confirmCalls.push(message);
    return confirmResult;
  };
  window.confirm = confirmStub;

  const globals = {
    window,
    document: window.document,
    localStorage: window.localStorage,
    sessionStorage: window.sessionStorage,
    HTMLElement: window.HTMLElement,
    Event: window.Event,
    MouseEvent: window.MouseEvent,
    Node: window.Node,
    confirm: confirmStub,
    alert: () => {}
  };
  for (const [key, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  }

  loadCount += 1;
  // The toolbar first, as on the pages that have one
  const scripts = [...(window.document.querySelector("nav.tab-bar") ? ["ui/nav.js"] : []), ...(script ? [script] : [])];
  for (const file of scripts) {
    await import(`${pathToFileURL(path.join(ROOT, "src", file)).href}?load=${loadCount}`);
  }

  return {
    window,
    document: window.document,
    confirmCalls,
    redirects,
    snapshotStorage() {
      const out = {};
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        out[key] = window.localStorage.getItem(key);
      }
      return out;
    },
    async reload() {
      return this.open(page);
    },
    async open(otherPage) {
      return loadApp({ page: otherPage, storage: this.snapshotStorage(), confirmResult, extensions });
    }
  };
}

export function seedItems(items) {
  return { [STORAGE_KEY]: JSON.stringify(items) };
}

export function makeItem(id, name, store = "Costco", extra = {}) {
  return { id, name, completed: false, quantity: 1, store, ...extra };
}

function accessibleName(el) {
  const label = el.getAttribute("aria-label");
  if (label) return label.trim();
  const labelledBy = el.getAttribute("aria-labelledby");
  if (labelledBy) {
    return labelledBy
      .split(/\s+/)
      .map((id) => el.ownerDocument.getElementById(id)?.textContent ?? "")
      .join(" ")
      .trim();
  }
  return (el.textContent ?? "").replace(/\s+/g, " ").trim();
}

export function getButtons(document) {
  return [...document.querySelectorAll("button, [role='button'], input[type='button']")];
}

export function findButton(document, name) {
  return getButtons(document).find((b) => accessibleName(b) === name) ?? null;
}

export function itemNames(document) {
  return [...document.querySelectorAll("#shopping-list .item-name")].map((el) =>
    el.textContent.trim()
  );
}

export function click(el) {
  el.dispatchEvent(new el.ownerDocument.defaultView.MouseEvent("click", { bubbles: true, cancelable: true }));
}

export function addItemViaForm(document, name, quantity = "1", store = "Costco") {
  document.querySelector("#item-input").value = name;
  document.querySelector("#item-quantity").value = quantity;
  document.querySelector("#item-store").value = store;
  const form = document.querySelector("#item-form");
  form.dispatchEvent(new form.ownerDocument.defaultView.Event("submit", { bubbles: true, cancelable: true }));
}
