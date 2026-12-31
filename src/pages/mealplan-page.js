import { STORAGE_KEY, HISTORY_KEY, PANTRY_KEY, RECIPES_KEY, MEALPLAN_KEY, FOODS_KEY, FOODLINKS_KEY, FOODLOG_KEY } from "../data/keys.js";
import { dayToDate, formatDay } from "../data/format.js";
import { pantryItems, stockedNames } from "../data/pantry.js";
import { weekDays, createMeal, plannedAvailability, plannedNutrition } from "../data/mealplan.js";
import { amountsLine, logEntry } from "../data/nutrition.js";
import { recipeServing } from "../data/recipe-foods.js";
import { currentExtensions } from "../extensions/current.js";
import { needsFromAvailability, itemsForNeeds, unmeasured } from "../data/availability.js";
import { checkPantry } from "../data/recipes.js";
import { localDay } from "../data/shopping-list.js";
import { loadList, saveList, signed } from "../data/storage.js";
import { element, createButton } from "../ui/dom.js";
import { deleteButton, removeWithUndo } from "../ui/row-actions.js";

const weekLabel = document.querySelector("#meal-week-label");
const dayList = document.querySelector("#meal-days");
const shopButton = document.querySelector("#meal-shop");
const shopForm = document.querySelector("#meal-shop-form");
const needList = document.querySelector("#meal-needs");
const status = document.querySelector("#meal-status");
const thisWeek = document.querySelector("#meal-this-week");

// Weeks from this one
let offset = 0;
// The day a meal is being added to
let addingTo = null;

const recipeSelect = element("select", { id: "meal-recipe" });
const textInput = element("input", { id: "meal-text", autocomplete: "off", placeholder: "Leftovers, eating out…" });
const message = element("p", { id: "meal-message" });
message.setAttribute("role", "alert");
const cancel = element("button", { type: "button", id: "meal-cancel" }, "Cancel");
const recipeLabel = element("label", {}, "Which recipe?", recipeSelect);
const textLabel = element("label", {}, "What are you having?", textInput);
const swap = element("button", { type: "button", id: "meal-swap", className: "step-more" });

// Either a recipe or something typed is asked for, never both. What was put in the other one is dropped.
function askFor(recipe) {
  recipeLabel.hidden = !recipe;
  textLabel.hidden = recipe;
  swap.textContent = recipe ? "Something else instead" : "Choose a recipe instead";
  (recipe ? textInput : recipeSelect).value = "";
  message.textContent = "";
}
swap.addEventListener("click", () => {
  askFor(recipeLabel.hidden);
  (recipeLabel.hidden ? textInput : recipeSelect).focus();
});

// Kept and moved about rather than rebuilt, so that a redraw does not discard what was typed
const mealForm = element(
  "form",
  { id: "meal-form", className: "money-form stepped" },
  recipeLabel,
  textLabel,
  element("div", { className: "recurring-every" }, element("button", { type: "submit" }, "Add"), cancel),
  swap,
  message
);

const weekday = (day) => dayToDate(day).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });

function openForm(day) {
  addingTo = day;
  const recipes = loadList(RECIPES_KEY).sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
  mealForm.reset();
  recipeSelect.replaceChildren(
    element("option", { value: "" }, recipes.length > 0 ? "Choose a recipe" : "No recipes yet"),
    ...recipes.map((recipe) => element("option", { value: recipe.id }, recipe.name))
  );
  askFor(recipes.length > 0);
  swap.hidden = recipes.length === 0;
  render();
  (recipeLabel.hidden ? textInput : recipeSelect).focus();
}

function closeForm() {
  addingTo = null;
  render();
}

