// Seeds foods from what the pantry already knows (nutrition, serving size, barcode, brand) so that nothing
// typed in before foods existed has to be typed again. The pantry's own records are never touched: an older
// copy of the app keeps reading them. Safe to run any number of times, on any number of devices: a food's id
// comes from the barcode or the item, and an item that already has a link is left alone, so nothing is
// duplicated and nothing the person has since edited is overwritten.
import { loadList, saveList } from "./storage.js";
import { HISTORY_KEY, PANTRY_KEY, FOODS_KEY, FOODLINKS_KEY } from "./keys.js";
import { pantryItems } from "./pantry.js";
import { makeFood, NUTRIENT_KEYS } from "./foods.js";
import { parsePackage } from "./product-facts.js";

export const pantryLinkId = (itemId) => `pantry-${itemId}`;

// A pantry item's numbers are per serving. A food's are per 100 g or ml, which needs the serving in g or ml;
// without that the nutrition stays in the pantry record only, and is never guessed.
function foodFromItem(item) {
  const serving = parsePackage(item.servingSize);
  const nutrients = {};
  if (serving && item.nutrition) {
    for (const key of NUTRIENT_KEYS) {
      const value = Number(item.nutrition[key]);
      if (item.nutrition[key] !== undefined && item.nutrition[key] !== "" && Number.isFinite(value) && value >= 0) {
        nutrients[key] = Math.round(((value * 100) / serving.amount) * 10) / 10;
      }
    }
  }
  return makeFood({
    id: item.barcode || `pantry-${item.id}`,
    name: item.name,
    brand: item.brand,
    barcode: item.barcode,
    basis: { amount: 100, unit: serving?.unit ?? "g" },
    nutrients,
    serving: serving ? { ...serving } : undefined,
    source: "Pantry"
  });
}

// Whether the pantry holds anything worth a food
const hasDetails = (item) => Boolean(item.nutrition || item.servingSize || item.barcode || item.brand);

// Returns how many items were linked to a food
export function migratePantryFoods() {
  const foods = loadList(FOODS_KEY);
  const links = loadList(FOODLINKS_KEY);
  const linked = new Set(links.map((link) => link.id));
  const known = new Set(foods.map((food) => food.id));
  const newFoods = [];
  const newLinks = [];
  for (const item of pantryItems(loadList(HISTORY_KEY), loadList(PANTRY_KEY))) {
    if (!hasDetails(item) || linked.has(pantryLinkId(item.id))) {
      continue;
    }
    let food;
    try {
      food = foodFromItem(item);
    } catch {
      continue;
    }
    // Two items with the same barcode share one food
    if (!known.has(food.id)) {
      known.add(food.id);
      newFoods.push(food);
    }
    newLinks.push({ id: pantryLinkId(item.id), kind: "pantry", itemId: item.id, foodId: food.id });
  }
  if (newFoods.length) {
    saveList(FOODS_KEY, [...foods, ...newFoods]);
  }
  if (newLinks.length) {
    saveList(FOODLINKS_KEY, [...links, ...newLinks]);
  }
  return newLinks.length;
}
