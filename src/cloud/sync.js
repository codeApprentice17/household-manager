// Keeps the saved lists in step with the cloud. localStorage stays the working copy the pages read,
// and every change also waits in an outbox until the server has confirmed it.
const OUTBOX_KEY = "shopping-list-outbox";
export const OWNER_KEY = "shopping-list-owner";
// The display name of whoever is signed in on this device
export const NAME_KEY = "shopping-list-name";
// Storage key of each list, and the name of its collection in the cloud
export const LISTS = { "shopping-list-items": "items", "shopping-list-history": "history", "shopping-list-recurring": "recurring", "shopping-list-pantry": "pantry", "shopping-list-recipes": "recipes", "shopping-list-budgets": "budgets" };

// Set by cloud.js to send changes as soon as they are made
let notify = () => {};

function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

export function pendingChanges() {
  return Object.entries(read(OUTBOX_KEY, {}));
}

// Notes what differs between two versions of a list. A null entry means "delete it".
export function recordChanges(key, before, after) {
  const name = LISTS[key];
  const outbox = read(OUTBOX_KEY, {});
  const old = new Map(before.map((entry) => [entry.id, JSON.stringify(entry)]));
  for (const entry of after) {
    if (old.get(entry.id) !== JSON.stringify(entry)) {
      outbox[`${name}/${entry.id}`] = entry;
    }
    old.delete(entry.id);
  }
  for (const id of old.keys()) {
    outbox[`${name}/${id}`] = null;
  }
  localStorage.setItem(OUTBOX_KEY, JSON.stringify(outbox));
  notify();
}

export function onChange(listener) {
  notify = listener;
}

// Forgets a change once the server has it, unless it was changed again in the meantime
export function confirmChange(path, entry) {
  const outbox = read(OUTBOX_KEY, {});
  if (JSON.stringify(outbox[path]) === JSON.stringify(entry)) {
    delete outbox[path];
    localStorage.setItem(OUTBOX_KEY, JSON.stringify(outbox));
  }
}

// Replaces a list with the server's copy, keeping changes the server has not confirmed yet
export function applyRemote(key, entries) {
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  for (const [path, entry] of pendingChanges()) {
    const [name, id] = path.split("/");
    if (name !== LISTS[key]) {
      continue;
    }
    if (entry) {
      byId.set(id, entry);
    } else {
      byId.delete(id);
    }
  }
  // The history is kept newest first
  const list = [...byId.values()].sort((a, b) => String(b.purchasedAt).localeCompare(String(a.purchasedAt)));
  localStorage.setItem(key, JSON.stringify(list));
}

export function forgetLocalData() {
  for (const key of [...Object.keys(LISTS), OUTBOX_KEY, OWNER_KEY]) {
    localStorage.removeItem(key);
  }
}

// What was on the device before the first sign-in goes up to the account
export function claimDevice(userId) {
  const owner = localStorage.getItem(OWNER_KEY);
  if (owner === userId) {
    return;
  }
  if (owner) {
    forgetLocalData();
  } else {
    for (const key of Object.keys(LISTS)) {
      recordChanges(key, [], read(key, []));
    }
  }
  localStorage.setItem(OWNER_KEY, userId);
}