function mealRow(meal, recipes) {
  const recipe = recipes.get(meal.recipeId);
  const name = recipe
    ? element("a", { href: `recipes.html?open=${encodeURIComponent(recipe.id)}` }, recipe.name)
    : element("span", {}, meal.recipeId ? `${meal.name} (recipe deleted)` : meal.name);
  const remove = deleteButton(`Remove ${meal.name} from ${formatDay(meal.date)}`, () =>
    removeWithUndo({
      question: `Remove ${meal.name} from ${formatDay(meal.date)}?`,
      said: `Removed ${meal.name}.`,
      keys: [MEALPLAN_KEY],
      remove: () => {
        saveList(MEALPLAN_KEY, loadList(MEALPLAN_KEY).filter((other) => other.id !== meal.id));
        render();
      }
    })
  );
  return element("li", {}, name, ...logButton(meal, recipe), remove);
}

// Today's meals can be logged, a helping at a time. Days gone by are not offered: the log only shows today.
function logButton(meal, recipe) {
  if (!recipe || meal.date !== localDay(new Date()) || !currentExtensions().has("nutrition")) {
    return [];
  }
  const serving = recipeServing(recipe, loadList(FOODLINKS_KEY), loadList(FOODS_KEY));
  if (!serving || !("calories" in serving.per)) {
    return [];
  }
  if (loadList(FOODLOG_KEY).some((entry) => entry.mealId === meal.id)) {
    return [element("span", { className: "meal-logged", textContent: "Logged" })];
  }
  const log = createButton("Log", `Log one serving of ${recipe.name}`, () => {
    const entry = logEntry({ name: recipe.name, per: serving.per, servings: 1, serving: serving.label, recipeId: recipe.id, mealId: meal.id, coverage: serving.coverage }, new Date());
    saveList(FOODLOG_KEY, [...loadList(FOODLOG_KEY), entry]);
    status.textContent = `Logged one serving of ${recipe.name}.`;
    render();
  });
  return [log];
}

// What the day's meals come to, saying how many could be counted so that a part is not taken for the whole
function dayTotal(planned) {
  if (planned.length === 0 || !currentExtensions().has("nutrition")) {
    return [];
  }
  const { amounts, known, total, partial } = plannedNutrition(planned, loadList(RECIPES_KEY), loadList(FOODLINKS_KEY), loadList(FOODS_KEY));
  if (known === 0) {
    return [];
  }
  const notes = [known < total ? `${known} of ${total} meals counted` : "", partial ? "some recipes only part counted" : ""].filter(Boolean).join(", ");
  return [element("p", { className: "hint meal-total", textContent: `One serving of each: ${amountsLine(amounts)}${notes ? ` (${notes})` : ""}` })];
}

// What the planned days need against the pantry, with the ingredients that could not be measured
const currentPlan = () => {
  const today = localDay(new Date());
  // Days already gone need no shopping
  const days = weekDays(today, offset).filter((day) => day >= today);
  const history = loadList(HISTORY_KEY);
  const records = loadList(PANTRY_KEY);
  const result = plannedAvailability(loadList(MEALPLAN_KEY), days, loadList(RECIPES_KEY), {
    links: loadList(FOODLINKS_KEY),
    foods: loadList(FOODS_KEY),
    pantry: pantryItems(history, records)
  });
  const names = stockedNames(history, records);
  const needs = needsFromAvailability(result, (name) => checkPantry([{ name }], names)[0].found, loadList(STORAGE_KEY));
  return { needs, unmeasured: unmeasured(result) };
};

const currentNeeds = () => currentPlan().needs;

// Said apart, so that a total that could not be worked out is never passed off as nothing needed
function renderUnmeasured(rows) {
  const box = document.querySelector("#meal-unmeasured");
  // A late redraw after the page has gone
  if (!box) {
    return;
  }
  box.hidden = rows.length === 0;
  box.querySelector("summary").textContent = `Could not work out how much of ${rows.length} ${rows.length === 1 ? "ingredient" : "ingredients"} you have or need`;
  box.querySelector("ul").replaceChildren(...rows.map((row) => element("li", {}, `${row.name} (${row.recipe}): ${row.reason}`)));
}

