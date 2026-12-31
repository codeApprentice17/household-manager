import { STORAGE_KEY, HISTORY_KEY, PANTRY_KEY, FOODS_KEY } from "../data/keys.js";
import { formatDate, formatDay } from "../data/format.js";
import { createButton, createInput } from "../ui/dom.js";
import { loadList, saveList, signed, currentName } from "../data/storage.js";
import { pantryItems, countItem, removeItems, addItem, editItem, expiryState } from "../data/pantry.js";
import { itemsToBuy, latestPurchases, CATEGORIES } from "../data/shopping-list.js";
import { attachAutocomplete } from "../ui/autocomplete.js";
import { deleteButton, editButton, removeWithUndo } from "../ui/row-actions.js";
import { createSteps, fieldStep } from "../ui/steps.js";
import { createScannerControls, findByBarcode, identifyProduct, wireScanner } from "../ui/barcode.js";
import { factsPanel, nutritionInputs } from "../ui/facts-panel.js";
import { announceAddedFoods, announceUpdatedFood } from "../ui/added-foods.js";
import { logServingParts } from "../ui/log-serving.js";
import { servingFacts } from "../data/nutrition.js";
import { currentExtensions } from "../extensions/current.js";
import { readNutrition } from "../data/recipes.js";
import { saveItemFood, foodForItem, findFoodByBarcode } from "../data/food-store.js";

const lists = {
  stocked: document.querySelector("#pantry-list"),
  empty: document.querySelector("#pantry-used-up-list")
};
const usedUp = document.querySelector("#pantry-used-up");
const emptyMessage = document.querySelector("#pantry-empty-message");
const showButton = document.querySelector("#show-pantry-form");
const removeAllButton = document.querySelector("#pantry-remove-all");
const form = document.querySelector("#pantry-form");
const fields = Object.fromEntries(
  ["name", "brand", "quantity", "expires"].map((name) => [name, document.querySelector(`#pantry-${name}`)])
);
const submitButton = form.querySelector("button[type='submit']");
const message = document.querySelector("#pantry-message");
const status = document.querySelector("#pantry-status");
const soonMessage = document.querySelector("#pantry-soon");
const search = document.querySelector("#pantry-search");
const noMatch = document.querySelector("#pantry-no-match");

const overview = document.querySelector("#pantry-overview");
const detail = document.querySelector("#pantry-detail");

let editingId = null;
// The item whose details are showing
let openId = null;
// The barcode scanned into the form, to save with the item
let barcode = "";

const nutritionFields = nutritionInputs(document.querySelector("#pantry-nutrition-fields"));
const servingField = document.querySelector("#pantry-serving");
const packageField = document.querySelector("#pantry-package");
const packageUnit = document.querySelector("#pantry-package-unit");

// Puts a food's serving, nutrition and package size in the form, which asks what one serving holds. A food with no
// serving size is shown per 100.
function fillFood(food) {
  const facts = food ? servingFacts(food) : null;
  servingField.value = facts?.label ?? "";
  for (const [key, input] of Object.entries(nutritionFields)) {
    input.value = facts?.per[key] ?? "";
  }
  packageField.value = food?.package?.amount ?? "";
  packageUnit.value = food?.package?.unit ?? "g";
  steps.refresh();
}

const scannerControls = createScannerControls();
form.prepend(scannerControls.wrapper);
const barcodeStatus = scannerControls.elements.status;

function useBarcode(code, isCurrent) {
  barcode = code;
  const fill = (item) => {
    fields.name.value = item.name;
    fields.brand.value = item.brand ?? "";
    if (item.food) {
      fillFood(item.food);
    }
    if (item.name && editingId === null) {
      steps.show("pantry-quantity");
    } else {
      steps.refresh();
    }
  };
  // A food you already have comes first, then what you have had before
  const food = findFoodByBarcode(loadList(FOODS_KEY), code);
  return identifyProduct(code, isCurrent, {
    status: barcodeStatus,
    previous: (food && { name: food.name, brand: food.brand, food }) ?? findByBarcode(currentItems(), code) ?? findByBarcode(loadList(HISTORY_KEY), code),
    usePrevious: fill,
    useProduct: fill,
    onUnknown: () => fields.name.focus(),
    messages: {
      previous: "Filled in from what you have had before. Check the quantity.",
      unreachable: "Could not reach the product database. Enter the details; the barcode will be remembered.",
      unknown: "Product not found. Enter the details once and the barcode will be remembered.",
      found: "Found in Open Food Facts. Check the details and quantity."
    }
  });
}

const scanner = wireScanner(scannerControls.elements, useBarcode);

