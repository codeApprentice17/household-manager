// Says when foods were added without being asked for, with the chance to take them back
import { FOODS_KEY } from "../data/keys.js";
import { undoAddedFoods } from "../data/food-store.js";
import { loadList, saveList } from "../data/storage.js";
import { showToast } from "./toast.js";

const nameList = (foods) => {
  const names = foods.map((food) => food.name);
  return names.length > 3 ? `${names.slice(0, 3).join(", ")} and ${names.length - 3} more` : names.join(", ");
};

// `pantryItemIds` are the pantry items the foods were made for, which are then remembered as not wanting one
export function announceAddedFoods(foods, pantryItemIds = []) {
  if (foods.length === 0) {
    return;
  }
  showToast(`Added to your foods: ${nameList(foods)}`, {
    action: "Undo",
    onAction: () => {
      undoAddedFoods(foods.map((food) => food.id), pantryItemIds);
      showToast(`Removed from your foods: ${nameList(foods)}`);
      // The pages redraw on this event
      window.dispatchEvent(new window.Event("storage"));
    }
  });
}

// A shared food that changed because of something typed elsewhere. Undo puts back what it said, unless it has moved on.
export function announceUpdatedFood(before, after) {
  showToast(`Updated in your foods: ${after.name}`, {
    action: "Undo",
    onAction: () => {
      saveList(FOODS_KEY, loadList(FOODS_KEY).map((food) => (JSON.stringify(food) === JSON.stringify(after) ? before : food)));
      showToast(`Put back: ${before.name}`);
      window.dispatchEvent(new window.Event("storage"));
    }
  });
}
