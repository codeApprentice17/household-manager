import { HISTORY_KEY, STORAGE_KEY, loadList, saveList, createButton, createInput } from "./common.js";
import { PANTRY_KEY, pantryItems, countItem, removeItems, addItem, editItem } from "./pantry.js";
import { itemsToBuy } from "./shopping-list.js";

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
  ["name", "brand", "quantity"].map((name) => [name, document.querySelector(`#pantry-${name}`)])
);
const submitButton = form.querySelector("button[type='submit']");
const message = document.querySelector("#pantry-message");
const status = document.querySelector("#pantry-status");

let editingId = null;

const currentItems = () => pantryItems(loadList(HISTORY_KEY), loadList(PANTRY_KEY));

function save(records) {
  saveList(PANTRY_KEY, records);
  status.textContent = "";
  render();
}

const count = (item, quantity) => save(countItem(loadList(PANTRY_KEY), item, quantity));

function openForm(item) {
  editingId = item?.id ?? null;
  form.reset();
  fields.name.value = item?.name ?? "";
  fields.brand.value = item?.brand ?? "";
  fields.quantity.value = item?.quantity ?? 1;
  submitButton.textContent = item ? "Save" : "Add";
  message.textContent = "";
  status.textContent = "";
  form.hidden = false;
  showButton.hidden = true;
  fields.name.focus();
}

function closeForm() {
  editingId = null;
  form.hidden = true;
  showButton.hidden = false;
}

function addToList(item) {
  const list = loadList(STORAGE_KEY);
  const added = itemsToBuy([item.name], list, loadList(HISTORY_KEY));
  // An item added by hand has no purchase to take the brand from
  const items = added.map((entry) => (entry.brand || !item.brand ? entry : { ...entry, brand: item.brand }));
  saveList(STORAGE_KEY, [...list, ...items]);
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

function createRow(item) {
  const row = document.createElement("li");
  row.dataset.id = item.id;

  const name = document.createElement("strong");
  name.textContent = item.name;
  const details = document.createElement("span");
  const bought = item.lastBought
    ? `last bought ${new Date(item.lastBought).toLocaleDateString(undefined, { dateStyle: "medium" })}`
    : "added by you";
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
  const edit = createButton("Edit", `Edit ${item.name}`, () => openForm(item));
  edit.classList.add("edit-button");
  const remove = createButton("Remove", `Remove ${item.name} from the pantry`, () => {
    const note = item.lastBought ? " It comes back when you buy it again." : "";
    if (window.confirm(`Remove "${item.name}" from the pantry?${note}`)) {
      closeForm();
      save(removeItems(loadList(PANTRY_KEY), [item]));
    }
  });
  remove.classList.add("delete-button");

  row.append(name, details, less, input, more, edit, remove);
  if (item.quantity === 0) {
    row.append(restockButton(item));
  }
  return row;
}

function render() {
  // Redrawing replaces the rows, so the control in use is found again afterwards
  const focused = document.activeElement?.closest("li[data-id]") && document.activeElement.getAttribute("aria-label");

  const items = currentItems();
  const stocked = items.filter((item) => item.quantity > 0);
  const empty = items.filter((item) => item.quantity === 0);
  lists.stocked.replaceChildren(...stocked.map(createRow));
  lists.empty.replaceChildren(...empty.map(createRow));
  usedUp.hidden = empty.length === 0;
  emptyMessage.hidden = items.length > 0;
  removeAllButton.hidden = items.length === 0;

  if (focused) {
    [...document.querySelectorAll("li[data-id] [aria-label]")].find((control) => control.getAttribute("aria-label") === focused)?.focus();
  }
}

showButton.addEventListener("click", () => openForm());
document.querySelector("#cancel-pantry").addEventListener("click", closeForm);

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const values = { name: fields.name.value, brand: fields.brand.value, quantity: Number(fields.quantity.value) };
  if (!values.name.trim() || fields.quantity.value === "" || !Number.isInteger(values.quantity) || values.quantity < 0) {
    message.textContent = "Enter a name and a quantity of 0 or more.";
    return;
  }

  const history = loadList(HISTORY_KEY);
  const records = loadList(PANTRY_KEY);
  if (editingId === null) {
    const added = addItem(history, records, values);
    closeForm();
    save(added.records);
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
});

removeAllButton.addEventListener("click", () => {
  const items = currentItems();
  if (window.confirm(`Remove all ${items.length} items from the pantry? Bought items come back when you buy them again. Your purchase history is kept.`)) {
    closeForm();
    save(removeItems(loadList(PANTRY_KEY), items));
  }
});

window.addEventListener("storage", render);
window.addEventListener("pageshow", render);
render();
