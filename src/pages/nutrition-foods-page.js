// The foods to correct, update from a barcode, or merge. The list is shared with the household. Each log entry
// holds its own copy of the numbers, so nothing here changes a day already logged.
import { FOODS_KEY, FOODLINKS_KEY, FOODLOG_KEY } from "../data/keys.js";
import { findFoodByBarcode } from "../data/food-store.js";
import { makeFood } from "../data/foods.js";
import {
  amountsLine, foodFromLog, foodProblem, mergedFood, missingAmounts, readAmounts, relabelled, repointed, sameFacts, servingFacts, servingName, withProduct, withUnseen
} from "../data/nutrition.js";
import { loadList, saveList } from "../data/storage.js";
import { createScannerControls, identifyProduct, wireScanner } from "../ui/barcode.js";
import { element } from "../ui/dom.js";
import { editButton } from "../ui/row-actions.js";
import { nutrientFields } from "../ui/nutrient-fields.js";
import { createSteps, fieldStep } from "../ui/steps.js";

const list = document.querySelector("#foods-list");
const search = document.querySelector("#foods-search");
const rows = document.querySelector("#foods-rows");
const notice = document.querySelector("#foods-notice");
const form = document.querySelector("#edit-form");
const name = document.querySelector("#edit-name");
const size = document.querySelector("#edit-serving");
const values = document.querySelector("#edit-values");
const barcodeText = document.querySelector("#edit-barcode");
const source = document.querySelector("#edit-source");
const message = document.querySelector("#edit-message");
const merging = document.querySelector("#edit-merge");
const into = document.querySelector("#edit-merge-into");

const fields = nutrientFields("edit", ({ key }) => key !== "calories", " per serving");
values.append(...fields.labels);

const scannerControls = createScannerControls();
scannerControls.elements.button.textContent = "Update by scanning barcode";
const moreOptions = document.querySelector("#edit-more");
moreOptions.querySelector("summary").after(scannerControls.wrapper);

const steps = createSteps(
  form,
  [
    fieldStep(name, { required: true, ask: "Enter a name." }),
    fieldStep(size, { label: "Serving size" }),
    ...fields.steps(({ key }) => (key === "calories" ? { label: "Calories per serving" } : {}))
  ],
  { submit: document.querySelector("#edit-save"), cancel: document.querySelector("#edit-cancel"), message }
);

// The food being edited: what it is with any scanned product applied, and the barcode it will have
let editing = null;
let barcode = "";

const byName = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" });

function fill(facts) {
  size.value = facts?.label ?? "";
  for (const [key, input] of Object.entries(fields.inputs)) {
    input.value = facts?.per[key] ?? "";
  }
}

const showBarcode = () => {
  barcodeText.textContent = barcode ? `Barcode: ${barcode}` : "No barcode yet.";
};

function open(food) {
  editing = food;
  barcode = food.barcode ?? "";
  name.value = food.name;
  fill(servingFacts(food));
  showBarcode();
  source.hidden = true;
  message.textContent = "";
  notice.textContent = "";
  scannerControls.elements.status.textContent = "";
  const others = loadList(FOODS_KEY).filter((other) => other.id !== food.id).sort(byName);
  into.replaceChildren(
    element("option", { value: "", textContent: "Choose a food" }),
    ...others.map((other) => element("option", { value: other.id, textContent: other.name }))
  );
  merging.hidden = others.length === 0;
  list.hidden = true;
  form.hidden = false;
  moreOptions.open = false;
  steps.start({ editing: true });
}

function close() {
  scanner.close();
  editing = null;
  form.hidden = true;
  list.hidden = false;
  draw();
}