// What can be added, each ticked unless the user has unticked it
function renderNeeds() {
  const unticked = new Set([...needList.querySelectorAll("input:not(:checked)")].map((box) => box.value));
  const plan = currentPlan();
  const needs = plan.needs;
  renderUnmeasured(plan.unmeasured);
  const toAdd = needs.filter((need) => !need.listed);
  needList.replaceChildren(
    ...toAdd.map((need) => {
      const box = element("input", { type: "checkbox", value: need.name, checked: !unticked.has(need.name) });
      return element("li", {}, element("label", {}, box, element("span", {}, need.name), element("small", {}, [need.quantity > 1 || need.detail ? `${need.quantity} to buy` : "", need.detail, `for ${need.recipes.join(", ")}`].filter(Boolean).join(" · "))));
    })
  );
  if (toAdd.length === 0) {
    shopForm.hidden = true;
    needList.replaceChildren();
  }
  shopButton.hidden = !shopForm.hidden || toAdd.length === 0;
  document.querySelector("#meal-covered").textContent =
    needs.length > 0 && toAdd.length === 0 ? "Everything missing for the planned recipes is on your shopping list." : "";
}

function render() {
  const today = localDay(new Date());
  const days = weekDays(today, offset);
  const meals = loadList(MEALPLAN_KEY);
  const recipes = new Map(loadList(RECIPES_KEY).map((recipe) => [recipe.id, recipe]));
  weekLabel.textContent = `${formatDay(days[0])} – ${formatDay(days[6])}`;
  thisWeek.hidden = offset === 0;

  // A form left open on a week that is no longer showing is dropped
  if (!days.includes(addingTo)) {
    addingTo = null;
  }
  dayList.replaceChildren(
    ...days.map((day) => {
      const planned = meals.filter((meal) => meal.date === day);
      const add = createButton("+ Add meal", `Add a meal on ${weekday(day)}`, () => openForm(day));
      const item = element(
        "li",
        { className: day === today ? "today" : "" },
        element("h2", {}, day === today ? `${weekday(day)} · Today` : weekday(day)),
        element("ul", {}, ...planned.map((meal) => mealRow(meal, recipes))),
        ...dayTotal(planned),
        day === addingTo ? mealForm : add
      );
      item.dataset.date = day;
      return item;
    })
  );
  renderNeeds();
}

function showWeek(next) {
  offset = next;
  shopForm.hidden = true;
  needList.replaceChildren();
  status.textContent = "";
  render();
}

document.querySelector("#meal-previous").addEventListener("click", () => showWeek(offset - 1));
document.querySelector("#meal-next").addEventListener("click", () => showWeek(offset + 1));
thisWeek.addEventListener("click", () => showWeek(0));
cancel.addEventListener("click", closeForm);

mealForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const recipe = loadList(RECIPES_KEY).find((other) => other.id === recipeSelect.value);
  let meal;
  try {
    meal = createMeal(addingTo, { recipe, text: textInput.value });
  } catch (error) {
    message.textContent = error.message;
    return;
  }
  saveList(MEALPLAN_KEY, [...loadList(MEALPLAN_KEY), signed(meal)]);
  status.textContent = "";
  closeForm();
});

shopButton.addEventListener("click", () => {
  shopForm.hidden = false;
  status.textContent = "";
  renderNeeds();
});

document.querySelector("#meal-shop-cancel").addEventListener("click", () => {
  shopForm.hidden = true;
  needList.replaceChildren();
  renderNeeds();
});

shopForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const names = new Set([...needList.querySelectorAll("input:checked")].map((box) => box.value));
  const list = loadList(STORAGE_KEY);
  const items = itemsForNeeds(currentNeeds().filter((need) => names.has(need.name)), list, loadList(HISTORY_KEY));
  saveList(STORAGE_KEY, [...list, ...items.map(signed)]);
  shopForm.hidden = true;
  needList.replaceChildren();
  status.textContent = items.length > 0 ? `Added to your shopping list: ${items.map((item) => (item.quantity > 1 ? `${item.name} (${item.quantity})` : item.name)).join(", ")}.` : "Nothing was ticked.";
  renderNeeds();
});

window.addEventListener("storage", render);
window.addEventListener("pageshow", render);
render();
