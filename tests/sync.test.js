import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

const ITEMS = "shopping-list-items";
const HISTORY = "shopping-list-history";
const tick = () => new Promise((resolve) => setTimeout(resolve));

const verified = { uid: "user-1", email: "a@example.test", emailVerified: true };
const unverified = { ...verified, emailVerified: false };

// A page with the given stored data, and a stand-in for Firebase
async function setUp(stored = {}) {
  const { window } = new JSDOM("<body><main></main></body>", { url: "http://localhost/" });
  for (const [key, value] of Object.entries(stored)) {
    window.localStorage.setItem(key, JSON.stringify(value));
  }
  for (const [key, value] of Object.entries({ window, document: window.document, localStorage: window.localStorage })) {
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  }

  const { startCloud } = await import("../src/cloud.js");
  const sync = await import("../src/sync.js");
  const server = new Map();
  const watchers = {};
  const backend = {
    online: true,
    onUser: (callback) => (backend.setUser = callback),
    signIn: async (email, password) => {
      if (password !== "test-password") {
        throw new Error("wrong");
      }
      backend.setUser(verified);
    },
    signOut: async () => backend.setUser(null),
    accounts: [],
    emails: 0,
    isVerified: false,
    signUp: async (email) => {
      if (backend.accounts.includes(email)) {
        throw Object.assign(new Error("taken"), { code: "auth/email-already-in-use" });
      }
      backend.accounts.push(email);
      backend.setUser(unverified);
    },
    sendVerification: async () => void (backend.emails += 1),
    refresh: async () => (backend.isVerified ? verified : unverified),
    watch: (userId, name, callback) => {
      watchers[name] = callback;
      return () => delete watchers[name];
    },
    write: async (userId, name, id, entry) => {
      if (!backend.online) {
        throw new Error("offline");
      }
      const path = `${userId}/${name}/${id}`;
      return entry ? void server.set(path, entry) : void server.delete(path);
    }
  };
  startCloud(backend);
  const list = (key) => JSON.parse(window.localStorage.getItem(key) ?? "[]");
  return { window, document: window.document, backend, server, watchers, sync, list };
}

const milk = { id: "a", name: "Milk" };
const eggs = { id: "b", name: "Eggs" };

test("the app is hidden until sign-in, and a wrong password says so", async () => {
  const { document, window, backend } = await setUp();
  backend.setUser(null);
  assert.equal(document.body.classList.contains("signed-out"), true);

  const submit = () => document.querySelector("#login-form").dispatchEvent(new window.Event("submit", { cancelable: true }));
  document.querySelector("#login-password").value = "nope";
  submit();
  await tick();
  assert.match(document.querySelector("#login-message").textContent, /Could not sign in/);

  document.querySelector("#login-password").value = "test-password";
  submit();
  await tick();
  assert.equal(document.body.classList.contains("signed-out"), false);
});

test("data already on the device is uploaded at the first sign-in", async () => {
  const { backend, server } = await setUp({ [ITEMS]: [milk], [HISTORY]: [eggs] });
  backend.setUser(verified);
  await tick();
  assert.deepEqual([...server.keys()].sort(), ["user-1/history/b", "user-1/items/a"]);
});

test("a change made offline is kept, survives the server's older copy, and is sent later", async () => {
  const { window, backend, server, watchers, sync, list } = await setUp();
  backend.setUser(verified);
  backend.online = false;
  const warn = console.warn;
  console.warn = () => {};
  sync.recordChanges(ITEMS, [], [milk]);
  await tick();
  console.warn = warn;

  watchers.items([eggs]);
  assert.deepEqual(list(ITEMS).map((entry) => entry.id).sort(), ["a", "b"]);

  backend.online = true;
  window.dispatchEvent(new window.Event("online"));
  await tick();
  assert.deepEqual(server.get("user-1/items/a"), milk);
  assert.equal(sync.pendingChanges().length, 0);
});

test("a deletion reaches the server, and changes from another device replace the list", async () => {
  const { backend, server, watchers, sync, list } = await setUp({ [ITEMS]: [milk] });
  backend.setUser(verified);
  await tick();
  sync.recordChanges(ITEMS, [milk], []);
  await tick();
  assert.equal(server.size, 0);

  watchers.items([eggs]);
  assert.deepEqual(list(ITEMS), [eggs]);
});

test("another account on the same device does not get the first one's data", async () => {
  const { backend, server, list } = await setUp({ [ITEMS]: [milk] });
  localStorage.setItem("shopping-list-owner", "someone-else");
  backend.setUser(verified);
  await tick();
  assert.equal(server.size, 0);
  assert.deepEqual(list(ITEMS), []);
});

function fill(document, window, values) {
  for (const [id, value] of Object.entries(values)) {
    document.querySelector(`#${id}`).value = value;
  }
  document.querySelector("#login-form").dispatchEvent(new window.Event("submit", { cancelable: true }));
  return tick();
}

test("creating an account sends a verification email and keeps the app closed until verified", async () => {
  const { window, document, backend, server, watchers } = await setUp({ [ITEMS]: [milk] });
  backend.setUser(null);
  document.querySelector("#login-toggle").click();
  const details = { "login-email": "a@example.test", "login-password": "test-password" };

  await fill(document, window, { ...details, "login-repeat": "different" });
  assert.match(document.querySelector("#login-message").textContent, /do not match/);
  assert.equal(backend.accounts.length, 0);

  await fill(document, window, { ...details, "login-repeat": "test-password" });
  assert.equal(backend.emails, 1);
  assert.equal(document.querySelector("#verify-panel").hidden, false);
  assert.equal(document.body.classList.contains("signed-out"), true);
  assert.equal(server.size, 0);
  assert.deepEqual(Object.keys(watchers), []);

  document.querySelector("#verify-check").click();
  await tick();
  assert.match(document.querySelector("#verify-message").textContent, /Not verified yet/);

  backend.isVerified = true;
  document.querySelector("#verify-check").click();
  await tick();
  assert.equal(document.body.classList.contains("signed-out"), false);
  assert.equal(document.querySelector("#verify-panel").hidden, true);
  assert.deepEqual([...server.keys()], ["user-1/items/a"]);
});

test("an unverified sign-in can resend the email or switch accounts", async () => {
  const { document, backend } = await setUp({ "shopping-list-owner": "x" });
  backend.setUser(unverified);
  assert.equal(document.body.classList.contains("signed-out"), true);

  document.querySelector("#verify-send").click();
  await tick();
  assert.equal(backend.emails, 1);

  document.querySelector("#verify-leave").click();
  await tick();
  assert.equal(document.querySelector("#verify-panel").hidden, true);
  assert.equal(document.querySelector("#login-form").hidden, false);
});

test("an email that already has an account is explained", async () => {
  const { window, document, backend } = await setUp();
  backend.accounts.push("a@example.test");
  document.querySelector("#login-toggle").click();
  await fill(document, window, { "login-email": "a@example.test", "login-password": "test-password", "login-repeat": "test-password" });
  assert.match(document.querySelector("#login-message").textContent, /already an account/);
});
