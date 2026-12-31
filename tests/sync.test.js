import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

const ITEMS = "shopping-list-items";
const HISTORY = "shopping-list-history";
const tick = () => new Promise((resolve) => setTimeout(resolve));

const verified = { uid: "user-1", email: "a@example.test", emailVerified: true };
const unverified = { ...verified, emailVerified: false };

// A page with the given stored data, and a stand-in for Firebase
async function setUp(stored = {}) {
  // As on the Account page, which holds the household and profile
  const page = '<body><main><div id="account"></div></main><nav class="tab-bar"><a href="account.html">Account</a></nav></body>';
  const { window } = new JSDOM(page, { url: "http://localhost/" });
  for (const [key, value] of Object.entries(stored)) {
    window.localStorage.setItem(key, JSON.stringify(value));
  }
  for (const [key, value] of Object.entries({ window, document: window.document, localStorage: window.localStorage })) {
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  }

  const { startCloud } = await import("../src/cloud/cloud.js");
  const sync = await import("../src/cloud/sync.js");
  const server = new Map();
  const watchers = {};
  const backend = {
    online: true,
    onUser: (callback) => (backend.setUser = callback),
    signIn: async (email, password) => {
      if (password !== "test-password") {
        throw Object.assign(new Error("wrong"), { code: "auth/invalid-credential" });
      }
      backend.setUser(verified);
    },
    signOut: async () => backend.setUser(null),
    resets: [],
    resetPassword: async (email) => void backend.resets.push(email),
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
    names: [],
    updateName: async (name) => void backend.names.push(name),
    passwords: [],
    changePassword: async (current, next) => {
      if (current !== "test-password") {
        throw Object.assign(new Error("wrong"), { code: "auth/invalid-credential" });
      }
      backend.passwords.push(next);
    },
    household: { joined: null, invitations: [], members: [] },
    getHousehold: async () => structuredClone(backend.household),
    setMembers: async (user, members) => void (backend.household.members = members),
    join: async (user, id) => void (backend.household.joined = backend.household.invitations.find((invitation) => invitation.id === id)),
    leave: async () => void (backend.household = { joined: null, invitations: [], members: [] }),
    watched: {},
    refused: {},
    watch: (userId, name, callback, refused) => {
      backend.watched[name] = userId;
      backend.refused[name] = refused;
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

test("a forgotten password can be reset by email", async () => {
  const { document, window, backend } = await setUp();
  backend.setUser(null);
  const forgot = document.querySelector("#login-forgot");
  const message = () => document.querySelector("#login-message").textContent;

  forgot.click();
  assert.match(message(), /Enter your email/);
  assert.deepEqual(backend.resets, []);

  document.querySelector("#login-email").value = " a@example.test ";
  forgot.click();
  await tick();
  assert.deepEqual(backend.resets, ["a@example.test"]);
  assert.match(message(), /If there is an account for a@example\.test/);
  const note = document.querySelector("#login-spam-note");
  assert.equal(note.hidden, false);
  assert.match(note.textContent, /spam or junk/);

  // Only when signing in, not while creating an account
  document.querySelector("#login-toggle").dispatchEvent(new window.Event("click"));
  assert.equal(forgot.hidden, true);
});

test("a failure that is not about the password does not blame it", async () => {
  const { document, window, backend } = await setUp();
  backend.setUser(null);
  backend.signIn = async () => {
    throw Object.assign(new Error("blocked"), { code: "auth/internal-error" });
  };
  document.querySelector("#login-form").dispatchEvent(new window.Event("submit", { cancelable: true }));
  await tick();
  const message = document.querySelector("#login-message").textContent;
  assert.equal(message, "Could not sign in. Try again shortly. (auth/internal-error)");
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
  // Where someone who cannot find the email gets stuck, so it still says where to look
  assert.match(document.querySelector("#verify-message").textContent, /Not verified yet.*spam or junk/);
  assert.match(document.querySelector("#verify-spam-note").textContent, /spam or junk/);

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

const invitation = { id: "owner-9", owner: "owner@example.test" };
const click = async (document, label) => {
  [...document.querySelectorAll("#household-panel button")].find((button) => (button.getAttribute("aria-label") ?? button.textContent) === label).click();
  await tick();
};

test("inviting and removing people updates the household", async () => {
  const { window, document, backend } = await setUp();
  backend.setUser(verified);
  await tick();
  // Said before anyone is added, not only afterwards
  assert.match(document.querySelector("#household-invite").textContent, /We do not email them.*choose Join/);
  document.querySelector("#household-email").value = " Sam@Example.test ";
  document.querySelector("#household-email").dispatchEvent(new window.Event("input"));
  document.querySelector("#household-invite").dispatchEvent(new window.Event("submit", { cancelable: true }));
  await tick();
  assert.deepEqual(backend.household.members, ["sam@example.test"]);
  assert.match(document.querySelector("#household-message").textContent, /No email is sent/);
  assert.equal(document.querySelector("#household-email").value, "");

  await click(document, "Remove sam@example.test");
  assert.deepEqual(backend.household.members, []);
});

test("joining a household switches to its lists without copying your own into it", async () => {
  const { window, document, backend, server, watchers, list } = await setUp({ [ITEMS]: [milk] });
  window.confirm = () => true;
  backend.household.invitations = [invitation];
  backend.setUser(verified);
  await tick();
  assert.equal(document.querySelector(".tab-bar a").dataset.badge, "1");
  assert.equal(document.querySelector(".tab-bar a").getAttribute("aria-label"), "Account, 1 invitation");
  assert.equal(backend.watched.items, "user-1");

  await click(document, "Join owner@example.test's household");
  assert.equal(backend.watched.items, "owner-9");
  assert.deepEqual(list(ITEMS), []);
  assert.deepEqual([...server.keys()], ["user-1/items/a"]);

  watchers.items([eggs]);
  assert.deepEqual(list(ITEMS), [eggs]);

  await click(document, "Leave household");
  assert.equal(backend.watched.items, "user-1");
  assert.deepEqual(list(ITEMS), []);
});

test("a member who is removed goes back to their own lists", async () => {
  const { backend, watchers, list } = await setUp();
  backend.household = { joined: invitation, invitations: [invitation], members: [] };
  backend.setUser(verified);
  await tick();
  watchers.items([eggs]);
  assert.equal(backend.watched.items, "owner-9");

  backend.household = { joined: null, invitations: [], members: [] };
  backend.refused.items();
  await tick();
  assert.equal(backend.watched.items, "user-1");
  assert.deepEqual(list(ITEMS), []);
});

test("due charges wait for the server's copy of every list", async () => {
  const gym = { id: "g", name: "Gym", price: 30, store: "", every: 1, unit: "month", start: "2026-01-01", paidThrough: "" };
  const { backend, watchers, list } = await setUp({ "shopping-list-recurring": [gym], "shopping-list-owner": "x" });
  localStorage.setItem("shopping-list-owner", "user-1");
  backend.setUser(verified);
  await tick();
  assert.deepEqual(list(HISTORY), []);

  // Deleted on another device: nothing is charged and it does not come back
  watchers.items([]);
  watchers.history([]);
  watchers.recurring([]);
  await tick();
  assert.deepEqual(list(HISTORY), []);
  assert.deepEqual(list("shopping-list-recurring"), []);
});

test("the account page shows who is signed in and saves a display name", async () => {
  const { window, document, backend } = await setUp();
  backend.setUser({ ...verified, displayName: "Sam" });
  await tick();
  assert.equal(document.querySelector("#profile-email").textContent, "Signed in as a@example.test");
  assert.equal(document.querySelector("#profile-name").value, "Sam");
  assert.equal(localStorage.getItem("shopping-list-name"), "Sam");

  document.querySelector("#profile-name").value = " Alex ";
  document.querySelector("#profile-name-form").dispatchEvent(new window.Event("submit", { cancelable: true }));
  await tick();
  assert.deepEqual(backend.names, ["Alex"]);
  assert.equal(localStorage.getItem("shopping-list-name"), "Alex");

  backend.setUser(null);
  assert.equal(document.querySelector("#profile-panel").hidden, true);
  assert.equal(localStorage.getItem("shopping-list-name"), null);
  assert.equal(document.querySelector("#profile-name").value, "");
});

test("changing the password needs the current one and a matching new one", async () => {
  const { window, document, backend } = await setUp();
  backend.setUser(verified);
  await tick();
  const change = async (current, next, repeat) => {
    for (const [id, value] of Object.entries({ current, new: next, repeat })) {
      document.querySelector(`#password-${id}`).value = value;
    }
    document.querySelector("#password-form").dispatchEvent(new window.Event("submit", { cancelable: true }));
    await tick();
    return document.querySelector("#password-message").textContent;
  };

  assert.match(await change("test-password", "another-test-password", "different"), /do not match/);
  assert.match(await change("wrong", "another-test-password", "another-test-password"), /current password is not right/);
  assert.deepEqual(backend.passwords, []);
  assert.equal(await change("test-password", "another-test-password", "another-test-password"), "Password changed.");
  assert.deepEqual(backend.passwords, ["another-test-password"]);
});

const SETTINGS = "shopping-list-settings";
const choice = { id: "extensions", enabled: ["budget"] };

test("settings go to the person's own space, even in a household", async () => {
  const { backend, server, watchers, sync, list } = await setUp();
  backend.household = { joined: invitation, invitations: [invitation], members: [] };
  backend.setUser(verified);
  await tick();
  assert.equal(backend.watched.items, "owner-9");
  assert.equal(backend.watched.settings, "user-1");

  sync.recordChanges(SETTINGS, [], [choice]);
  sync.recordChanges(ITEMS, [], [milk]);
  await tick();
  assert.deepEqual([...server.keys()].sort(), ["owner-9/items/a", "user-1/settings/extensions"]);

  watchers.settings([{ id: "extensions", enabled: ["recipes"] }]);
  assert.deepEqual(list(SETTINGS), [{ id: "extensions", enabled: ["recipes"] }]);
});

test("what a person eats and their targets go to their own space, even in a household", async () => {
  const { backend, server, sync } = await setUp();
  backend.household = { joined: invitation, invitations: [invitation], members: [] };
  backend.setUser(verified);
  await tick();
  assert.equal(backend.watched.foodlog, "user-1");
  assert.equal(backend.watched.targets, "user-1");
  assert.equal(backend.watched.foods, "owner-9");

  sync.recordChanges("shopping-list-foodlog", [], [{ id: "e1", name: "Oats" }]);
  sync.recordChanges("shopping-list-targets", [], [{ id: "daily", protein: 100 }]);
  await tick();
  assert.deepEqual([...server.keys()].sort(), ["user-1/foodlog/e1", "user-1/targets/daily"]);
  sync.setSynced(false);
});

test("the rules do not let a household read what a person eats", () => {
  const rules = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");
  const shared = /list in \[([^\]]*)\]/.exec(rules)[1];
  for (const personal of ["foodlog", "targets", "settings"]) {
    assert.ok(!shared.includes(personal), personal);
  }
});

test("the first sign-in says what went up from this device, and only when there was something", async () => {
  const { document, backend } = await setUp({ [ITEMS]: [milk] });
  backend.setUser(verified);
  await tick();
  assert.match(document.querySelector(".toast").textContent, /Saved what was on this device to your account/);
  const empty = await setUp();
  empty.backend.setUser(verified);
  await tick();
  assert.equal(empty.document.querySelector(".toast"), null);
});

test("being taken off a household's list says why the lists changed", async () => {
  const { document, backend } = await setUp();
  backend.household = { joined: invitation, invitations: [invitation], members: [] };
  backend.setUser(verified);
  await tick();
  assert.equal(backend.watched.items, "owner-9");
  backend.household = { joined: null, invitations: [], members: [] };
  backend.setUser(verified);
  await tick();
  assert.match(document.querySelector(".toast")?.textContent ?? "", /no longer in that household/);
  assert.equal(backend.watched.items, "user-1");
});

test("settings chosen before the first sign-in go up to the account", async () => {
  const { backend, server } = await setUp({ [SETTINGS]: [choice] });
  backend.setUser(verified);
  await tick();
  assert.deepEqual([...server.keys()], ["user-1/settings/extensions"]);
});

test("joining or leaving a household keeps the person's own settings", async () => {
  const { window, document, backend, watchers, list } = await setUp();
  window.confirm = () => true;
  backend.household.invitations = [invitation];
  backend.setUser(verified);
  await tick();
  watchers.settings([choice]);
  watchers.items([milk]);

  await click(document, "Join owner@example.test's household");
  assert.deepEqual(list(ITEMS), []);
  assert.deepEqual(list(SETTINGS), [choice]);

  await click(document, "Leave household");
  assert.deepEqual(list(SETTINGS), [choice]);
});

test("another account on the same device does not get the first one's settings", async () => {
  const { backend, server, list } = await setUp({ [SETTINGS]: [choice] });
  localStorage.setItem("shopping-list-personal-owner", "someone-else");
  backend.setUser(verified);
  await tick();
  assert.equal(server.size, 0);
  assert.deepEqual(list(SETTINGS), []);
});

test("another member of the same household does not inherit the first one's settings", async () => {
  const { backend, server, list } = await setUp({ [SETTINGS]: [choice] });
  // Both belong to the household whose lists are already on the device
  localStorage.setItem("shopping-list-owner", "owner-9");
  localStorage.setItem("shopping-list-personal-owner", "someone-else");
  backend.household = { joined: invitation, invitations: [invitation], members: [] };
  backend.setUser(verified);
  await tick();
  assert.equal(server.size, 0);
  assert.deepEqual(list(SETTINGS), []);
});

test("forgetting the device's data takes the settings with it", async () => {
  const { window, sync, list } = await setUp({ [SETTINGS]: [choice] });
  window.localStorage.setItem("shopping-list-personal-owner", "user-1");
  sync.forgetLocalData();
  assert.deepEqual(list(SETTINGS), []);
  assert.equal(window.localStorage.getItem("shopping-list-personal-owner"), null);
});

test("everything counts as read only once every list, including the person's own, has arrived", async () => {
  const { backend, watchers, sync } = await setUp();
  backend.setUser(verified);
  await tick();
  assert.equal(sync.isSynced(), false);

  const names = Object.keys(watchers);
  assert.ok(names.includes("settings"));
  for (const name of names.filter((other) => other !== "settings")) {
    watchers[name]([]);
  }
  assert.equal(sync.isSynced(), false);
  watchers.settings([]);
  assert.equal(sync.isSynced(), true);
  sync.setSynced(false);
});

test("choosing a household starts the reading again", async () => {
  const { window, document, backend, watchers, sync } = await setUp();
  window.confirm = () => true;
  backend.household.invitations = [invitation];
  backend.setUser(verified);
  await tick();
  Object.values(watchers).forEach((deliver) => deliver([]));
  assert.equal(sync.isSynced(), true);

  await click(document, "Join owner@example.test's household");
  assert.equal(sync.isSynced(), false);
  sync.setSynced(false);
});

test("a pantry record gives up its nutrition only after the server has the food, and nothing is lost on the way", async () => {
  const pantry = [{ id: "item-oats", name: "Oats", quantity: 2, servingSize: "40 g", nutrition: { calories: 152 } }];
  const { backend, server, watchers, sync, list } = await setUp({ "shopping-list-pantry": pantry });
  localStorage.setItem("shopping-list-owner", "user-1");
  // The server refuses at first, as it would with no connection
  const write = backend.write;
  backend.write = async () => {
    throw new Error("offline");
  };
  backend.setUser(verified);
  await tick();
  const names = Object.keys(watchers);
  const deliver = (overrides = {}) => names.forEach((name) => watchers[name](overrides[name] ?? []));
  deliver({ pantry });
  await tick();
  assert.equal(list("shopping-list-foods")[0].nutrients.calories, 380);
  deliver({ pantry, foods: list("shopping-list-foods"), foodlinks: list("shopping-list-foodlinks") });
  await tick();
  assert.deepEqual(list("shopping-list-pantry")[0].nutrition, { calories: 152 }, "the food has not reached the server, so the record keeps its copy");

  // The connection comes back and the food goes up
  backend.write = write;
  window.dispatchEvent(new window.Event("online"));
  await tick();
  assert.ok(server.has("user-1/foods/pantry-item-oats"));
  deliver({ pantry, foods: list("shopping-list-foods"), foodlinks: list("shopping-list-foodlinks") });
  await tick();
  const [record] = list("shopping-list-pantry");
  assert.equal(record.nutrition, undefined);
  assert.equal(record.servingSize, undefined);
  assert.equal(record.quantity, 2);
  assert.equal(server.get("user-1/pantry/item-oats").nutrition, undefined, "and the server's copy follows");
  assert.equal(server.get("user-1/foods/pantry-item-oats").nutrients.calories, 380);
  sync.setSynced(false);
});

test("pantry details become foods once, after everything has been read", async () => {
  const pantry = [{ id: "item-oats", name: "Oats", servingSize: "40 g", nutrition: { calories: "152" } }];
  const { backend, watchers, sync, list } = await setUp({ "shopping-list-pantry": pantry });
  backend.setUser(verified);
  await tick();
  const names = Object.keys(watchers);
  for (const name of names.filter((other) => other !== "settings")) {
    watchers[name](name === "pantry" ? pantry : []);
  }
  assert.deepEqual(list("shopping-list-foods"), [], "nothing is made while a list is still unread");
  watchers.settings([]);
  assert.equal(list("shopping-list-foods").length, 1);
  assert.equal(list("shopping-list-foodlinks")[0].foodId, "pantry-item-oats");
  sync.setSynced(false);
});
