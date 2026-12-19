import { filterHistory, localDay, VALID_STORES, CATEGORIES } from "./shopping-list.js";
import { spendingByPeriod, spendingByCategory, spendingByStore, presetRange } from "./spending.js";
import { setUpSidebar } from "./sidebar.js";

const HISTORY_KEY = "shopping-list-history";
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

function loadHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function formatPrice(amount) {
  return `$${amount.toFixed(2)}`;
}

function periodLabel(start, interval) {
  const [year, month, day] = start.split("-").map(Number);
  const formats = {
    day: { month: "short", day: "numeric", year: "numeric" },
    week: { month: "short", day: "numeric", year: "numeric" },
    month: { month: "short", year: "numeric" },
    year: { year: "numeric" }
  };
  const label = new Date(year, month - 1, day).toLocaleDateString(undefined, formats[interval]);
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

function render() {
  const from = fromInput.value;
  const to = toInput.value;
  const backwards = Boolean(from && to && from > to);
  const categories = tickedValues(categoryFilter);
  const stores = tickedValues(storeFilter);
  const ticked = categories.length + stores.length > 0;
  const entries = backwards ? [] : filterHistory(loadHistory(), { from, to, categories, stores });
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
