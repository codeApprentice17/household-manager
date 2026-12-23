import { HISTORY_KEY, INCOME_KEY } from "../data/keys.js";
import { formatPrice, dayToDate } from "../data/format.js";
import { presetRange } from "../data/spending.js";
import { cashflowByPeriod, inRange, totals } from "../data/cashflow.js";
import { incomeEntries } from "../data/income.js";
import { addDueChargesAndSay, addDueIncomeAndSay } from "../ui/notices.js";
import { loadList } from "../data/storage.js";
import { firebaseConfig } from "../cloud/firebase-config.js";

// Enough to show every day of any one month
const MAX_PERIODS = 62;

const form = document.querySelector("#cashflow-range");
const fromInput = document.querySelector("#cashflow-from");
const toInput = document.querySelector("#cashflow-to");
const intervalSelect = document.querySelector("#cashflow-interval");
const summary = document.querySelector("#cashflow-summary");
const periodList = document.querySelector("#cashflow-periods");
const presetButtons = [...document.querySelectorAll("#cashflow-presets button")];

const signedPrice = (amount) => `${amount < 0 ? "−" : ""}${formatPrice(Math.abs(amount))}`;

function periodLabel(start, interval) {
  const formats = { month: { month: "short", year: "numeric" }, year: { year: "numeric" } };
  const label = dayToDate(start).toLocaleDateString(undefined, formats[interval] ?? { month: "short", day: "numeric", year: "numeric" });
  return interval === "week" ? `Week of ${label}` : label;
}

function text(tag, value, className) {
  const node = document.createElement(tag);
  node.textContent = value;
  node.className = className;
  return node;
}

// One bar each for in and out, both named and written out, so that nothing rests on color
function bar(name, amount, largest) {
  const row = document.createElement("span");
  row.className = `flow ${name.toLowerCase()}`;
  const track = text("span", "", "bar-track");
  track.setAttribute("aria-hidden", "true");
  if (amount > 0) {
    const fill = text("span", "", "bar");
    fill.style.width = `${(amount / largest) * 100}%`;
    track.append(fill);
  }
  row.append(text("span", name, "flow-name"), track, text("span", formatPrice(amount), "bar-value"));
  return row;
}

function render() {
  const from = fromInput.value;
  const to = toInput.value;
  const interval = intervalSelect.value;
  const backwards = Boolean(from && to && from > to);
  const history = backwards ? [] : loadList(HISTORY_KEY);
  const income = backwards ? [] : incomeEntries(loadList(INCOME_KEY));

  // Mark the preset, if any, that matches what is showing
  for (const button of presetButtons) {
    const preset = presetRange(button.dataset.preset, new Date());
    button.setAttribute("aria-pressed", String(preset.from === from && preset.to === to && preset.interval === interval));
  }

  const { purchases, received } = inRange(history, income, { from, to });
  const total = totals(purchases, received);
  document.querySelector("#cashflow-in").textContent = formatPrice(total.in);
  document.querySelector("#cashflow-out").textContent = formatPrice(total.out);
  document.querySelector("#cashflow-net").textContent = signedPrice(total.net);

  const periods = cashflowByPeriod(history, income, interval, { from, to });
  const unpriced = purchases.filter((entry) => typeof entry.price !== "number").length;
  const notes = [];
  if (backwards) {
    notes.push("The From date is after the To date");
  } else if (periods.length === 0) {
    notes.push("Nothing to show in this date range");
  }
  if (unpriced > 0) {
    notes.push(`${unpriced} ${unpriced === 1 ? "purchase has" : "purchases have"} no price and ${unpriced === 1 ? "is" : "are"} not counted`);
  }
  if (periods.length > MAX_PERIODS) {
    notes.push(`only the latest ${MAX_PERIODS} periods are shown below`);
  }
  summary.textContent = notes.length > 0 ? `${notes.join("; ")}.` : "";

  const shown = periods.slice(-MAX_PERIODS);
  const largest = Math.max(0, ...shown.flatMap((period) => [period.in, period.out]));
  periodList.replaceChildren(
    // Latest first, like the income and purchase lists
    ...[...shown].reverse().map((period) => {
      const item = document.createElement("li");
      const heading = document.createElement("span");
      heading.className = "flow-heading";
      heading.append(text("strong", periodLabel(period.start, interval), ""), text("span", `Net ${signedPrice(period.net)}`, "flow-net"));
      item.append(heading, bar("In", period.in, largest), bar("Out", period.out, largest));
      return item;
    })
  );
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

function refresh() {
  // With cloud sync, what has fallen due is added once the latest data has arrived (see cloud.js)
  if (!firebaseConfig) {
    addDueChargesAndSay();
    addDueIncomeAndSay();
  }
  render();
}

applyPreset("past-year");
form.addEventListener("input", render);
form.addEventListener("change", render);
form.addEventListener("submit", (event) => event.preventDefault());
window.addEventListener("storage", refresh);
window.addEventListener("pageshow", refresh);
refresh();
