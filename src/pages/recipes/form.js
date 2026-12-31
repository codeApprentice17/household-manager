// Adding and editing a recipe
import { RECIPES_KEY, FOODS_KEY, FOODLINKS_KEY } from "../../data/keys.js";
import { currentExtensions } from "../../extensions/current.js";
import { linkRecipeFoods } from "../../data/food-store.js";
import { ingredientFoodIds, ingredientLinkId, recipeNutrition } from "../../data/recipe-foods.js";
import { createFoodPicker } from "./food-picker.js";
import { UNITS, createRecipe, formatIngredient, nutritionLines, toLines, parseIngredient, readIngredients, webAddress } from "../../data/recipes.js";
import { loadList, saveList, currentName } from "../../data/storage.js";
import { announceAddedFoods } from "../../ui/added-foods.js";
import { createButton, createInput, element, textElement } from "../../ui/dom.js";
import { nutritionInputs } from "../../ui/facts-panel.js";
import { createSteps, fieldStep } from "../../ui/steps.js";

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
  const nutritionFields = nutritionInputs(document.querySelector("#recipe-nutrition-fields"));
  const submitButton = form.querySelector("button[type='submit']");
  const message = document.querySelector("#recipe-message");

  const computed = document.querySelector("#recipe-computed");

  let editingId = null;

  const nameOf = (row) => row.querySelector('[data-part="name"]').value.trim();
  const unchosen = () => [...ingredientRows.children].findIndex((row) => nameOf(row) && !row.picker.isChosen());
  const ingredientNames = () => [...ingredientRows.children].map(nameOf).filter(Boolean);
  function amountProblem() {
    try {
      readIngredients(readRows());
      return null;
    } catch (error) {
      return typeof error.field === "object" ? error : null;
    }
  }
  const time = (name) => fieldStep(fields[name], {
    fields: [fields[name], timeUnits[name]],
    parts: [fields[name].closest(".recipe-time")],
    ask: "Servings and times must be numbers."
  });

  const steps = createSteps(
    form,
    [
      fieldStep(fields.name, { label: "Name", required: true, ask: "Give the recipe a name." }),
      fieldStep(fields.servings, { ask: "Servings must be a whole number, 1 or more." }),
      {
        id: "ingredients",
        label: "Ingredients",
        empty: "None",
        parts: [document.querySelector("#recipe-ingredients"), computed],
        value: () => ingredientNames().join(", "),
        problem: () => {
          if (pasteText.value.trim()) {
            return "Choose Add these to include your pasted list, or clear it.";
          }
          if (unchosen() >= 0) {
            return `Ingredient ${unchosen() + 1}: choose from the list under its name.`;
          }
          return amountProblem()?.message ?? "";
        },
        focus: () => {
          // What is wrong with an amount is put right here, rather than when the whole recipe is saved
          const wrong = unchosen() < 0 ? amountProblem()?.field : null;
          if (wrong) {
            const row = ingredientRows.children[wrong.row];
            unfold(row);
            return row.querySelector(`[data-part="${wrong.part}"]`);
          }
          const row = ingredientRows.children[unchosen()] ?? [...ingredientRows.children].find((each) => !nameOf(each));
          if (!row) {
            return document.querySelector("#add-ingredient");
          }
          unfold(row);
          return row.querySelector('[data-part="name"]');
        }
      },
      fieldStep(fields.steps, {
        label: "Steps",
        empty: "None",
        value: () => {
          const count = toLines(fields.steps.value).length;
          return count === 0 ? "" : `${count} ${count === 1 ? "step" : "steps"}`;
        },
        problem: () => (toLines(fields.steps.value).length === 0 && ingredientNames().length === 0 ? "Add at least one ingredient or step." : "")
      }),
      time("prep"),
      time("cook"),
      fieldStep(fields.notes),
      fieldStep(fields.source, {
        problem: () => (!fields.source.value.trim() || webAddress(fields.source.value.trim()) ? "" : "The source link must start with http:// or https://.")
      }),
      ...Object.entries(nutritionFields).map(([key, input]) => ({
        ...fieldStep(input, { group: "Your own nutrition per serving", ask: "Nutrition amounts must be numbers." }),
        id: key
      }))
    ],
    { submit: submitButton, cancel: document.querySelector("#cancel-recipe"), message }
  );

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
    const picker = createFoodPicker({
      input: item,
      quantity: amount,
      measure,
      pantryNames,
      onChange: () => {
        // Once it is known what the ingredient is, the name makes way for how much of it
        row.classList.toggle("naming", !picker.isChosen());
        nameRow(row);
        showComputed();
      }
    });
    picker.setFoodId(foodId);
    row.picker = picker;
    const answer = element("button", { type: "button", className: "ingredient-answer" });
    answer.addEventListener("click", () => {
      // Opening one shows its amount, and tapping again goes back to its name
      const folded = row.classList.contains("folded");
      unfold(row);
      row.classList.toggle("naming", !folded || !picker.isChosen());
      (row.classList.contains("naming") ? item : amount).focus();
    });
    item.addEventListener("blur", () => row.classList.toggle("naming", !picker.isChosen()));
    // Enter after an amount goes on to the next ingredient. In the form it would move on from all of them.
    amount.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        document.querySelector("#add-ingredient").click();
      }
    });
    row.append(answer, picker.nameField, amount, measure, picker.element, remove);
    row.classList.toggle("naming", !picker.isChosen());
    ingredientRows.append(row);
    numberRows();
    return row;
  }

  // The line an ingredient becomes once it has been given, with its amount while it is folded away
  function nameRow(row) {
    const part = (name) => row.querySelector(`[data-part="${name}"]`).value.trim();
    const text = row.classList.contains("folded")
      ? formatIngredient({ quantity: part("quantity"), unit: part("unit"), name: part("name") })
      : part("name");
    row.querySelector(".ingredient-answer").replaceChildren(textElement("span", text, "step-value"), textElement("span", "Change", "step-change"));
  }

  // One ingredient is open at a time. One with nothing in it yet has nothing to fold.
  function unfold(row) {
    for (const each of ingredientRows.children) {
      each.classList.toggle("folded", each !== row && nameOf(each) !== "");
      nameRow(each);
    }
  }

  // Screen readers hear which ingredient a box belongs to
  function numberRows() {
    [...ingredientRows.children].forEach((row, index) => {
      const n = index + 1;
      row.querySelector('[data-part="quantity"]').setAttribute("aria-label", `Ingredient ${n} quantity`);
      row.querySelector('[data-part="unit"]').setAttribute("aria-label", `Ingredient ${n} unit`);
      row.querySelector('[data-part="name"]').setAttribute("aria-label", `Ingredient ${n} name`);
      row.querySelector(":scope > button:last-child").setAttribute("aria-label", `Remove ingredient ${n}`);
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
    unfold(null);
    for (const [key, input] of Object.entries(nutritionFields)) {
      input.value = recipe?.nutrition?.[key] ?? "";
    }
    paste.open = false;
    submitButton.textContent = recipe ? "Save" : "Add recipe";
    message.textContent = "";
    form.hidden = false;
    showComputed();
    onToggle();
    steps.start({ editing: Boolean(recipe) });
  }

  function close() {
    editingId = null;
    form.hidden = true;
    onToggle();
  }

  document.querySelector("#cancel-recipe").addEventListener("click", close);

  // As for the form's own buttons (ui/steps.js)
  document.querySelector("#add-ingredient").addEventListener("mousedown", (event) => event.preventDefault());
  document.querySelector("#add-ingredient").addEventListener("click", () => {
    // An ingredient still to be named is the next one, rather than a second empty box
    const wrong = steps.problem("ingredients");
    if (wrong) {
      steps.show("ingredients");
      message.textContent = wrong;
      return;
    }
    message.textContent = "";
    const row = [...ingredientRows.children].find((each) => !nameOf(each)) ?? addRow();
    unfold(row);
    row.querySelector('[data-part="name"]').focus();
  });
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
    unfold(null);
    pasteText.value = "";
    paste.open = false;
    message.textContent = "";
    steps.refresh();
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

    const waiting = [...ingredientRows.children].findIndex((row) => row.querySelector('[data-part="name"]').value.trim() && !row.picker.isChosen());
    if (waiting >= 0) {
      message.textContent = `Ingredient ${waiting + 1}: choose from the list under its name.`;
      unfold(ingredientRows.children[waiting]);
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