const steps = createSteps(
  form,
  [
    fieldStep(fields.name, {
      label: "Item",
      required: true,
      ask: "Type what you have.",
      parts: [scannerControls.elements.button, scannerControls.elements.panel, document.querySelector("#pantry-name-step")]
    }),
    fieldStep(fields.quantity, { required: true, ask: "Enter a quantity of 0 or more." }),
    fieldStep(fields.expires, { ask: "Finish the expiry date, or clear it." }),
    fieldStep(fields.brand),
    fieldStep(packageField, { fields: [packageField, packageUnit], parts: [packageField.closest(".package-size")], ask: "Package size must be a number above zero, or empty." }),
    fieldStep(servingField, { group: "Nutrition" }),
    ...Object.entries(nutritionFields).map(([key, input]) => ({ ...fieldStep(input, { group: "Nutrition", ask: "Nutrition amounts must be numbers." }), id: key }))
  ],
  { submit: submitButton, cancel: document.querySelector("#cancel-pantry"), message, onLeave: (step) => step.id === "pantry-name" && scanner.close() }
);

// Past grocery purchases, offered while adding. Names that start with the typed text come first.
attachAutocomplete(fields.name, document.querySelector("#pantry-suggestions"), {
  suggest: (typed) => {
    // Renaming an item is not the time to take on another one's details
    if (editingId !== null) {
      return [];
    }
    const groceries = loadList(HISTORY_KEY).filter((entry) => (entry.category ?? CATEGORIES[0]) === CATEGORIES[0]);
    const bought = latestPurchases(groceries);
    // Foods that were never bought here, such as ones scanned in the pantry
    const foods = loadList(FOODS_KEY)
      .filter((food) => !bought.has(food.name.trim().toLowerCase()))
      .map((food) => [food.name.trim().toLowerCase(), { name: food.name, brand: food.brand, food }]);
    return [...bought, ...foods]
      .filter(([name]) => name.includes(typed))
      .sort(([a], [b]) => b.startsWith(typed) - a.startsWith(typed) || a.localeCompare(b))
      .map(([, entry]) => [entry.name, entry]);
  },
  choose: (entry) => {
    fields.name.value = entry.name;
    fields.brand.value = entry.brand ?? "";
    if (entry.food) {
      barcode = entry.food.barcode ?? "";
      fillFood(entry.food);
    }
    steps.show("pantry-quantity");
  }
});

const currentItems = () => pantryItems(loadList(HISTORY_KEY), loadList(PANTRY_KEY));

function save(records) {
  saveList(PANTRY_KEY, records);
  status.textContent = "";
  render();
}

const count = (item, quantity) => save(countItem(loadList(PANTRY_KEY), item, quantity));

function openForm(item) {
  editingId = item?.id ?? null;
  scanner.close();
  barcode = "";
  barcodeStatus.textContent = "";
  form.reset();
  fields.name.value = item?.name ?? "";
  fields.brand.value = item?.brand ?? "";
  fields.quantity.value = item?.quantity ?? 1;
  fields.expires.value = item?.expires ?? "";
  fillFood(item ? foodForItem(item.id) : null);
  submitButton.textContent = item ? "Save" : "Add";
  message.textContent = "";
  status.textContent = "";
  form.hidden = false;
  showButton.hidden = true;
  steps.start({ editing: Boolean(item) });
}

function closeForm() {
  scanner.close();
  barcode = "";
  barcodeStatus.textContent = "";
  editingId = null;
  form.hidden = true;
  showButton.hidden = false;
}

function addToList(item) {
  const list = loadList(STORAGE_KEY);
  const added = itemsToBuy([item.name], list, loadList(HISTORY_KEY));
  // An item added by hand has no purchase to take the brand from
  const items = added.map((entry) => (entry.brand || !item.brand ? entry : { ...entry, brand: item.brand }));
  saveList(STORAGE_KEY, [...list, ...items.map(signed)]);
  render();
  status.textContent = `Added ${item.name} to your shopping list.`;
}

// For something used up: a way to buy more
function restockButton(item) {
  const listed = itemsToBuy([item.name], loadList(STORAGE_KEY), []).length === 0;
  const button = createButton(listed ? "On your list" : "Add to shopping list", listed ? `${item.name} is on your list` : `Add ${item.name} to the shopping list`, () => addToList(item));
  button.disabled = listed;
  button.classList.add("restock-button");
  return button;
}

function expiryNote(item) {
  const state = expiryState(item.expires);
  const note = document.createElement("span");
  note.className = `expiry ${state}`;
  note.textContent = `${state === "expired" ? "Expired" : "Expires"} ${formatDay(item.expires)}`;
  return note;
}

