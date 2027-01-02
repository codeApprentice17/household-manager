// The main journey in a real browser: add something, then find it still saved. Cloud apps also sign in, against
// the local Firebase emulators, so the real sign-in and database rules are used.
// The journey: add something to the shopping list, then find it on another device.
import assert from "node:assert/strict";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const PROJECT = "demo-e2e";
const person = { email: "journey@example.test", password: "only-for-the-emulator" };

// Serves the app, pointing it at the emulators in place of any real Firebase project
const server = createServer(async (request, response) => {
  const { pathname } = new URL(request.url, "http://127.0.0.1");
  const file = path.join(ROOT, pathname === "/" ? "index.html" : pathname);
  try {
    const body = pathname === "/src/cloud/firebase-config.js"
      ? `export const firebaseConfig = ${JSON.stringify({ apiKey: "demo", projectId: PROJECT, authDomain: "localhost", emulators: true })};`
      : await readFile(file);
    response.writeHead(200, { "Content-Type": TYPES[path.extname(file)] ?? "application/octet-stream" }).end(body);
  } catch {
    response.writeHead(404).end();
  }
});

// "Bearer owner" is the emulators' administrator
async function emulator(url, body, method = "POST") {
  const response = await fetch(url, { method, headers: { Authorization: "Bearer owner", "Content-Type": "application/json" }, body: JSON.stringify(body) });
  assert.ok(response.ok, `${url}: ${response.status}`);
  return response.json();
}

// A verified account
async function createPerson() {
  const auth = "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1";
  const { localId } = await emulator(`${auth}/accounts:signUp?key=demo`, person);
  await emulator(`${auth}/projects/${PROJECT}/accounts:update`, { localId, emailVerified: true });
}

let browser;
let address;

before(async () => {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  address = `http://127.0.0.1:${server.address().port}/`;
  await createPerson();
  // The installed Google Chrome, so that no browser has to be downloaded
  browser = await chromium.launch({ channel: "chrome" });
});

after(async () => {
  await browser?.close();
  server.close();
});

async function open(context) {
  const page = await context.newPage();
  await page.goto(address);
  await page.fill("#login-email", person.email);
  await page.fill("#login-password", person.password);
  await page.click("#login-form button[type=submit]");
  return page;
}

// A failure in CI cannot be watched, so it says what was on the page
async function shows(page, name) {
  await page.locator("#shopping-list", { hasText: name }).waitFor().catch(async (error) => {
    console.log("On the page:", (await page.locator("body").innerText()).slice(0, 1000));
    throw error;
  });
}

test("an item added to the shopping list is there on another device", async () => {
  const page = await open(await browser.newContext({ serviceWorkers: "block" }));
  // A new account is first asked what the app is for
  await page.click("#first-run-skip");
  await page.click("#show-item-form");
  await page.fill("#item-input", "Order labels");
  // The form asks one thing at a time: click through the questions, then add the item
  const next = page.locator("#item-form").getByRole("button", { name: "Next", exact: true });
  const add = page.locator("#item-form").getByRole("button", { name: "Add item", exact: true });
  await next.or(add).first().waitFor();
  while (await next.isVisible()) await next.click();
  await add.click();
  await shows(page, "Order labels");

  const later = await open(await browser.newContext({ serviceWorkers: "block" }));
  await shows(later, "Order labels");
});
