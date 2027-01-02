// The store box: anything can be typed, and the stores already used are suggested
import { HISTORY_KEY, STORAGE_KEY, RECURRING_KEY } from "../data/keys.js";
import { knownStores, matchStore } from "../data/shopping-list.js";
import { loadList } from "../data/storage.js";
import { attachAutocomplete } from "./autocomplete.js";
import { element } from "./dom.js";

// "except" is the entry being edited, so that its own spelling can be corrected
const usedStores = (except) =>
  knownStores([HISTORY_KEY, STORAGE_KEY, RECURRING_KEY].flatMap((key) => loadList(key)).filter((entry) => entry.id !== except));

// What to save for what was typed
export const storeToSave = (typed, except) => matchStore(typed, usedStores(except));

// The suggestions go after the input's own wrapper; "list" is an empty element with an id
export function wireStoreField(input, list) {
  attachAutocomplete(input, list, {
    suggest: (typed) =>
      usedStores()
        .filter((store) => store.toLowerCase().includes(typed) && store.toLowerCase() !== typed)
        .map((store) => [store, store]),
    choose: (store) => {
      input.value = store;
      input.dispatchEvent(new input.ownerDocument.defaultView.Event("change", { bubbles: true }));
    },
    reopen: () => true,
    whenEmpty: true
  });
}

// A labelled store box with its suggestions, for a form built in script
export function createStoreField(id) {
  const input = element("input", { id, name: "store", type: "text", autocomplete: "off" });
  const list = element("ul", { id: `${id}-suggestions`, className: "suggestions", hidden: true });
  list.setAttribute("role", "listbox");
  list.setAttribute("aria-label", "Stores used before");
  const wrapper = element("div", { className: "step store-step" },
    element("label", { htmlFor: id }, "Store"),
    element("div", { className: "suggest-field" }, input, list));
  wireStoreField(input, list);
  return { input, wrapper };
}
