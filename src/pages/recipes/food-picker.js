// An ingredient's name and food, as one box with suggestions, with a small editor under it to add or change a food's
// details (including how much one cup, whole or clove of it weighs, which recipes need to add it up).
import { FOODS_KEY } from "../../data/keys.js";
import { loadList, saveList } from "../../data/storage.js";
import { defaultServing, makeFood, unitNeeds, NUTRIENT_KEYS } from "../../data/foods.js";
import { foodNamed } from "../../data/nutrition.js";
import { shoppingName } from "../../data/recipes.js";
import { isVolume, toBasis } from "../../data/units.js";
import { attachAutocomplete } from "../../ui/autocomplete.js";
import { createButton, createInput, element, textElement } from "../../ui/dom.js";
import { nutritionInputs } from "../../ui/facts-panel.js";

const label = (food) => [food.name, food.brand].filter(Boolean).join(" · ");

// Foods that suit what was typed: those starting with it first, then those holding it, then those it holds ("whole
// milk" suits "milk")
function matches(foods, typed) {
  const text = shoppingName(typed).toLowerCase();
  const rank = (name) => (name.startsWith(text) ? 0 : name.includes(text) ? 1 : text.includes(name) ? 2 : 3);
  return text
    ? foods.map((food) => [rank(food.name.trim().toLowerCase()), food]).filter(([order]) => order < 3)
      .sort(([a, one], [b, two]) => a - b || one.name.localeCompare(two.name)).map(([, food]) => food)
    : [];
}

let fieldCount = 0;

