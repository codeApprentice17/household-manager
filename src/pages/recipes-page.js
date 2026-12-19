import { HISTORY_KEY, STORAGE_KEY, loadList, saveList, createButton, createInput, saveFile, signed, currentName } from "../ui/common.js";
import { recipesToText } from "../data/export.js";
import { encodeRecipe, decodeRecipe } from "../data/share.js";
import { factsPanel, nutritionInputs } from "../ui/facts-panel.js";
import { PANTRY_KEY, pantryItems } from "../data/pantry.js";
import { itemsToBuy } from "../data/shopping-list.js";
import {
  RECIPES_KEY, UNITS, createRecipe, webAddress, summary, toLines, parseIngredient, formatIngredient, checkPantry, shoppingName,
  nutritionLines
} from "../data/recipes.js";

const overview = document.querySelector("#recipe-overview");
const list = document.querySelector("#recipe-list");
const emptyMessage = document.querySelector("#recipe-empty-message");
const search = document.querySelector("#recipe-search");
const noMatch = document.querySelector("#recipe-no-match");
const exportButton = document.querySelector("#export-recipes");
const view = document.querySelector("#recipe-view");
const form = document.querySelector("#recipe-form");
const fields = Object.fromEntries(
  ["name", "servings", "prep", "cook", "steps", "source", "notes"].map((name) => [name, document.querySelector(`#recipe-${name}`)])
);
const timeUnits = {
  prep: document.querySelector("#recipe-prep-unit"),
  cook: document.querySelector("#recipe-cook-unit")
};
const ingredientRows = document.querySelector("#recipe-ingredient-rows");
const paste = document.querySelector("#recipe-paste");
const pasteText = document.querySelector("#recipe-paste-text");
const nutritionSection = document.querySelector("#recipe-nutrition");
const nutritionFields = nutritionInputs(document.querySelector("#recipe-nutrition-fields"));
const submitButton = form.querySelector("button[type='submit']");
const message = document.querySelector("#recipe-message");

let openId = null;
let editingId = null;
// Ingredients and steps ticked off while cooking; not saved
const ticked = new Set();
// What the last "add to the shopping list" did, shown on the recipe it was done from
let added = null;
// The link made for the recipe being looked at
let shared = null;

function element(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) {
    node.className = className;
  }
  return node;
}

// Used-up items are not in the house
const stockedNames = () =>
  pantryItems(loadList(HISTORY_KEY), loadList(PANTRY_KEY))
    .filter((item) => item.quantity > 0)
    .map((item) => item.name);

function verdict(checks) {
  const missing = checks.filter((check) => !check.found);
  return missing.length === 0
    ? { ready: true, short: "Can make", long: "You can make this: every ingredient is in your pantry." }
    : {
        ready: false,
        short: `Missing ${missing.length}`,
        long: `Missing ${missing.length} of ${checks.length} from your pantry: ${missing.map((check) => check.name).join(", ")}.`
      };
}

function addToList(recipe, names) {
  const list = loadList(STORAGE_KEY);
  const items = itemsToBuy(names.map(shoppingName), list, loadList(HISTORY_KEY));
  saveList(STORAGE_KEY, [...list, ...items.map(signed)]);
  added = { id: recipe.id, text: `Added to your shopping list: ${items.map((item) => item.name).join(", ")}.` };
  render();
}

function shoppingParts(recipe, missing) {
  const parts = [];
  if (itemsToBuy(missing.map(shoppingName), loadList(STORAGE_KEY), []).length > 0) {
    parts.push(createButton("Add missing to shopping list", "Add missing to shopping list", () => addToList(recipe, missing)));
    parts[0].classList.add("add-missing");
  }
  const note = added?.id === recipe.id ? added.text : parts.length === 0 ? "The missing ingredients are on your shopping list." : "";
  const status = element("p", note, "recipe-added");
  status.setAttribute("role", "status");
  parts.push(status);
  return parts;
}

// What is known about items by name: a barcode, or amounts typed into the pantry. Newest purchase first.
function itemsWithFacts() {
  const bought = loadList(HISTORY_KEY).sort((a, b) => String(b.purchasedAt).localeCompare(String(a.purchasedAt)));
  const known = new Map();
  // The pantry comes first: it has what was scanned or typed there, under the name the user gave the item
  const stored = pantryItems(loadList(HISTORY_KEY), loadList(PANTRY_KEY));
  for (const item of [...stored, ...bought, ...loadList(STORAGE_KEY)]) {
    if ((item.barcode || item.nutrition) && !known.has(item.name)) {
      known.set(item.name, item);
    }
  }
  return known;
}

