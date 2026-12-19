import { createItem, toggleItem, purchaseCompleted, latestPurchases, VALID_STORES } from "./shopping-list.js";

const STORAGE_KEY = "shopping-list-items";
const HISTORY_KEY = "shopping-list-history";
const form = document.querySelector("#item-form");
const input = document.querySelector("#item-input");
const quantityInput = document.querySelector("#item-quantity");
const storeSelect = document.querySelector("#item-store");
const priceInput = document.querySelector("#item-price");
const brandInput = document.querySelector("#item-brand");
const list = document.querySelector("#shopping-list");
const emptyMessage = document.querySelector("#empty-message");
const historyList = document.querySelector("#history-list");
const historyTable = document.querySelector("#history-table");
const suggestions = document.querySelector("#item-suggestions");
const historyEmptyMessage = document.querySelector("#history-empty-message");

function loadList(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

let items = loadList(STORAGE_KEY);
let history = loadList(HISTORY_KEY);
let editingId = null;

function saveItems() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function createPriceElement(price) {
  const element = document.createElement("span");
  element.classList.add("price");
  element.textContent = `$${price.toFixed(2)}`;
  return element;
}

function saveHistory() {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
}

function moveCompletedToHistory() {
  ({ items, history } = purchaseCompleted(items, history));
  // Save history first so a failed write cannot lose purchased items
  saveHistory();
  saveItems();
}

function createButton(text, label, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = text;
  button.setAttribute("aria-label", label);
  button.addEventListener("click", onClick);
  return button;
}

// The value format of a datetime-local input, in the user's time zone
function toLocalInputValue(isoDate) {
  const date = new Date(isoDate);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

function createField(labelText, control, name, value) {
  const label = document.createElement("label");
  control.name = name;
  control.value = value;
  label.append(labelText, control);
  return label;
}

function createInput(type, attributes = {}) {
  const element = document.createElement("input");
  element.type = type;
  Object.assign(element, attributes);
  return element;
}

function closeEditor(id) {
  editingId = null;
  renderHistory();
  historyList.querySelector(`[data-id="${id}"] button`)?.focus();
}

function createEditForm(entry) {
  const editForm = document.createElement("form");
  editForm.classList.add("history-form");

  const storeControl = document.createElement("select");
  for (const [value, text] of [["", "No store"], ...VALID_STORES.map((store) => [store, store])]) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = text;
    storeControl.append(option);
  }

  const originalDate = toLocalInputValue(entry.purchasedAt);

  const save = document.createElement("button");
  save.type = "submit";
  save.textContent = "Save";

  editForm.append(
    createField("Name", createInput("text", { required: true }), "name", entry.name),
    createField("Brand", createInput("text"), "brand", entry.brand ?? ""),
    createField("Quantity", createInput("number", { min: "1", required: true }), "quantity", entry.quantity ?? 1),
    createField("Store", storeControl, "store", entry.store ?? ""),
    createField("Price", createInput("number", { min: "0", step: "0.01" }), "price", entry.price ?? ""),
    createField("Purchased", createInput("datetime-local", { required: true }), "purchasedAt", originalDate),
    save,
    createButton("Cancel", "Cancel editing", () => closeEditor(entry.id))
  );

  editForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const values = Object.fromEntries(
      [...editForm.querySelectorAll("[name]")].map((control) => [control.name, control.value])
    );

    try {
      const { completed, ...details } = createItem(values.name, values.quantity, values.store, entry.id, values.price, values.brand);
      // Keep the exact original timestamp unless the date was changed
      const purchasedAt = values.purchasedAt === originalDate
        ? entry.purchasedAt
        : new Date(values.purchasedAt).toISOString();
      history = history.map((other) => (other.id === entry.id ? { ...details, purchasedAt } : other));
      saveHistory();
      closeEditor(entry.id);
    } catch {
      editForm.querySelector("input").focus();
    }
  });

  return editForm;
}

let activeSuggestion = -1;

function fillFrom(previous) {
  quantityInput.value = previous.quantity ?? 1;
  storeSelect.value = previous.store ?? "";
  priceInput.value = previous.price ?? "";
  brandInput.value = previous.brand ?? "";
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

function renderHistory() {
  hideSuggestions();

  // Reuse an open editor so that redrawing the list does not discard typing
  const openRow = historyList.querySelector("form")?.closest("tr");
  historyList.replaceChildren();
  historyEmptyMessage.hidden = history.length > 0;
  historyTable.hidden = history.length === 0;

  // Latest first, even after a purchase date has been edited
  const latestFirst = [...history].sort((a, b) => String(b.purchasedAt).localeCompare(String(a.purchasedAt)));

  for (const entry of latestFirst) {
    if (entry.id === editingId && openRow?.dataset.id === entry.id) {
      historyList.append(openRow);
      continue;
    }

    const row = document.createElement("tr");
    row.dataset.id = entry.id;

    if (entry.id === editingId) {
      // The editor spans the whole table width
      const cell = document.createElement("td");
      cell.colSpan = historyTable.querySelectorAll("thead th").length;
      cell.append(createEditForm(entry));
      row.append(cell);
      historyList.append(row);
      continue;
    }

    const date = document.createElement("time");
    date.dateTime = entry.purchasedAt;
    date.textContent = new Date(entry.purchasedAt).toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short"
    });

    const cells = [
      entry.name,
      entry.brand ?? "",
      String(entry.quantity ?? 1),
      entry.store || "No store",
      typeof entry.price === "number" ? `$${entry.price.toFixed(2)}` : "No price",
      date
    ].map((content) => {
      const cell = document.createElement("td");
      cell.append(content);
      return cell;
    });
    cells[0].classList.add("item-name");

    const editButton = createButton("Edit", `Edit ${entry.name} in history`, () => {
      editingId = entry.id;
      renderHistory();
      historyList.querySelector("form input")?.focus();
    });

    const deleteButton = createButton("Delete", `Delete ${entry.name} from history`, () => {
      history = history.filter((other) => other.id !== entry.id);
      saveHistory();
      renderHistory();
    });
    deleteButton.classList.add("delete-button");

    const actions = document.createElement("td");
    actions.classList.add("history-actions");
    actions.append(editButton, deleteButton);

    row.append(...cells, actions);
    historyList.append(row);
  }
}

