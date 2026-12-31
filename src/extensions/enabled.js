// Which extensions are on. The choice is saved as one entry, "extensions", in the person's own
// settings list; with no entry, the account is shown what it already uses.
import { EXTENSIONS, IDS, inferFromData, hasAnyData, withRequirements, titleOf } from "./registry.js";

export const CHOICE_ID = "extensions";

// The ids saved by the person, or null if they have never chosen
export function chosenIds(settings) {
  const entry = settings.find((record) => record.id === CHOICE_ID);
  return Array.isArray(entry?.enabled) ? entry.enabled : null;
}

// What a new account that has not been asked yet, or skipped the question, sees
export const STARTING_SET = ["list"];

// The set of enabled feature ids. "data" holds the lists used to guess for an account that has not chosen:
// an account with data keeps what it uses, and a new one starts with the shopping list.
export function enabledExtensions(settings, data) {
  const chosen = chosenIds(settings);
  if (chosen) {
    return withRequirements(chosen);
  }
  const inferred = inferFromData(data);
  return inferred.size > 0 ? inferred : withRequirements(STARTING_SET);
}

// A new account: nothing chosen, nothing saved. This is the one that gets the first-run question.
export const isNewAccount = (settings, data) => chosenIds(settings) === null && !hasAnyData(data);

// Turns one extension on or off. Turning one on also turns on what it needs, and turning one off also
// turns off what needs it; "also" names those, so that the page can say so.
export function withExtension(enabled, id, on) {
  const next = new Set(enabled);
  if (on) {
    withRequirements([id]).forEach((needed) => next.add(needed));
  } else {
    next.delete(id);
    // What needs it, however indirectly
    let again = true;
    while (again) {
      again = false;
      for (const extension of EXTENSIONS) {
        if (next.has(extension.id) && extension.requires.some((needed) => !next.has(needed))) {
          next.delete(extension.id);
          again = true;
        }
      }
    }
  }
  const also = IDS.filter((other) => other !== id && next.has(other) !== enabled.has(other));
  return { enabled: next, also };
}

// The entry to save for a set of enabled ids
export const choiceEntry = (enabled) => ({ id: CHOICE_ID, enabled: IDS.filter((id) => enabled.has(id)) });

// The settings with the choice replaced and everything else in them kept
export const withChoice = (settings, enabled) => [...settings.filter((record) => record.id !== CHOICE_ID), choiceEntry(enabled)];

// "Meal plan needs Recipes, so Recipes is on too."
export function explain(id, on, also) {
  if (also.length === 0) {
    return "";
  }
  const names = also.map(titleOf).join(" and ");
  return on
    ? `${titleOf(id)} needs ${names}, so ${also.length === 1 ? "that is" : "those are"} on too.`
    : `${names} ${also.length === 1 ? "needs" : "need"} ${titleOf(id)}, so ${also.length === 1 ? "it is" : "they are"} off too.`;
}
