export const VALID_STORES = ["Costco", "Aldi", "Walmart"];

export function createItem(text, quantity = 1, store = "", id = crypto.randomUUID()) {
  const name = text.trim();
  const qty = Number(quantity);

  if (!name) {
    throw new Error("Item name cannot be empty.");
  }

  if (!Number.isInteger(qty) || qty < 1) {
    throw new Error("Quantity must be a positive integer.");
  }

  if (!store || !VALID_STORES.includes(store)) {
    throw new Error("Store must be one of: Costco, Aldi, Walmart.");
  }

  return { id, name, completed: false, quantity: qty, store };
}

export function toggleItem(items, id) {
  return items.map((item) =>
    item.id === id ? { ...item, completed: !item.completed } : item
  );
}