// Ingredients whose facts are showing
const shownFacts = new Set();

// A button that shows and hides the facts, without redrawing the recipe
function factsToggle(key, name, item) {
  let panel = shownFacts.has(key) ? factsPanel(name, item) : null;
  const button = createButton("Nutrition", `Nutrition facts for ${name}`, () => {
    if (panel) {
      panel.remove();
      panel = null;
      shownFacts.delete(key);
    } else {
      panel = factsPanel(name, item);
      button.after(panel);
      shownFacts.add(key);
    }
    button.setAttribute("aria-expanded", String(Boolean(panel)));
  });
  button.className = "facts-button";
  button.setAttribute("aria-expanded", String(Boolean(panel)));
  return panel ? [button, panel] : [button];
}

function tickList(tag, recipe, kind, checks) {
  const known = kind === "ingredients" ? itemsWithFacts() : null;
  // The same name matching as the pantry check uses
  const matches = known ? checkPantry(recipe.ingredients, [...known.keys()]) : [];
  const items = document.createElement(tag);
  items.className = `recipe-${kind}`;
  recipe[kind].forEach((entry, index) => {
    const text = kind === "ingredients" ? formatIngredient(entry) : entry;
    const key = `${recipe.id}\n${kind}\n${text}`;
    const box = createInput("checkbox", { checked: ticked.has(key) });
    box.addEventListener("change", () => (box.checked ? ticked.add(key) : ticked.delete(key)));
    const label = document.createElement("label");
    label.append(box, element("span", text));
    const item = document.createElement("li");
    item.append(label);
    const check = checks?.[index];
    if (check) {
      const note = check.found
        ? check.found.toLowerCase() === check.name.toLowerCase() ? "In pantry" : `In pantry: ${check.found}`
        : "Not in pantry";
      item.append(element("small", note, check.found ? "in-pantry" : "not-in-pantry"));
    }
    const match = matches[index];
    if (match?.found) {
      item.append(...factsToggle(`${recipe.id}\n${match.name}`, match.name, known.get(match.found)));
    }
    items.append(item);
  });
  return items;
}

async function share(recipe) {
  const link = new URL(`shared.html#${await encodeRecipe(recipe)}`, window.location.href).href;
  let note = "Copy this link and send it. Anyone who has it can read the recipe.";
  try {
    if (window.matchMedia?.("(pointer: coarse)").matches && navigator.share) {
      await navigator.share({ title: recipe.name, url: link });
    } else {
      await navigator.clipboard.writeText(link);
      note = "Link copied. Anyone who has it can read the recipe.";
    }
  } catch {
    // The share sheet was closed, or copying is not allowed; the link is shown either way
  }
  shared = { id: recipe.id, link, note };
  render();
}

function shareParts(recipe) {
  const parts = [createButton("Share", `Share ${recipe.name}`, () => share(recipe))];
  parts[0].classList.add("share-recipe");
  if (shared?.id === recipe.id) {
    const field = createInput("text", { value: shared.link, readOnly: true });
    field.setAttribute("aria-label", "Link to this recipe");
    field.addEventListener("focus", () => field.select());
    const note = element("p", shared.note, "recipe-added");
    note.setAttribute("role", "status");
    parts.push(field, note);
  }
  return parts;
}

