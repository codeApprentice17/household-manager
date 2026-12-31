// What the open recipe shows: whether it can be made, its ingredients and steps, sharing and the buttons
import { STORAGE_KEY, HISTORY_KEY, PANTRY_KEY, RECIPES_KEY, FOODS_KEY, FOODLINKS_KEY } from "../../data/keys.js";
import { recipeNutrition, recipeServing, withIngredientLinks } from "../../data/recipe-foods.js";
import { availability, needsFromAvailability, itemsForNeeds } from "../../data/availability.js";
import { pantryItems } from "../../data/pantry.js";
import { webAddress, summary, formatIngredient, checkPantry, nutritionLines } from "../../data/recipes.js";
import { shareCode } from "../../data/share.js";
import { loadList, saveList, signed } from "../../data/storage.js";
import { createButton, createInput, element, textElement } from "../../ui/dom.js";
import { factsPanel } from "../../ui/facts-panel.js";
import { deleteButton, editButton, removeWithUndo } from "../../ui/row-actions.js";
import { logServingParts } from "../../ui/log-serving.js";
import { foodForItem } from "../../data/food-store.js";
import { servingFacts } from "../../data/nutrition.js";
import { currentExtensions } from "../../extensions/current.js";

// An ingredient that could not be measured is neither found nor missing, and is said apart
export function verdict(checks) {
  const missing = checks.filter((check) => !check.found && !check.unsure);
  const unsure = checks.filter((check) => check.unsure);
  const caveat = unsure.length > 0 ? ` Could not tell for ${unsure.length}: ${unsure.map((check) => check.name).join(", ")}.` : "";
  if (missing.length === 0) {
    return unsure.length > 0
      ? { ready: true, short: "Probably", long: `Everything that could be checked is in your pantry.${caveat}` }
      : { ready: true, short: "Can make", long: "You can make this: every ingredient is in your pantry." };
  }
  return {
    ready: false,
    short: `Missing ${missing.length}`,
    long: `Missing ${missing.length} of ${checks.length} from your pantry: ${missing.map((check) => check.name).join(", ")}.${caveat}`
  };
}

// The name check, with each ingredient that has a food judged by how much there is instead. `have` says what the
// pantry has for the recipe's foods; a check gets a `note` saying so and, if it could not be measured, `unsure`.
export function checksWithFoods(checks, available) {
  const result = checks.map((check) => ({ ...check }));
  for (const entry of available.foods) {
    for (const row of entry.rows) {
      const check = result[row.index];
      if (entry.verdict === "have") {
        Object.assign(check, { found: entry.food.name, note: "Have enough" });
      } else if (entry.verdict === "partial") {
        Object.assign(check, { found: "", note: `Have some, short by ${Math.round(entry.missing)} ${entry.food.basis.unit}` });
      } else if (entry.verdict === "unknown") {
        Object.assign(check, { found: "", unsure: true, note: `Cannot tell: ${entry.reason}` });
      }
    }
  }
  for (const row of available.cantTell) {
    Object.assign(result[row.index], { found: "", unsure: true, note: `Cannot tell: ${row.reason}` });
  }
  return result;
}