function createRow(item) {
  const row = document.createElement("li");
  row.dataset.id = item.id;

  const name = document.createElement("strong");
  const open = createButton(item.name, `Details of ${item.name}`, () => show(item.id));
  open.className = "item-name";
  name.append(open);
  const details = document.createElement("span");
  const bought = item.lastBought
    ? `last bought ${formatDate(item.lastBought)}`
    : item.addedBy ? `added by ${item.addedBy}` : "added by hand";
  details.textContent = [item.brand, bought].filter(Boolean).join(" · ");

  const less = createButton("−", `One less ${item.name}`, () => count(item, item.quantity - 1));
  less.disabled = item.quantity === 0;
  const input = createInput("number", { min: "0", step: "1", inputMode: "numeric", value: item.quantity });
  input.setAttribute("aria-label", `Quantity of ${item.name}`);
  input.addEventListener("change", () => {
    const quantity = Number(input.value);
    if (input.value !== "" && Number.isInteger(quantity) && quantity >= 0) {
      count(item, quantity);
    } else {
      input.value = item.quantity;
    }
  });
  const more = createButton("+", `One more ${item.name}`, () => count(item, item.quantity + 1));
  const edit = editButton(`Edit ${item.name}`, () => openForm(item));
  const remove = deleteButton(`Remove ${item.name} from the pantry`, () =>
    removeWithUndo({
      question: `Remove "${item.name}" from the pantry?${item.lastBought ? " It comes back when you buy it again." : ""}`,
      said: `Removed ${item.name}.`,
      keys: [PANTRY_KEY],
      remove: () => {
        closeForm();
        save(removeItems(loadList(PANTRY_KEY), [item]));
      }
    })
  );

  row.append(name, details, ...(item.expires ? [expiryNote(item)] : []), less, input, more, edit, remove);
  if (item.quantity === 0) {
    row.append(restockButton(item));
  }
  return row;
}

function show(id) {
  openId = id;
  closeForm();
  status.textContent = "";
  render();
  document.querySelector("main").scrollIntoView?.();
}

// Logging what was eaten does not take it out of the pantry, which counts what is bought and used up
function logParts(item) {
  if (!currentExtensions().has("nutrition")) {
    return [];
  }
  const food = foodForItem(item.id);
  return logServingParts(food ? servingFacts(food) : null, { name: item.name, ...(food && { foodId: food.id }), ...(item.barcode && { code: item.barcode }) });
}

function detailParts(item) {
  const food = foodForItem(item.id);
  const serving = food ? servingFacts(food) : null;
  const text = (tag, value, className = "") => Object.assign(document.createElement(tag), { textContent: value, className });
  const back = createButton("‹ Back to pantry", "Back to pantry", () => show(null));
  const facts = [
    item.brand && `Brand: ${item.brand}`,
    `Quantity: ${item.quantity}`,
    item.lastBought ? `Last bought ${formatDate(item.lastBought)}` : item.addedBy ? `Added by ${item.addedBy}` : "Added by hand",
    item.barcode && `Barcode: ${item.barcode}`,
    foodForItem(item.id)?.package && `Package size: ${foodForItem(item.id).package.amount} ${foodForItem(item.id).package.unit}`
  ].filter(Boolean);
  const edit = createButton("Edit", `Edit ${item.name}`, () => {
    show(null);
    openForm(item);
  });
  return [
    back,
    text("h2", item.name),
    ...facts.map((fact) => text("p", fact)),
    ...(item.expires ? [expiryNote(item)] : []),
    text("h3", "Nutrition and labels"),
    item.barcode || serving
      ? factsPanel(item.name, { barcode: item.barcode, nutrition: serving?.per, servingSize: serving?.label })
      : text("p", "Nothing yet. Edit this item to type in its nutrition, or scan its barcode.", "hint"),
    ...logParts(item),
    edit
  ];
}

function render() {
  // Redrawing replaces the rows, so the control in use is found again afterwards
  const focused = document.activeElement?.closest("li[data-id]") && document.activeElement.getAttribute("aria-label");

  const items = currentItems();
  const open = items.find((item) => item.id === openId);
  detail.hidden = !open;
  overview.hidden = Boolean(open);
  detail.replaceChildren(...(open ? detailParts(open) : []));
  search.hidden = items.length === 0;
  // A hidden box must not go on filtering what is added next
  if (search.hidden) {
    search.value = "";
  }
  const needle = search.value.trim().toLowerCase();
  const found = items.filter((item) => [item.name, item.brand].some((text) => text.toLowerCase().includes(needle)));
  noMatch.hidden = items.length === 0 || found.length > 0;
  const stocked = found.filter((item) => item.quantity > 0);
  const empty = found.filter((item) => item.quantity === 0);
  lists.stocked.replaceChildren(...stocked.map(createRow));
  lists.empty.replaceChildren(...empty.map(createRow));
  usedUp.hidden = empty.length === 0;
  const named = (state) => items.filter((item) => expiryState(item.expires) === state).map((item) => item.name);
  soonMessage.textContent = [["Expired", named("expired")], ["Use soon", named("soon")]]
    .filter(([, names]) => names.length > 0)
    .map(([label, names]) => `${label}: ${names.join(", ")}.`)
    .join(" ");
  soonMessage.hidden = !soonMessage.textContent;
  emptyMessage.hidden = items.length > 0;
  removeAllButton.hidden = items.length === 0;
  document.querySelector("#pantry-more").hidden = items.length === 0;

  if (focused) {
    [...document.querySelectorAll("li[data-id] [aria-label]")].find((control) => control.getAttribute("aria-label") === focused)?.focus();
  }
}

