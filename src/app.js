import { createItem, toggleItem, purchaseCompleted, latestPurchases, VALID_STORES } from "./shopping-list.js";

const STORAGE_KEY = "shopping-list-items";
const HISTORY_KEY = "shopping-list-history";
const form = document.querySelector("#item-form");
const input = document.querySelector("#item-input");
const quantityInput = document.querySelector("#item-quantity");
const storeSelect = document.querySelector("#item-store");
const priceInput = document.querySelector("#item-price");
const list = document.querySelector("#shopping-list");
const emptyMessage = document.querySelector("#empty-message");
const deleteAllButton = document.querySelector("#delete-all");
const purchaseButton = document.querySelector("#purchase-completed");
const historyList = document.querySelector("#history-list");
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
  storeControl.required = true;
  for (const [value, text] of [["", "Select a store"], ...VALID_STORES.map((store) => [store, store])]) {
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
      const { completed, ...details } = createItem(values.name, values.quantity, values.store, entry.id, values.price);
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

function renderSuggestions() {
  suggestions.replaceChildren(
    ...[...latestPurchases(history).values()].map((entry) => {
      const option = document.createElement("option");
      option.value = entry.name;
      return option;
    })
  );
}

function renderHistory() {
  renderSuggestions();

  // Reuse an open editor so that redrawing the list does not discard typing
  const openRow = historyList.querySelector("form")?.parentElement;
  historyList.replaceChildren();
  historyEmptyMessage.hidden = history.length > 0;

  for (const entry of history) {
    if (entry.id === editingId && openRow?.dataset.id === entry.id) {
      historyList.append(openRow);
      continue;
    }

    const row = document.createElement("li");
    row.dataset.id = entry.id;

    if (entry.id === editingId) {
      row.append(createEditForm(entry));
      historyList.append(row);
      continue;
    }

    const name = document.createElement("span");
    name.classList.add("item-name");
    name.textContent = entry.name;

    const details = document.createElement("span");
    details.classList.add("history-details");
    details.textContent = [
      `Qty: ${entry.quantity ?? 1}`,
      entry.store || "No store",
      typeof entry.price === "number" ? `$${entry.price.toFixed(2)}` : "No price"
    ].join(" · ");

    const date = document.createElement("time");
    date.dateTime = entry.purchasedAt;
    date.textContent = new Date(entry.purchasedAt).toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short"
    });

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

    row.append(name, details, date, editButton, deleteButton);
    historyList.append(row);
  }
}

function render() {
  list.replaceChildren();
  emptyMessage.hidden = items.length > 0;

  // Update delete all button state
  if (deleteAllButton) {
    deleteAllButton.disabled = items.length === 0;
  }

  purchaseButton.disabled = !items.some((item) => item.completed);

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
        saveItems();
        render();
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

      content.append(name, quantity, storeSpan);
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
        saveItems();
        render();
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

      content.append(name, quantity, storeSpan);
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

// Fill in the last purchase's details once a known name has been entered.
// "change" rather than "input", so typing past a shorter name fills nothing.
input.addEventListener("change", () => {
  const previous = latestPurchases(history).get(input.value.trim().toLowerCase());
  if (!previous) {
    return;
  }

  quantityInput.value = previous.quantity ?? 1;
  storeSelect.value = previous.store ?? "";
  priceInput.value = previous.price ?? "";
});

form.addEventListener("submit", (event) => {
  event.preventDefault();

  try {
    items = [...items, createItem(input.value, quantityInput.value, storeSelect.value, undefined, priceInput.value)];
    saveItems();
    input.value = "";
    quantityInput.value = "1";
    storeSelect.value = "";
    priceInput.value = "";
    render();
    input.focus();
  } catch {
    input.focus();
  }
});

if (deleteAllButton) {
  deleteAllButton.addEventListener("click", () => {
    items = [];
    saveItems();
    render();
  });
}

purchaseButton.addEventListener("click", () => {
  ({ items, history } = purchaseCompleted(items, history));
  // Save history first so a failed write cannot lose purchased items
  saveHistory();
  saveItems();
  render();
  renderHistory();
});

render();
renderHistory();
