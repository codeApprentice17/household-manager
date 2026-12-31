// Practice data for the tutorials. While a tutorial runs, the lists are kept here in memory and nowhere else: nothing is
// read from or written to what is saved, so nothing can reach an account or a household. Leaving the page ends it.
import { SETTINGS_KEY, TUTORIALS_KEY } from "./keys.js";

// About the person and not about what they have, so these stay real
const REAL = new Set([SETTINGS_KEY, TUTORIALS_KEY]);

let lists = null;

export const isPractising = () => lists !== null;
export const isPractice = (key) => lists !== null && !REAL.has(key);
export const beginPractice = (start) => {
  lists = structuredClone(start);
};
export const endPractice = () => {
  lists = null;
};
// Copies, as reading from what is saved gives
export const loadPractice = (key) => structuredClone(lists[key] ?? []);
export const savePractice = (key, list) => {
  lists[key] = structuredClone(list);
};
