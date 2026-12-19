import { createItem, toggleItem, purchaseCompleted, latestPurchases, VALID_STORES, CATEGORIES } from "./shopping-list.js";
import { STORAGE_KEY, HISTORY_KEY, loadList, saveList, formatPrice, createButton, createEditForm } from "./common.js";
import { cleanBarcode, findByBarcode, lookUpProduct, startScanner } from "./barcode.js";

const form = document.querySelector("#item-form");
const input = document.querySelector("#item-input");
const quantityInput = document.querySelector("#item-quantity");
const storeSelect = document.querySelector("#item-store");
const priceInput = document.querySelector("#item-price");
const brandInput = document.querySelector("#item-brand");
const categorySelect = document.querySelector("#item-category");
const list = document.querySelector("#shopping-list");
const emptyMessage = document.querySelector("#empty-message");
const suggestions = document.querySelector("#item-suggestions");
const showFormButton = document.querySelector("#show-item-form");
const cancelButton = document.querySelector("#cancel-item");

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

function closeItemEditor(id) {
  editingItemId = null;
  render();
  list.querySelector(`[data-id="${id}"] button`)?.focus();
}

let activeSuggestion = -1;

function fillFrom(previous) {
  quantityInput.value = previous.quantity ?? 1;
  storeSelect.value = previous.store ?? "";
  priceInput.value = previous.price ?? "";
  brandInput.value = previous.brand ?? "";
  categorySelect.value = previous.category ?? CATEGORIES[0];
}

function hideSuggestions() {
  suggestions.replaceChildren();
  suggestions.hidden = true;
  activeSuggestion = -1;
  input.setAttribute("aria-expanded", "false");
  input.removeAttribute("aria-activedescendant");
}

function chooseSuggestion(entry) {
  input.value = entry.name;
  fillFrom(entry);
  hideSuggestions();
}

// Names that start with the typed text come first, then names that contain it
function showSuggestions() {
  hideSuggestions();
  const typed = input.value.trim().toLowerCase();
  if (!typed) {
    return;
  }

  const matches = [...latestPurchases(history)]
    .filter(([name]) => name.includes(typed))
    .sort(([a], [b]) => b.startsWith(typed) - a.startsWith(typed) || a.localeCompare(b))
    .slice(0, 6);

  matches.forEach(([, entry], index) => {
    const option = document.createElement("li");
    option.id = `item-suggestion-${index}`;
    option.setAttribute("role", "option");
    option.setAttribute("aria-selected", "false");
    option.textContent = entry.name;
    // Keep focus in the name box, so the list is not closed before the click lands
    option.addEventListener("mousedown", (event) => event.preventDefault());
    option.addEventListener("click", () => chooseSuggestion(entry));
    suggestions.append(option);
  });

  suggestions.hidden = matches.length === 0;
  input.setAttribute("aria-expanded", String(matches.length > 0));
}

function highlightSuggestion(index) {
  const options = [...suggestions.children];
  activeSuggestion = (index + options.length) % options.length;
  options.forEach((option, i) => option.setAttribute("aria-selected", String(i === activeSuggestion)));
  input.setAttribute("aria-activedescendant", options[activeSuggestion].id);
}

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

const scanButton = document.querySelector("#scan-barcode");
const scanner = document.querySelector("#scanner");
const video = document.querySelector("#scanner-video");
const barcodeNumber = document.querySelector("#barcode-number");
const barcodeStatus = document.querySelector("#barcode-status");

// The barcode to save with the item being added
let barcode = "";
let stopCamera = () => {};
// Bumped whenever a scan or lookup stops mattering, so that a late answer is ignored
let scanTurn = 0;

function closeScanner() {
  scanTurn += 1;
  stopCamera();
  stopCamera = () => {};
  scanner.hidden = true;
  barcodeNumber.value = "";
}

async function useBarcode(code) {
  closeScanner();
  const turn = scanTurn;
  // Nothing left over from an earlier scan or from typing
  form.reset();
  hideSuggestions();
  barcode = code;

  const previous = findByBarcode(history, code);
  if (previous) {
    input.value = previous.name;
    fillFrom(previous);
    barcodeStatus.textContent = "Filled in from your last purchase.";
    return;
  }

  barcodeStatus.textContent = "Looking up the product...";
  let product;
  try {
    product = await lookUpProduct(code);
  } catch {
    if (turn === scanTurn) {
      barcodeStatus.textContent = "Could not reach the product database. Enter the details; the barcode will be remembered.";
    }
    return;
  }
  if (turn !== scanTurn) {
    return;
  }
  if (!product) {
    barcodeStatus.textContent = "Product not found. Enter the details once and the barcode will be remembered.";
    input.focus();
    return;
  }
  // Anything typed while waiting is kept
  input.value ||= product.name;
  brandInput.value ||= product.brand;
  barcodeStatus.textContent = "Found in Open Food Facts. Check the details and add the price and store.";
}

scanButton.addEventListener("click", async () => {
  closeScanner();
  const turn = scanTurn;
  barcodeStatus.textContent = "";
  scanner.hidden = false;
  try {
    const stop = await startScanner(video, useBarcode, () => {
      barcodeStatus.textContent = "The scanner is not working. Type the number under the barcode instead.";
    });
    if (turn === scanTurn) {
      stopCamera = stop;
      barcodeStatus.textContent ||= "Looking for a barcode...";
    } else {
      stop();
    }
  } catch (error) {
    if (turn === scanTurn) {
      barcodeStatus.textContent =
        error?.name === "NotAllowedError"
          ? "Camera access was not allowed. Type the number under the barcode instead."
          : "The camera is not available. Type the number under the barcode instead.";
    }
  }
});

function lookUpTyped() {
  const code = cleanBarcode(barcodeNumber.value);
  if (code) {
    useBarcode(code);
  } else {
    barcodeStatus.textContent = "A barcode has 8 to 14 digits.";
  }
}

document.querySelector("#barcode-lookup").addEventListener("click", lookUpTyped);
barcodeNumber.addEventListener("keydown", (event) => {
  // Enter would otherwise add the item
  if (event.key === "Enter") {
    event.preventDefault();
    lookUpTyped();
  }
});
document.querySelector("#scanner-close").addEventListener("click", closeScanner);
// The camera should not stay on behind another app
document.addEventListener("visibilitychange", () => document.hidden && closeScanner());
window.addEventListener("pagehide", closeScanner);

// The page shows just the list until the user asks to add an item
function openForm() {
  form.hidden = false;
  showFormButton.hidden = true;
  showFormButton.setAttribute("aria-expanded", "true");
  input.focus();
}

// Closing discards whatever was typed
function closeForm() {
  closeScanner();
  barcode = "";
  barcodeStatus.textContent = "";
  form.reset();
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

input.addEventListener("input", showSuggestions);
input.addEventListener("blur", hideSuggestions);

input.addEventListener("keydown", (event) => {
  if (suggestions.hidden) {
    return;
  }

  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    const step = event.key === "ArrowDown" ? 1 : -1;
    highlightSuggestion(activeSuggestion < 0 && step < 0 ? -1 : activeSuggestion + step);
  } else if (event.key === "Enter" && activeSuggestion >= 0) {
    event.preventDefault();
    suggestions.children[activeSuggestion].click();
  } else if (event.key === "Escape") {
    event.preventDefault();
    hideSuggestions();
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
    const item = createItem(input.value, quantityInput.value, storeSelect.value, undefined, priceInput.value, brandInput.value, categorySelect.value);
    items = [...items, barcode ? { ...item, barcode } : item];
    saveItems();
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
