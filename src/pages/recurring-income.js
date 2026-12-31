// The repeating income half of the Recurring page
import { INCOME_KEY } from "../data/keys.js";
import { addOptions } from "../ui/dom.js";
import { formatPrice, formatDay } from "../data/format.js";
import { localDay } from "../data/shopping-list.js";
import { INCOME_TYPES, incomeDetails, incomeEntries, incomePlans } from "../data/income.js";
import { nextChargeDay, addDueIncome, restartedPlan, interval, UNIT_CHOICES } from "../data/recurring.js";
import { loadList, saveList } from "../data/storage.js";
import { agreeToBacklog } from "../ui/notices.js";
import { deleteButton, editButton, removeWithUndo } from "../ui/row-actions.js";
import { createSteps, fieldStep } from "../ui/steps.js";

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

  const steps = createSteps(
    form,
    [
      fieldStep(fields.source, { required: true, ask: "Enter who pays it, such as an employer." }),
      fieldStep(fields.amount, { label: "Amount", required: true, value: () => (fields.amount.value === "" ? "" : `$${fields.amount.value}`), ask: "Enter an amount such as 1200." }),
      fieldStep(fields.every, {
        label: "Repeats",
        required: true,
        fields: [fields.every, fields.unit],
        parts: [document.querySelector("#paid-every-step")],
        value: () => (fields.every.value === "" ? "" : interval({ every: Number(fields.every.value), unit: fields.unit.value })),
        ask: "Enter how often it repeats, as a whole number."
      }),
      fieldStep(fields.start, { required: true, parts: [fields.start.closest("label"), document.querySelector("#paid-start-hint")], ask: "Enter the pay date." }),
      fieldStep(fields.type, { normal: INCOME_TYPES[0], empty: INCOME_TYPES[0] })
    ],
    { submit: submitButton, cancel: document.querySelector("#cancel-paid"), message }
  );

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
    steps.start({ editing: Boolean(plan) });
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
        row.append(
          source,
          details,
          editButton(`Edit repeating ${plan.source}`, () => openForm(plan)),
          deleteButton(`Delete repeating ${plan.source}`, () =>
            removeWithUndo({
              question: `Stop the repeating income "${plan.source}"? What has been received stays listed.`,
              said: `Stopped ${plan.source}.`,
              keys: [INCOME_KEY],
              remove: () => {
                saveList(INCOME_KEY, loadList(INCOME_KEY).filter((other) => other.id !== plan.id));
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
    if (!agreeToBacklog(plan, incomeEntries(records), { amount: plan.amount, one: "payment", many: "payments", where: "income" })) {
      steps.show("paid-start");
      message.textContent = "Nothing was saved. To leave out past payments, enter the next date you will be paid.";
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
