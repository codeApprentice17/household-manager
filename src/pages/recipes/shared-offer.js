// Arriving from a shared link: offer to keep a copy. Waits for a click, which comes after any sign-in.
import { RECIPES_KEY } from "../../data/keys.js";
import { decodeRecipe } from "../../data/share.js";
import { loadList, saveList } from "../../data/storage.js";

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

  async function readOffer() {
    const code = window.location.hash.match(/^#save=(.+)$/)?.[1];
    if (!code) {
      return;
    }
    offered = await decodeRecipe(code);
    offerText.textContent = offered ? `Someone shared "${offered.name}" with you.` : "That shared link does not hold a recipe.";
    offerSave.hidden = !offered;
    offer.hidden = false;
  }

  const sameRecipe = (a, b) => JSON.stringify([a.name, a.ingredients, a.steps]) === JSON.stringify([b.name, b.ingredients, b.steps]);

  offerSave.addEventListener("click", () => {
    const recipes = loadList(RECIPES_KEY);
    const existing = recipes.find((recipe) => sameRecipe(recipe, offered));
    const recipe = existing ?? { id: crypto.randomUUID(), ...offered };
    if (!existing) {
      saveList(RECIPES_KEY, [...recipes, recipe]);
    }
    endOffer();
    onSaved(recipe.id);
  });
  document.querySelector("#shared-dismiss").addEventListener("click", endOffer);
  window.addEventListener("hashchange", readOffer);
  readOffer();
}
