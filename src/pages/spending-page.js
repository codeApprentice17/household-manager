import { HISTORY_KEY, BUDGETS_KEY } from "../data/keys.js";
import { formatPrice, dayToDate } from "../data/format.js";
import { filterHistory, VALID_STORES, CATEGORIES } from "../data/shopping-list.js";
import { spendingByPeriod, spendingByCategory, spendingByStore, presetRange } from "../data/spending.js";
import { createSteps, fieldStep } from "../ui/steps.js";
import { setUpSidebar } from "../ui/sidebar.js";
import { loadList, saveList } from "../data/storage.js";
import { readLimit, budgetStatus } from "../data/budgets.js";

// Enough to show every day of any one month
const MAX_PERIODS = 62;

const form = document.querySelector("#spending-range");
const fromInput = document.querySelector("#spending-from");
const toInput = document.querySelector("#spending-to");
const intervalSelect = document.querySelector("#spending-interval");
const summary = document.querySelector("#spending-summary");
const periodChart = document.querySelector("#spending-by-period");
const categoryChart = document.querySelector("#spending-by-category");
const storeChart = document.querySelector("#spending-by-store");
const caption = document.querySelector("#spending-caption");
const showFilterCount = setUpSidebar();
const categoryFilter = document.querySelector("#spending-categories");
const storeFilter = document.querySelector("#spending-stores");
const clearButton = document.querySelector("#spending-clear");
const presetButtons = [...document.querySelectorAll("#spending-presets button")];

function periodLabel(start, interval) {
  const formats = {
    day: { month: "short", day: "numeric", year: "numeric" },
    week: { month: "short", day: "numeric", year: "numeric" },
    month: { month: "short", year: "numeric" },
    year: { year: "numeric" }
  };
  const label = dayToDate(start).toLocaleDateString(undefined, formats[interval]);
  return interval === "week" ? `Week of ${label}` : label;
}

// Horizontal bars with every value written out, so the chart reads without color or hovering
function renderBars(chart, rows) {
  const largest = Math.max(0, ...rows.map((row) => row.amount));

  chart.replaceChildren(
    ...rows.map(({ label, amount }) => {
      const item = document.createElement("li");
      const name = document.createElement("span");
      name.classList.add("bar-label");
      name.textContent = label;

      const track = document.createElement("span");
      track.classList.add("bar-track");
      track.setAttribute("aria-hidden", "true");
      if (amount > 0) {
        const bar = document.createElement("span");
        bar.classList.add("bar");
        bar.style.width = `${(amount / largest) * 100}%`;
        track.append(bar);
      }

      const value = document.createElement("span");
      value.classList.add("bar-value");
      value.textContent = formatPrice(amount);

      item.append(name, track, value);
      return item;
    })
  );
}

function tickedValues(group) {
  return [...group.querySelectorAll("input:checked")].map((box) => box.value);
}

function addCheckboxes(group, choices) {
  for (const [value, text] of choices) {
    const label = document.createElement("label");
    const box = document.createElement("input");
    box.type = "checkbox";
    box.value = value;
    label.append(box, text);
    group.append(label);
  }
}

const budgetList = document.querySelector("#budget-list");
const budgetNote = document.querySelector("#budgets-note");
const budgetForm = document.querySelector("#budget-form");
const budgetFields = document.querySelector("#budget-fields");
const budgetMessage = document.querySelector("#budget-message");
const editBudgets = document.querySelector("#edit-budgets");

// Always the current calendar month, whatever the filters show
function renderBudgets() {
  const rows = budgetStatus(loadList(HISTORY_KEY), loadList(BUDGETS_KEY));
  const month = new Date().toLocaleDateString(undefined, { month: "long", year: "numeric" });
  budgetNote.textContent = rows.length > 0 ? `${month}, all purchases. The filters do not apply.` : "No budgets set.";
  editBudgets.textContent = rows.length > 0 ? "Edit budgets" : "Set budgets";
  budgetList.replaceChildren(
    ...rows.map(({ category, limit, spent, left }) => {
      const item = document.createElement("li");
      item.classList.toggle("over", left < 0);
      const name = document.createElement("strong");
      name.textContent = category;
      const amounts = document.createElement("span");
      amounts.textContent = `${formatPrice(spent)} of ${formatPrice(limit)}`;
      // The wording says it too, so going over does not rest on color
      const remaining = document.createElement("span");
      remaining.classList.add("budget-left");
      remaining.textContent = left < 0 ? `⚠ Over by ${formatPrice(-left)}` : `${formatPrice(left)} left`;
      const track = document.createElement("span");
      track.classList.add("budget-track");
      track.setAttribute("aria-hidden", "true");
      const bar = document.createElement("span");
      bar.style.width = `${Math.min(100, (spent / limit) * 100)}%`;
      track.append(bar);
      item.append(name, amounts, track, remaining);
      return item;
    })
  );
}

function showBudgetForm(show) {
  budgetForm.hidden = !show;
  editBudgets.hidden = show;
}

