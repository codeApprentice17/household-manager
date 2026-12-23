// What someone sees on opening a shared recipe. No account is needed, and nothing is saved here.
import { createButton, createInput, textElement } from "../ui/dom.js";
import { formatIngredient, nutritionLines, summary, webAddress } from "../data/recipes.js";
import { recipeNutrition } from "../data/recipe-foods.js";
import { decodeRecipe, sharedFoodLinks } from "../data/share.js";

const view = document.querySelector("#shared-recipe");

function list(tag, entries) {
  const node = document.createElement(tag);
  node.append(...entries.map((entry) => textElement("li", entry)));
  return node;
}

// The installed app cannot be opened from here, so the link is carried over by hand
function copyParts() {
  const button = createButton("Copy link", "Copy link", async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      note.textContent = "Link copied.";
    } catch {
      const field = createInput("text", { value: window.location.href, readOnly: true });
      field.setAttribute("aria-label", "Link to this recipe");
      note.replaceChildren("Copy this link: ", field);
      field.select();
    }
  });
  button.className = "copy-shared";
  const note = textElement("p", "", "hint");
  note.setAttribute("role", "status");
  const hint = textElement("p", "Already use the app from your home screen? Copy the link, open the app, then go to Recipes and choose Add from a link.", "hint");
  return [hint, button, note];
}

async function render() {
  const code = window.location.hash.slice(1);
  const recipe = await decodeRecipe(code);
  if (!recipe) {
    view.replaceChildren(textElement("p", "This link does not hold a recipe. Ask for it to be shared again."));
    return;
  }
  const parts = [textElement("h1", recipe.name)];
  if (summary(recipe)) {
    parts.push(textElement("p", summary(recipe), "recipe-summary"));
  }
  if (recipe.ingredients.length) {
    parts.push(textElement("h2", "Ingredients"), list("ul", recipe.ingredients.map(formatIngredient)));
  }
  if (recipe.steps.length) {
    parts.push(textElement("h2", "Steps"), list("ol", recipe.steps));
  }
  const { foods, links } = sharedFoodLinks(recipe);
  const worked = foods.length > 0 && !recipe.nutrition ? recipeNutrition({ id: "shared", ...recipe }, links, foods) : null;
  if (worked?.perServing) {
    parts.push(textElement("h2", worked.servings ? "Nutrition per serving" : "Nutrition for the whole recipe"));
    if (!worked.complete) {
      parts.push(textElement("p", `Estimated from ${worked.counted} of ${worked.total} ingredients, so the real amounts are higher.`, "hint"));
    }
    parts.push(list("ul", nutritionLines(worked.perServing).map(([name, amount]) => `${name}: ${amount}`)));
  }
  if (recipe.nutrition) {
    parts.push(textElement("h2", "Nutrition per serving"), list("ul", nutritionLines(recipe.nutrition).map(([name, amount]) => `${name}: ${amount}`)));
  }
  if (recipe.notes) {
    parts.push(textElement("h2", "Notes"), textElement("p", recipe.notes, "recipe-notes"));
  }
  if (recipe.source) {
    const source = textElement("p", "Source: ", "recipe-source");
    const address = webAddress(recipe.source);
    if (address) {
      const link = textElement("a", address);
      Object.assign(link, { href: address, rel: "noopener noreferrer", target: "_blank" });
      source.append(link);
    } else {
      source.append(recipe.source);
    }
    parts.push(source);
  }
  const save = textElement("a", "Save to my recipes", "save-shared");
  save.href = `recipes.html#save=${code}`;
  parts.push(save, textElement("p", "Saving needs a free account for this app.", "hint"), ...copyParts());
  view.replaceChildren(...parts);
  document.title = recipe.name;
}

window.addEventListener("hashchange", render);
render();