function render() {
  list.replaceChildren();
  emptyMessage.hidden = items.length > 0;

  // Group items by store
  const itemsByStore = new Map();
  const noStoreItems = [];

  for (const item of items) {
    if (!item.store) {
      noStoreItems.push(item);
    } else {
      if (!itemsByStore.has(item.store)) {
        itemsByStore.set(item.store, []);
      }
      itemsByStore.get(item.store).push(item);
    }
  }

  // Sort items within each store alphabetically (case-insensitive)
  for (const [store, storeItems] of itemsByStore) {
    storeItems.sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
  }
  noStoreItems.sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));

  // Render sections in store order (Costco, Aldi, Walmart), then "No store"
  for (const store of VALID_STORES) {
    const storeItems = itemsByStore.get(store);
    if (!storeItems || storeItems.length === 0) {
      continue;
    }

    // Create section heading
    const heading = document.createElement("li");
    heading.classList.add("section-heading");
    heading.textContent = store;
    list.append(heading);

    // Render items for this store
    for (const item of storeItems) {
      const row = document.createElement("li");
      row.classList.toggle("completed", item.completed);

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = item.completed;
      checkbox.setAttribute("aria-label", `Mark ${item.name} ${item.completed ? "incomplete" : "complete"}`);
      checkbox.addEventListener("change", () => {
        items = toggleItem(items, item.id);
        moveCompletedToHistory();
        render();
        renderHistory();
      });

      const content = document.createElement("span");
      content.classList.add("item-content");
      
      const name = document.createElement("span");
      name.textContent = item.name;
      name.classList.add("item-name");

      const quantity = document.createElement("span");
      quantity.classList.add("quantity");
      quantity.textContent = `Qty: ${item.quantity ?? 1}`;

      const storeSpan = document.createElement("span");
      storeSpan.classList.add("store");
      storeSpan.textContent = item.store ?? "";

      content.append(name);
      if (item.brand) {
        const brand = document.createElement("span");
        brand.classList.add("brand");
        brand.textContent = item.brand;
        content.append(brand);
      }
      content.append(quantity, storeSpan);
      if (typeof item.price === "number") {
        content.append(createPriceElement(item.price));
      }
      row.append(checkbox, content);

      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.textContent = `Delete ${item.name}`;
      deleteButton.classList.add("delete-button");
      deleteButton.addEventListener("click", () => {
        items = items.filter(i => i.id !== item.id);
        saveItems();
        render();
      });

      row.append(deleteButton);
      list.append(row);
    }
  }

  // Render "No store" section if there are items without a store
  if (noStoreItems.length > 0) {
    const heading = document.createElement("li");
    heading.classList.add("section-heading");
    heading.textContent = "No store";
    list.append(heading);

    for (const item of noStoreItems) {
      const row = document.createElement("li");
      row.classList.toggle("completed", item.completed);

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = item.completed;
      checkbox.setAttribute("aria-label", `Mark ${item.name} ${item.completed ? "incomplete" : "complete"}`);
      checkbox.addEventListener("change", () => {
        items = toggleItem(items, item.id);
        moveCompletedToHistory();
        render();
        renderHistory();
      });

      const content = document.createElement("span");
      content.classList.add("item-content");
      
      const name = document.createElement("span");
      name.textContent = item.name;
      name.classList.add("item-name");

      const quantity = document.createElement("span");
      quantity.classList.add("quantity");
      quantity.textContent = `Qty: ${item.quantity ?? 1}`;

      const storeSpan = document.createElement("span");
      storeSpan.classList.add("store");
      storeSpan.textContent = "";

      content.append(name);
      if (item.brand) {
        const brand = document.createElement("span");
        brand.classList.add("brand");
        brand.textContent = item.brand;
        content.append(brand);
      }
      content.append(quantity, storeSpan);
      if (typeof item.price === "number") {
        content.append(createPriceElement(item.price));
      }
      row.append(checkbox, content);

      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.textContent = `Delete ${item.name}`;
      deleteButton.classList.add("delete-button");
      deleteButton.addEventListener("click", () => {
        items = items.filter(i => i.id !== item.id);
        saveItems();
        render();
      });

      row.append(deleteButton);
      list.append(row);
    }
  }
}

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
    items = [...items, createItem(input.value, quantityInput.value, storeSelect.value, undefined, priceInput.value, brandInput.value)];
    saveItems();
    input.value = "";
    hideSuggestions();
    quantityInput.value = "1";
    storeSelect.value = "";
    priceInput.value = "";
    brandInput.value = "";
    render();
    input.focus();
  } catch {
    input.focus();
  }
});

// Items ticked before they moved automatically are still on the saved list
if (items.some((item) => item.completed)) {
  moveCompletedToHistory();
}

render();
renderHistory();
