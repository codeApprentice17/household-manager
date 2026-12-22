// The "Food" control under an ingredient: which food it is, a one-tap suggestion, and a small editor to make a
// food or change one (including how much one cup, whole or clove of it weighs, which recipes need to add it up).
import { FOODS_KEY } from "../../data/keys.js";
import { loadList, saveList } from "../../data/storage.js";
import { makeFood, NUTRIENT_KEYS } from "../../data/foods.js";
import { toBasis } from "../../data/units.js";
import { createButton, createInput, element, textElement } from "../../ui/dom.js";
import { nutritionInputs } from "../../ui/facts-panel.js";

const label = (food) => [food.name, food.brand].filter(Boolean).join(" · ");

// Foods whose name is in the typed name, or the other way round ("whole milk" suits "milk")
function suggestions(foods, typed) {
  const name = typed.trim().toLowerCase();
  return name ? foods.filter((food) => name.includes(food.name.trim().toLowerCase()) || food.name.trim().toLowerCase().includes(name)) : [];
}

// getName() and getUnit() read the ingredient's boxes as they are now
export function createFoodPicker({ getName, getUnit, number }) {
  const select = element("select", { id: `ingredient-food-${number}` });
  select.dataset.food = "";
  const suggest = element("button", { type: "button", className: "suggest-food", hidden: true });
  const edit = element("button", { type: "button", hidden: true });
  const create = element("button", { type: "button", textContent: "New food" });
  const panel = element("div", { className: "food-editor", hidden: true });
  const wrapper = element(
    "div",
    { className: "food-picker" },
    element("label", {}, "Food", select),
    element("div", { className: "food-actions" }, suggest, create, edit),
    panel
  );

  const foods = () => loadList(FOODS_KEY);

  // Rebuilds the choices for the ingredient's name, keeping what is chosen
  function refresh() {
    const chosen = select.value;
    const all = foods();
    const near = suggestions(all, getName());
    const nearIds = new Set(near.map((food) => food.id));
    const group = (heading, list) => {
      const part = element("optgroup", { label: heading });
      part.append(...list.map((food) => element("option", { value: food.id, textContent: label(food) })));
      return list.length ? [part] : [];
    };
    select.replaceChildren(
      element("option", { value: "", textContent: "No food" }),
      ...group("Suggested", near),
      ...group("All foods", all.filter((food) => !nearIds.has(food.id)).sort((a, b) => a.name.localeCompare(b.name)))
    );
    select.value = all.some((food) => food.id === chosen) ? chosen : "";
    update();
  }

  function update() {
    const food = foods().find((other) => other.id === select.value);
    const top = !food && suggestions(foods(), getName())[0];
    suggest.hidden = !top;
    if (top) {
      suggest.textContent = `Use ${top.name}`;
      suggest.setAttribute("aria-label", `Use the food ${label(top)} for ${getName().trim()}`);
      suggest.onclick = () => {
        select.value = top.id;
        update();
      };
    }
    create.hidden = Boolean(food);
    edit.hidden = !food;
    edit.textContent = "Edit food";
    edit.setAttribute("aria-label", `Edit the food ${food ? label(food) : ""}`);
    create.setAttribute("aria-label", `Make a new food for ${getName().trim() || "this ingredient"}`);
  }

  // The editor. `food` is the one being changed, or undefined for a new one.
  function openEditor(food) {
    const name = createInput("text", { value: food?.name ?? getName().trim(), autocomplete: "off" });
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
        const next = makeFood({ ...food, id: food?.id, name: name.value, basis: { unit: basis.value }, nutrients, conversions });
        const all = foods();
        saveList(FOODS_KEY, food ? all.map((other) => (other.id === food.id ? next : other)) : [...all, next]);
        panel.hidden = true;
        refresh();
        select.value = next.id;
        update();
        select.dispatchEvent(new window.Event("change", { bubbles: true }));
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

  create.addEventListener("click", () => openEditor());
  edit.addEventListener("click", () => openEditor(foods().find((food) => food.id === select.value)));
  select.addEventListener("change", update);
  refresh();

  return {
    element: wrapper,
    refresh,
    getFoodId: () => select.value,
    setFoodId: (id) => {
      select.value = id ?? "";
      refresh();
    }
  };
}
