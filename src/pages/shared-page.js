// What someone sees on opening a shared recipe. No account is needed, and nothing is saved here.
import { textElement } from "../ui/dom.js";
import { formatIngredient, nutritionLines, summary, webAddress } from "../data/recipes.js";
import { decodeRecipe } from "../data/share.js";

const view = document.querySelector("#shared-recipe");

function list(tag, entries) {
  const node = document.createElement(tag);
  node.append(...entries.map((entry) => textElement("li", entry)));
  return node;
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
  parts.push(save, textElement("p", "Saving needs a free account for this app.", "hint"));
  view.replaceChildren(...parts);
  document.title = recipe.name;
}

window.addEventListener("hashchange", render);
render();
