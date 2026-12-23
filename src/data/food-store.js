// Reading and saving the foods behind pantry items. The pantry's own records keep what was typed, so an older
// copy of the app still reads them; the food holds the same facts in the shape everything else can use.
import { loadList, saveList } from "./storage.js";
import { FOODS_KEY, FOODLINKS_KEY } from "./keys.js";
import { makeFood, NUTRIENT_KEYS } from "./foods.js";
import { parsePackage } from "./product-facts.js";

export const pantryLinkId = (itemId) => `pantry-${itemId}`;

// Whether a pantry item holds anything worth a food
export const hasDetails = (item) => Boolean(item.nutrition || item.servingSize || item.barcode || item.brand || item.package);

// A food from a pantry item's details. Its numbers are per serving, and a food's are per 100 g or ml, which needs the
// serving in g or ml; without that the nutrition stays in the pantry record only, and is never guessed.
// `item.package` is { amount, unit } or absent.
export function foodFromItem(item, id = item.barcode || pantryLinkId(item.id)) {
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
    id,
    name: item.name,
    brand: item.brand,
    barcode: item.barcode,
    basis: { amount: 100, unit: serving?.unit ?? "g" },
    nutrients,
    serving: serving ? { ...serving } : undefined,
    package: item.package,
    source: "Pantry"
  });
}

const sameBarcode = (a, b) => a.replace(/^0+/, "") === b.replace(/^0+/, "");

export const findFoodByBarcode = (foods, code) =>
  foods.find((food) => [food.barcode, ...(food.otherBarcodes ?? [])].some((own) => own && sameBarcode(own, code)));

// The food a pantry item is linked to, or undefined
export function foodForItem(itemId, foods = loadList(FOODS_KEY), links = loadList(FOODLINKS_KEY)) {
  const link = links.find((other) => other.id === pantryLinkId(itemId));
  return link && foods.find((food) => food.id === link.foodId);
}

// Saves a pantry item's details into its food: makes and links one, or updates the one already linked. What the
// food holds that the form never shows (its unit conversions, where it came from, a portion with no weight) is kept. Leaving `package` off clears it.
export function saveItemFood(item) {
  const foods = loadList(FOODS_KEY);
  const links = loadList(FOODLINKS_KEY);
  const current = foodForItem(item.id, foods, links);
  if (!current) {
    if (!hasDetails(item)) {
      return;
    }
    let food;
    try {
      food = foodFromItem(item);
    } catch {
      return;
    }
    // Something already has this barcode: this item joins that food instead of making a second one
    const shared = foods.find((other) => other.id === food.id) || (item.barcode ? findFoodByBarcode(foods, item.barcode) : undefined);
    if (!shared) {
      saveList(FOODS_KEY, [...foods, food]);
    }
    saveList(FOODLINKS_KEY, [...links.filter((link) => link.id !== pantryLinkId(item.id)), { id: pantryLinkId(item.id), kind: "pantry", itemId: item.id, foodId: (shared || food).id }]);
    return;
  }
  let next;
  try {
    next = foodFromItem(item, current.id);
  } catch {
    return;
  }
  // A serving the food cannot be scaled from leaves its per-100 numbers as they were
  if (!next.nutrients && current.nutrients) {
    next.nutrients = current.nutrients;
    next.basis = current.basis;
  }
  for (const field of ["conversions", "source", "portion", "aliases", "otherBarcodes"]) {
    if (current[field]) {
      next[field] = current[field];
    }
  }
  if (!item.barcode && current.barcode) {
    next.barcode = current.barcode;
  }
  if (JSON.stringify(next) !== JSON.stringify(current)) {
    saveList(FOODS_KEY, foods.map((food) => (food.id === current.id ? next : food)));
  }
}
