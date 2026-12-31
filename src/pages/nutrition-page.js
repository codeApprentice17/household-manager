// What was eaten today, against the daily targets. The log and the targets belong to the person, even inside a
// household. The foods are shared, and each entry holds its own copy of the numbers.
import { FOODS_KEY, FOODLOG_KEY, TARGETS_KEY } from "../data/keys.js";
import { findFoodByBarcode } from "../data/food-store.js";
import { makeFood } from "../data/foods.js";
import {
  TRACKED, TARGETS_ID, amountsLine, coverageNote, entriesOn, fill, foodFromLog, foodNamed, foodProblem, logEntry, matchingFoods, missingAmounts, nutritionSearchUrl,
  progress, readAmounts, readNumber, relabelled, sameFacts, servingFacts, servingName, servingsProblem, targetsFrom, totals, withUnseen
} from "../data/nutrition.js";
import { localDay } from "../data/shopping-list.js";
import { loadList, saveList } from "../data/storage.js";
import { announceAddedFoods, announceUpdatedFood } from "../ui/added-foods.js";
import { createScannerControls, identifyProduct, wireScanner } from "../ui/barcode.js";
import { element } from "../ui/dom.js";
import { nutrientFields } from "../ui/nutrient-fields.js";
import { deleteButton, removeWithUndo } from "../ui/row-actions.js";
import { createSteps, fieldStep } from "../ui/steps.js";

const summary = document.querySelector("#today-totals");
const form = document.querySelector("#food-form");
const name = document.querySelector("#food-name");
const suggestions = document.querySelector("#food-suggestions");
const chosenLine = document.querySelector("#food-chosen");
const source = document.querySelector("#food-source");
const search = document.querySelector("#food-search");
const values = document.querySelector("#food-values");
const size = document.querySelector("#food-serving");
const servings = document.querySelector("#food-servings");
const message = document.querySelector("#food-message");
const rows = document.querySelector("#food-rows");

const fields = nutrientFields("food", ({ key }) => key !== "calories", " per serving");
values.append(...fields.labels);

// The food in the form, if one was picked or found. "saved" is false for one just looked up, which is kept only
// once it is eaten. A different name means a different food, so this is cleared when the name changes.
let chosen = null;
// The barcode of the food in the form
let barcode = "";

const scannerControls = createScannerControls();
form.prepend(scannerControls.wrapper);
const barcodeStatus = scannerControls.elements.status;

function offerSearch() {
  search.hidden = values.hidden || !name.value.trim();
  search.querySelector("a").href = nutritionSearchUrl(name.value);
}

function showValues() {
  chosenLine.hidden = true;
  values.hidden = false;
  offerSearch();
  steps.refresh();
}

function clearForm() {
  form.reset();
  chosen = null;
  barcode = "";
  source.hidden = true;
  suggestions.replaceChildren();
  barcodeStatus.textContent = "";
  showValues();
  steps.start({ focus: false });
}

// A food fills the form, ready for how much of it this time. One eaten before shows its values on one line.
function choose(food, saved) {
  const facts = servingFacts(food);
  const per = facts?.per ?? {};
  chosen = { food, saved, facts };
  barcode = food.barcode ?? "";
  suggestions.replaceChildren();
  name.value = food.name;
  size.value = facts?.label ?? "";
  servings.value = "1";
  message.textContent = "";
  source.hidden = true;
  for (const [key, input] of Object.entries(fields.inputs)) {
    input.value = per[key] ?? "";
  }
  // Missing amounts would otherwise count as zero without being noticed
  const missing = missingAmounts(per);
  if (!("calories" in per) || (!saved && missing.length > 0)) {
    showValues();
    steps.show(`food-${missing[0]?.key ?? "calories"}`);
    message.textContent = `No ${missing.map(({ label }) => label.toLowerCase()).join(" or ")} listed. Fill in from the label.`;
  } else {
    chosenLine.querySelector("span").textContent = `Per ${servingName(facts.label)}: ${amountsLine(per)}`;
    chosenLine.hidden = false;
    values.hidden = true;
    offerSearch();
    steps.show("food-servings");
  }
}

