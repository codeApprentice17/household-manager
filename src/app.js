import { createItem, toggleItem, purchaseCompleted, VALID_STORES } from "./shopping-list.js";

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

function saveItems() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function createPriceElement(price) {
  const element = document.createElement("span");
  element.classList.add("price");
  element.textContent = `$${price.toFixed(2)}`;
  return element;
}

function renderHistory() {
  historyList.replaceChildren();
  historyEmptyMessage.hidden = history.length > 0;

  for (const entry of history) {
    const row = document.createElement("li");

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

    row.append(name, details, date);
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
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  saveItems();
  render();
  renderHistory();
});

render();
renderHistory();
