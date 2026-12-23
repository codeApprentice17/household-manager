// Reading and saving the foods behind pantry items. The pantry's own records keep what was typed, so an older
// copy of the app still reads them; the food holds the same facts in the shape everything else can use.
import { loadList, saveList } from "./storage.js";
import { FOODS_KEY, FOODLINKS_KEY } from "./keys.js";
import { makeFood, NUTRIENT_KEYS } from "./foods.js";
import { parsePackage } from "./product-facts.js";
import { foodNamed } from "./nutrition.js";
import { shoppingName } from "./recipes.js";
import { withIngredientLinks } from "./recipe-foods.js";

export const pantryLinkId = (itemId) => `pantry-${itemId}`;

// Whether a pantry item holds anything worth a food
export const hasDetails = (item) => Boolean(item.nutrition || item.servingSize || item.barcode || item.brand || item.package);

// A food from a pantry item's details. Its numbers are per serving, and a food's are per 100 g or ml, which needs the
// serving in g or ml. Without that, as for "1 bar", they are kept as what one serving holds, and never guessed.
// `item.package` is { amount, unit } or absent.
export function foodFromItem(item, id = item.barcode || pantryLinkId(item.id)) {
  const serving = parsePackage(item.servingSize);
  const typed = {};
  for (const key of NUTRIENT_KEYS) {
    const value = Number(item.nutrition?.[key]);
    if (item.nutrition?.[key] !== undefined && item.nutrition[key] !== "" && Number.isFinite(value) && value >= 0) {
      typed[key] = value;
    }
  }
  const nutrients = serving
    ? Object.fromEntries(Object.entries(typed).map(([key, value]) => [key, Math.round(((value * 100) / serving.amount) * 10) / 10]))
    : {};
  return makeFood({
    id,
    name: item.name,
    brand: item.brand,
    barcode: item.barcode,
    basis: { amount: 100, unit: serving?.unit ?? "g" },
    nutrients,
    serving: serving ? { ...serving } : undefined,
    portion: serving ? undefined : { label: item.servingSize, nutrients: typed },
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
// Returns { added } for a new food, { before, after } for a changed one, and null otherwise.
export function saveItemFood(item) {
  const foods = loadList(FOODS_KEY);
  const links = loadList(FOODLINKS_KEY);
  const current = foodForItem(item.id, foods, links);
  if (!current) {
    if (!hasDetails(item)) {
      return null;
    }
    let food;
    try {
      food = foodFromItem(item);
    } catch {
      return null;
    }
    // Something already has this barcode: this item joins that food instead of making a second one
    const shared = foods.find((other) => other.id === food.id) || (item.barcode ? findFoodByBarcode(foods, item.barcode) : undefined);
    if (!shared) {
      saveList(FOODS_KEY, [...foods, food]);
    }
    saveList(FOODLINKS_KEY, [...links.filter((link) => link.id !== pantryLinkId(item.id)), { id: pantryLinkId(item.id), kind: "pantry", itemId: item.id, foodId: (shared || food).id }]);
    return shared ? null : { added: food };
  }
  let next;
  try {
    next = foodFromItem(item, current.id);
  } catch {
    return null;
  }
  // A portion typed on Today stays unless the pantry item now says something of its own
  if (!next.nutrients && !next.portion && current.portion) {
    next.portion = current.portion;
  }
  // A serving the food cannot be scaled from leaves its per-100 numbers as they were
  if (!next.nutrients && current.nutrients) {
    next.nutrients = current.nutrients;
    next.basis = current.basis;
  }
  for (const field of ["conversions", "source", "aliases", "otherBarcodes"]) {
    if (current[field]) {
      next[field] = current[field];
    }
  }
  if (!item.barcode && current.barcode) {
    next.barcode = current.barcode;
  }
  if (JSON.stringify(next) !== JSON.stringify(current)) {
    saveList(FOODS_KEY, foods.map((food) => (food.id === current.id ? next : food)));
    return { before: current, after: next };
  }
  return null;
}

// The food for each ingredient, given as { foodId, name }: the one chosen, or else the one of that name, or else a new
// one. Notes such as ", minced" are not part of a food's name. `added` holds the new ones, and two rows with one name share.
// A row from a shared recipe may bring its `food`, which is used only if this account has no such food: the numbers
// someone already has are theirs, and a link never changes them.
export function foodsForIngredients(rows, foods) {
  const added = [];
  const ids = rows.map(({ foodId, name, food: brought }) => {
    if (foodId && foods.some((food) => food.id === foodId)) {
      return foodId;
    }
    if (brought) {
      const known = [...foods, ...added];
      const same = (brought.barcode && findFoodByBarcode(known, brought.barcode)) || foodNamed(known, brought.name);
      if (same) {
        return same.id;
      }
      const food = makeFood({ ...brought, source: "Shared" });
      added.push(food);
      return food.id;
    }
    const clean = shoppingName(name ?? "");
    if (!clean) {
      return "";
    }
    const known = foodNamed([...foods, ...added], clean);
    if (known) {
      return known.id;
    }
    const food = makeFood({ name: clean, source: "Recipe" });
    added.push(food);
    return food.id;
  });
  return { ids, added };
}

// Makes sure each of a recipe's ingredients has a food, adding any that are new, and saves which is which.
// Returns the new ones.
export function linkRecipeFoods(recipeId, rows) {
  const foods = loadList(FOODS_KEY);
  const { ids, added } = foodsForIngredients(rows, foods);
  if (added.length > 0) {
    saveList(FOODS_KEY, [...foods, ...added]);
  }
  const links = loadList(FOODLINKS_KEY);
  const updated = withIngredientLinks(links, recipeId, ids);
  if (JSON.stringify(updated) !== JSON.stringify(links)) {
    saveList(FOODLINKS_KEY, updated);
  }
  return added;
}

// Takes back foods that were just added, and what links to them. The ingredients and items themselves stay, judged by
// name as before. Pantry items are remembered as not wanting a food, or the next sync would make them again; one
// gets a food again only when its details are next saved.
export function undoAddedFoods(ids, pantryItemIds = []) {
  const gone = new Set(ids);
  saveList(FOODS_KEY, loadList(FOODS_KEY).filter((food) => !gone.has(food.id)));
  const kept = loadList(FOODLINKS_KEY).filter((link) => !gone.has(link.foodId));
  const declined = pantryItemIds.map((itemId) => ({ id: pantryLinkId(itemId), kind: "pantry", itemId, declined: true }));
  saveList(FOODLINKS_KEY, [...kept.filter((link) => !pantryItemIds.some((itemId) => link.id === pantryLinkId(itemId))), ...declined]);
}
