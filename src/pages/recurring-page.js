import { createItem, localDay, VALID_STORES, CATEGORIES } from "../data/shopping-list.js";
import { loadList, saveList, formatPrice, createButton } from "../ui/common.js";
import { RECURRING_KEY, nextChargeDay, addDueCharges } from "../data/recurring.js";
import { firebaseConfig } from "../cloud/firebase-config.js";

const list = document.querySelector("#recurring-list");
const emptyMessage = document.querySelector("#recurring-empty-message");
const showButton = document.querySelector("#show-recurring-form");
const form = document.querySelector("#recurring-form");
const fields = Object.fromEntries(
  ["name", "price", "every", "unit", "start", "store", "category"].map((name) => [name, document.querySelector(`#recurring-${name}`)])
);
const submitButton = form.querySelector("button[type='submit']");
const message = document.querySelector("#recurring-message");

let editingId = null;

function addOptions(select, choices) {
  for (const [value, text] of choices) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = text;
    select.append(option);
  }
}

const showDay = (day) => {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date).toLocaleDateString(undefined, { dateStyle: "medium" });
};

const interval = ({ every, unit }) => (every === 1 ? `every ${unit}` : `every ${every} ${unit}s`);

function openForm(plan) {
  editingId = plan?.id ?? null;
  form.reset();
  fields.name.value = plan?.name ?? "";
  fields.price.value = plan?.price ?? "";
  fields.every.value = plan?.every ?? 1;
  fields.unit.value = plan?.unit ?? "month";
  fields.start.value = plan ? nextChargeDay(plan) : localDay(new Date());
  fields.start.dataset.original = fields.start.value;
  fields.store.value = plan?.store ?? "";
  fields.category.value = plan?.category ?? CATEGORIES[0];
  submitButton.textContent = plan ? "Save" : "Add";
  message.textContent = "";
  form.hidden = false;
  showButton.hidden = true;
  fields.name.focus();
}

function closeForm() {
  editingId = null;
  form.hidden = true;
  showButton.hidden = false;
}

function render() {
  const plans = loadList(RECURRING_KEY).sort((a, b) => nextChargeDay(a).localeCompare(nextChargeDay(b)));
  emptyMessage.hidden = plans.length > 0;
  list.replaceChildren(
    ...plans.map((plan) => {
      const row = document.createElement("li");
      const name = document.createElement("strong");
      name.textContent = plan.name;
      const details = document.createElement("span");
      details.textContent = `${formatPrice(plan.price)} ${interval(plan)} · next ${showDay(nextChargeDay(plan))}`;

      const editButton = createButton("Edit", `Edit ${plan.name}`, () => openForm(plan));
      editButton.classList.add("edit-button");
      const deleteButton = createButton("Delete", `Delete ${plan.name}`, () => {
        if (window.confirm(`Stop the recurring purchase "${plan.name}"? Past charges stay in the history.`)) {
          saveList(RECURRING_KEY, loadList(RECURRING_KEY).filter((other) => other.id !== plan.id));
          closeForm();
          render();
        }
      });
      deleteButton.classList.add("delete-button");

      row.append(name, details, editButton, deleteButton);
      return row;
    })
  );
}

showButton.addEventListener("click", () => openForm());
document.querySelector("#cancel-recurring").addEventListener("click", closeForm);

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const plans = loadList(RECURRING_KEY);
  const previous = plans.find((plan) => plan.id === editingId);
  const every = Number(fields.every.value);
  const start = fields.start.value;

  let checked;
  try {
    checked = createItem(fields.name.value, 1, fields.store.value, previous?.id, fields.price.value, "", fields.category.value);
  } catch (error) {
    message.textContent = error.message;
    return;
  }
  if (checked.price === undefined || !start || !Number.isInteger(every) || every < 1) {
    message.textContent = "Enter an amount, how often it repeats and the charge date.";
    return;
  }

  const { completed, quantity, ...details } = checked;
  // An untouched date keeps the original start, so month-end charges stay at month end
  const kept = previous && start === fields.start.dataset.original;
  const plan = {
    ...details,
    every,
    unit: fields.unit.value,
    start: kept ? previous.start : start,
    paidThrough: kept ? previous.paidThrough ?? "" : ""
  };
  // A new interval counts from the date shown
  if (kept && (plan.every !== previous.every || plan.unit !== previous.unit)) {
    plan.start = start;
    plan.paidThrough = "";
  }
  saveList(RECURRING_KEY, previous ? plans.map((other) => (other.id === plan.id ? plan : other)) : [...plans, plan]);
  const added = addDueCharges();
  closeForm();
  render();
  document.querySelector("#recurring-status").textContent = added
    ? `Added ${added} ${added === 1 ? "charge" : "charges"} to the history.`
    : "";
});

addOptions(fields.unit, [["week", "weeks"], ["month", "months"], ["year", "years"]]);
addOptions(fields.store, [["", "No store"], ...VALID_STORES.map((store) => [store, store])]);
addOptions(fields.category, CATEGORIES.map((category) => [category, category]));

function refresh() {
  // With cloud sync, due charges are added once the latest data has arrived (see cloud.js)
  if (!firebaseConfig) {
    addDueCharges();
  }
  render();
}

window.addEventListener("storage", refresh);
window.addEventListener("pageshow", refresh);
refresh();
