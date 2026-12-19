import { createItem, toggleItem, purchaseCompleted, latestPurchases, totalPrice, filterHistory, sortHistory, localDay, VALID_STORES, CATEGORIES } from "./shopping-list.js";

import { spendingByPeriod, spendingByCategory, spendingByStore } from "./spending.js";

const STORAGE_KEY = "shopping-list-items";
const HISTORY_KEY = "shopping-list-history";
const form = document.querySelector("#item-form");
const input = document.querySelector("#item-input");
const quantityInput = document.querySelector("#item-quantity");
const storeSelect = document.querySelector("#item-store");
const priceInput = document.querySelector("#item-price");
const brandInput = document.querySelector("#item-brand");
const categorySelect = document.querySelector("#item-category");
const list = document.querySelector("#shopping-list");
const emptyMessage = document.querySelector("#empty-message");
const historyList = document.querySelector("#history-list");
const historyTable = document.querySelector("#history-table");
const filterForm = document.querySelector("#history-filters");
const filterText = document.querySelector("#filter-text");
const filterCategories = document.querySelector("#filter-categories");
const filterStores = document.querySelector("#filter-stores");
const filterFrom = document.querySelector("#filter-from");
const filterTo = document.querySelector("#filter-to");
const sortHeadings = [...historyTable.querySelectorAll("th[data-sort]")];
const spendingSection = document.querySelector("#spending");
const intervalSelect = document.querySelector("#spending-interval");
const spendingSummary = document.querySelector("#spending-summary");
const periodChart = document.querySelector("#spending-by-period");
const categoryChart = document.querySelector("#spending-by-category");
const storeChart = document.querySelector("#spending-by-store");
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
let editingItemId = null;
let sortKey = "purchasedAt";
let sortDirection = "descending";