function recipeParts(recipe, names) {
  const parts = [
    createButton("‹ All recipes", "All recipes", () => show(null)),
    element("h2", recipe.name)
  ];
  if (summary(recipe)) {
    parts.push(element("p", summary(recipe), "recipe-summary"));
  }
  const checks = checkPantry(recipe.ingredients ?? [], names);
  if (checks.length > 0) {
    const { ready, long } = verdict(checks);
    parts.push(element("p", long, `pantry-check ${ready ? "in-pantry" : "not-in-pantry"}`));
    if (!ready) {
      parts.push(...shoppingParts(recipe, checks.filter((check) => !check.found).map((check) => check.name)));
    }
  }
  for (const [kind, heading, tag] of [["ingredients", "Ingredients", "ul"], ["steps", "Steps", "ol"]]) {
    if (recipe[kind]?.length) {
      parts.push(element("h3", heading), tickList(tag, recipe, kind, kind === "ingredients" ? checks : null));
    }
  }
  if (recipe.nutrition) {
    const facts = element("ul", "", "recipe-facts");
    facts.append(...nutritionLines(recipe.nutrition).map(([name, amount]) => element("li", `${name}: ${amount}`)));
    parts.push(element("h3", "Nutrition per serving"), facts);
  }
  if (recipe.notes) {
    parts.push(element("h3", "Notes"), element("p", recipe.notes, "recipe-notes"));
  }
  if (recipe.source) {
    const source = element("p", "Source: ", "recipe-source");
    const address = webAddress(recipe.source);
    if (address) {
      const link = element("a", address);
      Object.assign(link, { href: address, target: "_blank", rel: "noopener noreferrer" });
      source.append(link);
    } else {
      source.append(recipe.source);
    }
    parts.push(source);
  }
  parts.push(...shareParts(recipe));
  const edit = createButton("Edit", `Edit ${recipe.name}`, () => openForm(recipe));
  const remove = createButton("Delete", `Delete ${recipe.name}`, () => {
    if (window.confirm(`Delete the recipe "${recipe.name}"?`)) {
      saveList(RECIPES_KEY, loadList(RECIPES_KEY).filter((other) => other.id !== recipe.id));
      show(null);
    }
  });
  remove.classList.add("delete-button");
  const actions = element("div", "", "recipe-actions");
  actions.append(edit, remove);
  parts.push(actions);
  return parts;
}

function render() {
  const recipes = loadList(RECIPES_KEY).sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
  const open = recipes.find((recipe) => recipe.id === openId);
  const editing = !form.hidden;

  view.hidden = editing || !open;
  overview.hidden = editing || Boolean(open);
  const names = stockedNames();
  view.replaceChildren(...(open ? recipeParts(open, names) : []));

  const needle = search.value.trim().toLowerCase();
  const matches = recipes
    .filter((recipe) => `${recipe.name}\n${(recipe.ingredients ?? []).map(formatIngredient).join("\n")}`.toLowerCase().includes(needle))
    .map((recipe) => ({ recipe, checks: checkPantry(recipe.ingredients ?? [], names) }));
  // What can be made comes first, then what needs the least; the sort keeps each group in name order.
  // With no ingredients listed there is nothing to judge by, so those go last.
  const missing = ({ checks }) => (checks.length === 0 ? Infinity : checks.filter((check) => !check.found).length);
  matches.sort((a, b) => (missing(a) === missing(b) ? 0 : missing(a) - missing(b)));
  list.replaceChildren(
    ...matches.map(({ recipe, checks }) => {
      const button = createButton("", `Open ${recipe.name}`, () => show(recipe.id));
      button.append(element("strong", recipe.name), element("span", summary(recipe)));
      if (checks.length > 0) {
        const { ready, short } = verdict(checks);
        button.append(element("small", short, ready ? "in-pantry" : "not-in-pantry"));
      }
      const item = document.createElement("li");
      item.append(button);
      return item;
    })
  );
  search.hidden = recipes.length === 0;
  exportButton.hidden = recipes.length === 0;
  emptyMessage.hidden = recipes.length > 0;
  noMatch.hidden = recipes.length === 0 || matches.length > 0;
}

function show(id) {
  added = null;
  shared = null;
  openId = id;
  render();
  document.querySelector("main").scrollIntoView?.();
}

let suggestionLists = 0;

// Offers pantry items under an ingredient's name box as it is typed in
function suggestFromPantry(input) {
  const options = element("ul", "", "suggestions");
  options.id = `ingredient-suggestions-${(suggestionLists += 1)}`;
  options.setAttribute("role", "listbox");
  options.setAttribute("aria-label", "Pantry items");
  options.hidden = true;
  for (const [name, value] of [["role", "combobox"], ["aria-autocomplete", "list"], ["aria-controls", options.id], ["aria-expanded", "false"]]) {
    input.setAttribute(name, value);
  }
  let active = -1;

  const hide = () => {
    options.replaceChildren();
    options.hidden = true;
    active = -1;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  };

  input.addEventListener("input", () => {
    hide();
    const typed = input.value.trim().toLowerCase();
    if (!typed) {
      return;
    }
    // Names that start with the typed text come first, then names that contain it
    const matches = stockedNames()
      .filter((name) => name.toLowerCase().includes(typed) && name.toLowerCase() !== typed)
      .sort((a, b) => b.toLowerCase().startsWith(typed) - a.toLowerCase().startsWith(typed))
      .slice(0, 6);
    matches.forEach((name, index) => {
      const option = element("li", name);
      option.id = `${options.id}-${index}`;
      option.setAttribute("role", "option");
      option.setAttribute("aria-selected", "false");
      // Keep focus in the name box, so the list is not closed before the click lands
      option.addEventListener("mousedown", (event) => event.preventDefault());
      option.addEventListener("click", () => {
        input.value = name;
        hide();
      });
      options.append(option);
    });
    options.hidden = matches.length === 0;
    input.setAttribute("aria-expanded", String(matches.length > 0));
  });
  input.addEventListener("blur", hide);
  input.addEventListener("keydown", (event) => {
    if (options.hidden) {
      return;
    }
    const all = [...options.children];
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      active = (active < 0 && step < 0 ? all.length - 1 : active + step + all.length) % all.length;
      all.forEach((option, i) => option.setAttribute("aria-selected", String(i === active)));
      input.setAttribute("aria-activedescendant", all[active].id);
    } else if (event.key === "Enter" && active >= 0) {
      event.preventDefault();
      all[active].click();
    } else if (event.key === "Escape") {
      event.preventDefault();
      hide();
    }
  });

  const field = element("div", "", "suggest-name");
  field.append(input, options);
  return field;
}