// A barcode scanned before uses the food saved then. Otherwise the database is asked.
function useBarcode(code, isCurrent) {
  clearForm();
  barcode = code;
  const food = findFoodByBarcode(loadList(FOODS_KEY), code);
  return identifyProduct(code, isCurrent, {
    status: barcodeStatus,
    previous: food && { food },
    usePrevious: (previous) => choose(previous.food, true),
    useProduct: (product) => {
      choose(makeFood(product.food), false);
      source.hidden = false;
    },
    messages: {
      previous: "You have this food already.",
      found: "Found it. Choose how much you had.",
      unreachable: "Could not reach the product database. Enter the food yourself; the barcode will be remembered.",
      unknown: "Product not found. Enter it from the label, and the next scan will remember it."
    }
  });
}

const scanner = wireScanner(scannerControls.elements, useBarcode);

// A food that is known already only needs how much of it there was
const unknown = () => !values.hidden;
const [calories, ...others] = fields.steps(({ key }) => ({
  when: unknown,
  ...(key === "calories" && {
    required: true,
    label: "Calories per serving",
    parts: [fields.inputs.calories.closest("label"), search],
    problem: () => foodProblem(name.value.trim() || "food", readAmounts({ calories: fields.inputs.calories.value }))
  })
}));
const steps = createSteps(
  form,
  [
    fieldStep(name, {
      label: "Food",
      required: true,
      ask: "Type what you ate.",
      parts: [scannerControls.elements.button, scannerControls.elements.panel, name.closest("label"), suggestions]
    }),
    calories,
    fieldStep(servings, { required: true, problem: () => servingsProblem(readNumber(servings.value)) }),
    fieldStep(size, { label: "Serving size", when: unknown }),
    ...others
  ],
  { submit: document.querySelector("#food-add"), cancel: document.querySelector("#food-cancel"), message, onLeave: (step) => step.id === "food-name" && scanner.close() }
);

// Saves what the form says about the food, if anything has changed, and gives the food's id
function rememberFood(typedName, label, typed) {
  const foods = loadList(FOODS_KEY);
  const looked = chosen && !chosen.saved ? chosen.food : null;
  const current = looked
    || (chosen && foods.find((food) => food.id === chosen.food.id))
    || (barcode && findFoodByBarcode(foods, barcode))
    || foodNamed(foods, typedName);
  const facts = current ? servingFacts(current) : null;
  const per = withUnseen(typed, facts, label);
  // Typing a name in different capitals is not renaming the food
  if (current && sameFacts(facts, label, per) && current.name.toLowerCase() === typedName.toLowerCase()) {
    if (looked) {
      saveList(FOODS_KEY, [...foods, looked]);
    }
    return { id: current.id, per, added: looked };
  }
  // Only the name is new: the numbers are left as they are, not worked back from what one serving rounds to
  if (current && sameFacts(facts, label, per)) {
    const next = relabelled(current, typedName, barcode);
    saveList(FOODS_KEY, [...foods.filter((food) => food.id !== next.id), next]);
    return { id: next.id, per, updated: { before: current, after: next } };
  }
  const next = foodFromLog({ name: typedName, label, per, code: barcode }, current);
  saveList(FOODS_KEY, [...foods.filter((food) => food.id !== next.id), next]);
  return current && !looked ? { id: next.id, per, updated: { before: current, after: next } } : { id: next.id, per, added: next };
}

