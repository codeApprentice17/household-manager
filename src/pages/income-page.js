import { INCOME_KEY } from "../data/keys.js";
import { formatPrice, formatDay } from "../data/format.js";
import { addOptions, createButton } from "../ui/dom.js";
import { INCOME_TYPES, createIncome, incomeEntries } from "../data/income.js";
import { addDueIncomeAndSay } from "../ui/notices.js";
import { loadList, saveList, signed } from "../data/storage.js";
import { localDay } from "../data/shopping-list.js";
import { firebaseConfig } from "../cloud/firebase-config.js";

const list = document.querySelector("#income-list");
const emptyMessage = document.querySelector("#income-empty-message");
const showButton = document.querySelector("#show-income-form");
const form = document.querySelector("#income-form");
const fields = Object.fromEntries(["date", "source", "amount", "type"].map((name) => [name, document.querySelector(`#income-${name}`)]));
const submitButton = form.querySelector("button[type='submit']");
const message = document.querySelector("#income-message");

let editingId = null;

function openForm(entry) {
  editingId = entry?.id ?? null;
  form.reset();
  fields.date.value = entry?.date ?? localDay(new Date());
  fields.source.value = entry?.source ?? "";
  fields.amount.value = entry?.amount ?? "";
  fields.type.value = entry?.type ?? INCOME_TYPES[0];
  submitButton.textContent = entry ? "Save" : "Add";
  message.textContent = "";
  form.hidden = false;
  showButton.hidden = true;
  fields.source.focus();
}

function closeForm() {
  editingId = null;
  form.hidden = true;
  showButton.hidden = false;
}

function createRow(entry) {
  const row = document.createElement("li");
  const source = document.createElement("strong");
  source.textContent = entry.source;
  const details = document.createElement("span");
  details.textContent = [formatPrice(entry.amount), entry.type, formatDay(entry.date), entry.addedBy && `added by ${entry.addedBy}`].filter(Boolean).join(" · ");

  const edit = createButton("Edit", `Edit ${entry.source} on ${formatDay(entry.date)}`, () => openForm(entry));
  edit.classList.add("edit-button");
  const remove = createButton("Delete", `Delete ${entry.source} on ${formatDay(entry.date)}`, () => {
    if (window.confirm(`Delete ${formatPrice(entry.amount)} from "${entry.source}"?`)) {
      saveList(INCOME_KEY, loadList(INCOME_KEY).filter((other) => other.id !== entry.id));
      closeForm();
      render();
    }
  });
  remove.classList.add("delete-button");

  row.append(source, details, edit, remove);
  return row;
}

function render() {
  const entries = incomeEntries(loadList(INCOME_KEY)).sort((a, b) => b.date.localeCompare(a.date));
  emptyMessage.hidden = entries.length > 0;
  list.replaceChildren(...entries.map(createRow));
}

showButton.addEventListener("click", () => openForm());
document.querySelector("#cancel-income").addEventListener("click", closeForm);

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const records = loadList(INCOME_KEY);
  const previous = records.find((record) => record.id === editingId);
  let entry;
  try {
    entry = createIncome(Object.fromEntries(Object.entries(fields).map(([name, field]) => [name, field.value])), previous?.id);
  } catch (error) {
    message.textContent = error.message;
    return;
  }
  // Editing keeps who first added it
  entry = previous ? { ...previous, ...entry } : signed(entry);
  saveList(INCOME_KEY, previous ? records.map((record) => (record.id === entry.id ? entry : record)) : [...records, entry]);
  closeForm();
  render();
});

addOptions(fields.type, INCOME_TYPES.map((type) => [type, type]));

function refresh() {
  // With cloud sync, repeating income is added once the latest data has arrived (see cloud.js)
  if (!firebaseConfig) {
    addDueIncomeAndSay();
  }
  render();
}

window.addEventListener("storage", refresh);
window.addEventListener("pageshow", refresh);
refresh();
