import { HISTORY_KEY, RECURRING_KEY } from "../data/keys.js";
import { addOptions, createButton } from "../ui/dom.js";
import { formatPrice, formatDay } from "../data/format.js";
import { createItem, localDay, CATEGORIES, STORE_CHOICES, CATEGORY_CHOICES } from "../data/shopping-list.js";
import { loadList, saveList } from "../data/storage.js";
import { addDueChargesAndSay, addDueIncomeAndSay } from "../ui/notices.js";
import { nextChargeDay, addDueCharges, restartedPlan, interval, dueDays, catchUpQuestion, UNIT_CHOICES } from "../data/recurring.js";
import { setUpRecurringIncome } from "./recurring-income.js";
import { firebaseConfig } from "../cloud/firebase-config.js";
import { moreDetails } from "../ui/more-details.js";

const list = document.querySelector("#recurring-list");
const emptyMessage = document.querySelector("#recurring-empty-message");
const showButton = document.querySelector("#show-recurring-form");
const form = document.querySelector("#recurring-form");
const fields = Object.fromEntries(
  ["name", "price", "every", "unit", "start", "store", "category"].map((name) => [name, document.querySelector(`#recurring-${name}`)])
);
const submitButton = form.querySelector("button[type='submit']");
const message = document.querySelector("#recurring-message");
// Store and category, which most recurring charges do without
const more = moreDetails(document.querySelector("#recurring-more"));

let editingId = null;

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
  more.show(Boolean(plan));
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
      details.textContent = `${formatPrice(plan.price)} ${interval(plan)} · next ${formatDay(nextChargeDay(plan))}`;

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
  const plan = restartedPlan({ ...details, every, unit: fields.unit.value }, previous, start, start === fields.start.dataset.original);
  // Past charges change spending and budgets, so say how many and which dates before adding them
  const today = localDay(new Date());
  const question = catchUpQuestion(dueDays(plan, loadList(HISTORY_KEY), today), today, { one: "charge", many: "charges", where: "the history" });
  if (question && !window.confirm(question)) {
    message.textContent = "Nothing was saved. To add only charges from now on, set the next charge date to today or later.";
    fields.start.focus();
    return;
  }
  saveList(RECURRING_KEY, previous ? plans.map((other) => (other.id === plan.id ? plan : other)) : [...plans, plan]);
  const added = addDueCharges();
  closeForm();
  render();
  document.querySelector("#recurring-status").textContent = added
    ? `Added ${added} ${added === 1 ? "charge" : "charges"} to the history.`
    : "";
});

addOptions(fields.unit, UNIT_CHOICES);
addOptions(fields.store, STORE_CHOICES);
addOptions(fields.category, CATEGORY_CHOICES);

const renderIncome = setUpRecurringIncome();

function refresh() {
  // With cloud sync, due charges are added once the latest data has arrived (see cloud.js)
  if (!firebaseConfig) {
    addDueChargesAndSay();
    addDueIncomeAndSay();
  }
  render();
  renderIncome();
}

window.addEventListener("storage", refresh);
window.addEventListener("pageshow", refresh);
refresh();
