import { createItem, toggleItem } from "./shopping-list.js";

const STORAGE_KEY = "shopping-list-items";
const form = document.querySelector("#item-form");
const input = document.querySelector("#item-input");
const list = document.querySelector("#shopping-list");
const emptyMessage = document.querySelector("#empty-message");

function loadItems() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

let items = loadItems();

function saveItems() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function render() {
  list.replaceChildren();
  emptyMessage.hidden = items.length > 0;

  for (const item of items) {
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

    const name = document.createElement("span");
    name.textContent = item.name;

    row.append(checkbox, name);
    list.append(row);
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();

  try {
    items = [...items, createItem(input.value)];
    saveItems();
    input.value = "";
    render();
    input.focus();
  } catch {
    input.focus();
  }
});

render();