// Fills the boxes from the scanned product. Nothing changes until "Save food".
function update(code, isCurrent) {
  const status = scannerControls.elements.status;
  const other = findFoodByBarcode(loadList(FOODS_KEY), code);
  if (other && other.id !== editing.id) {
    status.textContent = `That barcode already belongs to ${other.name}.`;
    return undefined;
  }
  message.textContent = "";
  barcode = code;
  showBarcode();
  return identifyProduct(code, isCurrent, {
    status,
    useProduct: (product) => {
      // Amounts the database lacks keep what was in the boxes
      const typed = readAmounts(fields.values());
      const found = makeFood(product.food);
      editing = withProduct(editing, found);
      const facts = servingFacts(found);
      name.value = found.name;
      fill(facts ? { label: facts.label, per: { ...typed, ...facts.per } } : { label: size.value, per: typed });
      source.hidden = false;
      steps.refresh();
      const missing = missingAmounts(facts?.per ?? {});
      message.textContent = missing.length > 0 ? `Check ${missing.map(({ label }) => label.toLowerCase()).join(" and ")}: the database lists none.` : "";
    },
    messages: {
      found: "Filled in. Check it, then save.",
      unreachable: "Could not reach the product database. Try again, or save to keep the barcode with your values.",
      unknown: "Product not found. Save to keep the barcode with your values."
    }
  });
}

const scanner = wireScanner(scannerControls.elements, update);

function replaceFood(next) {
  saveList(FOODS_KEY, loadList(FOODS_KEY).map((food) => (food.id === next.id ? next : food)));
  notice.textContent = `Saved ${next.name}.`;
  close();
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const typedName = name.value.trim();
  const typed = readAmounts(fields.values());
  const label = size.value.trim();
  message.textContent = foodProblem(typedName, typed);
  if (message.textContent) {
    return;
  }
  const facts = servingFacts(editing);
  const per = withUnseen(typed, facts, label);
  try {
    // Unchanged numbers stay as they are, not worked back from what one serving rounds to
    replaceFood(sameFacts(facts, label, per) ? relabelled(editing, typedName, barcode) : foodFromLog({ name: typedName, label, per, code: barcode }, editing));
  } catch (error) {
    message.textContent = error.message;
  }
});

document.querySelector("#edit-cancel").addEventListener("click", close);

// The chosen food keeps its name and numbers, and takes over this one's earlier names and barcodes
document.querySelector("#edit-merge-button").addEventListener("click", () => {
  const foods = loadList(FOODS_KEY);
  const keep = foods.find((food) => food.id === into.value);
  if (!keep) {
    message.textContent = "Choose the food to keep.";
    return;
  }
  if (!confirm(`Merge ${editing.name} into ${keep.name}? ${keep.name} keeps its values. This cannot be undone.`)) {
    return;
  }
  const gone = foods.find((food) => food.id === editing.id);
  const merged = mergedFood(keep, gone);
  saveList(FOODS_KEY, foods.filter((food) => food.id !== gone.id).map((food) => (food.id === keep.id ? merged : food)));
  // Recipes and the pantry follow it. A household member's own log keeps the old id, which only orders their suggestions.
  for (const key of [FOODLINKS_KEY, FOODLOG_KEY]) {
    const before = loadList(key);
    const after = repointed(before, gone.id, keep.id);
    if (after !== before) {
      saveList(key, after);
    }
  }
  notice.textContent = `Merged into ${keep.name}.`;
  close();
});

function draw() {
  // What someone is typing is not replaced by a change from another device
  if (editing) {
    return;
  }
  const text = search.value.trim().toLowerCase();
  const shown = loadList(FOODS_KEY)
    .filter((food) => [food.name, food.brand ?? ""].some((part) => part.toLowerCase().includes(text)))
    .sort(byName);
  rows.replaceChildren(...(shown.length > 0
    ? shown.map((food) => {
      const facts = servingFacts(food);
      return element("li", {},
        element("span", {},
          element("strong", { textContent: food.brand ? `${food.name} (${food.brand})` : food.name }),
          element("small", { textContent: facts ? `Per ${servingName(facts.label)}: ${amountsLine(facts.per)}` : "No nutrition yet." })),
        editButton(`Edit ${food.name}`, () => open(food)));
    })
    : [element("li", { textContent: text ? "No food with that name." : "Foods you add on Today appear here." })]));
}

search.addEventListener("input", draw);
draw();
window.addEventListener("storage", draw);
window.addEventListener("pageshow", draw);
