// Seeds foods from what the pantry already knows (nutrition, serving size, barcode, brand) so that nothing
// typed in before foods existed has to be typed again. The pantry's own records are never touched: an older
// copy of the app keeps reading them. Safe to run any number of times, on any number of devices: a food's id
// comes from the barcode or the item, and an item that already has a link is left alone, so nothing is
// duplicated and nothing the person has since edited is overwritten.
import { loadList, saveList } from "./storage.js";
import { HISTORY_KEY, PANTRY_KEY, FOODS_KEY, FOODLINKS_KEY } from "./keys.js";
import { pantryItems } from "./pantry.js";
import { foodFromItem, hasDetails, pantryLinkId } from "./food-store.js";

// Returns how many items were linked to a food. `report` hears what changed, when anything did: { foods, itemIds } for
// the foods added and the items they were made for, and `filled`, how many foods gained a serving's nutrition.
export function migratePantryFoods(report = () => {}) {
  const foods = loadList(FOODS_KEY);
  const links = loadList(FOODLINKS_KEY);
  const linked = new Set(links.map((link) => link.id));
  const known = new Set(foods.map((food) => food.id));
  const newFoods = [];
  const newLinks = [];
  const filled = new Map();
  const madeFor = [];
  for (const item of pantryItems(loadList(HISTORY_KEY), loadList(PANTRY_KEY))) {
    if (!hasDetails(item)) {
      continue;
    }
    if (linked.has(pantryLinkId(item.id))) {
      // Nutrition typed with a serving of no known weight used to stay on the item alone. A food that has since been
      // given numbers of its own is left as it is.
      const link = links.find((other) => other.id === pantryLinkId(item.id));
      const food = foods.find((other) => other.id === link.foodId);
      if (food && !food.nutrients && !food.portion && !filled.has(food.id)) {
        try {
          const { portion } = foodFromItem(item, food.id);
          if (portion) {
            filled.set(food.id, { ...food, portion });
          }
        } catch {
          // An item with no usable name has nothing to add
        }
      }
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
      madeFor.push(item.id);
    }
    newLinks.push({ id: pantryLinkId(item.id), kind: "pantry", itemId: item.id, foodId: food.id });
  }
  if (newFoods.length || filled.size) {
    saveList(FOODS_KEY, [...foods.map((food) => filled.get(food.id) ?? food), ...newFoods]);
  }
  if (newLinks.length) {
    saveList(FOODLINKS_KEY, [...links, ...newLinks]);
  }
  if (newFoods.length || filled.size) {
    report({ foods: newFoods, itemIds: madeFor, filled: filled.size });
  }
  return newLinks.length;
}
