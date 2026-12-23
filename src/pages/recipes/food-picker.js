// An ingredient's name and food, as one box with suggestions, with a small editor under it to add or change a food's
// details (including how much one cup, whole or clove of it weighs, which recipes need to add it up).
import { FOODS_KEY } from "../../data/keys.js";
import { loadList, saveList } from "../../data/storage.js";
import { makeFood, NUTRIENT_KEYS } from "../../data/foods.js";
import { foodNamed } from "../../data/nutrition.js";
import { shoppingName } from "../../data/recipes.js";
import { toBasis } from "../../data/units.js";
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

// An ingredient's name box, which is also how its food is chosen. Picking a suggestion links that food. A name typed
// out in full uses the food of that name, and any other name becomes a new food when the recipe is saved.
// `input` is the box, getUnit() reads the ingredient's unit, and pantryNames() adds what is in the house to the suggestions.
export function createFoodPicker({ input, getUnit, pantryNames }) {
  const number = (fieldCount += 1);
  const options = element("ul", { id: `ingredient-suggestions-${number}`, className: "suggestions", hidden: true });
  options.setAttribute("role", "listbox");
  options.setAttribute("aria-label", "Foods and pantry items");
  const status = textElement("p", "", "hint food-status");
  const details = element("button", { type: "button", hidden: true });
  const panel = element("div", { className: "food-editor", hidden: true });
  const wrapper = element("div", { className: "food-picker" }, status, element("div", { className: "food-actions" }, details), panel);

  const foods = () => loadList(FOODS_KEY);

  // The food this ingredient is linked to, and the name it had then. Changing the name lets go of the link.
  let linked = "";
  let linkedName = "";

  const linkTo = (id) => {
    linked = id ?? "";
    linkedName = input.value;
  };

  // The food the name means as it stands: the linked one, or else the one called that
  function current() {
    const all = foods();
    return all.find((food) => food.id === linked) ?? (input.value.trim() ? foodNamed(all, shoppingName(input.value)) : undefined);
  }

  function update() {
    const food = current();
    const named = input.value.trim();
    status.textContent = food ? `Food: ${label(food)}` : named ? "New food: added to your foods when you save." : "";
    details.hidden = !food && !named;
    details.textContent = food ? "Edit food" : "Add nutrition";
    details.setAttribute("aria-label", food ? `Edit the food ${label(food)}` : `Add nutrition for ${named || "this ingredient"}`);
  }

  attachAutocomplete(input, options, {
    suggest: (typed) => {
      const found = matches(foods(), typed);
      const known = new Set(found.map((food) => food.name.trim().toLowerCase()));
      const inHouse = pantryNames()
        .filter((name) => name.toLowerCase().includes(typed) && name.toLowerCase() !== typed && !known.has(name.toLowerCase()))
        .sort((a, b) => b.toLowerCase().startsWith(typed) - a.toLowerCase().startsWith(typed));
      return [...found.map((food) => [label(food), { food }]), ...inHouse.map((name) => [name, { name }])];
    },
    choose: ({ food, name }) => {
      input.value = food?.name ?? name;
      linkTo(food?.id);
      update();
    }
  });

  input.addEventListener("input", () => {
    if (linked && input.value !== linkedName) {
      linked = "";
    }
    update();
  });

  // The editor. `food` is the one being changed, or undefined for a new one.
  function openEditor(food) {
    const name = createInput("text", { value: food?.name ?? shoppingName(input.value), autocomplete: "off" });
    const basis = element("select", {}, element("option", { value: "g", textContent: "100 g" }), element("option", { value: "ml", textContent: "100 ml" }));
    basis.value = food?.basis.unit ?? "g";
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
  update();

  return {
    nameField: element("div", { className: "suggest-name" }, input, options),
    element: wrapper,
    // The linked food's id, or "" for one to find or make from the name when the recipe is saved
    getFoodId: () => linked,
    setFoodId: (id) => {
      linkTo(id);
      update();
    }
  };
}