// The boxes are made when first asked for, and kept, so that the steps keep to the same ones
let budgetSteps = null;
function setUpBudgetForm() {
  budgetFields.replaceChildren(
    ...CATEGORIES.map((category) => {
      const label = document.createElement("label");
      const input = document.createElement("input");
      Object.assign(input, { type: "number", min: "0", step: "0.01", inputMode: "decimal" });
      input.dataset.category = category;
      label.append(`${category} ($)`, input);
      return label;
    })
  );
  budgetSteps = createSteps(
    budgetForm,
    [...budgetFields.querySelectorAll("input")].map((input) => ({
      ...fieldStep(input, {
        label: input.dataset.category,
        empty: "No budget",
        value: () => (input.value === "" ? "" : `$${input.value} a month`),
        ask: "Enter an amount such as 250, or leave it empty."
      }),
      id: input.dataset.category
    })),
    { submit: budgetForm.querySelector("button[type='submit']"), cancel: document.querySelector("#cancel-budgets"), message: budgetMessage }
  );
}

editBudgets.addEventListener("click", () => {
  const limits = new Map(loadList(BUDGETS_KEY).map((budget) => [budget.id, budget.amount]));
  if (!budgetSteps) {
    setUpBudgetForm();
  }
  for (const input of budgetFields.querySelectorAll("input")) {
    input.value = limits.get(input.dataset.category) ?? "";
  }
  budgetMessage.textContent = "";
  showBudgetForm(true);
  budgetSteps.start({ editing: true });
});

document.querySelector("#cancel-budgets").addEventListener("click", () => showBudgetForm(false));

budgetForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const budgets = [];
  for (const input of budgetFields.querySelectorAll("input")) {
    const { category } = input.dataset;
    try {
      // Text a number box cannot read shows up as empty, which would silently remove the budget
      const amount = readLimit(category, input.validity.badInput ? "?" : input.value);
      if (amount !== null) {
        budgets.push({ id: category, amount });
      }
    } catch (error) {
      budgetMessage.textContent = error.message;
      input.focus();
      return;
    }
  }
  saveList(BUDGETS_KEY, budgets);
  showBudgetForm(false);
  renderBudgets();
});

function render() {
  renderBudgets();
  const from = fromInput.value;
  const to = toInput.value;
  const backwards = Boolean(from && to && from > to);
  const categories = tickedValues(categoryFilter);
  const stores = tickedValues(storeFilter);
  const ticked = categories.length + stores.length > 0;
  const entries = backwards ? [] : filterHistory(loadList(HISTORY_KEY), { from, to, categories, stores });
  clearButton.disabled = !ticked;
  showFilterCount(categories.length + stores.length);
  const interval = intervalSelect.value;

  // On a phone the range fields scroll out of view, so the page says which one it is showing
  const day = (value) => (value ? periodLabel(value, "day") : "any date");
  caption.textContent = `${day(from)} – ${day(to)}, by ${interval}`;

  // Mark the preset, if any, that matches what is showing
  for (const button of presetButtons) {
    const preset = presetRange(button.dataset.preset, new Date());
    const matches = preset.from === from && preset.to === to && preset.interval === interval;
    button.setAttribute("aria-pressed", String(matches));
  }
  const byCategory = spendingByCategory(entries);
  const periods = spendingByPeriod(entries, interval, { from, to });
  const total = byCategory.reduce((cents, row) => cents + Math.round(row.amount * 100), 0) / 100;
  const unpriced = entries.filter((entry) => typeof entry.price !== "number").length;

  if (backwards) {
    summary.textContent = "The From date is after the To date.";
  } else if (entries.length === 0) {
    summary.textContent = ticked ? "No purchases in this date range match these filters." : "No purchases in this date range.";
  } else {
    const notes = [`Total spent: ${formatPrice(total)}`];
    if (unpriced > 0) {
      notes.push(`${unpriced} ${unpriced === 1 ? "purchase has" : "purchases have"} no price and ${unpriced === 1 ? "is" : "are"} not counted`);
    }
    if (periods.length > MAX_PERIODS) {
      notes.push(`the chart over time shows the latest ${MAX_PERIODS} periods`);
    }
    summary.textContent = `${notes.join("; ")}.`;
  }

  renderBars(periodChart, periods.slice(-MAX_PERIODS).map(({ start, amount }) => ({ label: periodLabel(start, interval), amount })));
  renderBars(categoryChart, byCategory.map(({ name, amount }) => ({ label: name, amount })));
  renderBars(storeChart, spendingByStore(entries).map(({ name, amount }) => ({ label: name, amount })));
}

function applyPreset(name) {
  const preset = presetRange(name, new Date());
  fromInput.value = preset.from;
  toInput.value = preset.to;
  intervalSelect.value = preset.interval;
}

for (const button of presetButtons) {
  button.addEventListener("click", () => {
    applyPreset(button.dataset.preset);
    render();
  });
}

addCheckboxes(categoryFilter, CATEGORIES.map((category) => [category, category]));
addCheckboxes(storeFilter, [...VALID_STORES.map((store) => [store, store]), ["", "No store"]]);

// Unticks the boxes only; the date range and interval stay as they are
clearButton.addEventListener("click", () => {
  for (const box of form.querySelectorAll("input[type='checkbox']")) {
    box.checked = false;
  }
  render();
});

applyPreset("this-month");

form.addEventListener("input", render);
form.addEventListener("change", render);
form.addEventListener("submit", (event) => event.preventDefault());
// Pick up purchases made in another tab, or before returning with the Back button
window.addEventListener("storage", render);
window.addEventListener("pageshow", render);

render();