// redraw() draws the page again, back() returns to all the recipes, onEdit(recipe) opens the form
export function createRecipeView({ redraw, back, onEdit }) {
  // Ingredients and steps ticked off while cooking; not saved
  const ticked = new Set();
  // What the last "add to the shopping list" did, shown on the recipe it was done from
  let added = null;
  // The link made for the recipe being looked at
  let shared = null;

  function addToList(recipe, needs) {
    const list = loadList(STORAGE_KEY);
    const items = itemsForNeeds(needs, list, loadList(HISTORY_KEY));
    saveList(STORAGE_KEY, [...list, ...items.map(signed)]);
    const shown = items.map((item) => (item.quantity > 1 ? `${item.name} (${item.quantity})` : item.name));
    added = { id: recipe.id, text: `Added to your shopping list: ${shown.join(", ")}.` };
    redraw();
  }

  // `needs` is what to buy, with quantities worked out from the foods where the ingredients have them
  function shoppingParts(recipe, needs) {
    const parts = [];
    if (needs.some((need) => !need.listed)) {
      parts.push(createButton("Add missing to shopping list", "Add missing to shopping list", () => addToList(recipe, needs.filter((need) => !need.listed))));
      parts[0].classList.add("add-missing");
    }
    const note = added?.id === recipe.id ? added.text : parts.length === 0 ? "The missing ingredients are on your shopping list." : "";
    const status = textElement("p", note, "recipe-added");
    status.setAttribute("role", "status");
    parts.push(status);
    return parts;
  }

  // What is known about things by name: a barcode, or what a food holds. Newest purchase first.
  function itemsWithFacts() {
    const bought = loadList(HISTORY_KEY).sort((a, b) => String(b.purchasedAt).localeCompare(String(a.purchasedAt)));
    const foods = loadList(FOODS_KEY);
    const links = loadList(FOODLINKS_KEY);
    const fromFood = (food) => {
      const facts = food ? servingFacts(food) : null;
      return facts ? { nutrition: facts.per, servingSize: facts.label } : {};
    };
    const known = new Map();
    // The pantry comes first: it has what was scanned there, under the name the user gave the item
    const stored = pantryItems(loadList(HISTORY_KEY), loadList(PANTRY_KEY)).map((item) => ({ ...item, ...fromFood(foodForItem(item.id, foods, links)) }));
    const named = foods.map((food) => ({ name: food.name, barcode: food.barcode, ...fromFood(food) }));
    for (const item of [...stored, ...named, ...bought, ...loadList(STORAGE_KEY)]) {
      if ((item.barcode || item.nutrition) && !known.has(item.name)) {
        known.set(item.name, item);
      }
    }
    return known;
  }

  // Ingredients whose facts are showing
  const shownFacts = new Set();

  // A button that shows and hides the facts, without redrawing the recipe
  function factsToggle(key, name, item) {
    let panel = shownFacts.has(key) ? factsPanel(name, item) : null;
    const button = createButton("Nutrition", `Nutrition facts for ${name}`, () => {
      if (panel) {
        panel.remove();
        panel = null;
        shownFacts.delete(key);
      } else {
        panel = factsPanel(name, item);
        button.after(panel);
        shownFacts.add(key);
      }
      button.setAttribute("aria-expanded", String(Boolean(panel)));
    });
    button.className = "facts-button";
    button.setAttribute("aria-expanded", String(Boolean(panel)));
    return panel ? [button, panel] : [button];
  }

  function tickList(tag, recipe, kind, checks) {
    const known = kind === "ingredients" ? itemsWithFacts() : null;
    // The same name matching as the pantry check uses
    const matches = known ? checkPantry(recipe.ingredients, [...known.keys()]) : [];
    const items = document.createElement(tag);
    items.className = `recipe-${kind}`;
    recipe[kind].forEach((entry, index) => {
      const text = kind === "ingredients" ? formatIngredient(entry) : entry;
      const key = `${recipe.id}\n${kind}\n${text}`;
      const box = createInput("checkbox", { checked: ticked.has(key) });
      box.addEventListener("change", () => (box.checked ? ticked.add(key) : ticked.delete(key)));
      const label = document.createElement("label");
      label.append(box, textElement("span", text));
      const item = document.createElement("li");
      item.append(label);
      const check = checks?.[index];
      if (check) {
        const note =
          check.note ??
          (check.found ? (check.found.toLowerCase() === check.name.toLowerCase() ? "In pantry" : `In pantry: ${check.found}`) : "Not in pantry");
        item.append(textElement("small", note, check.found ? "in-pantry" : check.unsure ? "unsure" : "not-in-pantry"));
      }
      const match = matches[index];
      if (match?.found) {
        item.append(...factsToggle(`${recipe.id}\n${match.name}`, match.name, known.get(match.found)));
      }
      items.append(item);
    });
    return items;
  }

  async function share(recipe) {
    const link = new URL(`shared.html#${await shareCode(recipe, loadList(FOODLINKS_KEY), loadList(FOODS_KEY))}`, window.location.href).href;
    let note = "Copy this link and send it. Anyone who has it can read the recipe.";
    try {
      if (window.matchMedia?.("(pointer: coarse)").matches && navigator.share) {
        await navigator.share({ title: recipe.name, url: link });
      } else {
        await navigator.clipboard.writeText(link);
        note = "Link copied. Anyone who has it can read the recipe.";
      }
    } catch {
      // The share sheet was closed, or copying is not allowed; the link is shown either way
    }
    shared = { id: recipe.id, link, note };
    redraw();
  }

  function shareParts(recipe) {
    const parts = [createButton("Share", `Share ${recipe.name}`, () => share(recipe))];
    parts[0].classList.add("share-recipe");
    if (shared?.id === recipe.id) {
      const field = createInput("text", { value: shared.link, readOnly: true });
      field.setAttribute("aria-label", "Link to this recipe");
      field.addEventListener("focus", () => field.select());
      const note = textElement("p", shared.note, "recipe-added");
      note.setAttribute("role", "status");
      parts.push(field, note);
    }
    return parts;
  }

  // Worked out from the ingredients' foods when any are linked, saying how much of the recipe it covers.
  // What was typed in is kept, and shown under it.
  function nutritionParts(recipe) {
    const list = (nutrition) => {
      const facts = textElement("ul", "", "recipe-facts");
      facts.append(...nutritionLines(nutrition).map(([name, amount]) => textElement("li", `${name}: ${amount}`)));
      return facts;
    };
    // Working it out from the foods belongs to Nutrition. What the person typed in is theirs, and always shows.
    const found = currentExtensions().has("nutrition") ? recipeNutrition(recipe, loadList(FOODLINKS_KEY), loadList(FOODS_KEY)) : { perServing: null };
    if (!found.perServing) {
      return recipe.nutrition ? [textElement("h3", "Nutrition per serving"), list(recipe.nutrition)] : [];
    }
    const heading = found.servings ? "Nutrition per serving" : "Nutrition for the whole recipe";
    const parts = [textElement("h3", heading)];
    if (found.complete) {
      parts.push(textElement("p", "Worked out from the ingredients.", "hint"));
    } else {
      parts.push(textElement("p", `Estimated from ${found.counted} of ${found.total} ingredients, so the real amounts are higher.`, "hint"));
    }
    parts.push(list(found.perServing));
    parts.push(...found.assumed.map((note) => textElement("p", note, "hint")));
    if (!found.complete) {
      const missing = textElement("ul", "", "recipe-uncounted");
      missing.append(...found.skipped.map((each) => textElement("li", `${each.name}: not counted, ${each.reason}`)));
      parts.push(textElement("p", "Not counted:", "facts-heading"), missing);
    }
    if (recipe.nutrition) {
      const typed = element("details", {}, textElement("summary", "Nutrition you typed in"), list(recipe.nutrition));
      parts.push(typed);
    }
    return parts;
  }

  function recipeParts(recipe, names) {
    const parts = [
      createButton("‹ All recipes", "All recipes", back),
      textElement("h2", recipe.name)
    ];
    if (summary(recipe)) {
      parts.push(textElement("p", summary(recipe), "recipe-summary"));
    }
    const history = loadList(HISTORY_KEY);
    const available = availability([{ recipe }], {
      links: loadList(FOODLINKS_KEY),
      foods: loadList(FOODS_KEY),
      pantry: pantryItems(history, loadList(PANTRY_KEY))
    });
    const checks = checksWithFoods(checkPantry(recipe.ingredients ?? [], names), available);
    if (checks.length > 0) {
      const { ready, long } = verdict(checks);
      parts.push(textElement("p", long, `pantry-check ${ready ? "in-pantry" : "not-in-pantry"}`));
      if (!ready) {
        const needs = needsFromAvailability(available, (name) => checkPantry([{ name }], names)[0].found, loadList(STORAGE_KEY));
        parts.push(...shoppingParts(recipe, needs));
      }
    }
    for (const [kind, heading, tag] of [["ingredients", "Ingredients", "ul"], ["steps", "Steps", "ol"]]) {
      if (recipe[kind]?.length) {
        parts.push(textElement("h3", heading), tickList(tag, recipe, kind, kind === "ingredients" ? checks : null));
      }
    }
    parts.push(...nutritionParts(recipe));
    if (currentExtensions().has("nutrition")) {
      const serving = recipeServing(recipe, loadList(FOODLINKS_KEY), loadList(FOODS_KEY));
      parts.push(...logServingParts(serving, { name: recipe.name, recipeId: recipe.id }));
    }
    if (recipe.notes) {
      parts.push(textElement("h3", "Notes"), textElement("p", recipe.notes, "recipe-notes"));
    }
    if (recipe.source) {
      const source = textElement("p", "Source: ", "recipe-source");
      const address = webAddress(recipe.source);
      if (address) {
        const link = textElement("a", address);
        Object.assign(link, { href: address, target: "_blank", rel: "noopener noreferrer" });
        source.append(link);
      } else {
        source.append(recipe.source);
      }
      parts.push(source);
    }
    parts.push(...shareParts(recipe));
    const edit = editButton(`Edit ${recipe.name}`, () => onEdit(recipe));
    const remove = deleteButton(`Delete ${recipe.name}`, () =>
      removeWithUndo({
        question: `Delete the recipe "${recipe.name}"?`,
        said: `Deleted ${recipe.name}.`,
        keys: [RECIPES_KEY, FOODLINKS_KEY],
        remove: () => {
          saveList(RECIPES_KEY, loadList(RECIPES_KEY).filter((other) => other.id !== recipe.id));
          const links = loadList(FOODLINKS_KEY);
          if (links.some((link) => link.recipeId === recipe.id)) {
            saveList(FOODLINKS_KEY, withIngredientLinks(links, recipe.id, []));
          }
          back();
        }
      })
    );
    const actions = textElement("div", "", "recipe-actions");
    actions.append(edit, remove);
    parts.push(actions);
    return parts;
  }

  return {
    parts: recipeParts,
    // A link made earlier no longer matches a recipe that has just been edited
    forgetLink() {
      shared = null;
    },
    // Messages belong to the visit to a recipe in which they appeared
    reset() {
      added = null;
      shared = null;
    }
  };
}
