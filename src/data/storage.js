// Reading and saving the lists, and marking who added what
import { NAME_KEY } from "./keys.js";
import { firebaseConfig } from "../cloud/firebase-config.js";
import { recordChanges } from "../cloud/sync.js";
import { isPractice, loadPractice, savePractice } from "./practice.js";

// What is really saved, even during a tutorial
export function loadSaved(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export const loadList = (key) => (isPractice(key) ? loadPractice(key) : loadSaved(key));

export function saveList(key, list) {
  if (isPractice(key)) {
    savePractice(key, list);
    return;
  }
  if (firebaseConfig) {
    recordChanges(key, loadSaved(key), list);
  }
  localStorage.setItem(key, JSON.stringify(list));
}

export const currentName = () => localStorage.getItem(NAME_KEY) ?? "";

// Marks something as added by whoever is signed in, if they have a display name
export function signed(entry) {
  const name = currentName();
  return name ? { ...entry, addedBy: name } : entry;
}
