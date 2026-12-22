// What the open recipe shows: whether it can be made, its ingredients and steps, sharing and the buttons
import { STORAGE_KEY, HISTORY_KEY, PANTRY_KEY, RECIPES_KEY, FOODS_KEY, FOODLINKS_KEY } from "../../data/keys.js";
import { recipeNutrition, withIngredientLinks } from "../../data/recipe-foods.js";
import { pantryItems } from "../../data/pantry.js";
import { webAddress, summary, formatIngredient, checkPantry, shoppingName, nutritionLines } from "../../data/recipes.js";
import { encodeRecipe } from "../../data/share.js";
import { itemsToBuy } from "../../data/shopping-list.js";
import { loadList, saveList, signed } from "../../data/storage.js";
import { createButton, createInput, element, textElement } from "../../ui/dom.js";
import { factsPanel } from "../../ui/facts-panel.js";

export function verdict(checks) {
  const missing = checks.filter((check) => !check.found);
  return missing.length === 0
    ? { ready: true, short: "Can make", long: "You can make this: every ingredient is in your pantry." }
    : {
        ready: false,
        short: `Missing ${missing.length}`,
        long: `Missing ${missing.length} of ${checks.length} from your pantry: ${missing.map((check) => check.name).join(", ")}.`
      };
}

// redraw() draws the page again, back() returns to all the recipes, onEdit(recipe) opens the form
export function createRecipeView({ redraw, back, onEdit }) {
  // Ingredients and steps ticked off while cooking; not saved
  const ticked = new Set();
  // What the last "add to the shopping list" did, shown on the recipe it was done from
  let added = null;
  // The link made for the recipe being looked at
  let shared = null;

  function addToList(recipe, names) {
    const list = loadList(STORAGE_KEY);
    const items = itemsToBuy(names.map(shoppingName), list, loadList(HISTORY_KEY));
    saveList(STORAGE_KEY, [...list, ...items.map(signed)]);
    added = { id: recipe.id, text: `Added to your shopping list: ${items.map((item) => item.name).join(", ")}.` };
    redraw();
  }

  function shoppingParts(recipe, missing) {
    const parts = [];
    if (itemsToBuy(missing.map(shoppingName), loadList(STORAGE_KEY), []).length > 0) {
      parts.push(createButton("Add missing to shopping list", "Add missing to shopping list", () => addToList(recipe, missing)));
      parts[0].classList.add("add-missing");
    }
    const note = added?.id === recipe.id ? added.text : parts.length === 0 ? "The missing ingredients are on your shopping list." : "";
    const status = textElement("p", note, "recipe-added");
    status.setAttribute("role", "status");
    parts.push(status);
    return parts;
  }

  // What is known about items by name: a barcode, or amounts typed into the pantry. Newest purchase first.
  function itemsWithFacts() {
    const bought = loadList(HISTORY_KEY).sort((a, b) => String(b.purchasedAt).localeCompare(String(a.purchasedAt)));
    const known = new Map();
    // The pantry comes first: it has what was scanned or typed there, under the name the user gave the item
    const stored = pantryItems(loadList(HISTORY_KEY), loadList(PANTRY_KEY));
    for (const item of [...stored, ...bought, ...loadList(STORAGE_KEY)]) {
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
        const note = check.found
          ? check.found.toLowerCase() === check.name.toLowerCase() ? "In pantry" : `In pantry: ${check.found}`
          : "Not in pantry";
        item.append(textElement("small", note, check.found ? "in-pantry" : "not-in-pantry"));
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
    const link = new URL(`shared.html#${await encodeRecipe(recipe)}`, window.location.href).href;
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
    const found = recipeNutrition(recipe, loadList(FOODLINKS_KEY), loadList(FOODS_KEY));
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
    const checks = checkPantry(recipe.ingredients ?? [], names);
    if (checks.length > 0) {
      const { ready, long } = verdict(checks);
      parts.push(textElement("p", long, `pantry-check ${ready ? "in-pantry" : "not-in-pantry"}`));
      if (!ready) {
        parts.push(...shoppingParts(recipe, checks.filter((check) => !check.found).map((check) => check.name)));
      }
    }
    for (const [kind, heading, tag] of [["ingredients", "Ingredients", "ul"], ["steps", "Steps", "ol"]]) {
      if (recipe[kind]?.length) {
        parts.push(textElement("h3", heading), tickList(tag, recipe, kind, kind === "ingredients" ? checks : null));
      }
    }
    parts.push(...nutritionParts(recipe));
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
    const edit = createButton("Edit", `Edit ${recipe.name}`, () => onEdit(recipe));
    const remove = createButton("Delete", `Delete ${recipe.name}`, () => {
      if (window.confirm(`Delete the recipe "${recipe.name}"?`)) {
        saveList(RECIPES_KEY, loadList(RECIPES_KEY).filter((other) => other.id !== recipe.id));
        const links = loadList(FOODLINKS_KEY);
        if (links.some((link) => link.recipeId === recipe.id)) {
          saveList(FOODLINKS_KEY, withIngredientLinks(links, recipe.id, []));
        }
        back();
      }
    });
    remove.classList.add("delete-button");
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
