// The Features panel on the Account page: one switch for each feature, and what carried over when one is turned on
import { EXTENSIONS, missingSuggestions, titleOf } from "../extensions/registry.js";
import { withExtension, withChoice, explain } from "../extensions/enabled.js";
import { withOffers } from "../extensions/tutorials.js";
import { currentExtensions as current } from "../extensions/current.js";
import { summaryFor } from "../extensions/summaries.js";
import { removeItems } from "../data/pantry.js";
import { loadList, saveList } from "../data/storage.js";
import { SETTINGS_KEY, HISTORY_KEY, PANTRY_KEY } from "../data/keys.js";
import { element } from "../ui/dom.js";

const message = element("p", { id: "features-message" });
message.setAttribute("role", "status");
const summary = element("div", { id: "features-summary" });
summary.setAttribute("role", "status");
const list = element("ul", { id: "features-list", className: "features-list" });

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

// A short note on what there already is for a feature just turned on, with a way to act on it
function describe(found) {
  if (found.id === "budget") {
    const text = element("p", {}, `You have ${plural(found.purchases, "purchase")} so far. `,
      found.unpriced === 0
        ? "Every one has a price, so all of them are counted."
        : `${found.priced} ${found.priced === 1 ? "has" : "have"} a price. The other ${found.unpriced} ${found.unpriced === 1 ? "adds" : "add"} nothing to your spending until ${found.unpriced === 1 ? "it gets" : "they get"} one. `);
    if (found.unpriced > 0) {
      text.append(element("a", { href: "history.html?filter=no-price" }, "Add the missing prices"), ".");
    }
    return text;
  }
  // The pantry is worked out from everything bought, so a long history shows a lot as still at home
  const text = element("p", {}, `${plural(found.inStock, "item")} show${found.inStock === 1 ? "s" : ""} as at home, worked out from what you have bought. `);
  const start = element("button", { type: "button", id: "pantry-start-today" }, "Start from today");
  start.addEventListener("click", () => {
    saveList(PANTRY_KEY, removeItems(loadList(PANTRY_KEY), found.items));
    text.replaceChildren("The pantry is empty now. Things come back when you buy them again.");
  });
  text.append(start, " or ", element("a", { href: "pantry.html" }, "go through it"), ".");
  return text;
}

// Built once, so that a switch keeps the keyboard focus while it is being used
const boxes = new Map();
const hints = new Map();
list.append(...EXTENSIONS.map(({ id, title, about }) => {
  const box = element("input", { type: "checkbox", id: `feature-${id}` });
  const hint = element("small", { id: `feature-${id}-hint`, className: "feature-hint" });
  boxes.set(id, box);
  hints.set(id, hint);
  box.addEventListener("change", () => {
    const result = withExtension(current(), id, box.checked);
    const settings = withChoice(loadList(SETTINGS_KEY), result.enabled);
    // A feature turned on is new to this person, so its walkthrough is offered the first time it is opened
    const turnedOn = box.checked ? [id, ...result.also.filter((other) => result.enabled.has(other))] : [];
    saveList(SETTINGS_KEY, turnedOn.length ? withOffers(settings, turnedOn, true) : settings);
    message.textContent = explain(id, box.checked, result.also);
    summary.replaceChildren();
    if (box.checked) {
      const data = { history: loadList(HISTORY_KEY), records: loadList(PANTRY_KEY) };
      for (const turnedOn of [id, ...result.also]) {
        const found = summaryFor(turnedOn, data);
        if (found) {
          summary.append(describe(found));
        }
      }
    }
    // The toolbar and the page redraw on this event, and so do the switches
    window.dispatchEvent(new window.Event("storage"));
  });
  return element("li", {}, element("label", { htmlFor: box.id }, box, ` ${title}`), element("small", {}, about), hint);
}));

function show() {
  const enabled = current();
  for (const [id, box] of boxes) {
    box.checked = enabled.has(id);
    const missing = enabled.has(id) ? missingSuggestions(id, enabled) : [];
    hints.get(id).textContent = missing.length > 0 ? `Works best with ${missing.map(titleOf).join(" and ")}.` : "";
  }
}

const panel = element(
  "section",
  { id: "features-panel" },
  element("h2", {}, "Features"),
  element("p", { className: "hint" }, "Turn on what you use. Turning one off only hides it: nothing is deleted, and it all comes back when you turn it on again."),
  list,
  message,
  summary
);

show();
window.addEventListener("storage", show);
document.querySelector("#account").append(panel);
