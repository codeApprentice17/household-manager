// What there already is when a feature is turned on, so that the person can see what carried over.
// No page code here. Null means there is nothing worth saying.
import { pantryItems } from "../data/pantry.js";

const hasPrice = (entry) => typeof entry.price === "number";

export function summaryFor(id, { history = [], records = [] }) {
  if (id === "budget") {
    if (history.length === 0) {
      return null;
    }
    const priced = history.filter(hasPrice).length;
    return { id, purchases: history.length, priced, unpriced: history.length - priced };
  }
  if (id === "pantry") {
    const inStock = pantryItems(history, records).filter((item) => item.quantity > 0);
    return inStock.length === 0 ? null : { id, inStock: inStock.length, items: inStock };
  }
  return null;
}