showButton.addEventListener("click", () => openForm());
document.querySelector("#cancel-pantry").addEventListener("click", closeForm);

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const values = { name: fields.name.value, brand: fields.brand.value, quantity: Number(fields.quantity.value), expires: fields.expires.value, barcode };
  // A half-typed date reads as empty, which must not pass for "no date"
  if (fields.expires.validity.badInput) {
    message.textContent = "Finish the expiry date, or clear it.";
    fields.expires.focus();
    return;
  }
  if (!values.name.trim() || fields.quantity.value === "" || !Number.isInteger(values.quantity) || values.quantity < 0) {
    message.textContent = "Enter a name and a quantity of 0 or more.";
    return;
  }

  const badFact = Object.values(nutritionFields).find((field) => field.validity.badInput);
  if (badFact) {
    message.textContent = "Nutrition amounts must be numbers.";
    badFact.focus();
    return;
  }
  try {
    values.nutrition = readNutrition(Object.fromEntries(Object.entries(nutritionFields).map(([key, input]) => [key, input.value])));
  } catch (error) {
    message.textContent = error.message;
    nutritionFields[error.field.slice("nutrition-".length)].focus();
    return;
  }
  // What the form says about the food goes to the food, and the pantry's record keeps only what is about the item
  const typedNutrition = values.nutrition;
  const typedServing = servingField.value.trim();
  delete values.nutrition;
  const packageAmount = Number(packageField.value);
  if (packageField.value !== "" && !(packageAmount > 0)) {
    message.textContent = "Package size must be a number above zero, or empty.";
    packageField.focus();
    return;
  }
  const packageSize = packageField.value === "" ? undefined : { amount: packageAmount, unit: packageUnit.value };
  // Adding to something already there with the boxes left empty says nothing about its food, and must not clear it
  const saveFood = (items, name, details) => {
    const saved = items.find((other) => other.name === name);
    if (saved) {
      const result = saveItemFood({ ...saved, ...details });
      if (result?.added) {
        announceAddedFoods([result.added], [saved.id]);
      } else if (result?.after) {
        announceUpdatedFood(result.before, result.after);
      }
    }
  };

  const history = loadList(HISTORY_KEY);
  const records = loadList(PANTRY_KEY);
  if (editingId === null) {
    const added = addItem(history, records, { ...values, addedBy: currentName() });
    closeForm();
    // So that what was just added is not filtered out of sight
    search.value = "";
    save(added.records);
    saveFood(currentItems(), added.name, {
      ...(typedNutrition || typedServing ? { nutrition: typedNutrition, servingSize: typedServing } : {}),
      ...(packageSize ? { package: packageSize } : {})
    });
    status.textContent = added.existed ? `Added to ${added.name}, already in the pantry.` : `Added ${added.name}.`;
    return;
  }

  // Looked up again, since it may have changed elsewhere while the form was open
  const item = pantryItems(history, records).find((other) => other.id === editingId);
  if (!item) {
    message.textContent = "That item is no longer in the pantry.";
    return;
  }
  let changed;
  try {
    changed = editItem(history, records, item, values);
  } catch (error) {
    message.textContent = error.message;
    return;
  }
  closeForm();
  save(changed);
  saveFood(currentItems(), values.name.trim(), { nutrition: typedNutrition, servingSize: typedServing, package: packageSize });
});

removeAllButton.addEventListener("click", () => {
  const items = currentItems();
  removeWithUndo({
    question: `Remove all ${items.length} items from the pantry? Bought items come back when you buy them again. Your purchase history is kept.`,
    said: `Removed ${items.length} ${items.length === 1 ? "item" : "items"}.`,
    keys: [PANTRY_KEY],
    remove: () => {
      closeForm();
      save(removeItems(loadList(PANTRY_KEY), items));
    }
  });
});

search.addEventListener("input", render);
window.addEventListener("storage", render);
window.addEventListener("pageshow", render);
render();
