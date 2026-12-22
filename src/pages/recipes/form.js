// Adding and editing a recipe
import { RECIPES_KEY, FOODLINKS_KEY } from "../../data/keys.js";
import { ingredientFoodIds, withIngredientLinks } from "../../data/recipe-foods.js";
import { createFoodPicker } from "./food-picker.js";
import { UNITS, createRecipe, toLines, parseIngredient } from "../../data/recipes.js";
import { loadList, saveList, currentName } from "../../data/storage.js";
import { attachAutocomplete } from "../../ui/autocomplete.js";
import { createButton, createInput, element, textElement } from "../../ui/dom.js";
import { nutritionInputs } from "../../ui/facts-panel.js";

// pantryNames() is what to suggest for an ingredient, onToggle() follows the form opening or closing,
// and onSaved(recipe) comes just before it closes on a save
export function createRecipeForm({ pantryNames, onToggle, onSaved }) {
  const form = document.querySelector("#recipe-form");
  const fields = Object.fromEntries(
    ["name", "servings", "prep", "cook", "steps", "source", "notes"].map((name) => [name, document.querySelector(`#recipe-${name}`)])
  );
  const timeUnits = {
    prep: document.querySelector("#recipe-prep-unit"),
    cook: document.querySelector("#recipe-cook-unit")
  };
  const ingredientRows = document.querySelector("#recipe-ingredient-rows");
  const paste = document.querySelector("#recipe-paste");
  const pasteText = document.querySelector("#recipe-paste-text");
  const nutritionSection = document.querySelector("#recipe-nutrition");
  const nutritionFields = nutritionInputs(document.querySelector("#recipe-nutrition-fields"));
  const submitButton = form.querySelector("button[type='submit']");
  const message = document.querySelector("#recipe-message");

  let editingId = null;

  let suggestionLists = 0;

  // Offers pantry items under an ingredient's name box as it is typed in
  function suggestFromPantry(input) {
    const options = element("ul", { id: `ingredient-suggestions-${(suggestionLists += 1)}`, className: "suggestions", hidden: true });
    options.setAttribute("role", "listbox");
    options.setAttribute("aria-label", "Pantry items");
    // Names that start with the typed text come first, then names that contain it
    attachAutocomplete(input, options, {
      suggest: (typed) =>
        pantryNames()
          .filter((name) => name.toLowerCase().includes(typed) && name.toLowerCase() !== typed)
          .sort((a, b) => b.toLowerCase().startsWith(typed) - a.toLowerCase().startsWith(typed))
          .map((name) => [name, name]),
      choose: (name) => {
        input.value = name;
      }
    });
    return element("div", { className: "suggest-name" }, input, options);
  }

  function addRow({ quantity = "", unit = "", name = "" } = {}, foodId = "") {
    const row = textElement("div", "", "recipe-ingredient");
    const amount = createInput("text", { value: quantity, placeholder: "Qty", autocomplete: "off" });
    amount.dataset.part = "quantity";
    const measure = document.createElement("select");
    measure.dataset.part = "unit";
    for (const [value, text] of [["", "Unit"], ...UNITS.map((each) => [each, each])]) {
      const option = textElement("option", text);
      option.value = value;
      measure.append(option);
    }
    measure.value = unit;
    const item = createInput("text", { value: name, placeholder: "Item name", autocomplete: "off" });
    item.dataset.part = "name";
    const remove = createButton("×", "Remove ingredient", () => {
      row.remove();
      numberRows();
    });
    const picker = createFoodPicker({ getName: () => item.value, getUnit: () => measure.value, number: (suggestionLists += 1) });
    picker.setFoodId(foodId);
    row.picker = picker;
    // The suggestions follow the name, and what a unit needs follows the unit
    item.addEventListener("input", picker.refresh);
    item.addEventListener("change", picker.refresh);
    measure.addEventListener("change", picker.refresh);
    row.append(amount, measure, suggestFromPantry(item), picker.element, remove);
    ingredientRows.append(row);
    numberRows();
    return row;
  }

  // Screen readers hear which ingredient a box belongs to
  function numberRows() {
    [...ingredientRows.children].forEach((row, index) => {
      const n = index + 1;
      row.querySelector('[data-part="quantity"]').setAttribute("aria-label", `Ingredient ${n} quantity`);
      row.querySelector('[data-part="unit"]').setAttribute("aria-label", `Ingredient ${n} unit`);
      row.querySelector('[data-part="name"]').setAttribute("aria-label", `Ingredient ${n} name`);
      row.querySelector(":scope > button").setAttribute("aria-label", `Remove ingredient ${n}`);
    });
  }

  const readRows = () =>
    [...ingredientRows.children].map((row) =>
      Object.fromEntries([...row.querySelectorAll("[data-part]")].map((control) => [control.dataset.part, control.value]))
    );

  // The food chosen for each ingredient that will be saved. A row with nothing in it is dropped on saving.
  const chosenFoods = () =>
    [...ingredientRows.children]
      .filter((row) => [...row.querySelectorAll("[data-part]")].some((control) => control.value.trim()))
      .map((row) => row.picker.getFoodId());

  function open(recipe) {
    editingId = recipe?.id ?? null;
    form.reset();
    for (const name of ["name", "servings", "source", "notes"]) {
      fields[name].value = recipe?.[name] ?? "";
    }
    fields.steps.value = (recipe?.steps ?? []).join("\n");
    for (const [name, unit] of Object.entries(timeUnits)) {
      // Times saved before they had a unit are plain text such as "20 min"
      const saved = recipe?.[name];
      const time = typeof saved === "string" ? { amount: parseFloat(saved) || "", unit: /h/i.test(saved) ? "hr" : "min" } : saved;
      fields[name].value = time?.amount ?? "";
      unit.value = time?.unit ?? "min";
    }
    ingredientRows.replaceChildren();
    const foodIds = recipe ? ingredientFoodIds(recipe, loadList(FOODLINKS_KEY)) : [];
    (recipe?.ingredients ?? []).forEach((ingredient, index) => {
      addRow(typeof ingredient === "string" ? parseIngredient(ingredient) : ingredient, foodIds[index]);
    });
    if (ingredientRows.children.length === 0) {
      addRow();
    }
    for (const [key, input] of Object.entries(nutritionFields)) {
      input.value = recipe?.nutrition?.[key] ?? "";
    }
    nutritionSection.open = Boolean(recipe?.nutrition);
    paste.open = false;
    submitButton.textContent = recipe ? "Save" : "Add recipe";
    message.textContent = "";
    form.hidden = false;
    onToggle();
    fields.name.focus();
  }

  function close() {
    editingId = null;
    form.hidden = true;
    onToggle();
  }

  document.querySelector("#cancel-recipe").addEventListener("click", close);

  document.querySelector("#add-ingredient").addEventListener("click", () => addRow().querySelector("input").focus());
  document.querySelector("#recipe-paste-add").addEventListener("click", () => {
    const lines = toLines(pasteText.value);
    if (lines.length === 0) {
      return;
    }
    // Rows nothing was typed in make way for the pasted ones
    const typed = readRows();
    [...ingredientRows.children].forEach((row, index) => {
      const { quantity, unit, name } = typed[index];
      if (!quantity && !unit && !name) {
        row.remove();
      }
    });
    lines.forEach((line) => addRow(parseIngredient(line)));
    pasteText.value = "";
    paste.open = false;
    message.textContent = "";
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    // A number box reports text it cannot read as empty, which must not pass for "left blank"
    const unreadable = [fields.servings, fields.prep, fields.cook].find((field) => field.validity.badInput);
    const badFact = Object.values(nutritionFields).find((field) => field.validity.badInput);
    if (badFact) {
      message.textContent = "Nutrition amounts must be numbers.";
      nutritionSection.open = true;
      badFact.focus();
      return;
    }
    if (unreadable) {
      message.textContent = "Servings and times must be numbers.";
      unreadable.focus();
      return;
    }
    if (pasteText.value.trim()) {
      message.textContent = "Choose Add these to include your pasted list, or clear it.";
      paste.open = true;
      pasteText.focus();
      return;
    }

    let recipe;
    try {
      const values = Object.fromEntries(Object.entries(fields).map(([name, field]) => [name, field.value]));
      values.prepUnit = timeUnits.prep.value;
      values.cookUnit = timeUnits.cook.value;
      values.ingredients = readRows();
      values.nutrition = Object.fromEntries(Object.entries(nutritionFields).map(([key, input]) => [key, input.value]));
      recipe = createRecipe(values, editingId ?? undefined);
    } catch (error) {
      message.textContent = error.message;
      const { field } = error;
      if (field.startsWith?.("nutrition-")) {
        nutritionSection.open = true;
        nutritionFields[field.slice("nutrition-".length)].focus();
        return;
      }
      const control =
        typeof field === "object"
          ? ingredientRows.children[field.row].querySelector(`[data-part="${field.part}"]`)
          : fields[field] ?? ingredientRows.querySelector("input");
      control?.focus();
      return;
    }
    // The creator is whoever first added it; editing does not change that
    const previous = loadList(RECIPES_KEY).find((other) => other.id === recipe.id);
    const creator = previous ? previous.createdBy : currentName();
    if (creator) {
      recipe.createdBy = creator;
    }
    const others = loadList(RECIPES_KEY).filter((other) => other.id !== recipe.id);
    saveList(RECIPES_KEY, [...others, recipe]);
    const links = loadList(FOODLINKS_KEY);
    const updated = withIngredientLinks(links, recipe.id, chosenFoods());
    if (JSON.stringify(updated) !== JSON.stringify(links)) {
      saveList(FOODLINKS_KEY, updated);
    }
    onSaved(recipe);
    close();
  });

  return {
    open,
    isOpen: () => !form.hidden
  };
}
