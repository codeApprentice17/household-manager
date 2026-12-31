// The question a new account is asked once: what it wants to use the app for. It sets the starting features,
// and everything stays changeable under Features on the Account page.
import { GOALS, featuresForGoals } from "../extensions/goals.js";
import { EXTENSIONS, withRequirements } from "../extensions/registry.js";
import { withChoice, STARTING_SET } from "../extensions/enabled.js";
import { withOffers } from "../extensions/tutorials.js";
import { isSynced } from "../cloud/sync.js";
import { loadList, saveList } from "../data/storage.js";
import { SETTINGS_KEY } from "../data/keys.js";
import { element } from "./dom.js";

// The question is found on the page itself, so that it is always the one on this page
const current = () => document.querySelector("#first-run");

// What gets covered while the question is open
const behind = () => [document.querySelector("main"), document.querySelector("nav.tab-bar")].filter(Boolean);

function save(enabled) {
  // Each feature starting now offers its walkthrough the first time it is opened
  saveList(SETTINGS_KEY, withOffers(withChoice(loadList(SETTINGS_KEY), enabled), [...enabled], true));
  // The toolbar and the page redraw on this event, which also closes the question
  window.dispatchEvent(new window.Event("storage"));
}

// "ticked" is what was picked before, when someone comes back to change it
function showGoals(ticked = []) {
  const boxes = GOALS.map((goal) => {
    const box = element("input", { type: "checkbox", id: `goal-${goal.id}`, value: goal.id, checked: ticked.includes(goal.id) });
    return { goal, box, label: element("label", { htmlFor: box.id }, box, ` ${goal.label}`) };
  });
  const form = element(
    "form",
    { id: "first-run-goals" },
    element("h1", { id: "first-run-title" }, "What do you want to use this for?"),
    element("p", { className: "hint" }, "Pick any that fit. You can change this at any time under Account."),
    element("fieldset", {}, element("legend", { className: "visually-hidden" }, "What you want to use the app for"), ...boxes.map(({ label }) => label)),
    element("div", { className: "first-run-buttons" },
      element("button", { type: "submit" }, "Continue"),
      element("button", { id: "first-run-skip", type: "button", className: "link-button" }, "Skip for now"))
  );
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const picked = boxes.filter(({ box }) => box.checked).map(({ goal }) => goal.id);
    showSwitches(featuresForGoals(picked), picked);
  });
  form.querySelector("#first-run-skip").addEventListener("click", () => save(withRequirements(STARTING_SET)));
  return form;
}

// What the answers come to, as switches that can still be adjusted
function showSwitches(chosen, picked) {
  const boxes = EXTENSIONS.map(({ id, title, about }) => {
    const box = element("input", { type: "checkbox", id: `first-run-${id}`, value: id, checked: chosen.has(id) });
    return { id, box, item: element("li", {}, element("label", { htmlFor: box.id }, box, ` ${title}`), element("small", {}, about)) };
  });
  const form = element(
    "form",
    { id: "first-run-features" },
    element("h1", { id: "first-run-title" }, "Here is what we will set up"),
    element("p", { className: "hint" }, "Change anything you like. Turning one off only hides it, and you can turn it on again under Account."),
    element("ul", { className: "features-list" }, ...boxes.map(({ item }) => item)),
    element("div", { className: "first-run-buttons" },
      element("button", { type: "submit" }, "Done"),
      element("button", { id: "first-run-back", type: "button", className: "link-button" }, "Back"))
  );
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    save(withRequirements(boxes.filter(({ box }) => box.checked).map(({ id }) => id)));
  });
  form.querySelector("#first-run-back").addEventListener("click", () => show(showGoals(picked)));
  show(form);
}

function show(form) {
  current().replaceChildren(form);
  current().querySelector("input, button")?.focus();
}

function open() {
  const overlay = element("section", { id: "first-run", className: "first-run" });
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-labelledby", "first-run-title");
  for (const part of behind()) {
    part.setAttribute("inert", "");
  }
  document.body.append(overlay);
  show(showGoals());
}

function close() {
  current().remove();
  for (const part of behind()) {
    part.removeAttribute("inert");
  }
}

// Called whenever the page redraws. The question shows only for an account that is new, once everything has
// been read from the cloud: a person returning on a new device already has a saved choice by then.
export function updateFirstRun({ newAccount }) {
  const ask = newAccount && isSynced() && !document.body.classList.contains("signed-out");
  if (ask && !current()) {
    open();
  } else if (!ask && current()) {
    close();
  }
}
