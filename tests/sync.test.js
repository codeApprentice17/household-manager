import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

const ITEMS = "shopping-list-items";
const HISTORY = "shopping-list-history";
const tick = () => new Promise((resolve) => setTimeout(resolve));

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
      backend.setUser({ uid: "user-1" });
    },
    signOut: async () => {},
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
  backend.setUser({ uid: "user-1" });
  await tick();
  assert.deepEqual([...server.keys()].sort(), ["user-1/history/b", "user-1/items/a"]);
});

test("a change made offline is kept, survives the server's older copy, and is sent later", async () => {
  const { window, backend, server, watchers, sync, list } = await setUp();
  backend.setUser({ uid: "user-1" });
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
  backend.setUser({ uid: "user-1" });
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
  backend.setUser({ uid: "user-1" });
  await tick();
  assert.equal(server.size, 0);
  assert.deepEqual(list(ITEMS), []);
});