function drawTotals(sums, targets) {
  summary.replaceChildren(...TRACKED.map((nutrient) => {
    const { key, label, unit } = nutrient;
    const target = targets[key];
    // The bar only repeats the numbers beside it, so screen readers skip it
    const inner = element("span");
    inner.style.width = `${fill(sums[key], target)}%`;
    const bar = element("span", { className: "nutrition-bar" }, inner);
    bar.setAttribute("aria-hidden", "true");
    return element("div", { className: `nutrition-total nutrition-${key}` },
      element("dt", { textContent: label }),
      element("dd", {}, element("strong", { textContent: `${sums[key]} / ${target} ${unit}` })),
      element("dd", { textContent: progress(nutrient, sums[key], target) }),
      element("dd", {}, bar));
  }));
}

function draw() {
  const eaten = entriesOn(loadList(FOODLOG_KEY), localDay(new Date()));
  drawTotals(totals(eaten), targetsFrom(loadList(TARGETS_KEY).find((entry) => entry.id === TARGETS_ID)));
  rows.replaceChildren(...(eaten.length > 0
    ? eaten.map((entry) => element("li", {},
      element("span", {}, element("strong", { textContent: entry.name }),
        element("small", { textContent: `${entry.servings} × ${servingName(entry.serving)}: ${amountsLine(entry)}` }),
        ...(entry.coverage ? [element("small", { textContent: coverageNote(entry.coverage) })] : [])),
      deleteButton(`Delete ${entry.name}`, () =>
        removeWithUndo({
          question: `Delete ${entry.name}?`,
          said: `Deleted ${entry.name}.`,
          keys: [FOODLOG_KEY],
          remove: () => {
            saveList(FOODLOG_KEY, loadList(FOODLOG_KEY).filter((other) => other.id !== entry.id));
            draw();
          }
        }))))
    : [element("li", { textContent: "Nothing added yet today." })]));
}

name.addEventListener("input", () => {
  // A different name is a different food, so its values need to be seen
  if (chosen && name.value !== chosen.food.name) {
    chosen = null;
    showValues();
  }
  // Clearing the name starts a different food
  if (!name.value) {
    barcode = "";
    source.hidden = true;
  }
  offerSearch();
  suggestions.replaceChildren(...matchingFoods(loadList(FOODS_KEY), name.value, loadList(FOODLOG_KEY)).map((food) => {
    const label = servingFacts(food)?.label;
    const text = `${food.name}${food.brand ? ` (${food.brand})` : ""}${servingFacts(food) ? `, per ${servingName(label)}` : ""}`;
    const button = element("button", { type: "button", textContent: text });
    button.addEventListener("click", () => choose(food, true));
    return element("li", {}, button);
  }));
});

document.querySelector("#food-edit-values").addEventListener("click", () => {
  showValues();
  steps.show("food-calories");
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const typedName = name.value.trim();
  const typed = readAmounts(fields.values());
  const label = size.value.trim();
  const count = readNumber(servings.value);
  const problem = foodProblem(typedName, typed);
  message.textContent = problem || servingsProblem(count);
  if (problem) {
    showValues();
  }
  if (message.textContent) {
    return;
  }
  let remembered;
  try {
    remembered = rememberFood(typedName, label, typed);
  } catch (error) {
    message.textContent = error.message;
    return;
  }
  const entry = logEntry({ name: typedName, per: remembered.per, servings: count, serving: label, code: barcode, foodId: remembered.id }, new Date());
  saveList(FOODLOG_KEY, [...loadList(FOODLOG_KEY), entry]);
  scanner.close();
  clearForm();
  message.textContent = `Added ${typedName}.`;
  draw();
  // The entry stays if this is undone: it holds its own copy of the numbers
  announceAddedFoods(remembered.added ? [remembered.added] : []);
  if (remembered.updated) {
    announceUpdatedFood(remembered.updated.before, remembered.updated.after);
  }
});

document.querySelector("#food-cancel").addEventListener("click", () => {
  scanner.close();
  clearForm();
  message.textContent = "";
});

steps.start({ focus: false });
draw();
// Changes arrive from other pages and from the cloud. An app left open overnight starts the new day when looked at.
window.addEventListener("storage", draw);
window.addEventListener("pageshow", draw);
document.addEventListener("visibilitychange", draw);