function saveItems() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function formatPrice(amount) {
  return `$${amount.toFixed(2)}`;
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

// The same time of day on another date (YYYY-MM-DD), in the user's time zone
function moveToDay(isoDate, day) {
  const [year, month, date] = day.split("-").map(Number);
  const moved = new Date(isoDate);
  moved.setFullYear(year, month - 1, date);
  return moved.toISOString();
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

function createSelect(choices) {
  const select = document.createElement("select");
  for (const [value, text] of choices) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = text;
    select.append(option);
  }
  return select;
}

function closeEditor(id) {
  editingId = null;
  renderHistory();
  historyList.querySelector(`[data-id="${id}"] button`)?.focus();
}

function closeItemEditor(id) {
  editingItemId = null;
  render();
  list.querySelector(`[data-id="${id}"] button`)?.focus();
}

// Calls onSave with the validated details; entries with a purchase date can edit it too
function createEditForm(entry, { onSave, onCancel }) {
  const editForm = document.createElement("form");
  editForm.classList.add("edit-form");

  const storeControl = createSelect([["", "No store"], ...VALID_STORES.map((store) => [store, store])]);
  const categoryControl = createSelect(CATEGORIES.map((category) => [category, category]));

  const originalDate = entry.purchasedAt ? localDay(entry.purchasedAt) : null;

  const save = document.createElement("button");
  save.type = "submit";
  save.textContent = "Save";

  editForm.append(
    createField("Name", createInput("text", { required: true }), "name", entry.name),
    createField("Brand", createInput("text"), "brand", entry.brand ?? ""),
    createField("Category", categoryControl, "category", entry.category ?? CATEGORIES[0]),
    createField("Quantity", createInput("number", { min: "1", required: true }), "quantity", entry.quantity ?? 1),
    createField("Store", storeControl, "store", entry.store ?? ""),
    createField("Unit price", createInput("number", { min: "0", step: "0.01" }), "price", entry.price ?? "")
  );
  if (originalDate) {
    editForm.append(createField("Purchased", createInput("date", { required: true }), "purchasedAt", originalDate));
  }
  editForm.append(save, createButton("Cancel", "Cancel editing", onCancel));

  editForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const values = Object.fromEntries(
      [...editForm.querySelectorAll("[name]")].map((control) => [control.name, control.value])
    );

    try {
      const details = createItem(values.name, values.quantity, values.store, entry.id, values.price, values.brand, values.category);
      if (originalDate) {
        delete details.completed;
        // Keep the exact original timestamp unless the date was changed
        details.purchasedAt = values.purchasedAt === originalDate
          ? entry.purchasedAt
          : moveToDay(entry.purchasedAt, values.purchasedAt);
      }
      onSave(details);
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

function tickedValues(group) {
  return [...group.querySelectorAll("input:checked")].map((box) => box.value);
}

function filteredHistory() {
  return filterHistory(history, {
    text: filterText.value,
    categories: tickedValues(filterCategories),
    stores: tickedValues(filterStores),
    from: filterFrom.value,
    to: filterTo.value
  });
}

function visibleHistory() {
  const filtered = filteredHistory();
  // An entry being edited stays in view even if the filters no longer match it
  const shown = history.filter((entry) => entry.id === editingId || filtered.includes(entry));
  return sortHistory(shown, sortKey, sortDirection);
}

// How many periods the chart over time shows, counting back from the latest
const MAX_PERIODS = 24;

function periodLabel(start, interval) {
  const [year, month, day] = start.split("-").map(Number);
  const formats = {
    day: { month: "short", day: "numeric", year: "numeric" },
    week: { month: "short", day: "numeric", year: "numeric" },
    month: { month: "short", year: "numeric" },
    year: { year: "numeric" }
  };
  const label = new Date(year, month - 1, day).toLocaleDateString(undefined, formats[interval]);
  return interval === "week" ? `Week of ${label}` : label;
}

// Horizontal bars with every value written out, so the chart reads without color or hovering
function renderBars(chart, rows) {
  const largest = Math.max(0, ...rows.map((row) => row.amount));

  chart.replaceChildren(
    ...rows.map(({ label, amount }) => {
      const item = document.createElement("li");
      const name = document.createElement("span");
      name.classList.add("bar-label");
      name.textContent = label;

      const track = document.createElement("span");
      track.classList.add("bar-track");
      track.setAttribute("aria-hidden", "true");
      if (amount > 0) {
        const bar = document.createElement("span");
        bar.classList.add("bar");
        bar.style.width = `${(amount / largest) * 100}%`;
        track.append(bar);
      }

      const value = document.createElement("span");
      value.classList.add("bar-value");
      value.textContent = formatPrice(amount);

      item.append(name, track, value);
      return item;
    })
  );
}

// The charts cover the same entries as the filtered table
function renderSpending() {
  spendingSection.hidden = history.length === 0;

  const entries = filteredHistory();
  const interval = intervalSelect.value;
  const byCategory = spendingByCategory(entries);
  const periods = spendingByPeriod(entries, interval);
  const total = byCategory.reduce((cents, row) => cents + Math.round(row.amount * 100), 0) / 100;
  const unpriced = entries.filter((entry) => typeof entry.price !== "number").length;

  const notes = [`Total spent: ${formatPrice(total)}`];
  if (unpriced > 0) {
    notes.push(`${unpriced} ${unpriced === 1 ? "purchase has" : "purchases have"} no price and ${unpriced === 1 ? "is" : "are"} not counted`);
  }
  if (periods.length > MAX_PERIODS) {
    notes.push(`the chart over time shows the latest ${MAX_PERIODS} periods`);
  }
  spendingSummary.textContent = `${notes.join("; ")}.`;

  renderBars(periodChart, periods.slice(-MAX_PERIODS).map(({ start, amount }) => ({ label: periodLabel(start, interval), amount })));
  renderBars(categoryChart, byCategory.map(({ name, amount }) => ({ label: name, amount })));
  renderBars(storeChart, spendingByStore(entries).map(({ name, amount }) => ({ label: name, amount })));
}

function renderHistory() {
  hideSuggestions();
  renderSpending();

  // Reuse an open editor so that redrawing the list does not discard typing
  const openRow = historyList.querySelector("form")?.closest("tr");
  historyList.replaceChildren();
  historyTable.hidden = history.length === 0;
  filterForm.hidden = history.length === 0;

  const visible = visibleHistory();
  historyEmptyMessage.hidden = visible.length > 0;
  historyEmptyMessage.textContent = history.length === 0 ? "No purchases yet." : "No purchases match these filters.";

  for (const heading of sortHeadings) {
    if (heading.dataset.sort === sortKey) {
      heading.setAttribute("aria-sort", sortDirection);
    } else {
      heading.removeAttribute("aria-sort");
    }
  }

  for (const entry of visible) {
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
      cell.append(createEditForm(entry, {
        onSave: (details) => {
          history = history.map((other) => (other.id === entry.id ? details : other));
          saveHistory();
          closeEditor(entry.id);
        },
        onCancel: () => closeEditor(entry.id)
      }));
      row.append(cell);
      historyList.append(row);
      continue;
    }

    const date = document.createElement("time");
    date.dateTime = entry.purchasedAt;
    date.textContent = new Date(entry.purchasedAt).toLocaleDateString(undefined, { dateStyle: "medium" });

    const cells = [
      date,
      entry.name,
      entry.brand ?? "",
      entry.category ?? CATEGORIES[0],
      String(entry.quantity ?? 1),
      entry.store || "No store",
      typeof entry.price === "number" ? formatPrice(totalPrice(entry)) : "No price"
    ].map((content) => {
      const cell = document.createElement("td");
      cell.append(content);
      return cell;
    });
    cells[1].classList.add("item-name");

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
    renderHistory();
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

  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.textContent = `Delete ${item.name}`;
  deleteButton.classList.add("delete-button");
  deleteButton.addEventListener("click", () => {
    items = items.filter((other) => other.id !== item.id);
    saveItems();
    render();
  });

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

function addCheckboxes(group, choices) {
  for (const [value, text] of choices) {
    const label = document.createElement("label");
    const box = createInput("checkbox", { value });
    label.append(box, text);
    group.append(label);
  }
}

addCheckboxes(filterCategories, CATEGORIES.map((category) => [category, category]));
addCheckboxes(filterStores, [...VALID_STORES.map((store) => [store, store]), ["", "No store"]]);

intervalSelect.addEventListener("change", renderSpending);

filterForm.addEventListener("input", renderHistory);
filterForm.addEventListener("change", renderHistory);
filterForm.addEventListener("submit", (event) => event.preventDefault());
// The reset event fires before the fields are cleared, so redraw afterwards
filterForm.addEventListener("reset", () => {
  sortKey = "purchasedAt";
  sortDirection = "descending";
  setTimeout(renderHistory);
});

for (const heading of sortHeadings) {
  heading.querySelector("button").addEventListener("click", () => {
    const key = heading.dataset.sort;
    if (key === sortKey) {
      sortDirection = sortDirection === "ascending" ? "descending" : "ascending";
    } else {
      sortKey = key;
      // Dates start with the latest; everything else starts from A or the smallest
      sortDirection = key === "purchasedAt" ? "descending" : "ascending";
    }
    renderHistory();
  });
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
    items = [...items, createItem(input.value, quantityInput.value, storeSelect.value, undefined, priceInput.value, brandInput.value, categorySelect.value)];
    saveItems();
    input.value = "";
    hideSuggestions();
    quantityInput.value = "1";
    storeSelect.value = "";
    priceInput.value = "";
    brandInput.value = "";
    categorySelect.value = CATEGORIES[0];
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
