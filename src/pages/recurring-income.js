// The repeating income half of the Recurring page
import { INCOME_KEY } from "../data/keys.js";
import { addOptions, createButton } from "../ui/dom.js";
import { formatPrice, formatDay } from "../data/format.js";
import { localDay } from "../data/shopping-list.js";
import { INCOME_TYPES, incomeDetails, incomePlans, incomeEntries } from "../data/income.js";
import { nextChargeDay, addDueIncome, restartedPlan, interval, dueDays, catchUpQuestion, UNIT_CHOICES } from "../data/recurring.js";
import { loadList, saveList } from "../data/storage.js";

// Returns a function that redraws the list
export function setUpRecurringIncome() {
  const list = document.querySelector("#paid-list");
  const emptyMessage = document.querySelector("#paid-empty-message");
  const showButton = document.querySelector("#show-paid-form");
  const form = document.querySelector("#paid-form");
  const fields = Object.fromEntries(["source", "amount", "type", "every", "unit", "start"].map((name) => [name, document.querySelector(`#paid-${name}`)]));
  const submitButton = form.querySelector("button[type='submit']");
  const message = document.querySelector("#paid-message");
  const status = document.querySelector("#paid-status");

  let editingId = null;

  function openForm(plan) {
    editingId = plan?.id ?? null;
    form.reset();
    fields.source.value = plan?.source ?? "";
    fields.amount.value = plan?.amount ?? "";
    fields.type.value = plan?.type ?? INCOME_TYPES[0];
    fields.every.value = plan?.every ?? 2;
    fields.unit.value = plan?.unit ?? "week";
    fields.start.value = plan ? nextChargeDay(plan) : localDay(new Date());
    fields.start.dataset.original = fields.start.value;
    submitButton.textContent = plan ? "Save" : "Add";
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

  function render() {
    const plans = incomePlans(loadList(INCOME_KEY)).sort((a, b) => nextChargeDay(a).localeCompare(nextChargeDay(b)));
    emptyMessage.hidden = plans.length > 0;
    list.replaceChildren(
      ...plans.map((plan) => {
        const row = document.createElement("li");
        const source = document.createElement("strong");
        source.textContent = plan.source;
        const details = document.createElement("span");
        details.textContent = `${formatPrice(plan.amount)} ${interval(plan)} · next ${formatDay(nextChargeDay(plan))}`;
        const edit = createButton("Edit", `Edit repeating ${plan.source}`, () => openForm(plan));
        edit.classList.add("edit-button");
        const remove = createButton("Delete", `Delete repeating ${plan.source}`, () => {
          if (window.confirm(`Stop the repeating income "${plan.source}"? What has been received stays listed.`)) {
            saveList(INCOME_KEY, loadList(INCOME_KEY).filter((other) => other.id !== plan.id));
            closeForm();
            render();
          }
        });
        remove.classList.add("delete-button");
        row.append(source, details, edit, remove);
        return row;
      })
    );
  }

  showButton.addEventListener("click", () => openForm());
  document.querySelector("#cancel-paid").addEventListener("click", closeForm);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const records = loadList(INCOME_KEY);
    const previous = records.find((record) => record.id === editingId);
    const every = Number(fields.every.value);
    const start = fields.start.value;
    let details;
    try {
      details = incomeDetails({ source: fields.source.value, amount: fields.amount.value, type: fields.type.value });
    } catch (error) {
      message.textContent = error.message;
      return;
    }
    if (!start || !Number.isInteger(every) || every < 1) {
      message.textContent = "Enter how often it repeats and the pay date.";
      return;
    }
    const plan = restartedPlan(
      { id: previous?.id ?? crypto.randomUUID(), ...details, every, unit: fields.unit.value },
      previous,
      start,
      start === fields.start.dataset.original
    );
    // Past payments change cash flow, so say how many and which dates before adding them
    const today = localDay(new Date());
    const question = catchUpQuestion(dueDays(plan, incomeEntries(records), today), today, { one: "payment", many: "payments", where: "your income" });
    if (question && !window.confirm(question)) {
      message.textContent = "Nothing was saved. To add only payments from now on, set the next pay date to today or later.";
      fields.start.focus();
      return;
    }
    saveList(INCOME_KEY, previous ? records.map((record) => (record.id === plan.id ? plan : record)) : [...records, plan]);
    const added = addDueIncome();
    closeForm();
    render();
    status.textContent = added ? `Added ${added} ${added === 1 ? "payment" : "payments"} to income.` : "";
  });

  addOptions(fields.type, INCOME_TYPES.map((type) => [type, type]));
  addOptions(fields.unit, UNIT_CHOICES);
  return render;
}
