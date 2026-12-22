// Which extensions are on. The choice is saved as one entry, "extensions", in the person's own
// settings list; with no entry, the account is shown what it already uses.
import { EXTENSIONS, IDS, inferFromData, withRequirements, titleOf } from "./registry.js";

export const CHOICE_ID = "extensions";

// The ids saved by the person, or null if they have never chosen
export function chosenIds(settings) {
  const entry = settings.find((record) => record.id === CHOICE_ID);
  return Array.isArray(entry?.enabled) ? entry.enabled : null;
}

// The set of enabled extension ids. "data" holds the lists used to guess for an account that has not chosen.
export function enabledExtensions(settings, data) {
  const chosen = chosenIds(settings);
  return chosen ? withRequirements(chosen) : inferFromData(data);
}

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
