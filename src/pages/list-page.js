import { STORAGE_KEY, HISTORY_KEY } from "../data/keys.js";
import { addOptions, createButton } from "../ui/dom.js";
import { formatPrice } from "../data/format.js";
import { createItem, toggleItem, purchaseCompleted, latestPurchases, VALID_STORES, CATEGORIES, STORE_CHOICES, CATEGORY_CHOICES } from "../data/shopping-list.js";
import { loadList, saveList, signed } from "../data/storage.js";
import { createEditForm } from "../ui/edit-form.js";
import { findByBarcode, identifyProduct, wireScanner } from "../ui/barcode.js";
import { makeFood } from "../data/foods.js";
import { findFoodByBarcode } from "../data/food-store.js";
import { FOODS_KEY } from "../data/keys.js";
import { currentExtensions } from "../extensions/current.js";
import { announceAddedFoods } from "../ui/added-foods.js";
import { showToast } from "../ui/toast.js";
import { attachAutocomplete } from "../ui/autocomplete.js";
import { moreDetails } from "../ui/more-details.js";

const form = document.querySelector("#item-form");
const input = document.querySelector("#item-input");
const quantityInput = document.querySelector("#item-quantity");
const storeSelect = document.querySelector("#item-store");
const priceInput = document.querySelector("#item-price");
const brandInput = document.querySelector("#item-brand");
const categorySelect = document.querySelector("#item-category");
const list = document.querySelector("#shopping-list");
const emptyMessage = document.querySelector("#empty-message");
// Brand, category, store and price, which most items do without
const more = moreDetails(document.querySelector("#item-more"));
const suggestions = document.querySelector("#item-suggestions");
const showFormButton = document.querySelector("#show-item-form");
const cancelButton = document.querySelector("#cancel-item");

addOptions(storeSelect, STORE_CHOICES);
addOptions(categorySelect, CATEGORY_CHOICES);

let items = loadList(STORAGE_KEY);
let history = loadList(HISTORY_KEY);
let editingItemId = null;

function saveItems() {
  saveList(STORAGE_KEY, items);
}

function moveCompletedToHistory() {
  ({ items, history } = purchaseCompleted(items, history));
  // Save history first so a failed write cannot lose purchased items
  saveList(HISTORY_KEY, history);
  saveItems();
}

// What was ticked off while the last message has been showing, so that one Undo takes back all of it
let justBought = [];

// Where a bought item went, which depends on what it is and which features are on
function whereItWent(item) {
  const on = currentExtensions();
  const places = [];
  if (on.has("pantry") && (item.category ?? CATEGORIES[0]) === CATEGORIES[0]) {
    places.push("your pantry");
  }
  if (on.has("budget")) {
    places.push("your purchases");
  }
  return places.join(" and ");
}

// A ticked item leaves the list at once, so it says where it went, and a slip of the finger can be taken back
function sayBought(item) {
  justBought.push(item);
  const places = whereItWent(item);
  const text = justBought.length === 1
    ? `Bought ${item.name}.${places ? ` Moved to ${places}.` : ""}`
    : `Bought ${justBought.length} items.`;
  const bought = justBought;
  showToast(text, {
    key: "bought",
    action: "Undo",
    onAction: () => {
      const ids = new Set(bought.map(({ id }) => id));
      history = loadList(HISTORY_KEY).filter((entry) => !ids.has(entry.id));
      saveList(HISTORY_KEY, history);
      items = [...items, ...bought.map(({ completed, ...details }) => ({ ...details, completed: false }))];
      saveItems();
      render();
    },
    onClose: () => {
      justBought = [];
    }
  });
}

function closeItemEditor(id) {
  editingItemId = null;
  render();
  list.querySelector(`[data-id="${id}"] button`)?.focus();
}

function fillFrom(previous) {
  quantityInput.value = previous.quantity ?? 1;
  storeSelect.value = previous.store ?? "";
  priceInput.value = previous.price ?? "";
  brandInput.value = previous.brand ?? "";
  categorySelect.value = previous.category ?? CATEGORIES[0];
  more.refresh();
}

// Names that start with the typed text come first, then names that contain it
const hideSuggestions = attachAutocomplete(input, suggestions, {
  suggest: (typed) =>
    [...latestPurchases(history)]
      .filter(([name]) => name.includes(typed))
      .sort(([a], [b]) => b.startsWith(typed) - a.startsWith(typed) || a.localeCompare(b))
      .map(([, entry]) => [entry.name, entry]),
  choose: (entry) => {
    input.value = entry.name;
    fillFrom(entry);
  }
});

function createItemRow(item) {
  const row = document.createElement("li");
  row.dataset.id = item.id;

  if (item.id === editingItemId) {
    row.append(createEditForm(item, {
      onSave: (details) => {
        items = items.map((other) => (other.id === item.id ? details : other));
        saveItems();
        closeItemEditor(item.id);
      },
      onCancel: () => closeItemEditor(item.id)
    }));
    return row;
  }

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.checked = item.completed;
  checkbox.setAttribute("aria-label", `Mark ${item.name} ${item.completed ? "incomplete" : "complete"}`);
  checkbox.addEventListener("change", () => {
    items = toggleItem(items, item.id);
    moveCompletedToHistory();
    render();
    sayBought(item);
  });

  const content = document.createElement("span");
  content.classList.add("item-content");

  const addText = (className, text) => {
    const element = document.createElement("span");
    element.classList.add(className);
    element.textContent = text;
    content.append(element);
  };

  addText("item-name", item.name);
  if (item.brand) {
    addText("brand", item.brand);
  }
  // Grocery is the default, so only other categories are labelled
  if (item.category) {
    addText("category", item.category);
  }
  addText("quantity", `Qty: ${item.quantity ?? 1}`);
  addText("store", item.store ?? "");
  if (typeof item.price === "number") {
    // "each" makes clear that this is the unit price when there are several
    const several = (item.quantity ?? 1) > 1;
    addText("price", several ? `${formatPrice(item.price)} each` : formatPrice(item.price));
  }

  if (item.addedBy) {
    addText("added-by", `Added by ${item.addedBy}`);
  }

  const editButton = createButton("Edit", `Edit ${item.name}`, () => {
    editingItemId = item.id;
    render();
    list.querySelector("form input")?.focus();
  });

  // The visible word is short; the accessible name still says which item
  const deleteButton = createButton("Delete", `Delete ${item.name}`, () => {
    items = items.filter((other) => other.id !== item.id);
    saveItems();
    render();
  });
  deleteButton.classList.add("delete-button");

  editButton.classList.add("edit-button");

  row.append(checkbox, content, editButton, deleteButton);
  return row;
}

