// Reading and saving the lists, and marking who added what
import { NAME_KEY, PRACTICE_KEY, SETTINGS_KEY } from "./keys.js";
import { firebaseConfig } from "../cloud/firebase-config.js";
import { recordChanges } from "../cloud/sync.js";

// While a walkthrough runs, the lists are a practice copy kept in this tab's sessionStorage, so what is typed for
// practice never mixes with real data, never syncs, and is gone when the walkthrough ends or the tab closes.
// Settings stay real: they say which features are on and which walkthroughs have been offered.
const PRACTICE_PREFIX = `${PRACTICE_KEY}:`;
const ALWAYS_REAL = new Set([SETTINGS_KEY]);

function session() {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}

export const isPracticing = () => (session()?.getItem(PRACTICE_KEY) ?? null) !== null;

function parse(text) {
  try {
    const saved = JSON.parse(text ?? "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

const practising = (key) => isPracticing() && !ALWAYS_REAL.has(key);

export function loadList(key) {
  return practising(key) ? parse(session().getItem(PRACTICE_PREFIX + key)) : parse(localStorage.getItem(key));
}

// The real list, even during a walkthrough, for deciding things about the account itself
export const loadSavedList = (key) => parse(localStorage.getItem(key));

export function saveList(key, list) {
  if (practising(key)) {
    session().setItem(PRACTICE_PREFIX + key, JSON.stringify(list));
    return;
  }
  if (firebaseConfig) {
    recordChanges(key, loadList(key), list);
  }
  localStorage.setItem(key, JSON.stringify(list));
}

// Starts practising with empty lists, apart from "seed", which holds lists to start from. "state" is the
// walkthrough's own progress, kept under the same key.
export function startPractice(state, seed = {}) {
  endPractice();
  const store = session();
  if (!store) {
    return false;
  }
  for (const [key, list] of Object.entries(seed)) {
    store.setItem(PRACTICE_PREFIX + key, JSON.stringify(list));
  }
  store.setItem(PRACTICE_KEY, JSON.stringify(state));
  return true;
}

export function practiceState() {
  try {
    return JSON.parse(session()?.getItem(PRACTICE_KEY) ?? "null");
  } catch {
    return null;
  }
}

export function setPracticeState(state) {
  session()?.setItem(PRACTICE_KEY, JSON.stringify(state));
}

// Throws the practice copy away
export function endPractice() {
  const store = session();
  if (!store) {
    return;
  }
  for (let index = store.length - 1; index >= 0; index -= 1) {
    const key = store.key(index);
    if (key === PRACTICE_KEY || key?.startsWith(PRACTICE_PREFIX)) {
      store.removeItem(key);
    }
  }
}

export const currentName = () => localStorage.getItem(NAME_KEY) ?? "";

// Marks something as added by whoever is signed in, if they have a display name
export function signed(entry) {
  const name = currentName();
  return name ? { ...entry, addedBy: name } : entry;
}
