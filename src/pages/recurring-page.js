import { RECURRING_KEY, HISTORY_KEY } from "../data/keys.js";
import { addOptions } from "../ui/dom.js";
import { formatPrice, formatDay } from "../data/format.js";
import { createItem, localDay, CATEGORIES, CATEGORY_CHOICES } from "../data/shopping-list.js";
import { loadList, saveList } from "../data/storage.js";
import { agreeToBacklog, addDueChargesAndSay, addDueIncomeAndSay } from "../ui/notices.js";
import { nextChargeDay, addDueCharges, restartedPlan, interval, UNIT_CHOICES } from "../data/recurring.js";
import { setUpRecurringIncome } from "./recurring-income.js";
import { deleteButton, editButton, removeWithUndo } from "../ui/row-actions.js";
import { createSteps, fieldStep } from "../ui/steps.js";
import { storeToSave, wireStoreField } from "../ui/store-field.js";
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

const steps = createSteps(
  form,
  [
    fieldStep(fields.name, { required: true }),
    fieldStep(fields.price, { label: "Amount", required: true, value: () => (fields.price.value === "" ? "" : `$${fields.price.value}`), ask: "Enter an amount such as 15.49." }),
    fieldStep(fields.every, {
      label: "Repeats",
      required: true,
      fields: [fields.every, fields.unit],
      parts: [document.querySelector("#recurring-every-step")],
      value: () => (fields.every.value === "" ? "" : interval({ every: Number(fields.every.value), unit: fields.unit.value })),
      ask: "Enter how often it repeats, as a whole number."
    }),
    fieldStep(fields.start, { required: true, parts: [fields.start.closest("label"), document.querySelector("#recurring-start-hint")], ask: "Enter the charge date." }),
    fieldStep(fields.store, { label: "Store", empty: "No store", parts: [document.querySelector("#recurring-store-step")] }),
    fieldStep(fields.category, { normal: CATEGORIES[0], empty: CATEGORIES[0] })
  ],
  { submit: submitButton, cancel: document.querySelector("#cancel-recurring"), message }
);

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
  steps.start({ editing: Boolean(plan) });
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

      row.append(
        name,
        details,
        editButton(`Edit ${plan.name}`, () => openForm(plan)),
        deleteButton(`Delete ${plan.name}`, () =>
          removeWithUndo({
            question: `Stop the recurring purchase "${plan.name}"? Past charges stay in the history.`,
            said: `Stopped ${plan.name}.`,
            keys: [RECURRING_KEY],
            remove: () => {
              saveList(RECURRING_KEY, loadList(RECURRING_KEY).filter((other) => other.id !== plan.id));
              closeForm();
              render();
            }
          })
        )
      );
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
    checked = createItem(fields.name.value, 1, storeToSave(fields.store.value, previous?.id), previous?.id, fields.price.value, "", fields.category.value);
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
  if (!agreeToBacklog(plan, loadList(HISTORY_KEY), { amount: plan.price, one: "charge", many: "charges", where: "purchases" })) {
    steps.show("recurring-start");
    message.textContent = "Nothing was saved. To leave out past charges, enter the next date it will be charged.";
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
wireStoreField(fields.store, document.querySelector("#recurring-store-suggestions"));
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