function addRow({ quantity = "", unit = "", name = "" } = {}) {
  const row = element("div", "", "recipe-ingredient");
  const amount = createInput("text", { value: quantity, placeholder: "Qty", autocomplete: "off" });
  amount.dataset.part = "quantity";
  const measure = document.createElement("select");
  measure.dataset.part = "unit";
  for (const [value, text] of [["", "Unit"], ...UNITS.map((each) => [each, each])]) {
    const option = element("option", text);
    option.value = value;
    measure.append(option);
  }
  measure.value = unit;
  const item = createInput("text", { value: name, placeholder: "Item name", autocomplete: "off" });
  item.dataset.part = "name";
  const remove = createButton("×", "Remove ingredient", () => {
    row.remove();
    numberRows();
  });
  row.append(amount, measure, suggestFromPantry(item), remove);
  ingredientRows.append(row);
  numberRows();
  return row;
}

// Screen readers hear which ingredient a box belongs to
function numberRows() {
  [...ingredientRows.children].forEach((row, index) => {
    const n = index + 1;
    row.querySelector('[data-part="quantity"]').setAttribute("aria-label", `Ingredient ${n} quantity`);
    row.querySelector('[data-part="unit"]').setAttribute("aria-label", `Ingredient ${n} unit`);
    row.querySelector('[data-part="name"]').setAttribute("aria-label", `Ingredient ${n} name`);
    row.querySelector("button").setAttribute("aria-label", `Remove ingredient ${n}`);
  });
}

const readRows = () =>
  [...ingredientRows.children].map((row) =>
    Object.fromEntries([...row.querySelectorAll("[data-part]")].map((control) => [control.dataset.part, control.value]))
  );

function openForm(recipe) {
  editingId = recipe?.id ?? null;
  form.reset();
  for (const name of ["name", "servings", "source", "notes"]) {
    fields[name].value = recipe?.[name] ?? "";
  }
  fields.steps.value = (recipe?.steps ?? []).join("\n");
  for (const [name, unit] of Object.entries(timeUnits)) {
    // Times saved before they had a unit are plain text such as "20 min"
    const saved = recipe?.[name];
    const time = typeof saved === "string" ? { amount: parseFloat(saved) || "", unit: /h/i.test(saved) ? "hr" : "min" } : saved;
    fields[name].value = time?.amount ?? "";
    unit.value = time?.unit ?? "min";
  }
  ingredientRows.replaceChildren();
  for (const ingredient of recipe?.ingredients ?? []) {
    addRow(typeof ingredient === "string" ? parseIngredient(ingredient) : ingredient);
  }
  if (ingredientRows.children.length === 0) {
    addRow();
  }
  for (const [key, input] of Object.entries(nutritionFields)) {
    input.value = recipe?.nutrition?.[key] ?? "";
  }
  nutritionSection.open = Boolean(recipe?.nutrition);
  paste.open = false;
  submitButton.textContent = recipe ? "Save" : "Add recipe";
  message.textContent = "";
  form.hidden = false;
  render();
  fields.name.focus();
}

function closeForm() {
  editingId = null;
  form.hidden = true;
  render();
}