function render() {
  // Reuse an open editor so that redrawing the list does not discard typing
  const openRow = list.querySelector("form")?.parentElement;
  list.replaceChildren();
  emptyMessage.hidden = items.length > 0;

  // Store sections in store order, then "No store"
  for (const store of [...VALID_STORES, ""]) {
    const storeItems = items
      .filter((item) => (item.store || "") === store)
      .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
    if (storeItems.length === 0) {
      continue;
    }

    const heading = document.createElement("li");
    heading.classList.add("section-heading");
    heading.textContent = store || "No store";
    list.append(heading);

    for (const item of storeItems) {
      const reuse = item.id === editingItemId && openRow?.dataset.id === item.id;
      list.append(reuse ? openRow : createItemRow(item));
    }
  }
}

const barcodeStatus = document.querySelector("#barcode-status");

// The barcode to save with the item being added
let barcode = "";
// What the product database said about it, which goes into the foods once the item is added
let scannedFood = null;

function rememberScannedFood(name) {
  const foods = loadList(FOODS_KEY);
  if (!scannedFood || Object.keys(scannedFood.nutrients ?? {}).length === 0 || findFoodByBarcode(foods, barcode)) {
    return;
  }
  try {
    const food = makeFood({ ...scannedFood, name });
    saveList(FOODS_KEY, [...foods, food]);
    announceAddedFoods([food]);
  } catch {
    // The item is what was asked for, and it is still added
  }
}

function useBarcode(code, isCurrent) {
  // Nothing left over from an earlier scan or from typing
  form.reset();
  hideSuggestions();
  barcode = code;
  scannedFood = null;

  return identifyProduct(code, isCurrent, {
    status: barcodeStatus,
    previous: findByBarcode(history, code),
    usePrevious: (previous) => {
      input.value = previous.name;
      fillFrom(previous);
    },
    // Anything typed while waiting is kept
    useProduct: (product) => {
      input.value ||= product.name;
      brandInput.value ||= product.brand;
      scannedFood = product.food;
      more.refresh();
    },
    onUnknown: () => input.focus(),
    messages: {
      previous: "Filled in from your last purchase.",
      unreachable: "Could not reach the product database. Enter the details; the barcode will be remembered.",
      unknown: "Product not found. Enter the details once and the barcode will be remembered.",
      found: "Found in Open Food Facts. Check the details and add the price and store."
    }
  });
}

const scanner = wireScanner(
  {
    button: document.querySelector("#scan-barcode"),
    panel: document.querySelector("#scanner"),
    video: document.querySelector("#scanner-video"),
    number: document.querySelector("#barcode-number"),
    lookup: document.querySelector("#barcode-lookup"),
    close: document.querySelector("#scanner-close"),
    status: barcodeStatus
  },
  useBarcode
);

// The page shows just the list until the user asks to add an item
function openForm() {
  form.hidden = false;
  showFormButton.hidden = true;
  showFormButton.setAttribute("aria-expanded", "true");
  input.focus();
}

// Closing discards whatever was typed
function closeForm() {
  scanner.close();
  barcode = "";
  scannedFood = null;
  barcodeStatus.textContent = "";
  form.reset();
  more.show();
  hideSuggestions();
  form.hidden = true;
  showFormButton.hidden = false;
  showFormButton.setAttribute("aria-expanded", "false");
  showFormButton.focus();
}

showFormButton.addEventListener("click", openForm);
cancelButton.addEventListener("click", closeForm);
form.addEventListener("keydown", (event) => {
  // The first Escape closes the suggestions, which marks the event as handled
  if (event.key === "Escape" && !event.defaultPrevented) {
    closeForm();
  }
});

// Fill in the last purchase's details once a full known name has been entered.
// "change" rather than "input", so typing past a shorter name fills nothing.
input.addEventListener("change", () => {
  const previous = latestPurchases(history).get(input.value.trim().toLowerCase());
  if (previous) {
    fillFrom(previous);
  }
});

form.addEventListener("submit", (event) => {
  event.preventDefault();

  try {
    const item = signed(createItem(input.value, quantityInput.value, storeSelect.value, undefined, priceInput.value, brandInput.value, categorySelect.value));
    items = [...items, barcode ? { ...item, barcode } : item];
    saveItems();
    rememberScannedFood(item.name);
    render();
    closeForm();
  } catch {
    input.focus();
  }
});

// Another page or tab may have changed the saved lists since this one read them
function refresh() {
  items = loadList(STORAGE_KEY);
  history = loadList(HISTORY_KEY);
  // Items ticked before they moved automatically are still on the saved list
  if (items.some((item) => item.completed)) {
    moveCompletedToHistory();
  }
  hideSuggestions();
  render();
}

window.addEventListener("storage", refresh);
// Coming back with the Back button can restore the page without running it again
window.addEventListener("pageshow", refresh);

refresh();
