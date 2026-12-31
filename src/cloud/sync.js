// Keeps the saved lists in step with the cloud. localStorage stays the working copy the pages read,
// and every change also waits in an outbox until the server has confirmed it.
import {
  STORAGE_KEY, HISTORY_KEY, RECURRING_KEY, PANTRY_KEY, RECIPES_KEY, BUDGETS_KEY, INCOME_KEY, MEALPLAN_KEY, FOODS_KEY, FOODLINKS_KEY, SETTINGS_KEY, FOODLOG_KEY, TARGETS_KEY, TUTORIALS_KEY,
  OUTBOX_KEY, OWNER_KEY, PERSONAL_OWNER_KEY
} from "../data/keys.js";
import { firebaseConfig } from "./firebase-config.js";

// Each synced list, and the name of its collection in the cloud
export const LISTS = {
  [STORAGE_KEY]: "items",
  [HISTORY_KEY]: "history",
  [RECURRING_KEY]: "recurring",
  [PANTRY_KEY]: "pantry",
  [RECIPES_KEY]: "recipes",
  [BUDGETS_KEY]: "budgets",
  [INCOME_KEY]: "income",
  [MEALPLAN_KEY]: "mealplan",
  [FOODS_KEY]: "foods",
  [FOODLINKS_KEY]: "foodlinks"
};

// Lists that are the signed-in person's own. A household member's device sends the lists above to the
// household's space, and these to their own.
export const PERSONAL_LISTS = {
  [SETTINGS_KEY]: "settings",
  [FOODLOG_KEY]: "foodlog",
  [TARGETS_KEY]: "targets",
  [TUTORIALS_KEY]: "tutorials"
};

const NAMES = { ...LISTS, ...PERSONAL_LISTS };
const PERSONAL_NAMES = new Set(Object.values(PERSONAL_LISTS));

// Whether a collection is the person's own, from the name in an outbox path such as "settings/extensions"
export const isPersonal = (name) => PERSONAL_NAMES.has(name);

// Whether every list has been read from the cloud since signing in. Without a cloud there is nothing to wait for.
let synced = false;
export const isSynced = () => !firebaseConfig || synced;
export const setSynced = (value) => {
  synced = value;
};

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
  const name = NAMES[key];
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
    if (name !== NAMES[key]) {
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

// Everything: on signing out
export function forgetLocalData() {
  for (const key of [...Object.keys(LISTS), ...Object.keys(PERSONAL_LISTS), OUTBOX_KEY, OWNER_KEY, PERSONAL_OWNER_KEY]) {
    localStorage.removeItem(key);
  }
}

// Drops the waiting changes of either kind of list, keeping the other kind's
function dropPending(personal) {
  const outbox = read(OUTBOX_KEY, {});
  for (const path of Object.keys(outbox)) {
    if (isPersonal(path.split("/")[0]) === personal) {
      delete outbox[path];
    }
  }
  localStorage.setItem(OUTBOX_KEY, JSON.stringify(outbox));
}

// What was on the device before the first sign-in goes up to the account. Returns whether anything did.
export function claimDevice(userId) {
  const owner = localStorage.getItem(OWNER_KEY);
  let uploaded = false;
  if (owner === userId) {
    return uploaded;
  }
  if (owner) {
    // Another space's lists go. The person's own settings stay: claimPersonal decides about those.
    Object.keys(LISTS).forEach((key) => localStorage.removeItem(key));
    dropPending(false);
    localStorage.removeItem(OWNER_KEY);
  } else {
    for (const key of Object.keys(LISTS)) {
      const saved = read(key, []);
      uploaded ||= saved.length > 0;
      recordChanges(key, [], saved);
    }
  }
  localStorage.setItem(OWNER_KEY, userId);
  return uploaded;
}

// The same for the person's own lists, which follow the account and not the household
export function claimPersonal(uid) {
  const owner = localStorage.getItem(PERSONAL_OWNER_KEY);
  if (owner === uid) {
    return;
  }
  if (owner) {
    Object.keys(PERSONAL_LISTS).forEach((key) => localStorage.removeItem(key));
    dropPending(true);
  } else {
    for (const key of Object.keys(PERSONAL_LISTS)) {
      recordChanges(key, [], read(key, []));
    }
  }
  localStorage.setItem(PERSONAL_OWNER_KEY, uid);
}
