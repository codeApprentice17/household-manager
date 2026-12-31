import { HISTORY_KEY, PANTRY_KEY, RECIPES_KEY, FOODS_KEY, FOODLINKS_KEY } from "../data/keys.js";
import { recipesToText } from "../data/export.js";
import { stockedNames, pantryItems } from "../data/pantry.js";
import { availability } from "../data/availability.js";
import { summary, formatIngredient, checkPantry } from "../data/recipes.js";
import { loadList } from "../data/storage.js";
import { createButton, textElement } from "../ui/dom.js";
import { saveFile } from "../ui/save-file.js";
import { createRecipeForm } from "./recipes/form.js";
import { setUpSharedOffer } from "./recipes/shared-offer.js";
import { createRecipeView, verdict, checksWithFoods } from "./recipes/view.js";
import { pageMenu } from "../ui/more-details.js";

const overview = document.querySelector("#recipe-overview");
const list = document.querySelector("#recipe-list");
const emptyMessage = document.querySelector("#recipe-empty-message");
const search = document.querySelector("#recipe-search");
const noMatch = document.querySelector("#recipe-no-match");
const exportButton = document.querySelector("#export-recipes");
const view = document.querySelector("#recipe-view");

// A link from the meal plan names the recipe to open
let openId = new URLSearchParams(window.location.search).get("open");

const inPantry = () => stockedNames(loadList(HISTORY_KEY), loadList(PANTRY_KEY));

const form = createRecipeForm({
  pantryNames: inPantry,
  onToggle: render,
  onSaved: (recipe) => {
    openId = recipe.id;
    recipeView.forgetLink();
  }
});
const recipeView = createRecipeView({ redraw: render, back: () => show(null), onEdit: form.open });

function render() {
  const recipes = loadList(RECIPES_KEY).sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
  const open = recipes.find((recipe) => recipe.id === openId);
  const editing = form.isOpen();

  view.hidden = editing || !open;
  overview.hidden = editing || Boolean(open);
  const names = inPantry();
  const context = { links: loadList(FOODLINKS_KEY), foods: loadList(FOODS_KEY), pantry: pantryItems(loadList(HISTORY_KEY), loadList(PANTRY_KEY)) };
  view.replaceChildren(...(open ? recipeView.parts(open, names) : []));

  const needle = search.value.trim().toLowerCase();
  const matches = recipes
    .filter((recipe) => `${recipe.name}\n${(recipe.ingredients ?? []).map(formatIngredient).join("\n")}`.toLowerCase().includes(needle))
    .map((recipe) => ({
      recipe,
      checks: checksWithFoods(checkPantry(recipe.ingredients ?? [], names), availability([{ recipe }], context))
    }));
  // What can be made comes first, then what needs the least; the sort keeps each group in name order.
  // With no ingredients listed there is nothing to judge by, so those go last.
  const missing = ({ checks }) => (checks.length === 0 ? Infinity : checks.filter((check) => !check.found && !check.unsure).length);
  matches.sort((a, b) => (missing(a) === missing(b) ? 0 : missing(a) - missing(b)));
  list.replaceChildren(
    ...matches.map(({ recipe, checks }) => {
      const button = createButton("", `Open ${recipe.name}`, () => show(recipe.id));
      button.append(textElement("strong", recipe.name), textElement("span", summary(recipe)));
      if (checks.length > 0) {
        const { ready, short } = verdict(checks);
        button.append(textElement("small", short, ready ? "in-pantry" : "not-in-pantry"));
      }
      const item = document.createElement("li");
      item.append(button);
      return item;
    })
  );
  search.hidden = recipes.length === 0;
  exportButton.hidden = recipes.length === 0;
  emptyMessage.hidden = recipes.length > 0;
  noMatch.hidden = recipes.length === 0 || matches.length > 0;
}

function show(id) {
  recipeView.reset();
  openId = id;
  render();
  document.querySelector("main").scrollIntoView?.();
}

document.querySelector("#show-recipe-form").addEventListener("click", () => form.open());
search.addEventListener("input", render);
exportButton.addEventListener("click", () =>
  saveFile(`recipes-${new Date().toISOString().slice(0, 10)}.txt`, recipesToText(loadList(RECIPES_KEY)), "text/plain")
);
setUpSharedOffer({ onSaved: show });
pageMenu(document.querySelector("#recipes-menu"));

window.addEventListener("storage", render);
window.addEventListener("pageshow", render);
render();