// An ingredient starts as its name box alone. What goes in it has to be chosen from the list, whose last option is always
// to use what was typed, so that every ingredient is known to be a particular food or a new one. Choosing brings up the
// quantity and unit, filled in with one serving. The unit follows the food unless a different one is chosen, and a unit
// that needs a value the food does not have says which one, with the box to give it in.
// `input` is the name box, `quantity` and `measure` the ingredient's other two controls, pantryNames() adds what is in the
// house to the suggestions, and onChange() hears when the food changes other than by typing.
export function createFoodPicker({ input, quantity, measure, pantryNames, onChange = () => {} }) {
  const getUnit = () => measure.value;
  const number = (fieldCount += 1);
  const options = element("ul", { id: `ingredient-suggestions-${number}`, className: "suggestions", hidden: true });
  options.setAttribute("role", "listbox");
  options.setAttribute("aria-label", "Foods and pantry items");
  const status = textElement("p", "", "hint food-status");
  const details = element("button", { type: "button", hidden: true });
  const panel = element("div", { className: "food-editor", hidden: true });
  const unitNote = element("div", { className: "food-unit-note", hidden: true });
  const wrapper = element("div", { className: "food-picker" }, status, unitNote, element("div", { className: "food-actions" }, details), panel);

  const foods = () => loadList(FOODS_KEY);

  // The food this ingredient is linked to, and the name it had then. Changing the name lets go of the link.
  let linked = "";
  let linkedName = "";

  const linkTo = (id) => {
    linked = id ?? "";
    linkedName = input.value;
  };

  // The name as it was chosen from the list. Changing it means choosing again.
  let chosenName = null;
  const isChosen = () => input.value.trim() !== "" && input.value === chosenName;

  // The food the name means as it stands: the linked one, or else the one called that
  function current() {
    if (!isChosen()) {
      return undefined;
    }
    const all = foods();
    return all.find((food) => food.id === linked) ?? foodNamed(all, shoppingName(input.value));
  }

  // What the food put in, so that it can follow a different food, until someone types or chooses something else
  let followed = "";
  let filledQuantity = "";

  function fillServing(food) {
    const serving = food ? defaultServing(food) : null;
    if (quantity.value === "" || quantity.value === filledQuantity) {
      quantity.value = serving ? String(serving.quantity) : "";
      filledQuantity = quantity.value;
    }
    if (measure.value === "" || measure.value === followed) {
      measure.value = serving?.unit ?? "";
      followed = measure.value;
    }
  }

  // An amount typed later gets the food's unit. A unit with no amount would read as "g salt".
  function followFood(food) {
    if (measure.value !== "" && measure.value !== followed) {
      return;
    }
    const next = food && quantity.value.trim() ? defaultServing(food)?.unit ?? "" : "";
    measure.value = next;
    followed = next;
  }

  // Says what this unit needs from the food, and offers both ways out: add it, or use the food's own unit
  function showUnitNote(food) {
    const needs = food ? unitNeeds(food, measure.value) : null;
    unitNote.hidden = !needs;
    if (!needs) {
      unitNote.replaceChildren();
      return;
    }
    const own = defaultServing(food).unit;
    const useOwn = createButton(`Use ${own} instead`, `Use ${own} for ${food.name} instead`, () => {
      measure.value = own;
      followed = own;
      update();
      onChange();
    });
    if (needs.kind === "nutrition") {
      unitNote.replaceChildren(
        textElement("p", `${food.name} only says what ${needs.label} holds. Using ${measure.value} means adding its nutrition by weight with Edit food, or it will not be counted.`, "hint"),
        useOwn
      );
      return;
    }
    const weight = createInput("number", { min: "0", step: "any", inputMode: "decimal", value: "" });
    const unit = needs.unit;
    const problem = element("p", { role: "alert" });
    const save = createButton("Save weight", `Save how much 1 ${unit} of ${food.name} weighs`, () => {
      const amount = Number(weight.value);
      if (!(amount > 0)) {
        problem.textContent = "Enter a number above 0.";
        return;
      }
      const all = foods();
      saveList(FOODS_KEY, all.map((other) => (other.id === food.id ? makeFood({ ...other, conversions: { ...other.conversions, [unit]: amount } }) : other)));
      update();
      onChange();
    });
    // Enter here must not save the whole recipe around it
    weight.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        save.click();
      }
    });
    unitNote.replaceChildren(
      textElement("p", `${food.name} is measured in ${needs.basis}. Using ${unit} means adding this by hand, or it will not be counted:`, "hint"),
      element("label", {}, `1 ${unit} of ${food.name} weighs (${needs.basis})`, weight),
      element("div", { className: "food-actions" }, save, useOwn),
      problem
    );
  }

  function update() {
    const chosen = isChosen();
    quantity.hidden = !chosen;
    measure.hidden = !chosen;
    const food = current();
    if (chosen) {
      followFood(food);
    }
    showUnitNote(food);
    const named = input.value.trim();
    status.textContent = !named ? "" : !chosen ? "Choose from the list to continue." : food ? `Food: ${label(food)}` : "New food: added to your foods when you save.";
    details.hidden = !chosen;
    const hasNutrition = food && (food.nutrients || food.portion);
    details.textContent = hasNutrition ? "Edit food" : "Add nutrition";
    details.setAttribute("aria-label", hasNutrition ? `Edit the food ${label(food)}` : `Add nutrition for ${food ? label(food) : named || "this ingredient"}`);
  }

  // Room is kept for the last option, so that it is never pushed off the list
  const MOST_MATCHES = 5;

  attachAutocomplete(input, options, {
    reopen: () => !isChosen(),
    suggest: (typed) => {
      const all = foods();
      const found = matches(all, typed);
      const known = new Set(found.map((food) => food.name.trim().toLowerCase()));
      const inHouse = pantryNames()
        .filter((name) => name.toLowerCase().includes(typed) && name.toLowerCase() !== typed && !known.has(name.toLowerCase()))
        .sort((a, b) => b.toLowerCase().startsWith(typed) - a.toLowerCase().startsWith(typed));
      const picks = [...found.map((food) => [label(food), { food }]), ...inHouse.map((name) => [name, { name }])].slice(0, MOST_MATCHES);
      const words = input.value.trim();
      const same = foodNamed(all, shoppingName(words));
      // The food of this name is already offered. With notes such as ", minced" it can be used and the notes kept.
      if (same?.name.toLowerCase() === words.toLowerCase()) {
        return picks;
      }
      return [...picks, same ? [`Use "${words}" (${same.name})`, { name: words, foodId: same.id }] : [`Create "${words}"`, { name: words }]];
    },
    choose: ({ food, name, foodId }) => {
      input.value = food?.name ?? name;
      linkTo(food?.id ?? foodId);
      chosenName = input.value;
      fillServing(current());
      update();
      onChange();
      quantity.focus();
      quantity.select?.();
    }
  });

  input.addEventListener("input", () => {
    if (linked && input.value !== linkedName) {
      linked = "";
    }
    // With no name there is no ingredient, and nothing hidden may stay behind to be saved
    if (!input.value.trim()) {
      quantity.value = "";
      measure.value = "";
      followed = "";
      filledQuantity = "";
    }
    update();
  });

  // Enter in the box picks the highlighted option. With none it would save the recipe around an ingredient not yet chosen.
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !isChosen()) {
      event.preventDefault();
    }
  });

  // The editor. `food` is the one being changed, or undefined for a new one.
  function openEditor(food) {
    const name = createInput("text", { value: food?.name ?? shoppingName(input.value), autocomplete: "off" });
    const basis = element("select", {}, element("option", { value: "g", textContent: "100 g" }), element("option", { value: "ml", textContent: "100 ml" }));
    // A food with no numbers yet is measured the way this ingredient is, so that its unit needs no weight
    basis.value = food?.nutrients || food?.portion ? food.basis.unit : isVolume(getUnit()) ? "ml" : food?.basis.unit ?? "g";
    const heading = textElement("p", "", "facts-heading");
    const fields = element("div", { className: "nutrition-fields" });
    const inputs = nutritionInputs(fields);
    for (const key of NUTRIENT_KEYS) {
      if (inputs[key] && food?.nutrients?.[key] !== undefined) {
        inputs[key].value = food.nutrients[key];
      }
    }
    // Only asked when the unit cannot be worked out without it
    const unit = getUnit() || "whole";
    const conversion = createInput("number", { min: "0", step: "any", inputMode: "decimal", value: food?.conversions?.[unit] ?? "" });
    const conversionRow = element("label", {}, "", conversion);
    const message = element("p", { role: "alert" });
    const sync = () => {
      heading.textContent = `Nutrition per ${basis.value === "g" ? "100 g" : "100 ml"}`;
      const needed = toBasis(1, unit, basis.value, {}) === null;
      conversionRow.hidden = !needed;
      conversionRow.firstChild.textContent = `1 ${unit} weighs (${basis.value})`;
    };
    basis.addEventListener("change", sync);
    sync();

    const save = createButton("Save food", "Save food", () => {
      try {
        const nutrients = Object.fromEntries(Object.entries(inputs).map(([key, input]) => [key, input.value]));
        const conversions = { ...(food?.conversions ?? {}), ...(conversion.value !== "" && !conversionRow.hidden ? { [unit]: Number(conversion.value) } : {}) };
        const next = makeFood({ source: "Recipe", ...food, id: food?.id, name: name.value, basis: { unit: basis.value }, nutrients, conversions });
        const all = foods();
        saveList(FOODS_KEY, food ? all.map((other) => (other.id === food.id ? next : other)) : [...all, next]);
        panel.hidden = true;
        linkTo(next.id);
        update();
        onChange();
      } catch (error) {
        message.textContent = error.message;
      }
    });
    const cancel = createButton("Cancel", "Cancel the food", () => {
      panel.hidden = true;
    });
    // Enter here must not save the whole recipe around it
    panel.onkeydown = (event) => {
      if (event.key === "Enter" && event.target.tagName === "INPUT") {
        event.preventDefault();
        save.click();
      }
    };
    panel.replaceChildren(
      element("label", {}, "Food name", name),
      element("label", {}, "Nutrition is given per", basis),
      heading,
      fields,
      conversionRow,
      element("div", { className: "recurring-every" }, save, cancel),
      message
    );
    panel.hidden = false;
    name.focus();
  }

  details.addEventListener("click", () => openEditor(current()));
  quantity.addEventListener("input", update);
  measure.addEventListener("change", update);
  update();

  return {
    nameField: element("div", { className: "suggest-name" }, input, options),
    element: wrapper,
    isChosen,
    // Offers the list again, for an ingredient saving is waiting on
    ask: () => input.focus(),
    // The linked food's id, or "" for one to find or make from the name when the recipe is saved
    getFoodId: () => linked,
    // The food the name means right now, for working out what the recipe comes to before it is saved
    currentFoodId: () => current()?.id ?? "",
    // For an ingredient that came with its name and amount, from a saved recipe or a pasted list
    setFoodId: (id) => {
      linkTo(id);
      chosenName = input.value;
      update();
    }
  };
}
