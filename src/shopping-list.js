export const VALID_STORES = ["Costco", "Aldi", "Walmart"];

export function createItem(text, quantity = 1, store = "", id = crypto.randomUUID(), price = "") {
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

  const item = { id, name, completed: false, quantity: qty, store };
  const priceText = String(price).trim();

  // Price is optional; items without one have no price property
  if (priceText) {
    if (!/^(\d+(\.\d{1,2})?|\.\d{1,2})$/.test(priceText)) {
      throw new Error("Price must be zero or more, with at most two decimal places.");
    }
    item.price = Number(priceText);
  }

  return item;
}

export function toggleItem(items, id) {
  return items.map((item) =>
    item.id === id ? { ...item, completed: !item.completed } : item
  );
}
