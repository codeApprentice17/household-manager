// Arriving from a shared link, or pasting one: offer to keep a copy. Waits for a click, which comes after any sign-in.
import { RECIPES_KEY } from "../../data/keys.js";
import { decodeRecipe, linkedCode } from "../../data/share.js";
import { linkRecipeFoods } from "../../data/food-store.js";
import { parseIngredient } from "../../data/recipes.js";
import { loadList, saveList } from "../../data/storage.js";
import { announceAddedFoods } from "../../ui/added-foods.js";

export function setUpSharedOffer({ onSaved }) {
  const offer = document.querySelector("#shared-offer");
  const offerText = document.querySelector("#shared-offer-text");
  const offerSave = document.querySelector("#shared-save");
  let offered = null;

  function endOffer() {
    offered = null;
    offer.hidden = true;
    window.history.replaceState(null, "", window.location.pathname);
  }

  async function offerRecipe(code) {
    offered = await decodeRecipe(code);
    offerText.textContent = offered ? `Someone shared "${offered.name}" with you.` : "That shared link does not hold a recipe.";
    offerSave.hidden = !offered;
    offer.hidden = false;
  }

  function readOffer() {
    const code = window.location.hash.match(/^#save=(.+)$/)?.[1];
    if (code) {
      offerRecipe(code);
    }
  }

  // A link opened from a message goes to the browser, not to the installed app, so it can be pasted here
  const start = document.querySelector("#show-link-form");
  const form = document.querySelector("#link-form");
  const address = document.querySelector("#link-address");
  const message = document.querySelector("#link-message");
  // While the link form is open, the menu that opened it steps aside
  const opener = start.closest(".page-menu") ?? start;
  const showForm = (shown) => {
    form.hidden = !shown;
    opener.hidden = shown;
  };
  start.addEventListener("click", () => {
    address.value = message.textContent = "";
    showForm(true);
    address.focus();
  });
  document.querySelector("#link-cancel").addEventListener("click", () => showForm(false));
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const code = linkedCode(address.value);
    if (!(code && (await decodeRecipe(code)))) {
      message.textContent = "That is not a shared recipe link. Copy the whole link and paste it here.";
      return;
    }
    showForm(false);
    await offerRecipe(code);
    offer.scrollIntoView?.({ block: "nearest" });
  });

  const sameRecipe = (a, b) => JSON.stringify([a.name, a.ingredients, a.steps]) === JSON.stringify([b.name, b.ingredients, b.steps]);

  offerSave.addEventListener("click", () => {
    const recipes = loadList(RECIPES_KEY);
    const existing = recipes.find((recipe) => sameRecipe(recipe, offered));
    // The foods go into the foods list, and the recipe is saved as any other
    const { foods: brought = [], ...details } = offered;
    const recipe = existing ?? { id: crypto.randomUUID(), ...details };
    let added = [];
    if (!existing) {
      saveList(RECIPES_KEY, [...recipes, recipe]);
      added = linkRecipeFoods(recipe.id, (recipe.ingredients ?? []).map((ingredient, index) => ({
        name: typeof ingredient === "string" ? parseIngredient(ingredient).name : ingredient.name,
        food: brought.find((food) => food.index === index)
      })));
    }
    endOffer();
    onSaved(recipe.id);
    announceAddedFoods(added);
  });
  document.querySelector("#shared-dismiss").addEventListener("click", endOffer);
  window.addEventListener("hashchange", readOffer);
  readOffer();
}
