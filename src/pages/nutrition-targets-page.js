// The daily amounts to aim for. They belong to the person, even inside a household.
import { TARGETS_KEY } from "../data/keys.js";
import { DEFAULT_TARGETS, TARGETS_ID, amountProblem, readAmounts, targetsFrom } from "../data/nutrition.js";
import { loadList, saveList } from "../data/storage.js";
import { nutrientFields } from "../ui/nutrient-fields.js";

const form = document.querySelector("#target-form");
const message = document.querySelector("#target-message");
const fields = nutrientFields("target");
form.prepend(...fields.labels);

const saved = () => loadList(TARGETS_KEY).find((entry) => entry.id === TARGETS_ID);

// Typing is not overwritten by a change arriving from another device
let editing = false;

function fill() {
  if (editing) {
    return;
  }
  for (const [key, amount] of Object.entries(targetsFrom(saved()))) {
    fields.inputs[key].value = amount;
  }
}

function save(amounts) {
  saveList(TARGETS_KEY, [{ ...amounts, id: TARGETS_ID }]);
  editing = false;
  fill();
  message.textContent = "Saved.";
}

form.addEventListener("input", () => {
  editing = true;
  message.textContent = "";
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const amounts = readAmounts(fields.values());
  message.textContent = amountProblem(amounts);
  if (!message.textContent) {
    save(amounts);
  }
});

document.querySelector("#target-recommended").addEventListener("click", () => save({ ...DEFAULT_TARGETS }));

fill();
window.addEventListener("storage", fill);
window.addEventListener("pageshow", fill);
