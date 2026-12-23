// Says when foods were added without being asked for, with the chance to take them back
import { undoAddedFoods } from "../data/food-store.js";
import { showToast } from "./toast.js";

const nameList = (foods) => {
  const names = foods.map((food) => food.name);
  return names.length > 3 ? `${names.slice(0, 3).join(", ")} and ${names.length - 3} more` : names.join(", ");
};

// `pantryItemId` is the pantry item a food was made for, which is then remembered as not wanting one
export function announceAddedFoods(foods, pantryItemId) {
  if (foods.length === 0) {
    return;
  }
  showToast(`Added to your foods: ${nameList(foods)}`, {
    action: "Undo",
    onAction: () => {
      undoAddedFoods(foods.map((food) => food.id), pantryItemId);
      showToast(`Removed from your foods: ${nameList(foods)}`);
      // The pages redraw on this event
      window.dispatchEvent(new window.Event("storage"));
    }
  });
}
