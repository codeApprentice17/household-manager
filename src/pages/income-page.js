import { INCOME_KEY } from "../data/keys.js";
import { formatPrice, formatDay } from "../data/format.js";
import { addOptions } from "../ui/dom.js";
import { INCOME_TYPES, createIncome, incomeEntries } from "../data/income.js";
import { addDueIncomeAndSay } from "../ui/notices.js";
import { loadList, saveList, signed } from "../data/storage.js";
import { localDay } from "../data/shopping-list.js";
import { deleteButton, editButton, removeWithUndo } from "../ui/row-actions.js";
import { createSteps, fieldStep } from "../ui/steps.js";
import { firebaseConfig } from "../cloud/firebase-config.js";

const list = document.querySelector("#income-list");
const emptyMessage = document.querySelector("#income-empty-message");
const showButton = document.querySelector("#show-income-form");
const form = document.querySelector("#income-form");
const fields = Object.fromEntries(["date", "source", "amount", "type"].map((name) => [name, document.querySelector(`#income-${name}`)]));
const submitButton = form.querySelector("button[type='submit']");
const message = document.querySelector("#income-message");

let editingId = null;

const steps = createSteps(
  form,
  [
    fieldStep(fields.source, { required: true, ask: "Enter who it came from." }),
    fieldStep(fields.amount, { label: "Amount", required: true, value: () => (fields.amount.value === "" ? "" : `$${fields.amount.value}`), ask: "Enter an amount such as 1200." }),
    fieldStep(fields.date, { required: true, ask: "Enter the date it was received." }),
    fieldStep(fields.type, { normal: INCOME_TYPES[0], empty: INCOME_TYPES[0] })
  ],
  { submit: submitButton, cancel: document.querySelector("#cancel-income"), message }
);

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
  steps.start({ editing: Boolean(entry) });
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

  const named = `${entry.source} on ${formatDay(entry.date)}`;
  row.append(
    source,
    details,
    editButton(`Edit ${named}`, () => openForm(entry)),
    deleteButton(`Delete ${named}`, () =>
      removeWithUndo({
        question: `Delete ${formatPrice(entry.amount)} from "${entry.source}"?`,
        said: `Deleted ${formatPrice(entry.amount)} from ${entry.source}.`,
        keys: [INCOME_KEY],
        remove: () => {
          saveList(INCOME_KEY, loadList(INCOME_KEY).filter((other) => other.id !== entry.id));
          closeForm();
          render();
        }
      })
    )
  );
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
