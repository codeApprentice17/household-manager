// The Features panel on the Account page: one switch for each extension
import { EXTENSIONS } from "../extensions/registry.js";
import { enabledExtensions, withExtension, choiceEntry, explain } from "../extensions/enabled.js";
import { loadList, saveList } from "../data/storage.js";
import { HISTORY_KEY, INCOME_KEY, BUDGETS_KEY, RECIPES_KEY, MEALPLAN_KEY, SETTINGS_KEY } from "../data/keys.js";
import { element } from "../ui/dom.js";

const current = () =>
  enabledExtensions(loadList(SETTINGS_KEY), {
    history: loadList(HISTORY_KEY),
    income: loadList(INCOME_KEY),
    budgets: loadList(BUDGETS_KEY),
    recipes: loadList(RECIPES_KEY),
    mealplan: loadList(MEALPLAN_KEY)
  });

const message = element("p", { id: "features-message" });
message.setAttribute("role", "status");
const list = element("ul", { id: "features-list", className: "features-list" });

// Built once, so that a switch keeps the keyboard focus while it is being used
const boxes = new Map();
list.append(...EXTENSIONS.map(({ id, title, about }) => {
  const box = element("input", { type: "checkbox", id: `feature-${id}` });
  boxes.set(id, box);
  box.addEventListener("change", () => {
    const result = withExtension(current(), id, box.checked);
    saveList(SETTINGS_KEY, [choiceEntry(result.enabled)]);
    message.textContent = explain(id, box.checked, result.also);
    // The toolbar and the page redraw on this event, and so do the switches
    window.dispatchEvent(new window.Event("storage"));
  });
  return element("li", {}, element("label", { htmlFor: box.id }, box, ` ${title}`), element("small", {}, about));
}));

function show() {
  const enabled = current();
  for (const [id, box] of boxes) {
    box.checked = enabled.has(id);
  }
}

const panel = element(
  "section",
  { id: "features-panel" },
  element("h2", {}, "Features"),
  element("p", { className: "hint" }, "Turn on what you use. Turning one off only hides it: nothing is deleted, and it all comes back when you turn it on again."),
  list,
  message
);

show();
window.addEventListener("storage", show);
document.querySelector("#account").append(panel);
