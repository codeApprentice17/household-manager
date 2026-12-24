// Seeds foods from what the pantry already knows (nutrition, serving size, barcode, brand) so that nothing typed in
// before foods existed has to be typed again, and then clears the old fields from the records. Safe to run any number of times, on any number of devices: a food's id
// comes from the barcode or the item, and an item that already has a link is left alone, so nothing is
// duplicated and nothing the person has since edited is overwritten.
import { loadList, saveList } from "./storage.js";
import { HISTORY_KEY, PANTRY_KEY, FOODS_KEY, FOODLINKS_KEY } from "./keys.js";
import { pantryItems } from "./pantry.js";
import { foodFromItem, hasDetails, pantryLinkId, typedNumbers } from "./food-store.js";
import { pendingChanges } from "../cloud/sync.js";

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
  const records = loadList(PANTRY_KEY);
  const oldFields = new Map(records.map(({ id, nutrition, servingSize }) => [id, { nutrition, servingSize }]));
  for (const listed of pantryItems(loadList(HISTORY_KEY), records)) {
    const item = { ...listed, ...oldFields.get(listed.id) };
    if (!hasDetails(item)) {
      continue;
    }
    if (linked.has(pantryLinkId(item.id))) {
      // Nutrition typed on an item may have stayed there alone, as with a serving of no known weight. A food that has
      // since been given numbers of its own is left as it is.
      const link = links.find((other) => other.id === pantryLinkId(item.id));
      const food = foods.find((other) => other.id === link.foodId);
      if (food && !food.nutrients && !food.portion && !filled.has(food.id)) {
        try {
          const { portion, nutrients, serving, basis } = foodFromItem(item, food.id);
          if (portion || nutrients) {
            filled.set(food.id, { ...food, basis, ...(portion && { portion }), ...(nutrients && { nutrients }), ...(serving && { serving }) });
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
  clearOldFields();
  return newLinks.length;
}

// Takes nutrition and serving size off pantry records, now that nothing reads them there. This cannot be undone, so a
// record gives them up only once its food holds the numbers and the server has confirmed that food and its link, so
// never in the same pass that made them. An item whose food was taken back with Undo keeps them, unread.
function clearOldFields() {
  const records = loadList(PANTRY_KEY);
  const foods = loadList(FOODS_KEY);
  const links = loadList(FOODLINKS_KEY);
  const waiting = new Set(pendingChanges().map(([path]) => path));
  const cleared = records.map((record) => {
    if (record.nutrition === undefined && record.servingSize === undefined) {
      return record;
    }
    const link = links.find(({ id }) => id === pantryLinkId(record.id));
    const food = link && foods.find(({ id }) => id === link.foodId);
    const isOnlyCopy = Object.keys(typedNumbers(record)).length > 0 && !food?.nutrients && !food?.portion;
    if (!food || isOnlyCopy || waiting.has(`foods/${food.id}`) || waiting.has(`foodlinks/${link.id}`)) {
      return record;
    }
    const { nutrition, servingSize, ...rest } = record;
    return rest;
  });
  if (cleared.some((record, index) => record !== records[index])) {
    saveList(PANTRY_KEY, cleared);
  }
}
