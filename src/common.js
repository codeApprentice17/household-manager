// Helpers shared by the pages. Nothing here touches the page when the module loads.
import { createItem, localDay, VALID_STORES, CATEGORIES } from "./shopping-list.js";
import { firebaseConfig } from "./firebase-config.js";
import { recordChanges } from "./sync.js";

export const STORAGE_KEY = "shopping-list-items";
export const HISTORY_KEY = "shopping-list-history";

export function loadList(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export function saveList(key, list) {
  if (firebaseConfig) {
    recordChanges(key, loadList(key), list);
  }
  localStorage.setItem(key, JSON.stringify(list));
}

export function formatPrice(amount) {
  return `$${amount.toFixed(2)}`;
}

export function createButton(text, label, onClick) {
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

export function createInput(type, attributes = {}) {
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

// Calls onSave with the validated details; entries with a purchase date can edit it too
export function createEditForm(entry, { onSave, onCancel }) {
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
      // Not on the form, but still true of the item after editing
      if (entry.barcode) {
        details.barcode = entry.barcode;
      }
      onSave(details);
    } catch {
      editForm.querySelector("input").focus();
    }
  });

  return editForm;
}

export function tickedValues(group) {
  return [...group.querySelectorAll("input:checked")].map((box) => box.value);
}

export function addCheckboxes(group, choices) {
  for (const [value, text] of choices) {
    const label = document.createElement("label");
    const box = createInput("checkbox", { value });
    label.append(box, text);
    group.append(label);
  }
}

