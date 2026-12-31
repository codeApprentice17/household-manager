// Adding and editing a recipe
import { RECIPES_KEY, FOODS_KEY, FOODLINKS_KEY } from "../../data/keys.js";
import { currentExtensions } from "../../extensions/current.js";
import { linkRecipeFoods } from "../../data/food-store.js";
import { ingredientFoodIds, ingredientLinkId, recipeNutrition } from "../../data/recipe-foods.js";
import { createFoodPicker } from "./food-picker.js";
import { UNITS, createRecipe, nutritionLines, toLines, parseIngredient } from "../../data/recipes.js";
import { loadList, saveList, currentName } from "../../data/storage.js";
import { announceAddedFoods } from "../../ui/added-foods.js";
import { createButton, createInput, textElement } from "../../ui/dom.js";
import { nutritionInputs } from "../../ui/facts-panel.js";
import { moreDetails } from "../../ui/more-details.js";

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
  // Servings, times, own nutrition, source and notes, which a first recipe does without
  const moreSection = document.querySelector("#recipe-more");
  const more = moreDetails(moreSection);
  const showNutrition = () => {
    moreSection.open = true;
    nutritionSection.open = true;
  };
  const nutritionFields = nutritionInputs(document.querySelector("#recipe-nutrition-fields"));
  const submitButton = form.querySelector("button[type='submit']");
  const message = document.querySelector("#recipe-message");

  const computed = document.querySelector("#recipe-computed");

  let editingId = null;

  // What the ingredients come to so far, as they are typed, so that nobody has to save to find out or to see what is
  // missing. It belongs to Nutrition, and nothing here is saved: the recipe works it out again from its foods.
  function showComputed() {
    const rows = [...ingredientRows.children]
      .map((row) => ({ row, ...Object.fromEntries([...row.querySelectorAll("[data-part]")].map((control) => [control.dataset.part, control.value])) }))
      .filter(({ name, row }) => name.trim() && row.picker.isChosen());
    if (!currentExtensions().has("nutrition") || rows.length === 0) {
      computed.hidden = true;
      return;
    }
    const servings = Number(fields.servings.value);
    const recipe = {
      id: "draft",
      ingredients: rows.map(({ quantity, unit, name }) => ({ quantity, unit, name })),
      ...(Number.isInteger(servings) && servings > 0 && { servings })
    };
    const links = rows.map(({ row }, index) => ({ id: ingredientLinkId("draft", index), foodId: row.picker.currentFoodId() }));
    const found = recipeNutrition(recipe, links, loadList(FOODS_KEY));
    const parts = [textElement("h3", found.servings ? "Worked out per serving" : "Worked out for the whole recipe")];
    if (found.perServing) {
      const facts = textElement("ul", "", "recipe-facts");
      facts.append(...nutritionLines(found.perServing).map(([name, amount]) => textElement("li", `${name}: ${amount}`)));
      parts.push(textElement("p", found.complete ? "From all your ingredients." : `From ${found.counted} of ${found.total} ingredients, so the real amounts are higher.`, "hint"), facts);
      parts.push(...found.assumed.map((note) => textElement("p", note, "hint")));
    }
    if (found.skipped.length > 0) {
      const missing = textElement("ul", "", "recipe-uncounted");
      // An ingredient with a new name has a food as soon as the recipe is saved, so what it lacks is its nutrition
      missing.append(...found.skipped.map(({ name, reason }) => textElement("li", `${name}: ${reason === "no food chosen" ? "its food has no nutrition yet" : reason}`)));
      parts.push(textElement("p", found.perServing ? "Not counted yet:" : "Nothing can be counted yet:", "facts-heading"), missing);
      parts.push(textElement("p", "Use Add nutrition or Edit food under an ingredient to fill these in.", "hint"));
    }
    computed.replaceChildren(...parts);
    computed.hidden = false;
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
      showComputed();
    });
    const picker = createFoodPicker({ input: item, quantity: amount, measure, pantryNames, onChange: showComputed });
    picker.setFoodId(foodId);
    row.picker = picker;
    row.append(picker.nameField, amount, measure, picker.element, remove);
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
      .map((row) => ({ foodId: row.picker.getFoodId(), name: row.querySelector('[data-part="name"]').value }));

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
    more.show(Boolean(recipe));
    paste.open = false;
    submitButton.textContent = recipe ? "Save" : "Add recipe";
    message.textContent = "";
    form.hidden = false;
    showComputed();
    onToggle();
    fields.name.focus();
  }

  function close() {
    editingId = null;
    form.hidden = true;
    onToggle();
  }

  document.querySelector("#cancel-recipe").addEventListener("click", close);

  document.querySelector("#add-ingredient").addEventListener("click", () => addRow().querySelector('[data-part="name"]').focus());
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
    showComputed();
  });

  form.addEventListener("input", showComputed);
  form.addEventListener("change", showComputed);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    // A number box reports text it cannot read as empty, which must not pass for "left blank"
    const unreadable = [fields.servings, fields.prep, fields.cook].find((field) => field.validity.badInput);
    const badFact = Object.values(nutritionFields).find((field) => field.validity.badInput);
    if (badFact) {
      message.textContent = "Nutrition amounts must be numbers.";
      showNutrition();
      badFact.focus();
      return;
    }
    if (unreadable) {
      message.textContent = "Servings and times must be numbers.";
      moreSection.open = true;
      unreadable.focus();
      return;
    }
    if (pasteText.value.trim()) {
      message.textContent = "Choose Add these to include your pasted list, or clear it.";
      paste.open = true;
      pasteText.focus();
      return;
    }

    const waiting = [...ingredientRows.children].findIndex((row) => row.querySelector('[data-part="name"]').value.trim() && !row.picker.isChosen());
    if (waiting >= 0) {
      message.textContent = `Ingredient ${waiting + 1}: choose from the list under its name.`;
      ingredientRows.children[waiting].picker.ask();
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
        showNutrition();
        nutritionFields[field.slice("nutrition-".length)].focus();
        return;
      }
      const control =
        typeof field === "object"
          ? ingredientRows.children[field.row].querySelector(`[data-part="${field.part}"]`)
          : fields[field] ?? ingredientRows.querySelector("input");
      if (control && moreSection.contains(control)) {
        moreSection.open = true;
      }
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
    const added = linkRecipeFoods(recipe.id, chosenFoods());
    onSaved(recipe);
    close();
    announceAddedFoods(added);
  });

  return {
    open,
    isOpen: () => !form.hidden
  };
}