document.querySelector("#show-recipe-form").addEventListener("click", () => openForm());
document.querySelector("#cancel-recipe").addEventListener("click", closeForm);
search.addEventListener("input", render);
exportButton.addEventListener("click", () =>
  saveFile(`recipes-${new Date().toISOString().slice(0, 10)}.txt`, recipesToText(loadList(RECIPES_KEY)), "text/plain")
);
document.querySelector("#add-ingredient").addEventListener("click", () => addRow().querySelector("input").focus());
document.querySelector("#recipe-paste-add").addEventListener("click", () => {
  const lines = toLines(pasteText.value);
  if (lines.length === 0) {
    return;
  }
  // Rows nothing was typed in make way for the pasted ones
  const typed = readRows();
  [...ingredientRows.children].forEach((row, index) => {
    const { quantity, unit, name } = typed[index];
    if (!quantity && !unit && !name) {
      row.remove();
    }
  });
  lines.forEach((line) => addRow(parseIngredient(line)));
  pasteText.value = "";
  paste.open = false;
  message.textContent = "";
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  // A number box reports text it cannot read as empty, which must not pass for "left blank"
  const unreadable = [fields.servings, fields.prep, fields.cook].find((field) => field.validity.badInput);
  const badFact = Object.values(nutritionFields).find((field) => field.validity.badInput);
  if (badFact) {
    message.textContent = "Nutrition amounts must be numbers.";
    nutritionSection.open = true;
    badFact.focus();
    return;
  }
  if (unreadable) {
    message.textContent = "Servings and times must be numbers.";
    unreadable.focus();
    return;
  }
  if (pasteText.value.trim()) {
    message.textContent = "Choose Add these to include your pasted list, or clear it.";
    paste.open = true;
    pasteText.focus();
    return;
  }

  let recipe;
  try {
    const values = Object.fromEntries(Object.entries(fields).map(([name, field]) => [name, field.value]));
    values.prepUnit = timeUnits.prep.value;
    values.cookUnit = timeUnits.cook.value;
    values.ingredients = readRows();
    values.nutrition = Object.fromEntries(Object.entries(nutritionFields).map(([key, input]) => [key, input.value]));
    recipe = createRecipe(values, editingId ?? undefined);
  } catch (error) {
    message.textContent = error.message;
    const { field } = error;
    if (field.startsWith?.("nutrition-")) {
      nutritionSection.open = true;
      nutritionFields[field.slice("nutrition-".length)].focus();
      return;
    }
    const control =
      typeof field === "object"
        ? ingredientRows.children[field.row].querySelector(`[data-part="${field.part}"]`)
        : fields[field] ?? ingredientRows.querySelector("input");
    control?.focus();
    return;
  }
  // The creator is whoever first added it; editing does not change that
  const previous = loadList(RECIPES_KEY).find((other) => other.id === recipe.id);
  const creator = previous ? previous.createdBy : currentName();
  if (creator) {
    recipe.createdBy = creator;
  }
  const others = loadList(RECIPES_KEY).filter((other) => other.id !== recipe.id);
  saveList(RECIPES_KEY, [...others, recipe]);
  openId = recipe.id;
  shared = null;
  closeForm();
});

// Arriving from a shared link: offer to keep a copy. Waits for a click, which comes after any sign-in.
const offer = document.querySelector("#shared-offer");
const offerText = document.querySelector("#shared-offer-text");
const offerSave = document.querySelector("#shared-save");
let offered = null;

function endOffer() {
  offered = null;
  offer.hidden = true;
  window.history.replaceState(null, "", window.location.pathname);
}

async function readOffer() {
  const code = window.location.hash.match(/^#save=(.+)$/)?.[1];
  if (!code) {
    return;
  }
  offered = await decodeRecipe(code);
  offerText.textContent = offered ? `Someone shared "${offered.name}" with you.` : "That shared link does not hold a recipe.";
  offerSave.hidden = !offered;
  offer.hidden = false;
}

const sameRecipe = (a, b) => JSON.stringify([a.name, a.ingredients, a.steps]) === JSON.stringify([b.name, b.ingredients, b.steps]);

offerSave.addEventListener("click", () => {
  const recipes = loadList(RECIPES_KEY);
  const existing = recipes.find((recipe) => sameRecipe(recipe, offered));
  const recipe = existing ?? { id: crypto.randomUUID(), ...offered };
  if (!existing) {
    saveList(RECIPES_KEY, [...recipes, recipe]);
  }
  endOffer();
  show(recipe.id);
});
document.querySelector("#shared-dismiss").addEventListener("click", endOffer);
window.addEventListener("hashchange", readOffer);
readOffer();

window.addEventListener("storage", render);
window.addEventListener("pageshow", render);
render();
